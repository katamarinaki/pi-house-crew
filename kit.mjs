#!/usr/bin/env node
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const SOURCE = path.dirname(fileURLToPath(import.meta.url));
export const HOME = process.env.PI_HOUSE_CREW_HOME ?? path.join(os.homedir(), ".pi-house-crew");
const CONFIG = path.join(HOME, "config.json");
const TIERS = ["deep", "strong", "standard", "fast"];
const NEEDS_KNOWLEDGE_BASE = ["skills/cve-check"];
const NEEDS_MIND_POD = ["prompts", "scribe.md"];
const POD_HOWTO = "Read `INDEX.md`, then `python3 mind-pod.py find <term>` or `pack <context>`, run from that folder.";
const POD_GIT = ["-c", "commit.gpgsign=false", "-c", "user.name=scribe", "-c", "user.email=scribe@localhost"];

const SWITCHES = ["digest", "comment_rule", "guard", "no_tests"];

export const expand = (p) => path.resolve(p.replace(/^~(?=$|\/)/, os.homedir()));

/** Runs the pod's index and validate on a copy, so the folder is not modified and a stale INDEX.md does not count. */
function podBroken(dir) {
	const bench = fs.mkdtempSync(path.join(os.tmpdir(), "pi-house-crew-"));
	try {
		for (const f of ["mind-pod.py", "templates", "entries", "contexts"]) {
			if (fs.existsSync(path.join(dir, f))) fs.cpSync(path.join(dir, f), path.join(bench, f), { recursive: true });
		}
		for (const cmd of ["index", "validate"]) execFileSync("python3", ["-I", "mind-pod.py", cmd], { cwd: bench, stdio: "ignore" });
		return false;
	} catch {
		return true;
	} finally {
		fs.rmSync(bench, { recursive: true, force: true });
	}
}

/** "new": can be created there. "existing": a mind-pod to use as it is. Anything else is the reason it cannot be used. */
export function podState(dir) {
	const stat = fs.statSync(dir, { throwIfNoEntry: false });
	if (!stat) {
		return fs.statSync(path.dirname(dir), { throwIfNoEntry: false })?.isDirectory() ? "new" : `no folder at ${path.dirname(dir)} to create it in`;
	}
	if (!stat.isDirectory()) return `${dir} is not a folder`;
	if (!fs.readdirSync(dir).length) return "new";
	let top;
	try {
		top = execFileSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
	} catch {}
	if (fs.existsSync(path.join(dir, "mind-pod.py")) && top && fs.realpathSync(top) === fs.realpathSync(dir)) {
		return podBroken(dir) ? `${dir} fails its own validate: run \`python3 mind-pod.py validate\` in it and fix what it reports` : "existing";
	}
	return `${dir} is not empty and is not a mind-pod: it needs \`mind-pod.py\` and its own git repo`;
}

export function validate(config) {
	const errors = [];
	const unknown = Object.keys(config).filter((k) => !["tiers", "knowledge_bases", "mind_pod", ...SWITCHES].includes(k));
	if (unknown.length) errors.push(`unknown keys: ${unknown.join(", ")}`);
	for (const tier of TIERS) {
		if (!/^[^/\s]+\/\S+$/.test(config.tiers?.[tier] ?? "")) errors.push(`tiers.${tier} must be "provider/model"`);
	}
	for (const s of SWITCHES) if (typeof config[s] !== "boolean") errors.push(`${s} must be true or false`);
	if (typeof config.mind_pod !== "string" || !/^($|~?\/)/.test(config.mind_pod)) errors.push('mind_pod must be an absolute path, or "" for none');
	else if (config.mind_pod) {
		const state = podState(expand(config.mind_pod));
		if (state !== "new" && state !== "existing") errors.push(`mind_pod: ${state}`);
	}
	if (!Array.isArray(config.knowledge_bases)) errors.push("knowledge_bases must be a list");
	else {
		const ids = config.knowledge_bases.map((kb) => kb.id);
		if (config.mind_pod && ids.includes("mind-pod")) errors.push('the knowledge base id "mind-pod" is taken by the mind-pod');
		if (new Set(ids).size !== ids.length) errors.push("knowledge base ids must be unique");
		for (const kb of config.knowledge_bases) {
			if (!/^[a-z0-9-]+$/.test(kb.id ?? "")) errors.push(`bad knowledge base id: ${kb.id}`);
			if (typeof kb.path !== "string" || !fs.statSync(expand(kb.path), { throwIfNoEntry: false })?.isDirectory()) errors.push(`${kb.id}: no folder at ${kb.path}`);
			if (!kb.howto) errors.push(`${kb.id}: howto is missing`);
		}
	}
	return errors;
}

