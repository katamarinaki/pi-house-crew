# pi-house-crew

A set of coding agents, skills and house rules that runs on [Pi](https://pi.dev) with any model provider.

## Set up

1. Install Pi: `npm install -g @earendil-works/pi-coding-agent` (needs Node 22.19 or newer, plus `git` and `python3`).
2. Sign in to a provider: run `pi`, type `/login`, quit.
3. Clone the knowledge bases you want the agents to use, if you have any.
4. Run `./onboard.sh`. If a Pi extension provides your models, run `./onboard.sh -e <that extension>` so the quiz can list them.

A model asks you about the provider, the models, the knowledge bases and a few habits, then shows a summary. Nothing is installed until you accept it and every chosen model has answered a test prompt. Run it again to change an answer.

The quiz model sees your answers and folder paths. It cannot read files or run commands. Never type an API key into it.

## What you get

| In Pi | What it does |
| --- | --- |
| `subagent` tool | Runs `reviewer`, `sceptic`, `fixer`, `coder`, `diagnostician`, `hunter`, `scout`, `verifier`, `writer`, each in a fresh context |
| `/skill:review-loop` | Reviews uncommitted work, challenges the findings, fixes what holds, reviews again |
| `/skill:review`, `/skill:address-review`, … | The single steps, plus security audit and writing skills |
| `/digest on`, `/digest off` | Short decision-first replies. Only there if you chose them in the quiz |
| Comment check | Tells the agent when it adds long or needless comments, in edits and in shell commands |
| Guard | Asks before commands that push, delete, deploy, sign or read secrets. Inside a subagent it refuses |

`cve-check` and `mind-pod-gather` are installed only with the mind-pod knowledge base.

## Limits

- **The guard is not a sandbox.** It knows a short list of commands and matches their text, so any other command, or an unusual spelling of a listed one, gets through. Pi asks for no approval itself. Keep wallet keys off the machine, or run Pi in a container.
- **Read-only agents still have a shell.** They have no edit tool, but only their instructions stop them from writing through `bash`.
- The comment check covers the git repo Pi was started in.
- Quality depends on the models. After choosing new ones, try `/skill:review-loop` on a change whose bugs you already know.

## Layout

- `core/`: the content, with no harness or model names in it. Lines like `{{#kb}}` are filled in at install.
- `pi/`: what connects it to Pi. Another harness needs its own folder like this one.
- `kit.mjs`: builds and installs. `node kit.mjs install [config.json]` skips the quiz; `node kit.mjs uninstall` removes the kit.
- `~/.pi-house-crew/`: your answers, the installed copy, the sessions' scratchpad folders (deleted after 30 days without use) and the subagents' session logs.

Edit `core/`, not the installed copy, then run `node kit.mjs install`.

## Credits

Three skills come from other projects, all under the MIT licence. Each folder holds its licence.

- `security-audit`: [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill)
- `stop-slop`: [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop)
- `untangle-codebase`: [caldoai/skills](https://github.com/caldoai/skills)
