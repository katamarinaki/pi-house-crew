#!/usr/bin/env node
// Usage: scribe-runner.mjs <pi's cli script>. Started detached by scribe.ts; drains <home>/scribe/queue.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { findSecret, redact } from "./secrets.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const kit = JSON.parse(fs.readFileSync(path.join(ROOT, "kit.json"), "utf8"));
const pod = kit.mind_pod;
const dir = path.join(kit.home, "scribe");
const queue = path.join(dir, "queue");
const lock = path.join(dir, "lock");
const MAX_QUEUE = 20;
const RUN_MS = 10 * 60 * 1000;
const STALE_MS = 30 * 60 * 1000;

const exec = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const git = (cwd, ...args) =>
	exec("git", ["-C", cwd, "-c", "commit.gpgsign=false", "-c", "user.name=scribe", "-c", "user.email=scribe@localhost", ...args]);
const short = (text) => redact(String(text)).trim().replace(/\s+/g, " ").slice(0, 300);
const pending = () => fs.readdirSync(queue).filter((f) => f.endsWith(".md")).sort();

function log(result) {
	fs.appendFileSync(path.join(dir, "log.jsonl"), `${JSON.stringify({ date: new Date().toISOString(), ...result })}\n`, { mode: 0o600 });
}

function acquire() {
	try {
		fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
		return true;
	} catch {}
	try {
		let alive = true;
		try {
			process.kill(Number(fs.readFileSync(lock, "utf8")), 0);
		} catch (e) {
			alive = e.code === "EPERM";
		}
		if (alive && Date.now() - fs.statSync(lock).mtimeMs < STALE_MS) return false;
		// Renaming first lets only one of several runners take over a dead runner's lock.
		fs.renameSync(lock, `${lock}.${process.pid}`);
		fs.rmSync(`${lock}.${process.pid}`);
		fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
		return true;
	} catch {
		return false;
	}
}

function scribe(clone, transcript, repo, task) {
	const args = [
		...["--mode", "json", "-p", "--model", kit.tiers.strong, "--thinking", "medium"],
		...["--session-dir", path.join(kit.home, "sessions"), "--name", "scribe"],
		...["--tools", "read,grep,find,ls,edit,write", "--no-mcp", "--no-skills", "--no-prompt-templates", "--no-context-files", "--no-approve"],
		...["-e", path.join(import.meta.dirname, "scribe-fence.ts")],
		...["--append-system-prompt", fs.readFileSync(path.join(ROOT, "scribe.md"), "utf8")],
		`${task}\nTranscript: ${transcript}\nSession repo: ${repo || "none"}\nThe mind-pod is the current folder.`,
	];
	return new Promise((resolve) => {
		const run = { text: "", cost: 0, error: undefined, timedOut: false };
		const proc = spawn(process.execPath, [process.argv[2], ...args], {
			cwd: clone,
			env: { ...process.env, PI_HOUSE_CREW_CHILD: "1", PI_HOUSE_CREW_SCRIBE: JSON.stringify({ clone, transcript, repo }) },
			stdio: ["ignore", "pipe", "pipe"],
		});
		const timer = setTimeout(() => {
			run.timedOut = true;
			proc.kill("SIGKILL");
		}, RUN_MS);
		let buffer = "";
		let stderr = "";
		proc.stdout.setEncoding("utf8").on("data", (data) => {
			const lines = (buffer + data).split("\n");
			buffer = lines.pop() ?? "";
			for (const line of lines) {
				if (!line.trim()) continue;
				const event = JSON.parse(line);
				if (event.type !== "message_end" || event.message.role !== "assistant") continue;
				const { content, usage, stopReason, errorMessage } = event.message;
				run.cost += usage?.cost?.total ?? 0;
				run.error = stopReason === "error" ? errorMessage || "model error" : undefined;
				run.text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
			}
		});
		proc.stderr.setEncoding("utf8").on("data", (data) => {
			stderr += data;
		});
		proc.on("error", (e) => {
			run.error = e.message;
		});
		proc.on("close", (code) => {
			clearTimeout(timer);
			if (code !== 0) run.error ??= stderr.trim() || `exit code ${code}`;
			resolve(run);
		});
	});
}

/** The pod's own tool and templates check a copy of the clone's entries, so nothing the scribe could touch is run. */
function lint(clone) {
	const bench = path.join(path.dirname(clone), "check");
	fs.rmSync(bench, { recursive: true, force: true });
	fs.cpSync(path.join(pod, "mind-pod.py"), path.join(bench, "mind-pod.py"));
	for (const [from, f] of [[pod, "templates"], [clone, "entries"], [clone, "contexts"]]) {
		if (fs.existsSync(path.join(from, f))) fs.cpSync(path.join(from, f), path.join(bench, f), { recursive: true });
	}
	try {
		exec("python3", ["-I", "mind-pod.py", "index"], bench);
		fs.copyFileSync(path.join(bench, "INDEX.md"), path.join(clone, "INDEX.md"));
		exec("python3", ["-I", "mind-pod.py", "validate"], bench);
	} catch (e) {
		return String(e.stdout || e.stderr || e.message).replaceAll(`${fs.realpathSync(bench)}/`, "").replaceAll(`${bench}/`, "");
	}
}

