---
description: Gather knowledge about a local project, protocol or domain into the mind-pod knowledge base — grounded by the user, verified against source, pinned to a commit, gaps left as TODO questions. Use when asked to add, capture, document or refresh knowledge about a repo, protocol or topic in mind-pod.
argument-hint: "[repo-path | url | topic]  (default: current directory)"
---

# mind-pod-gather

Target: `$ARGUMENTS` — if empty, the current working directory.

The procedure is `{{mind_pod}}/prompts/gather.md`. Read it and
`{{mind_pod}}/CLAUDE.md` first and follow them; where this file and the
procedure disagree, the procedure wins. Run `mind-pod.py` from `{{mind_pod}}`.

## Harness specifics

- Ask the grounding question (Step 1) and the question list (Step 5) as plain
  text and wait for the reply — they are open-ended, not menus.
- **Step 3, large target** (a repo with several capability areas, or a protocol
  with several contracts): one `scout` subagent per lens that applies
  (domain, architecture, operations, protocol), launched **in a single `subagent` call**.
  Give each the lens text from the procedure, the absolute target path or URLs,
  the user's grounding answer, and these rules: read-only, no installs/builds/
  tests/edits, do not ask the user anything, return findings as claims with
  `path:line` or URL, plus its "Questions for the user". You write the entries
  yourself from their reports — a subagent never writes into mind-pod.
- **Small target**: read inline; subagents cost more than they save.
- **URL target**: fetch the pages with `curl`; pin each claim to the URL and today's date.
- **Step 6 ends with a commit**, made as the Git section of the house rules says, also when the mind-pod's own files still say to stage and stop. Never push.
