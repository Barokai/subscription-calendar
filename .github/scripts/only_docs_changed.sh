#!/usr/bin/env bash
# Succeeds if nothing between two commits needs a check. The changelogs are part of the app.
# Usage: only_docs_changed.sh <base> <head> [more paths to ignore...]
# Any git error counts as "changed": better one run too many.
set -uo pipefail

base=$1 head=$2
shift 2
ignored=('*.md' LICENSE renovate.json "$@")

git diff --quiet "$base" "$head" -- . "${ignored[@]/#/:(exclude)}" &&
  git diff --quiet "$base" "$head" -- 'CHANGELOG*.md'
