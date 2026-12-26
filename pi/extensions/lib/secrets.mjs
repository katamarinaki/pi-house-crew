const VALUE = /^(?=.*[a-z])(?=.*\d)/i;

const PATTERNS = [
	["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
	// A 64-hex string is a key unless the 40 characters before it name it a hash and name no key.
	["64-hex key", /(?<![0-9a-fA-F])(?:0x)?[0-9a-fA-F]{64}(?![0-9a-fA-F])/g, (_m, before) =>
		/\b(tx|txn|transaction|hash|block|commit|sha\d*|digest|root|topic)\b/i.test(before.slice(-40)) &&
		!/key|secret|priv|seed/i.test(before.slice(-40))],
	["seed phrase", /(?:(?<![a-z])seed(?:[ _-]?phrase|[ _-]?words)?|mnemonics?|(?:recovery|secret)[ _-]?phrase)(?:[_-]?\d+)?(?![a-z])\W+(?:\w+\W+){0,3}?(?:[a-z]{3,8}\s+){11,23}[a-z]{3,8}\b/gi],
	["token", /\b(?:sk-[\w-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{20,}|glpat-[\w-]{20,}|xox[abprs]-[\w-]{10,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|gsk_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})/g],
	["bearer token", /\bBearer\s+[\w.~+/-]{20,}/g],
	["credential in a URL", /:\/\/[^\s/:@]+:[^\s/@]+@/g],
	// A long path segment of an RPC host; an all-lowercase one with two or more hyphens is a page name, unless it is a UUID.
	["endpoint key", /\b(?:https?|wss?):\/\/(?:[\w-]+\.)*(?:[\w-]*rpc[\w-]*|infura|alchemy(?:api)?|quiknode|ankr)\.[\w.-]+(?::\d+)?\/(?:[^\s"'<>/?#]+\/)*?(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?!0x|[a-z0-9]+(?:-[a-z0-9]+){2,}(?![\w-]))(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{20,})(?![\w-])/g],
	["credential", /\b[\w-]*(?:key|token|secret|passw(?:or)?d|pwd|credential)[\w-]*["']?\s*[=:]\s*["']?([\w+/.=-]{12,})/gi, (m) => !VALUE.test(m[1])],
];

function scan(text, onHit) {
	for (const [name, re, harmless] of PATTERNS) {
		text = text.replace(re, (...m) => {
			const offset = m.findLast((x) => typeof x === "number");
			if (harmless?.(m, text.slice(0, offset))) return m[0];
			return onHit(name);
		});
	}
	return text;
}

export const redact = (text) => scan(text, (name) => `[redacted: ${name}]`);

export function findSecret(text) {
	let found;
	scan(text, (name) => (found ??= name));
	return found;
}
