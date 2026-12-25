#!/usr/bin/env bash
# Usage: onboard.sh [pi options, e.g. --model provider/model]
set -euo pipefail
dir=$(cd "$(dirname "$0")" && pwd)

for tool in git python3 node; do
  command -v "$tool" >/dev/null || { echo "Install $tool first, then run this again."; exit 1; }
done
command -v pi >/dev/null || {
  echo "Pi is not installed. Run: npm install -g @earendil-works/pi-coding-agent"
  echo "Then run this again."
  exit 1
}
if ! pi --list-models 2>/dev/null | awk 'NR > 1 && NF >= 6 { found = 1 } END { exit !found }'; then
  echo "Pi is not signed in to any model provider."
  echo "Run: pi    then type: /login    then quit and run this again."
  exit 1
fi

exec pi --no-approve --no-session --no-extensions --no-skills --no-prompt-templates --no-context-files --no-mcp \
  --no-builtin-tools --extension "$dir/pi/onboard/extension.ts" \
  --append-system-prompt "$dir/pi/onboard/prompt.md" "$@" "Start the onboarding."
