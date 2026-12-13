#!/usr/bin/env bash
# Push this repository to a remote. Usage: ./push.sh https://github.com/<owner>/<repo>.git
set -euo pipefail
cd "$(dirname "$0")" || exit 1

REMOTE="${1:-}"
if [ -z "$REMOTE" ]; then
  if git remote get-url origin >/dev/null 2>&1; then
    REMOTE="$(git remote get-url origin)"
  else
    echo "用法: ./push.sh <远端仓库地址>" >&2
    exit 1
  fi
fi

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REMOTE"
else
  git remote add origin "$REMOTE"
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "推送 ${BRANCH} -> ${REMOTE}"
git push -u origin "${BRANCH}"
