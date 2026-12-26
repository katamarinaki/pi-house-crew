import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const TIERS = ["deep", "strong", "standard", "fast"] as const;
export type Tier = (typeof TIERS)[number];

export const kit: {
	home: string;
	tiers: Record<Tier, string>;
	digest: boolean;
	comment_rule: boolean;
	guard: boolean;
	mind_pod: string;
} = JSON.parse(fs.readFileSync(path.join(ROOT, "kit.json"), "utf8"));

export const isChild = process.env.PI_HOUSE_CREW_CHILD === "1";
