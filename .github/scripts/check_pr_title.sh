#!/usr/bin/env bash
# Checks that a pull request title is a Conventional Commit: it becomes the commit on main.
# Usage: check_pr_title.sh <title>
set -euo pipefail

title="$1"
types="feat|fix|docs|refactor|perf|test|build|ci|style|revert|chore"
if ! [[ "$title" =~ ^($types)(\([a-z0-9-]+\))?!?:\ [^\ ].*[^.]$ ]]; then
  echo "::error::Use 'type(scope): subject' without a period at the end, e.g. 'fix: table column width'. Types: ${types//|/, }."
  exit 1
fi
if [ "${#title}" -gt 72 ]; then
  echo "::error::The title has ${#title} characters, the limit is 72."
  exit 1
fi
echo "The title is fine."