const providers = (config) => [...new Set(Object.values(config.tiers).map((m) => m.split("/")[0]))];

const bases = (config) => [
	...(config.mind_pod ? [{ id: "mind-pod", path: config.mind_pod, howto: POD_HOWTO }] : []),
	...config.knowledge_bases,
];

export function summary(config) {
	const list = bases(config).map((kb) => `${kb.id} (${kb.path})`).join(", ");
	const on = (v) => (v ? "on" : "off");
	return [
		...TIERS.map((t) => `${t}: ${config.tiers[t]}`),
		"",
		list
			? `Knowledge bases: ${list}\n  Their content WILL BE SENT to: ${providers(config).join(", ")}, and to any other model you pick in a session.`
			: "Knowledge bases: none",
		config.mind_pod
			? `Mind-pod: ${config.mind_pod}\n  A scribe agent adds notes to it by itself. A shortened transcript of each working session WILL BE SENT to: ${config.tiers.strong}`
			: "Mind-pod: none",
		`Short decision-first replies: ${on(config.digest)}`,
		`Comment rule check: ${on(config.comment_rule)}`,
		`Ask before risky commands: ${on(config.guard)}`,
		`No tests unless asked: ${on(config.no_tests)}`,
	].join("\n");
}

function context(config, out) {
	const all = bases(config);
	return {
		...config,
		kb: all.length > 0,
		kb_list: all
			.map((k, i) => `${i + 1}. **${k.id}** → \`${expand(k.path)}\`. ${k.howto}`)
			.join("\n"),
		skills: path.join(out, "skills"),
	};
}

