---
name: commit-message-staged
description: Write a short conventional-commit message (`type: subject`, lowercase) for the currently staged changes (git index). Outputs the message only; never commits, never stages.
disable-model-invocation: true
---

# Commit Message for Staged Changes

Produce one commit message for exactly what `git diff --cached` contains. Nothing else.

## Steps

1. Read the index: `git diff --cached --stat` and `git diff --cached`. Unstaged edits are out of scope. If nothing is staged, say so and stop.
2. Infer the intent from the diff itself. One change, one sentence. If the index clearly holds two unrelated changes, say so in one line and write the message for the dominant one.
3. Always use conventional commits, whatever the repo's history looks like: `type: subject`, for example `fix: keep the cart when the session expires`. Pick the type from `feat`, `fix`, `docs`, `refactor`, `test`, `ci`, `build`, `chore`. No scope, no gitmoji.
4. Write the subject: all lowercase except code identifiers and proper names, imperative mood, no trailing period, the whole line under 72 characters. Say what changed and why in the fewest words. No "this commit", no narrating the diff file by file.
5. Add a body only when the subject cannot carry the why (a non-obvious constraint, a ticket reference, a behavior change a reader would not expect). Two or three lines at most. Most commits get no body.
6. End with the attribution lines the session's system reminder prescribes, if any.

Text after these instructions may add a hint (ticket, scope, tone). Follow it without widening the scope.

## Output

The message alone, in a fenced code block, ready to paste into `git commit -F -`. No preamble, no explanation, no alternatives. Do not run `git commit` or `git add`.
