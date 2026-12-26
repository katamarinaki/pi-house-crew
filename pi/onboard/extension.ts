import fs from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { expand, install, podState, summary, validate } from "../../kit.mjs";

const OTHER = "Something else (type it)";
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }], details: undefined });

export default function (pi: ExtensionAPI) {
	pi.registerTool({
		name: "ask",
		label: "Ask",
		description: "Ask the person one question and return the answer.",
		executionMode: "sequential",
		parameters: Type.Object({
			question: Type.String(),
			options: Type.Optional(Type.Array(Type.String(), { description: "Leave out for a free-text answer" })),
		}),
		async execute(_id, { question, options }, _signal, _onUpdate, ctx) {
			let answer = options?.length ? await ctx.ui.select(question, [...options, OTHER]) : OTHER;
			if (answer === OTHER) answer = await ctx.ui.input(question);
			return text(answer?.trim() ? `Answer: ${answer}` : "The person closed the question without answering.");
		},
	});

	pi.registerTool({
		name: "list_models",
		label: "List models",
		description: "Models of the providers this person is signed in to. Prices are USD per million tokens, input/output.",
		parameters: Type.Object({}),
		async execute(_id, _params, _signal, _onUpdate, ctx) {
			const models = ctx.modelRegistry.getAvailable();
			return text(
				models
					.map((m) => `${m.provider}/${m.id} | context ${m.contextWindow} | reasoning ${m.reasoning ? "yes" : "no"} | $${m.cost.input}/${m.cost.output}`)
					.join("\n"),
			);
		},
	});

	pi.registerTool({
		name: "check_path",
		label: "Check folder",
		description: "Whether a folder exists, and whether a mind-pod can be created in it or is already there. Never returns its content.",
		parameters: Type.Object({ path: Type.String() }),
		async execute(_id, params) {
			const dir = expand(params.path);
			const state = podState(dir);
			const pod =
				state === "new" ? "A mind-pod can be created there." : state === "existing" ? "It is a mind-pod that can be used as it is." : `Not usable for a mind-pod: ${state}.`;
			return text(`${fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory() ? `Exists: ${dir}.` : `No folder at ${dir}.`} ${pod}`);
		},
	});

	pi.registerTool({
		name: "finish",
		label: "Finish",
		description: "Show the summary to the person, then, if they accept, try each model once and install.",
		parameters: Type.Object({
			tiers: Type.Object({ deep: Type.String(), strong: Type.String(), standard: Type.String(), fast: Type.String() }),
			knowledge_bases: Type.Array(
				Type.Object({ id: Type.String(), path: Type.String(), howto: Type.String() }),
				{ description: "Only the ones the person allowed to be sent to the providers" },
			),
			mind_pod: Type.String({ description: 'Folder of the mind-pod, or "" for none' }),
			digest: Type.Boolean(),
			comment_rule: Type.Boolean(),
			guard: Type.Boolean(),
			no_tests: Type.Boolean(),
		}),
		async execute(_id, config, _signal, _onUpdate, ctx) {
			const errors = validate(config);
			if (errors.length) throw new Error(errors.join("\n"));
			if (!(await ctx.ui.confirm("Install pi-house-crew with these answers?", summary(config)))) {
				return text("The person declined. Nothing was installed.");
			}
			return text(`Installed to ${await install(config)}.`);
		},
	});
}