function check(clone) {
	const status = git(clone, "status", "--porcelain", "-uall", "-z").split("\0").filter(Boolean).filter((l) => l.slice(3) !== "INDEX.md");
	const changed = status.map((l) => l.slice(3));
	if (!changed.length) return { ids: [] };
	const outside = changed.find((f) => !/^entries\/.+\.md$/.test(f));
	if (outside) return { reject: `the scribe changed ${outside}, outside entries/` };
	const links = fs.readdirSync(path.join(clone, "entries"), { recursive: true, withFileTypes: true }).some((e) => e.isSymbolicLink());
	if (links) return { reject: "a symlink under entries/" };
	const created = status.filter((l) => l.startsWith("??")).length;
	if (created > 3) return { reject: `the scribe created ${created} new entries; at most 3 are allowed in one run` };
	const errors = lint(clone);
	if (errors) return { errors };
	git(clone, "add", "--", "entries", "INDEX.md");
	const added = git(clone, "diff", "--cached", "--text", "--no-color", "--no-ext-diff", "--no-textconv", "-U0").split("\n").filter((l) => l.startsWith("+")).map((l) => l.slice(1));
	const secret = findSecret(added.join("\n"));
	if (secret) return { reject: `the notes hold what looks like a secret (${secret})` };
	return { ids: changed.map((f) => path.basename(f, ".md")) };
}

async function handle(transcript) {
	const tmp = fs.mkdtempSync(path.join(dir, "run-"));
	const clone = path.join(tmp, "pod");
	let cost = 0;
	try {
		if (git(pod, "status", "--porcelain", "--", "entries", "INDEX.md")) {
			return { outcome: "kept", reason: "the mind-pod has uncommitted changes in entries/ or INDEX.md. Commit or discard them" };
		}
		const repo = /^root: (.+)$/m.exec(fs.readFileSync(transcript, "utf8").split("\n\n")[0])?.[1] ?? "";
		exec("git", ["clone", "-q", pod, clone]);
		const broken = lint(clone);
		if (broken) return { outcome: "kept", reason: `the mind-pod fails its own validate. Fix it by hand: ${short(broken)}` };
		let res;
		for (const task of ["Decide what from this session is worth a note, if anything.", "Your notes failed validation. Fix the entries you wrote; they are still there."]) {
			const run = await scribe(clone, transcript, repo, res ? `${task}\n${res.errors}` : task);
			cost += run.cost;
			if (run.timedOut) return { outcome: "dropped", reason: "the scribe ran over its time limit", cost };
			if (run.error) return { outcome: "kept", reason: `the model failed: ${short(run.error)}`, cost, modelError: true };
			res = { ...check(clone), text: run.text };
			if (!res.errors) break;
		}
		if (res.errors) return { outcome: "dropped", reason: `the notes failed validation twice: ${short(res.errors)}`, cost };
		if (res.reject) return { outcome: "dropped", reason: res.reject, cost };
		if (!res.ids.length) return { outcome: "nothing", reason: short(res.text.trim().split("\n").at(-1)), cost };
		git(clone, "commit", "-q", "--no-verify", "-m", `scribe: ${res.ids.join(", ")}`);
		const sha = git(clone, "rev-parse", "--short", "HEAD").trim();
		try {
			git(pod, "pull", "-q", "--ff-only", clone, "HEAD");
		} catch (e) {
			return { outcome: "kept", reason: `the mind-pod could not be fast-forwarded: ${short(e.stderr.trim().split("\n").at(-1))}`, cost };
		}
		return { outcome: "saved", ids: res.ids, sha, cost };
	} catch (e) {
		return { outcome: "dropped", reason: short(e.stderr || e.message), cost };
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

const seen = new Set();
async function drain() {
	let failed = 0;
	for (;;) {
		const files = pending();
		for (const old of files.slice(0, -MAX_QUEUE)) {
			fs.rmSync(path.join(queue, old));
			log({ outcome: "dropped", reason: `more than ${MAX_QUEUE} sessions were waiting` });
		}
		const file = files.slice(-MAX_QUEUE).find((f) => !seen.has(f));
		if (!file) return false;
		seen.add(file);
		fs.utimesSync(lock, new Date(), new Date());
		const { modelError, ...result } = await handle(path.join(queue, file));
		log(result);
		// One session the model refuses must not block the rest; two in a row is an outage.
		failed = modelError ? failed + 1 : 0;
		if (failed === 1) continue;
		if (result.outcome === "kept") return true;
		fs.rmSync(path.join(queue, file));
	}
}

// A session can queue a transcript just after the last look at the queue, so it is checked again once the lock is free.
while (acquire()) {
	let stop;
	try {
		for (const left of fs.readdirSync(dir).filter((f) => f.startsWith("run-"))) fs.rmSync(path.join(dir, left), { recursive: true, force: true });
		stop = await drain();
	} finally {
		fs.rmSync(lock, { force: true });
	}
	if (stop || !pending().some((f) => !seen.has(f))) break;
}
