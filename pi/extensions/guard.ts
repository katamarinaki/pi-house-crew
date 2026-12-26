import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { kit } from "./lib/kit.ts";

const COMMANDS: [RegExp, string][] = [
	[/\bgit\b[^|;&\n]*\s(commit|push|stash|clean|restore)(?=[\s;|&)]|$)|\bgit\b[^|;&\n]*\sreset\b[^|;&\n]*--hard|\bgit\b[^|;&\n]*\scheckout\b[^|;&\n]*\s(--|\.)(?=[\s;|&)]|$)/, "changes git history or drops work"],
	[/\bgh\s+(pr|release|repo|issue)\s+(merge|create|close|delete|edit|comment|review)\b/, "writes to GitHub"],
	[/\brm\s+(-\w+\s+)*-\w*[rR]|\bfind\b[^|;&\n]*\s-delete\b/, "deletes folders"],
	[/\bsudo\b/, "runs as root"],
	[/\bcast\s+(send|publish|mktx|wallet)\b|--broadcast\b|--private-key\b|--mnemonic\b/, "signs or sends a transaction"],
	[/\b(brownie|ape|hardhat)\b[^|;&\n]*\srun\b/, "runs a script that can sign or send transactions"],
	[/\bkubectl\b[^|;&\n]*\s(apply|create|delete|patch|replace|scale|edit|exec|drain|set|cp|rollout\s+(restart|undo))\b/, "changes a cluster"],
	[/\bhelm\b[^|;&\n]*\s(install|upgrade|uninstall|delete|rollback)\b/, "changes a cluster"],
	[/\b(terraform|tofu)\b[^|;&\n]*\s(apply|destroy|import)\b/, "changes infrastructure"],
	[/\b(npm|yarn|pnpm)\s+publish\b/, "publishes a package"],
	[/\bpi\s+auth\s+print-|\bgh\s+auth\s+token\b|\bprintenv\b|((^|\n|;|&&|\|\|)\s*|[&|]\s+|\$\(\s*)env[ \t]*(?=$|[\n;|&>)])/, "prints credentials or the environment"],
];
export const SECRETS =
	/\.ssh\/(?!config\b|known_hosts\b)|\.gnupg\b|\.aws\/credentials|\.netrc\b|\.foundry\/keystores|\/keystore\/|\.pi\/agent\/auth\.json|\.pem\b|(^|[\s/'"=])\.env(?!\.(example|sample|template))([.*?][\w.*?]*)?(?=$|[\s'";|&)])/;

export default function (pi: ExtensionAPI) {
	if (!kit.guard) return;
	pi.on("tool_call", async (event, ctx) => {
		const input = event.input as { command?: string; path?: string };
		const text = event.toolName === "bash" ? input.command : input.path?.replace(/^@/, "");
		if (!text) return;
		const reason =
			(event.toolName === "bash" && COMMANDS.find(([re]) => re.test(text))?.[1]) ||
			(SECRETS.test(text.toLowerCase()) && "touches a file that usually holds secrets");
		if (!reason) return;
		if (ctx.hasUI && (await ctx.ui.confirm(`Allow this? It ${reason}.`, text))) return;
		return {
			block: true,
			reason: ctx.hasUI
				? `The user declined this: it ${reason}. Do not retry it another way.`
				: `Not allowed in an agent: it ${reason}. Do not look for a way around it; say in your report that it is needed.`,
		};
	});
}
