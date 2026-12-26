import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { isChild, kit, ROOT } from "./lib/kit.ts";

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export default function (pi: ExtensionAPI) {
	const [shared, mainOnly = ""] = fs.readFileSync(path.join(ROOT, "rules.md"), "utf8").split("{{main_only}}");
	const digest = fs.readFileSync(path.join(ROOT, "digest.md"), "utf8");
	const digestOff = path.join(kit.home, "digest-off");
	const digestOn = () => kit.digest && !fs.existsSync(digestOff);
	// A folder's mtime ignores writes deeper inside it, so it is set by hand to mark the session as in use.
	const touch = (dir: string) => {
		fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
		fs.utimesSync(dir, new Date(), new Date());
	};

	pi.on("session_start", (_event, ctx) => {
		if (isChild) return;
		const all = path.join(kit.home, "scratch");
		const scratch = path.join(all, ctx.sessionManager.getSessionId());
		touch(scratch);
		process.env.PI_HOUSE_CREW_SCRATCH = scratch;
		for (const name of fs.readdirSync(all)) {
			const dir = path.join(all, name);
			try {
				if (fs.lstatSync(dir).mtimeMs < Date.now() - MAX_AGE_MS) fs.rmSync(dir, { recursive: true, force: true });
			} catch {}
		}
	});

	pi.on("before_agent_start", (event) => {
		if (process.env.PI_HOUSE_CREW_SCRIBE) return;
		const { sections } = event.systemPromptOptions;
		sections.house_rules = isChild ? shared : shared + mainOnly;
		if (!isChild) touch(process.env.PI_HOUSE_CREW_SCRATCH!);
		sections.scratchpad = `The scratchpad directory is ${process.env.PI_HOUSE_CREW_SCRATCH}. Put every temporary file there, never in the repo. Subagents share it.`;
		if (isChild || !digestOn() || event.messageType !== "user") return;
		return { message: { customType: "pi-house-crew-digest", content: digest, display: false } };
	});

	if (isChild || !kit.digest) return;
	pi.registerCommand("digest", {
		description: "Short decision-first replies: on, off, or no argument for the state",
		handler: async (args, ctx) => {
			const arg = args.trim();
			if (arg === "off") fs.writeFileSync(digestOff, "");
			if (arg === "on") fs.rmSync(digestOff, { force: true });
			ctx.ui.notify(`Digest mode: ${digestOn() ? "on" : "off"}.`, "info");
		},
	});
}
