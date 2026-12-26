// Loaded only into the scribe's own Pi process, by scribe-runner.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SECRETS } from "../guard.ts";
import { redact } from "./secrets.mjs";

const SECRET_PATH = /(^|\/)(\.git|\.env[^/]*|id_(rsa|dsa|ecdsa|ed25519)[^/]*|[^/]*\.(pem|key|p12|pfx|jks|keystore))(\/|$|[:-]\d+[:-])/;
const secret = (p: string) => {
	const l = p.toLowerCase();
	return SECRET_PATH.test(l) || SECRETS.test(l);
};

function real(p: string): string {
	try {
		return fs.realpathSync(p);
	} catch {
		const parent = path.dirname(p);
		if (parent === p) return p;
		return path.join(real(parent), path.basename(p));
	}
}
const inside = (p: string, root: string) => p === root || p.startsWith(root + path.sep);

export default function (pi: ExtensionAPI) {
	const fence = JSON.parse(process.env.PI_HOUSE_CREW_SCRIBE!);
	const clone = real(fence.clone);
	const readable = [clone, real(fence.transcript), ...(fence.repo ? [real(fence.repo)] : [])];

	pi.on("tool_call", (event) => {
		const input = event.input as { path?: string };
		const write = ["edit", "write"].includes(event.toolName);
		if (!write && !["read", "grep", "find", "ls"].includes(event.toolName)) return { block: true, reason: "The scribe has no such tool." };
		const given = (input.path ?? ".").replace(/^@/, "").replace(/^~(?=$|\/)/, os.homedir());
		if (/[^\x20-\x7e]/.test(given)) return { block: true, reason: "Only plain ASCII paths are allowed here." };
		const target = real(path.resolve(clone, given));
		const ok = write
			? inside(target, path.join(clone, "entries")) && target.endsWith(".md")
			: readable.some((root) => inside(target, root));
		if (!ok || secret(target)) {
			return { block: true, reason: write ? "The scribe may write only entries/**/*.md in the mind-pod." : "The scribe may read only the mind-pod, the transcript and the session's repo, and no secrets." };
		}
		input.path = target;
	});

	pi.on("tool_result", (event) => {
		try {
			const root = (event.input as { path: string }).path;
			const listing = ["grep", "find", "ls"].includes(event.toolName);
			return {
				content: event.content.map((c) => {
					if (c.type !== "text") throw new Error("not text");
					const lines = listing ? c.text.split("\n").filter((line) => !secret(`${root}/${line}`)) : [c.text];
					return { ...c, text: redact(lines.join("\n")) };
				}),
			};
		} catch {
			return { content: [{ type: "text" as const, text: "The result was withheld." }], isError: true };
		}
	});
}
