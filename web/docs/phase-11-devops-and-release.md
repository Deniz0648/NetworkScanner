# Phase 11 - DevOps and Release

## Status
Completed on 2026-05-26.

## CI
- GitHub Actions workflow: `web-ci`
  - lint
  - typecheck
  - test
  - perf test
  - build
  - build artifact upload

## Artifact Strategy
- Build artifacts are uploaded from CI (`.next`, lockfile, package metadata).
- Release workflow packages `.next` into channel-specific tarball.

## Deploy Strategy
- Manual gated release workflow: `web-release-staged`
  - channels: `canary`, `staged`, `production`
  - artifact-first promotion model
  - deployment webhook trigger (if `WEB_DEPLOY_WEBHOOK_URL` secret is configured)

## Runbook
- Added operational runbook:
  - blank graph
  - slow API
  - alarm mismatch
  - snapshot diff issues
  - rollback path
