#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

REGION="us-central1"
SERVICE="portfolio"

# Tag with the current git SHA when available, otherwise a timestamp so each
# manual deploy is still a unique, rollback-addressable revision.
if SHA=$(git rev-parse --short HEAD 2>/dev/null); then
  if ! git diff-index --quiet HEAD --; then
    SHA="${SHA}-dirty-$(date +%s)"
  fi
else
  SHA="manual-$(date +%s)"
fi

echo "→ Submitting build (tag: ${SHA})"
gcloud builds submit \
  --config=cloudbuild.yaml \
  --substitutions="SHORT_SHA=${SHA}" \
  --region="${REGION}"

URL=$(gcloud run services describe "${SERVICE}" \
  --region="${REGION}" \
  --format="value(status.url)")

echo
echo "✔ Deployed ${SHA}"
echo "  ${URL}"
