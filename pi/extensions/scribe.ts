import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { isChild, kit, ROOT } from "./lib/kit.ts";
import { redact } from "./lib/secrets.mjs";

const MARK = "pi-house-crew-scribe";
const IDLE_MS = 5 * 60 * 1000;
const MAX_CHARS = 120_000;
const WRITES = ["edit", "write", "subagent"];

const dir = path.join(kit.home, "scribe");
const logFile = path.join(dir, "log.jsonl");

function git(cwd: string, ...args: string[]) {
	try {
		return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 2000 }).trim();
	} catch {
		return "";
	}
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)} […]` : text);
const textOf = (content: any) =>
	typeof content === "string" ? content : content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");

function transcript(cwd: string, entries: any[]) {
	const root = git(cwd, "rev-parse", "--show-toplevel");
	const remote = /[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(git(cwd, "remote", "get-url", "origin"));
	const sha = git(cwd, "rev-parse", "--short", "HEAD");
	const header = [
		"# Session transcript",
		`cwd: ${cwd}`,
		...(root ? [`root: ${root}`] : []),
		...(remote && sha ? [`repo: ${remote[1]}/${remote[2]}@${sha}`] : []),
		`date: ${new Date().toLocaleDateString("sv")}`,
	].join("\n");
	const parts: string[] = [];
	let first = -1;
	for (const { message } of entries) {
		if (message?.role === "user") {
			if (first < 0) first = parts.length;
			parts.push(`## User\n${textOf(message.content)}`);
		} else if (message?.role === "assistant") {
			for (const c of message.content) {
				if (c.type === "text" && c.text.trim()) parts.push(`## Assistant\n${c.text}`);
				if (c.type === "toolCall") parts.push(`[call ${c.name}] ${cut(redact(JSON.stringify(c.arguments)), 300)}`);
			}
		} else if (message?.role === "toolResult") {
			parts.push(`[result ${message.toolName}] ${cut(redact(textOf(message.content)), message.toolName === "subagent" ? 4000 : 500)}`);
		}
	}
	let body = redact(parts.join("\n\n"));
	if (body.length > MAX_CHARS) {
		const head = cut(redact(parts[first] ?? ""), 4000);
		body = `${head}\n\n[… the middle of the session was cut …]\n\n${body.slice(head.length - MAX_CHARS)}`;
	}
	return `${redact(header)}\n\n${body}\n`;
}

function lastResults(since = "") {
	if (!fs.existsSync(logFile)) return [];
	const lines = fs.readFileSync(logFile, "utf8").trim().split("\n").map((l) => JSON.parse(l));
	return lines.filter((r) => r.date > since);
}

const describe = (r: any) =>
	r.outcome === "saved"
		? `Scribe saved ${r.ids.join(", ")}. Undo: git -C ${kit.mind_pod} revert ${r.sha}. On a conflict in INDEX.md, in that folder: python3 mind-pod.py index && git add INDEX.md && git revert --continue`
		: r.outcome === "nothing"
			? `Scribe saved nothing. ${r.reason}`
			: `Scribe ${r.outcome === "kept" ? "will try again" : "dropped a session"}: ${r.reason}`;

export default function (pi: ExtensionAPI) {
	if (isChild || !kit.mind_pod) return;
	let timer: NodeJS.Timeout | undefined;

	const fire = (ctx: ExtensionContext, force = false) => {
		const branch = ctx.sessionManager.getBranch();
		// A fork copies its parent's entries. Those up to the parent's last marker were sent; a marker made after the fork counts as the fork's start.
		const { parentSession, timestamp = "" } = ctx.sessionManager.getHeader() ?? ({} as { parentSession?: string; timestamp?: string });
		const lines = parentSession && fs.existsSync(parentSession) ? fs.readFileSync(parentSession, "utf8").split("\n") : [];
		const mark = lines.filter((l) => l.includes(`"customType":"${MARK}"`)).map((l) => JSON.parse(l)).findLast((e) => e.type === "custom" && e.customType === MARK);
		const sent = mark?.timestamp ?? "";
		const born = parentSession && sent < timestamp ? sent : timestamp;
		const entries = branch
			.slice(branch.findLastIndex((e: any) => e.type === "custom" && e.customType === MARK) + 1)
			.filter((e: any) => e.timestamp >= born);
		const calls = entries.flatMap((e: any) => (e.message?.role === "assistant" ? e.message.content.filter((c: any) => c.type === "toolCall") : []));
		if (!calls.some((c: any) => WRITES.includes(c.name)) && calls.length < 5 && !(force && entries.some((e: any) => e.message?.role === "user"))) {
			return false;
		}
		const queue = path.join(dir, "queue");
		fs.mkdirSync(queue, { recursive: true, mode: 0o700 });
		fs.writeFileSync(path.join(queue, `${Date.now()}-${ctx.sessionManager.getSessionId().slice(-8)}.md`), transcript(ctx.cwd, entries), { mode: 0o600 });
		pi.appendEntry(MARK, {});
		spawn(process.execPath, [path.join(ROOT, "extensions/lib/scribe-runner.mjs"), process.argv[1]], { detached: true, stdio: "ignore" }).unref();
		return true;
	};

	pi.on("session_start", (_event, ctx) => {
		if (!ctx.hasUI) return;
		const noticed = path.join(dir, "noticed");
		const results = lastResults(fs.existsSync(noticed) ? fs.readFileSync(noticed, "utf8") : "").filter((r) => r.outcome !== "nothing");
		if (!results.length) return;
		fs.writeFileSync(noticed, results.at(-1).date);
		ctx.ui.notify(results.map(describe).join("\n"), results.some((r) => r.outcome !== "saved") ? "warning" : "info");
	});
	pi.on("agent_start", () => clearTimeout(timer));
	pi.on("agent_settled", (_event, ctx) => {
		clearTimeout(timer);
		timer = setTimeout(() => fire(ctx), IDLE_MS).unref();
	});
	pi.on("session_shutdown", (_event, ctx) => {
		clearTimeout(timer);
		fire(ctx);
	});

	pi.registerCommand("scribe", {
		description: "Send this session to the scribe now, and show its last result",
		handler: async (_args, ctx) => {
			const last = lastResults().at(-1);
			ctx.ui.notify(
				[
					fire(ctx, true) ? "Sent this session to the scribe. The result shows at the next start, or here with /scribe." : "Nothing new in this session to send.",
					last ? `Last result, ${last.date}: ${describe(last)}` : "No results yet.",
				].join("\n"),
				"info",
			);
		},
	});
}
