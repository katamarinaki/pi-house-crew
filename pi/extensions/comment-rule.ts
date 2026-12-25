import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { kit, ROOT } from "./lib/kit.ts";

const run = promisify(execFile);
const CODE = /\.(tsx?|jsx?|mjs|cjs|sol|go|rs|java|kt|c|h|cpp|hpp|cs|swift|yul|py|sh|bash|zsh|rb|vy)$/i;
const MOVES_TREE = /\bgit\b[^|;&]*\b(checkout|switch|stash|merge|rebase|pull|reset|restore|cherry-pick|apply|revert|am)\b/;
const MAX_FILES = 200;

interface Tree {
	root: string;
	head: string;
	files: Map<string, string>;
}

const readText = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");

async function git(cwd: string, ...args: string[]) {
	return (await run("git", ["-C", cwd, ...args], { timeout: 3000, maxBuffer: 32 * 1024 * 1024 })).stdout;
}

/** Text of every changed or untracked code file; undefined outside a repo or when there are too many. */
async function snapshot(cwd: string): Promise<Tree | undefined> {
	try {
		const root = (await git(cwd, "rev-parse", "--show-toplevel")).trim();
		const head = (await git(root, "rev-parse", "--verify", "-q", "HEAD").catch(() => "")).trim();
		const changed = head ? await git(root, "diff", "--name-only", "-z", "HEAD") : await git(root, "ls-files", "-z");
		const untracked = await git(root, "ls-files", "-z", "--others", "--exclude-standard");
		const names = (changed + untracked).split("\0").filter((f) => CODE.test(f) && fs.existsSync(path.join(root, f)));
		if (names.length > MAX_FILES) return undefined;
		return { root, head, files: new Map(names.map((f) => [f, readText(path.join(root, f))])) };
	} catch {
		return undefined;
	}
}

async function bashChanges(before: Tree) {
	const after = await snapshot(before.root);
	if (!after || after.head !== before.head) return [];
	const files = [];
	for (const [name, text] of after.files) {
		const old =
			before.files.get(name) ?? (before.head ? await git(before.root, "show", `HEAD:${name}`).catch(() => "") : "");
		if (old !== text) files.push({ path: name, old, new: text });
	}
	return files;
}

export default function (pi: ExtensionAPI) {
	if (!kit.comment_rule) return;
	const trees = new Map<string, Tree>();
	const texts = new Map<string, { path: string; old: string }>();

	pi.on("tool_call", async (event, ctx) => {
		if (event.toolName === "bash" && !MOVES_TREE.test(event.input.command)) {
			const tree = await snapshot(ctx.cwd);
			if (tree) trees.set(event.toolCallId, tree);
		}
		if (event.toolName === "edit" || event.toolName === "write") {
			const file = path.resolve(ctx.cwd, event.input.path.replace(/^@/, "").replace(/^~(?=$|\/)/, os.homedir()));
			if (CODE.test(file)) texts.set(event.toolCallId, { path: file, old: readText(file) });
		}
	});

	pi.on("tool_result", async (event) => {
		const tree = trees.get(event.toolCallId);
		const text = texts.get(event.toolCallId);
		trees.delete(event.toolCallId);
		texts.delete(event.toolCallId);
		const files = tree ? await bashChanges(tree) : text ? [{ ...text, new: readText(text.path) }] : [];
		if (!files.length) return;
		const check = spawnSync("python3", [path.join(ROOT, "comment_rule.py")], {
			input: JSON.stringify({ files }),
			encoding: "utf8",
			timeout: 10_000,
		});
		const feedback = check.status === 0 ? check.stdout.trim() : "";
		if (feedback) return { content: [...event.content, { type: "text", text: feedback }] };
	});
}
