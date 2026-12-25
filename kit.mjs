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
const MANIFEST = JSON.parse(fs.readFileSync(path.join(SOURCE, "core/manifest.json"), "utf8"));

const SWITCHES = ["digest", "comment_rule", "guard", "no_tests"];

export const expand = (p) => path.resolve(p.replace(/^~(?=$|\/)/, os.homedir()));

export function detectKnowledgeBase(dir) {
	const hit = Object.entries(MANIFEST.knowledge_bases).find(([, kb]) =>
		kb.detect.every((f) => fs.existsSync(path.join(dir, f))),
	);
	return hit?.[0];
}

export function validate(config) {
	const errors = [];
	const unknown = Object.keys(config).filter((k) => !["tiers", "knowledge_bases", ...SWITCHES].includes(k));
	if (unknown.length) errors.push(`unknown keys: ${unknown.join(", ")}`);
	for (const tier of TIERS) {
		if (!/^[^/\s]+\/\S+$/.test(config.tiers?.[tier] ?? "")) errors.push(`tiers.${tier} must be "provider/model"`);
	}
	for (const s of SWITCHES) if (typeof config[s] !== "boolean") errors.push(`${s} must be true or false`);
	if (!Array.isArray(config.knowledge_bases)) errors.push("knowledge_bases must be a list");
	else {
		const ids = config.knowledge_bases.map((kb) => kb.id);
		if (new Set(ids).size !== ids.length) errors.push("knowledge base ids must be unique");
		for (const kb of config.knowledge_bases) {
			if (!/^[a-z0-9-]+$/.test(kb.id ?? "")) errors.push(`bad knowledge base id: ${kb.id}`);
			if (typeof kb.path !== "string" || !fs.existsSync(expand(kb.path))) errors.push(`${kb.id}: no folder at ${kb.path}`);
			if (!kb.howto && !MANIFEST.knowledge_bases[kb.id]) errors.push(`${kb.id}: howto is missing`);
		}
	}
	return errors;
}

const providers = (config) => [...new Set(Object.values(config.tiers).map((m) => m.split("/")[0]))];

export function summary(config) {
	const bases = config.knowledge_bases.map((kb) => `${kb.id} (${kb.path})`).join(", ");
	const on = (v) => (v ? "on" : "off");
	return [
		...TIERS.map((t) => `${t}: ${config.tiers[t]}`),
		"",
		bases
			? `Knowledge bases: ${bases}\n  Their content WILL BE SENT to: ${providers(config).join(", ")}, and to any other model you pick in a session.`
			: "Knowledge bases: none",
		`Short decision-first replies: ${on(config.digest)}`,
		`Comment rule check: ${on(config.comment_rule)}`,
		`Ask before risky commands: ${on(config.guard)}`,
		`No tests unless asked: ${on(config.no_tests)}`,
	].join("\n");
}

function context(config, out) {
	const base = (id) => {
		const kb = config.knowledge_bases.find((k) => k.id === id);
		return kb ? expand(kb.path) : "";
	};
	const kb = config.knowledge_bases.length > 0;
	return {
		...config,
		kb,
		kb_list: config.knowledge_bases
			.map((k, i) => `${i + 1}. **${k.id}** → \`${expand(k.path)}\`. ${k.howto ?? MANIFEST.knowledge_bases[k.id].howto}`)
			.join("\n"),
		mind_pod: base("mind-pod"),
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
	const wanted = (rel) => (MANIFEST.requires[rel] ?? []).every((flag) => ctx[flag]);
	const copy = (rel) => {
		const from = path.join(core, rel);
		if (!wanted(rel)) return;
		if (fs.statSync(from).isDirectory()) {
			for (const f of fs.readdirSync(from)) copy(path.join(rel, f));
			return;
		}
		const to = path.join(out, rel);
		fs.mkdirSync(path.dirname(to), { recursive: true });
		if (rel.endsWith(".md")) fs.writeFileSync(to, render(fs.readFileSync(from, "utf8"), ctx, rel));
		else fs.copyFileSync(from, to);
	};
	for (const rel of ["rules.md", "digest.md", "comment_rule.py", "agents", "skills", "prompts"]) copy(rel);
	fs.cpSync(path.join(SOURCE, "pi/extensions"), path.join(out, "extensions"), { recursive: true });
	const { tiers, digest, comment_rule, guard } = config;
	fs.writeFileSync(path.join(out, "kit.json"), JSON.stringify({ home: HOME, tiers, digest, comment_rule, guard }, null, 2));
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

export async function install(config) {
	const errors = validate(config);
	if (!errors.length) errors.push(...(await checkModels(config)));
	if (errors.length) throw new Error(`Nothing was installed:\n- ${errors.join("\n- ")}`);
	config = { ...config, knowledge_bases: config.knowledge_bases.map((kb) => ({ ...kb, path: expand(kb.path) })) };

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
			console.log(summary(config));
			console.log(`\nInstalled to ${await install(config)}`);
		} else if (command === "uninstall") {
			const target = path.join(HOME, "pi");
			pi("remove", target);
			fs.rmSync(target, { recursive: true, force: true });
			fs.rmSync(path.join(HOME, "scratch"), { recursive: true, force: true });
			console.log(`Removed ${target} and the scratchpad folders. Your answers and the subagents' session logs stay in ${HOME}.`);
		} else {
			console.log("Usage: kit.mjs install [config.json] | uninstall");
			process.exitCode = 1;
		}
	} catch (e) {
		console.error(e.stderr || e.message);
		process.exitCode = 1;
	}
}
