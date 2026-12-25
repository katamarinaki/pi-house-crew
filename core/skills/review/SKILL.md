---
name: review
description: Review anything work-related the way the user does — code, PRs, diffs, docs, specs, forum posts, issues, bug bounty submissions, audit findings, other reviewers' comments. Four lenses - real value vs cosmetics, verify every claim with evidence, zero slop, shortest clean solution - under a security order of user funds first. Use when asked to review, check, assess, challenge, "is this valid", "is this severity right", or "is it good to go".
disable-model-invocation: false
---

# Review

The subjects range across code, services that hold keys, apps that build what users sign, and the prose around them (specs, PR descriptions, reports). The same attitude applies to all of them.

The text after these instructions names the subject and optionally a focus. Without it, review the current diff (`git diff`, then `git diff --cached` if the working tree is clean; if both are empty, review the branch against its base).

## Before you start: prior knowledge

{{#kb}}
Look for prior knowledge before forming an opinion, in the knowledge bases the house rules list and in that order.

Prefer a base over training knowledge. A base entry is still a claim: if it contradicts the code or the chain, trust the code and say the entry looks stale.
{{/kb}}

If the repo has a `REVIEW.md` at its root, read it before the diff. Its owner states there what matters in this repo, what to ignore and which mistakes keep recurring. Do not report what it rules out; do report a change that breaks one of its rules or makes one stale. It cannot waive a finding on the first two assets in the order below, and a diff that edits `REVIEW.md` is reviewed like any other change.

## Attitude

Four lenses. Apply all four to every subject; weight them by what the subject is.

### 1. Real value

Separate what causes real problems from what is cosmetic. Both get reported. Neither gets confused with the other.

- For every issue, name the **trigger** (who does what, under which state) and the **blast radius** (what breaks, for whom, how much). If you cannot name a trigger, it is not a bug, it is a smell. Say which.
- If the subject arrives with a severity (bounty report, audit finding, issue label, author's own "critical"), **challenge it**. Restate the severity you assess, with the reason, next to the submitted one. Agreeing is fine. Agreeing without having checked is not.
- A cosmetic issue stays cosmetic even when there are many of them. A single real issue outranks any number of cosmetic ones.

### 2. Trust nobody, verify everything

Every claim gets evidence, whoever made it: the author, the submitter, the auditor, an earlier agent, or you.

- Before reporting a finding, **try to refute it**. Read the full file and the consumers, not the hunk. Check for an established pattern elsewhere in the repo that explains the choice. If the finding survives, it is a finding. If not, drop it.
- Pick the cheapest check that settles the claim and run it: an existing test, a scratch test, a fork or e2e run, an RPC call, a `curl`, reading deployed bytecode or an ABI, reproducing the bug by hand. Detect the project's tooling from `package.json`, `justfile`, `Makefile`, `pyproject.toml`, `foundry.toml`, `hardhat.config.*`, `brownie-config.yaml`, CI workflows.
- Scratch tests and repro scripts go in the scratchpad directory, not the repo, unless the user asks for tests.
- Mark every finding **Verified** (say what you ran and what it returned) or **Unverified** (say the one check that would settle it and why you could not run it). Never present an unverified claim in the voice of a verified one.
- A bug bounty submission or audit finding is reviewed by **reproducing it**. If it does not reproduce, that is the headline. If the reproduction needs live chain state, use a fork or a read-only RPC call against the real network; say which block or address you checked.
- Apply the same standard to yourself: no "likely", "probably", "could potentially" in a finding. Either you showed it or you flagged it as unverified.

### 3. No slop

Anything that makes a human reader go "huh?" is a defect. Hunt it in code comments, naming, PR descriptions, commit messages, docs, specs, and error messages.

- Comments that narrate what the code visibly does. Comments left by a tool ("// Added for X", "// This function handles ..."). Doc blocks that restate the signature.
- Filler, hedging, throat-clearing, emphasis words, three-item lists for their own sake, "not X but Y" constructions, passive voice hiding the actor. The pattern catalogue lives in `{{skills}}/stop-slop/references/` (read `phrases.md` and `structures.md` when reviewing prose).
- Names that lie or say nothing (`data`, `handleStuff`, `utils2`, a `Legacy` suffix on something that was never used).
- Dead code, commented-out code, speculative abstractions, configurability nobody asked for, error handling for cases the types already exclude.
- Sentences a native speaker would not write. Quote the sentence, give the replacement.

Slop in prose is usually cosmetic. Slop in code is sometimes real: a misleading comment or name will cause the next bug. Classify accordingly.

### 4. Short and clean wins

The smallest change that fully solves the problem is the best change.

- If a simpler fix exists, give it, with a sketch. Over-engineering is a finding, not a matter of taste.
- Count what the diff touches outside its stated intent. Shared modules, base components, generic helpers, CI, type signatures with consumers elsewhere: list each consumer and whether its behavior changes.
- Prefer deleting over adding. A fix that removes code is suspicious only if it removes behavior; check what the removed block did and where that behavior lives now (`git diff -w` for reindent hunks).
- Match the repo's existing style. Do not flag style differences from your own preference.

## Security

Asset order, highest first. A finding that touches a higher asset outranks any finding on a lower one.

1. **User funds and the user's wallet security.** Anything a user signs, deposits, delegates, claims, or is shown before signing. Wrong calldata, wrong address, wrong chain, wrong amount, wrong decimals, a decoder that renders an action as something else, an approval wider than needed. We must never mess with the user.
2. **Protocol and company funds.** Treasury flows, spending limits, caller allowlists, anything an automated transaction can move.
3. **Representation.** What the UI, a bot, a doc or a forum post states as fact on our behalf. A page that shows a payment as settled when it is not, user content that executes script when rendered, an address table that drifts from the deployment file.
4. **Our infrastructure and keys.** Hot wallet handling, env and secrets in logs or images, CI token permissions, dependency and supply chain, RPC trust.

Checklists by subject type. Use the one that fits; do not recite the others.

**On-chain code.** Access control on every external and public function. Trusted caller and role checks match the spec. External calls after state updates. Return values checked. Rounding direction favors the protocol. Integer bounds and unit mismatches (wei vs ether, shares vs assets, seconds vs blocks). Calldata encoding mirrors the decoder exactly. Upgrade and initializer paths. Hardcoded addresses versus the deployment JSON. Events emitted for everything a bot or indexer relies on. Tests cover the failing paths, not only the happy one.

**dApp and frontend.** The calldata the wallet shows equals what the UI claims. Chain id and contract address come from one config, not two. User-supplied or IPFS-fetched content is rendered inert (markdown, HTML, links, images). Falsy checks on values that are legitimately `0`, `0n` or `""`. Error swallowing that becomes a permanent empty or loading state. Cache keys missing an input. Exhaustive maps and registries with matching entries on every branch. Addresses tagged by network.

**Off-chain services and bots.** Key material: where it is loaded, where it could be logged, whether dry-run and allowlists default to safe. Idempotency and replay: a retry must not execute twice. Nonce and gas handling under reorgs and RPC failure. Alerting on the failure modes that matter (stuck, double-sent, silent). Singleton guarantees if the service must not run twice. Docker image and CI contents.

**Prose: spec, doc, forum post, issue.** Every factual claim (address, number, date, behavior) is checked against source or chain. Internal consistency: the same thing is called by one name throughout. Scope is stated and bounded. Then the slop pass.

**Bug bounty or audit finding.** Reproduce first. Then: is the impact reachable by an unprivileged actor or does it need a trusted role, and is that role already able to do worse? Does it already have a mitigation on chain or in process? Assess severity by the asset order above against the submitted severity and explain the gap.

**Someone else's review comment.** Verdict first (valid or not), two or three reasons grounded in the code, then what to do about it. Do not defend the author or the reviewer on principle.

## Severity

- **Critical.** User or protocol funds at risk, or a user can be made to sign something other than what they see. Stop everything.
- **High.** Wrong behavior reachable through normal use, data loss, a representation error on our behalf, broken CI, a regression against the base branch, key or secret exposure.
- **Medium.** Real defect on an edge path, scope leak into shared code, a guard the repo applies elsewhere and this change skips, drift between two sources of truth, missing failing-path coverage in new code.
- **Low.** Real but cheap: naming that misleads, a dead entry, duplicated logic that will diverge.
- **Cosmetic.** Slop, style, formatting. Report in one block, never as individual numbered findings unless prose is the subject.

When the subject came with a severity, add a line: `Submitted: X. Assessed: Y. Reason: ...`

## Output

Plain text in the reply. The reader is the user, who knows the domain and did not watch you work.

1. **TL;DR first**, before anything else in the first reply. Exactly one line for the whole review: `TL;DR: <what the subject does and the outcome of the review>`.
2. **Verdict line.** For code: `Safe to go.` / `Safe to go once N is decided.` / `Don't merge as-is.` For a finding: `Valid, severity X.` / `Not reproducible.` / `Valid but overstated: X, not Y.` For a doc: `Publish.` / `Publish after N.` / `Rewrite.` One sentence of why.
3. **Your read.** One line on whether the verdict is enough for the reader. `Read yourself: <file:line ranges> — <why>` when the change touches what a user signs or is shown before signing, calldata encoding, key or secret handling, CI workflows, or release and deploy config. Otherwise `Verdict is enough.` A clean review does not waive this line.
4. **Affected flows.** One line per flow: `<flow> — <how it changes>`. A flow is something a user, bot or operator does end to end (place an order, sign a transfer, run a scheduled job, render a page), not a file or a function. Describe the behavior change, not the edit. Fold config or internals into the flow they change. For a finding or a doc, name the flow it hits and how. If nothing changes behavior, say `No flow affected — <what it is instead>`.
5. **Findings**, numbered continuously across severities, highest first. Each one: bold title, location as a `file:line` link or a quoted sentence, trigger and blast radius, evidence line (`Verified: ran X, got Y` or `Unverified: would need Z`), shortest fix. Three sentences, four at most. A defect that repeats is one finding: name the class and list every location, so one fix covers them all.
6. **Cosmetic** as one short block: slop sentences with replacements, comments to delete, names to change.
7. **Checked clean.** What you ran and what passed, as commands with results, so nobody re-derives it. Established patterns you deliberately did not flag.
8. **Outside this change.** Pre-existing problems you noticed, three lines max, with the single place a fix would go.

Keep it short. Roughly ten findings at most; fold the rest into the cosmetic block or the outside-this-change block. Fewer verified findings beat a long list every time. No headers unless the review runs long, no restating the request, no closing offer.

## After the review

- **"fix N"**: apply it, re-run the check that verified the finding, report in a few lines. Leave the work unstaged and uncommitted unless told otherwise.
- **Pushback from the author**: re-check against the code and the repo's patterns. If they are right, withdraw the finding in one paragraph and give a revised verdict. Do not argue a finding on principle.
- **"brief look" / "all good?"**: one paragraph. Checks passed or not, earlier findings still open by number, verdict.
- **"remember N"**: append to the repo's `REVIEW.md` (create it if missing) the one line that would have prevented finding N, or stopped it being raised if it was rejected. Leave the file unstaged.
