#!/usr/bin/env bash
# Deploy Hundo Radar to GitHub Pages.
# Prerequisite: run `gh auth login` once (opens your browser).
set -euo pipefail
export PATH="/opt/homebrew/bin:$PATH"

REPO_NAME="${1:-hundo-radar}"

# Make sure we're authenticated.
if ! gh auth status >/dev/null 2>&1; then
  echo "You're not logged in to GitHub yet."
  echo "Run this first:  gh auth login"
  echo "(choose GitHub.com → HTTPS → login with a web browser)"
  exit 1
fi

USER="$(gh api user --jq .login)"
echo "→ Logged in as $USER"

# Use your real GitHub identity for the commit author going forward.
git config user.name  "$(gh api user --jq '.name // .login')"
git config user.email "${USER}@users.noreply.github.com"

# Create the repo (public) and push if it doesn't already exist.
if gh repo view "$USER/$REPO_NAME" >/dev/null 2>&1; then
  echo "→ Repo $USER/$REPO_NAME already exists, pushing latest."
  git remote remove origin 2>/dev/null || true
  git remote add origin "https://github.com/$USER/$REPO_NAME.git"
  git branch -M main
  git push -u origin main --force
else
  echo "→ Creating public repo $USER/$REPO_NAME and pushing."
  git branch -M main
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
fi

# Enable GitHub Pages from the main branch root.
echo "→ Enabling GitHub Pages…"
gh api -X POST "repos/$USER/$REPO_NAME/pages" \
  -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 \
  || gh api -X PUT "repos/$USER/$REPO_NAME/pages" \
       -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 \
  || echo "  (Pages may already be enabled — check Settings → Pages)"

URL="https://$USER.github.io/$REPO_NAME/"
echo ""
echo "✅ Done! Your site will be live in ~1 minute at:"
echo "   $URL"
echo ""
echo "Open that on your phone. Tap 📍 to use your real location."