/** `{{#x}}` / `{{^x}}` blocks stand on their own lines; `{{x}}` is a value. */
function render(text, ctx, name) {
	const block = /^\{\{([#^])(\w+)\}\}\n((?:(?!^\{\{[#^]\w+\}\}\n)[\s\S])*?)^\{\{\/\2\}\}\n?/m;
	for (let m = block.exec(text); m; m = block.exec(text)) {
		if (!(m[2] in ctx)) throw new Error(`${name}: unknown flag ${m[2]}`);
		const keep = Boolean(ctx[m[2]]) === (m[1] === "#");
		text = text.slice(0, m.index) + (keep ? m[3] : "") + text.slice(m.index + m[0].length);
	}
	return text
		.replace(/\{\{(\w+)\}\}/g, (all, key) => {
			if (key === "main_only") return all;
			if (typeof ctx[key] !== "string" || !ctx[key]) throw new Error(`${name}: no value for ${all}`);
			return ctx[key];
		})
		.replace(/\n{3,}/g, "\n\n");
}

/** Writes the Pi package to `out`; paths inside it point at `finalDir`. */
export function build(config, out, finalDir = out) {
	const ctx = context(config, finalDir);
	const core = path.join(SOURCE, "core");
	const copy = (rel) => {
		const from = path.join(core, rel);
		if (!ctx.kb && NEEDS_KNOWLEDGE_BASE.includes(rel)) return;
		if (!ctx.mind_pod && NEEDS_MIND_POD.includes(rel)) return;
		if (fs.statSync(from).isDirectory()) {
			for (const f of fs.readdirSync(from)) copy(path.join(rel, f));
			return;
		}
		const to = path.join(out, rel);
		fs.mkdirSync(path.dirname(to), { recursive: true });
		if (rel.endsWith(".md")) fs.writeFileSync(to, render(fs.readFileSync(from, "utf8"), ctx, rel));
		else fs.copyFileSync(from, to);
	};
	for (const rel of ["rules.md", "digest.md", "scribe.md", "comment_rule.py", "agents", "skills", "prompts"]) copy(rel);
	fs.cpSync(path.join(SOURCE, "pi/extensions"), path.join(out, "extensions"), { recursive: true });
	const { tiers, digest, comment_rule, guard, mind_pod } = config;
	fs.writeFileSync(path.join(out, "kit.json"), JSON.stringify({ home: HOME, tiers, digest, comment_rule, guard, mind_pod }, null, 2));
	fs.writeFileSync(path.join(out, "package.json"), JSON.stringify({ name: "pi-house-crew", private: true, type: "module" }, null, 2));
}

const pi = (...args) => execFileSync("pi", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const BARE = "--no-session --no-extensions --no-skills --no-prompt-templates --no-context-files --no-mcp --no-tools".split(" ");

/** A signed-in provider can still refuse a model (no balance, no access), so each one answers a prompt. */
async function checkModels(config) {
	const results = await Promise.all(
		[...new Set(Object.values(config.tiers))].map(async (model) => {
			const ask = (flags) => {
				const call = promisify(execFile)("pi", [...flags, "-p", "--model", model, "Reply with: ok"], { timeout: 60_000 });
				call.child.stdin.end();
				return call;
			};
			const cut = (e) => (e.stderr || e.message).trim().slice(0, 300);
			// An extension can register or redirect a provider, so a failure is asked again with extensions.
			// If an extension fails to load then, either error can be the cause, so both are reported.
			return ask(BARE)
				.catch((first) =>
					ask(BARE.filter((flag) => flag !== "--no-extensions")).catch((e) => {
						if (!/Failed to load extension/.test(e.stderr ?? "")) throw e;
						throw new Error(
							`${cut(e)}\nWithout extensions: ${cut(first)}\nIf the extension is pi-house-crew, run \`node kit.mjs uninstall\` first.`,
						);
					}),
				)
				.then(
					({ stdout }) => !stdout.trim() && `${model} gave no answer`,
					(e) => `${model} does not work: ${e.stderr === undefined ? e.message : cut(e)}`,
				);
		}),
	);
	return results.filter(Boolean);
}

function scaffold(dir) {
	const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });
	fs.cpSync(path.join(SOURCE, "core/mind-pod"), dir, { recursive: true });
	for (const sub of ["people", "projects", "orgs", "concepts", "preferences", "facts", "references"]) {
		fs.mkdirSync(path.join(dir, "entries", sub), { recursive: true });
	}
	fs.mkdirSync(path.join(dir, "contexts"));
	run("python3", "mind-pod.py", "index");
	run("git", "init", "-q");
	run("git", "add", "-A");
	run("git", ...POD_GIT, "commit", "-q", "-m", "scaffold the mind-pod");
}

export async function install(config) {
	const errors = validate(config);
	if (!errors.length) errors.push(...(await checkModels(config)));
	if (errors.length) throw new Error(`Nothing was installed:\n- ${errors.join("\n- ")}`);
	config = {
		...config,
		knowledge_bases: config.knowledge_bases.map((kb) => ({ ...kb, path: expand(kb.path) })),
		mind_pod: config.mind_pod && expand(config.mind_pod),
	};
	if (config.mind_pod && podState(config.mind_pod) === "new") scaffold(config.mind_pod);

	const target = path.join(HOME, "pi");
	const next = path.join(HOME, "pi.next");
	fs.mkdirSync(HOME, { recursive: true, mode: 0o700 });
	fs.rmSync(next, { recursive: true, force: true });
	build(config, next, target);
	fs.rmSync(target, { recursive: true, force: true });
	fs.renameSync(next, target);
	fs.writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
	pi("install", target);
	return target;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [command, file = CONFIG] = process.argv.slice(2);
	try {
		if (command === "install") {
			const config = JSON.parse(fs.readFileSync(file, "utf8"));
			const errors = validate(config);
			if (errors.length) throw new Error(`Nothing was installed:\n- ${errors.join("\n- ")}`);
			console.log(summary(config));
			console.log(`\nInstalled to ${await install(config)}`);
		} else if (command === "uninstall") {
			const target = path.join(HOME, "pi");
			pi("remove", target);
			fs.rmSync(target, { recursive: true, force: true });
			fs.rmSync(path.join(HOME, "scratch"), { recursive: true, force: true });
			console.log(
				`Removed ${target} and the scratchpad folders. Your answers, the session logs and the scribe's queue stay in ${HOME}. The mind-pod, if you have one, is not touched.`,
			);
		} else {
			console.log("Usage: kit.mjs install [config.json] | uninstall");
			process.exitCode = 1;
		}
	} catch (e) {
		console.error(e.stderr || e.message);
		process.exitCode = 1;
	}
}
