# Runbook - Topology UI Operations

## Graph is blank
- Check `/api/read/admin` response in browser network panel.
- Verify `level` and `expandedZones` query values are valid.
- Confirm filter panel does not over-restrict results:
  - clear search text
  - clear type/vendor/site/vrf/health/severity filters
- Check browser console for runtime errors.
- Open Observability panel and inspect last `runtime_error` event.

## API is slow
- Inspect render metrics section:
  - `renderMs`
  - `fpsEstimate`
- Force lower-detail view (`L0` or `L1`) to reduce graph payload.
- Collapse expanded zones in `L2`.
- Confirm API host latency and payload size from network tab.

## Alarms not highlighted
- Verify `/api/alarms` returns active alarms.
- Check `nodeId` values in alarms map to existing topology node IDs.
- Switch snapshot picker back to `current` in case diff styling visually dominates.

## Snapshot diff seems wrong
- Verify `/api/read/history` timestamp and snapshot IDs.
- Ensure current graph snapshot matches history window.
- Reload topology page to clear stale UI state.

## Fast rollback
- Use previous successful release artifact from `web-release-staged` workflow.
- Redeploy prior artifact to target environment (canary/staged/production gate).
