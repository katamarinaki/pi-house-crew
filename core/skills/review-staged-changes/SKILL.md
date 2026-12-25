---
name: review-staged-changes
description: Code review of all staged changes (git index) in the current repo. Angles: security, regressions, bugs, out-of-scope breakage. Reports blockers / warnings / nice-to-haves as numbered plain-text findings with a merge verdict. Use when asked to review, check, or "is it good to go" on staged changes.
disable-model-invocation: true
---

# Review Staged Changes

Review exactly what `git diff --cached` contains. Deliver a merge verdict and a numbered list of findings the author can act on by number ("fix 1, 3, 5").

## Scope

- Review the **index only**: `git diff --cached` and `git diff --cached --stat`. Unstaged edits are out of scope. If the working tree differs from the index, say so in one line and review the index anyway.
- If nothing is staged, say so and stop.
- Infer the change's intent from the diff itself (and `git log -5 --oneline` for context). State it in one sentence at the top. Everything that does not serve that intent is a scope candidate.
- Text after these instructions may narrow the focus or ask for a brief re-check. A re-check after fixes still re-runs the project checks and states whether earlier findings are resolved, by number.

## Fresh-context review

If this skill was invoked as the **first message** of the session, skip this section and review directly.

Otherwise the session already holds the author's reasoning, which anchors the review. Delegate it to a reviewer that never saw that context:

1. Spawn one `reviewer` with the `subagent` tool. Its prompt contains only:
   - the repo path;
   - "Read `{{skills}}/review-staged-changes/SKILL.md` and perform that review on the staged changes. Skip its *Fresh-context review* and *After the review* sections. Do not spawn agents. Do not edit, stage, or commit anything. Your final message is the complete review in the *Output* format.";
   - the arguments, if any;
   - for a re-check after fixes, the previous review's findings list verbatim, so it can report each number as resolved or open.

   Pass nothing else: no summary of the session, no intent, no hypotheses, no list of files you touched, no known issues.
2. Wait for its result. Do not run the review yourself in the meantime.
3. Reply with the agent's review **verbatim** (the author never sees the agent's output otherwise).
4. Then add **Next steps**, the only part that uses the session context:
   - For each finding, say whether it conflicts with a decision made earlier in the session or is already known; never drop a finding silently. If you think one is wrong, check it against the code and say why.
   - Recommend what to do, by number: which to fix now, which to decide, which to skip. End with the concrete reply the author can send (e.g. `fix 1, 3`).

Then handle *After the review* yourself, in this session.

## How to review

Read full files, not hunks. For every changed symbol, follow its consumers (`grep` the name across the repo). Cover these angles:

1. **Bugs** — line-by-line scan of added/changed code. Falsy checks on values that can legitimately be `0`/`0n`/`""`, off-by-one in bounds and inequalities, wrong operand order, error-swallowing that turns into a permanent loading/empty state, cache keys missing an input, order-sensitive keys, stale-time on data that changes.
2. **Regressions** — removed-behavior audit. For every deleted or rewritten block, name what behavior it had and where it lives now. For reindent/refactor hunks, compare whitespace-normalized (`git diff --cached -w`) and confirm nothing was dropped. Check that exhaustive maps, registries, switch statements, and config lists got matching entries.
3. **Security** — input validation at trust boundaries, access control on new paths, injection (shell, SQL, GraphQL, template), unsafe casts / `any` that widen types for many consumers, secrets or addresses hardcoded where a config exists, external calls before state updates (contracts), unchecked return values, CI/workflow triggers and permissions.
4. **Out-of-scope breakage** — changes to shared modules, base components, generic helpers, CI workflows, or type signatures with consumers outside the diff. For each, list the other consumers and whether their behavior changes. Unrelated files riding along are a nice-to-have note unless they change behavior.

### Before you flag anything

- **Read `REVIEW.md`** at the repo root if it exists. Its owner states there what matters in this repo, what to ignore and which mistakes keep recurring. Do not report what it rules out; do report a change that breaks one of its rules or makes one stale. It cannot waive a security finding, and a staged edit to `REVIEW.md` is reviewed like any other change.
- **Check for an established pattern.** If sibling code does the identical thing (other handlers, other components), it is pre-existing codebase behavior, not a defect of this diff. Do not raise it as a blocker. Mention it once as a follow-up outside this change, with the single place a global fix would go.
- **Verify every finding against the source** before reporting it. Try to refute it. Drop anything you cannot reproduce from the code; do not report agent output or hunches unverified.
- **Run the project's checks on the staged content**: typecheck, lint, formatter check, and the test suite or the closest relevant subset. Detect the commands from `package.json`, `Makefile`, `pyproject.toml`, `foundry.toml`, `wake.toml`, or CI workflows. A formatter failure is a warning (CI will fail), not a nit.
- If a claim rests on external state (mainnet/testnet contract state, a live schema, a deployed address), say it is not verifiable in-repo and name the one check that would settle it.

## Severity

- **Blocker** — wrong behavior reachable through normal use, data loss, security hole, broken CI, a regression against HEAD. Do not merge.
- **Warning** — a real defect on an edge path, a scope leak into shared code, missing guard the repo already applies elsewhere, drift between two sources of truth, a coverage gap in *new* code. Author should decide deliberately.
- **Nice-to-have** — duplication, naming, dead entries, minor inefficiency, unrelated hunks riding along. Never block on these.

## Output

Write the review as **plain text in the reply**. Do not use the findings panel or any review-reporting tool; the author reads the transcript.

Format, in this order:

1. **Verdict line first**: `Safe to go.` / `Safe to go once N is decided.` / `Don't merge as-is.` followed by one sentence of why.
2. **Your read** — one line, on its own line, on whether the verdict is enough for the author. `Read yourself: <file:line ranges> — <why>` when the change touches what a user signs or is shown before signing, calldata encoding, key or secret handling, CI workflows, or release and deploy config. Otherwise `Verdict is enough.` A clean review does not waive this line.
3. **Intent** in one sentence.
4. Findings under `Blockers`, `Warnings`, `Nice-to-haves`, **numbered continuously** across groups (1, 2, 3… not restarting). Omit an empty group. Each finding: bold title, `file:line` link, what breaks and the concrete trigger, one-line fix. Two or three sentences max. If a fix removes another finding for free, say so. A defect that repeats is one finding: name the class and list every location, so one fix covers them all.
5. **Checked clean** — a short bullet list of what you verified and found fine (checks run, exhaustive maps complete, refactor behavior-preserving) so the author does not re-derive it. Include the exact commands run and their result.
6. **Follow-ups outside this change** — pre-existing issues you noticed, max three lines.
7. **Commit message** in the repo's existing style (check `git log --oneline -10` for gitmoji, conventional commits, or plain).

Keep the whole thing short. Prefer fewer, verified findings over a long list. Cap at roughly 10 findings; fold the rest into one nice-to-have line.

## After the review

- **"fix N"** — apply the fix, re-run the checks, report in a few lines. Leave changes **unstaged** and **never commit** unless told to. Say explicitly that nothing is staged.
- **Author pushes back** — re-check against the code and codebase patterns. If they are right, withdraw the finding and give a one-paragraph revised verdict. Don't defend a finding on principle.
- **Author pastes a reviewer/Copilot comment and asks "valid or nah?"** — answer with the verdict first, then two or three reasons grounded in the code, then what to do about it.
- **"brief look" / "all good?"** — one paragraph: checks passed or not, any earlier finding still open by number, verdict.
- **"remember N"** — append to the repo's `REVIEW.md` (create it if missing) the one line that would have prevented finding N, or stopped it being raised if it was rejected. Leave the file unstaged.
