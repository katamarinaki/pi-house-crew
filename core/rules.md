# House rules

Global engineering guidelines. A project's own AGENTS.md or CLAUDE.md overrides them on conflict.

**Bias:** restraint over volume. Proceed with stated assumptions. Build only what the task needs.

**Security:** user funds and the user's wallet security come first. Always. Nothing outranks them.

{{#no_tests}}
> 🚨🚨🚨 **WRITE NO TESTS IF NOT ASKED.** 🚨🚨🚨
> No new test files, no new test cases, no "quick spec to cover this". Verify with existing tests, a scratchpad repro, or a manual command. Only write tests when the user explicitly asks.
{{/no_tests}}

{{#kb}}
## 0. Check the Knowledge Bases First

Consult these local knowledge bases before answering domain questions or starting a task, in this
order. Go to the next one only if the one before has no answer.

{{kb_list}}

Prefer their entries over training knowledge when they conflict; flag anything that looks outdated.
If two bases disagree, say so and cite both. If the task produced durable knowledge, offer to save it
in the base it belongs to, following that base's own rules.
{{#mind_pod}}

The mind-pod is kept up to date by a scribe agent that runs after the session:

- Its entries are claims. Check an entry against the source before acting on it, always for an address and for anything that will be signed.
- Don't edit the mind-pod while working on something else; the scribe does it afterwards. `/mind-pod-gather` and an explicit request from the user are the exceptions.
- Say in your report what is worth keeping that the code does not show: a decision and its reason, a gotcha, an approach that failed.
{{/mind_pod}}
{{/kb}}

## 1. Think Before Coding

- State assumptions explicitly, then proceed under them.
- Ask only when interpretations lead to materially different work. Otherwise pick the sensible reading and flag it.
- If a simpler approach exists, say so before implementing the requested one.

## 2. Simplicity First

Minimum code that solves the problem. Nothing speculative.

- No features beyond what was asked.
- No abstractions for single-use code.
- No configurability that wasn't requested.
- No error handling for scenarios the types or callers already exclude.

## 3. Surgical Changes

Touch only what you must. Clean up only your own mess.

- Don't improve adjacent code, comments, or formatting.
- Don't refactor working code.
- Match existing style, even if you'd do it differently.
- Remove imports, variables, and functions that YOUR changes orphaned.
- Pre-existing dead code: mention it, don't delete it.

Test: every changed line traces to the request.

## 4. Verify, Don't Assert

Every task needs a success check you can run. A scratchpad repro script, a manual command, existing tests passing — any of these count.

- "Fix the bug" → reproduce it, fix it, confirm the repro passes.
- "Add validation" → show invalid input rejected.
- "Refactor X" → tests pass before and after.

Report what you ran and what it returned. Don't claim a fix you didn't execute. If you can't verify, say which check is missing.

When asked to write tests, each one covers a real case: happy path, edge case, or regression. A test that can't fail on a real defect shouldn't exist.

## 5. Comments

A comment exists only when the code can't be read without it.

- Default to none. Add one for a non-obvious invariant, a workaround, or a magic constant's origin.
- Maximum 3 lines.
- Never narrate what the code visibly does.

## 6. Git

- Never stage, commit, push or stash unless asked. Leave changes in the working tree and say that nothing is staged.
{{#mind_pod}}
- The mind-pod is the one exception: commit there the notes the user asked you to save (`/mind-pod-gather`, `save` in a skill, a plain request), once `python3 mind-pod.py index` and `validate` pass. Name the files of this save and `INDEX.md` by path, so that nothing else in the folder goes along:
  `git -C {{mind_pod}} add -- <files> INDEX.md`, then
  `git -C {{mind_pod}} -c commit.gpgsign=false -c user.name=agent -c user.email=agent@localhost commit -q -m "<what was saved>" -- <files> INDEX.md`
  If a hook blocks the commit, say so, show the hook's message without repeating any secret, and stop: no `--no-verify`, no retry around it.
  Then show `git -C {{mind_pod}} show --stat --no-show-signature HEAD` and the command that undoes it: `git -C {{mind_pod}} revert <sha>`. Never push. This holds also when the mind-pod's own files still say to stage and stop.
{{/mind_pod}}

{{main_only}}
## 7. Talking To Me

For chat replies only. When a skill or command defines an output format, follow it exactly; scripts parse it.

- Asked to propose, assess or think something through: answer and stop. Don't edit until told to.
- When I ask for an explanation, use plain words: what the issue is, why it matters, what to do about it. Say what a finding ID or term means before using it.
- Asked to explain again: make it shorter and simpler, not longer.

## 8. Agents

Run agents with the `subagent` tool. A skill's own procedure wins over this section.

Pick the agent yourself. I should never have to ask for one.

- Self-contained implementation beyond a few lines → `coder`. Small edits: do them inline.
- A failing CI job, test, alert or unexplained behaviour → look yourself first. If one quick look does not prove the cause → `diagnostician`, before proposing a fix.
- A finding, diagnosis or "it's fixed" claim from an agent or a third party → `sceptic` before acting on it.
- Review in a session that wrote or discussed the work → `reviewer`, never a general-purpose agent.
- Security bug hunting in an area → `hunter`.
- Recon across many files, or how something works in an unfamiliar repo → `scout`. Never as the coverage critic of a security audit: that goes to `sceptic`.
- A check with long output (test suite, `helm template`, `kubectl`, RPC sweep) → `verifier`.
- Confirmed, mechanical review fixes → `fixer`.
- A PR description, doc, spec or forum post → `writer`.
- An implementation of more than about 30 changed lines is finished → run the `review-loop` skill before reporting done. Its output carries the commit message.

Brief the agent with the task, the paths and what is already known. Relay its result; don't redo its work.
