#!/bin/bash
# Vercel's "Ignored Build Step" (vercel.json ignoreCommand): exit 0 skips the
# build, exit 1 builds. Every build costs Build CPU minutes and stores one more
# deployment, so a push builds only when something the site uses changed since
# the last production deployment. When in doubt it builds.
[ "$VERCEL_ENV" = "production" ] || { echo "Not production: skipped (previews are off)."; exit 0; }
prev="$VERCEL_GIT_PREVIOUS_SHA"
[ -n "$prev" ] || { echo "No previous deployment: building."; exit 1; }
if ! git cat-file -e "$prev^{commit}" 2>/dev/null; then
  git fetch --quiet --depth=300 origin "$VERCEL_GIT_COMMIT_REF" 2>/dev/null
  git cat-file -e "$prev^{commit}" 2>/dev/null || { echo "Previous commit not in history: building."; exit 1; }
fi
# Not part of the site: docs, SQL migrations, local tools, CI, the root notes.
if git diff --quiet "$prev" HEAD -- . \
  ':(exclude)docs' ':(exclude)db' ':(exclude)tools' ':(exclude).github' \
  ':(exclude).claude' ':(exclude)scripts' ':(glob,exclude)*.md'; then
  echo "Only files the site doesn't use changed since $prev: skipped."
  exit 0
fi
echo "Site files changed: building."
exit 1
