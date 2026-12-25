// Process handling follows Pi's MIT-licensed subagent example (earendil-works/pi).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { StringEnum, type Usage } from "@earendil-works/pi-ai";
import { type ExtensionAPI, parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { isChild, kit, ROOT, type Tier, TIERS } from "./lib/kit.ts";

const MAX_TASKS = 8;
const MAX_CONCURRENT = 4;
const THINKING = ["low", "medium", "high", "xhigh"] as const;

interface Agent {
	name: string;
	description: string;
	tier: Tier;
	thinking: string;
	access: "read" | "write";
	prompt: string;
}

interface Task {
	agent: string;
	task: string;
	tier?: Tier;
	thinking?: string;
	cwd?: string;
}

interface Run {
	agent: string;
	model: string;
	output: string;
	error?: string;
	turns: number;
	activity: string;
	usage: Usage;
}

function loadAgents(): Map<string, Agent> {
	const dir = path.join(ROOT, "agents");
	return new Map(
		fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((file) => {
			const { frontmatter, body } = parseFrontmatter<Record<string, string>>(fs.readFileSync(path.join(dir, file), "utf8"));
			return [frontmatter.name, { ...frontmatter, prompt: body } as unknown as Agent];
		}),
	);
}

const emptyUsage = (): Usage => ({
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	totalTokens: 0,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
});

function addUsage(to: Usage, from: Usage) {
	for (const k of ["input", "output", "cacheRead", "cacheWrite", "totalTokens"] as const) to[k] += from[k] ?? 0;
	for (const k of ["input", "output", "cacheRead", "cacheWrite", "total"] as const) to.cost[k] += from.cost?.[k] ?? 0;
}

function runAgent(agent: Agent, task: Task, cwd: string, signal: AbortSignal | undefined, onChange: () => void, run: Run) {
	const args = [
		...["--mode", "json", "-p", "--model", run.model, "--thinking", task.thinking ?? agent.thinking],
		...["--session-dir", path.join(kit.home, "sessions"), "--name", agent.name],
		...["--append-system-prompt", agent.prompt],
		...(agent.access === "read" ? ["--exclude-tools", "edit,write"] : []),
		`Task: ${task.task}`,
	];
	return new Promise<void>((resolve) => {
		const dir = task.cwd ?? cwd;
		const proc = spawn(process.execPath, [process.argv[1], ...args], {
			cwd: dir,
			env: { ...process.env, PI_HOUSE_CREW_CHILD: "1" },
			stdio: ["ignore", "pipe", "pipe"],
		});
		let buffer = "";
		let stderr = "";
		let stopReason = "";

		const onLine = (line: string) => {
			if (!line.trim()) return;
			const event = JSON.parse(line);
			if (event.type === "tool_execution_start") {
				run.activity = `${event.toolName} ${JSON.stringify(event.args).slice(0, 80)}`;
				onChange();
			}
			if (event.type !== "message_end" || event.message.role !== "assistant") return;
			const { content, usage, errorMessage } = event.message;
			run.turns++;
			if (usage) addUsage(run.usage, usage);
			stopReason = event.message.stopReason;
			run.error = stopReason === "error" ? errorMessage || "model error" : undefined;
			run.output = content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
			onChange();
		};
		proc.stdout.setEncoding("utf8").on("data", (data: string) => {
			const lines = (buffer + data).split("\n");
			buffer = lines.pop() ?? "";
			lines.forEach(onLine);
		});
		proc.stderr.setEncoding("utf8").on("data", (data: string) => {
			stderr += data;
		});

		const kill = () => proc.kill("SIGTERM");
		if (signal?.aborted) kill();
		signal?.addEventListener("abort", kill, { once: true });
		proc.on("error", (e) => {
			run.error = fs.existsSync(dir) ? e.message : `no folder at ${dir}`;
			resolve();
		});
		proc.on("close", (code) => {
			signal?.removeEventListener("abort", kill);
			if (signal?.aborted) run.error = "aborted";
			else if (code !== 0) run.error ??= stderr.trim() || `exit code ${code}`;
			else if (stopReason === "length") run.error = "cut off at the model's output limit";
			else if (!run.output) run.error ??= "the agent returned nothing";
			run.activity = run.error ? "failed" : "done";
			onChange();
			resolve();
		});
	});
}

export default function (pi: ExtensionAPI) {
	if (isChild) return;
	const agents = loadAgents();

	pi.registerTool({
		name: "subagent",
		label: "Subagent",
		description: [
			"Run one or more agents, each in its own fresh context. An agent sees only its task text, so put the repo path, the scope and what is already known in it. Tasks in one call run in parallel. The call returns when all of them finish, with each agent's final message.",
			"Agents:",
			...[...agents.values()].map((a) => `- ${a.name}: ${a.description}`),
		].join("\n"),
		promptSnippet: "Delegate work to specialised agents with a fresh context",
		exposure: "model-only",
		parameters: Type.Object({
			tasks: Type.Array(
				Type.Object({
					agent: StringEnum([...agents.keys()] as [string, ...string[]]),
					task: Type.String({ description: "The whole brief for the agent" }),
					tier: Type.Optional(StringEnum(TIERS, { description: "Model tier. Leave out unless a skill names one." })),
					thinking: Type.Optional(StringEnum(THINKING, { description: "Leave out unless a skill names one." })),
					cwd: Type.Optional(Type.String({ description: "Absolute working directory. Default: the current one." })),
				}),
				{ minItems: 1, maxItems: MAX_TASKS },
			),
		}),
		async execute(_id, { tasks }, signal, onUpdate, ctx) {
			const runs: Run[] = tasks.map((t) => ({
				agent: t.agent,
				model: kit.tiers[t.tier ?? agents.get(t.agent)!.tier],
				output: "",
				turns: 0,
				activity: "waiting",
				usage: emptyUsage(),
			}));
			const show = () =>
				onUpdate?.({
					content: [
						{ type: "text", text: runs.map((r) => `${r.agent} (${r.model}), turn ${r.turns}: ${r.activity}`).join("\n") },
					],
					details: { runs },
				});
			let next = 0;
			const worker = async () => {
				while (next < tasks.length) {
					const i = next++;
					await runAgent(agents.get(tasks[i].agent)!, tasks[i], ctx.cwd, signal, show, runs[i]);
				}
			};
			show();
			await Promise.all(Array.from({ length: MAX_CONCURRENT }, worker));

			const usage = emptyUsage();
			for (const r of runs) addUsage(usage, r.usage);
			const text = runs
				.map((r, i) => {
					const body = r.error ? `FAILED: ${r.error}${r.output ? `\nLast output:\n${r.output}` : ""}` : r.output;
					return runs.length === 1 ? body : `<agent index="${i + 1}" name="${r.agent}">\n${body}\n</agent>`;
				})
				.join("\n\n");
			return { content: [{ type: "text", text }], details: { runs }, usage, isError: runs.every((r) => r.error) };
		},
	});
}
