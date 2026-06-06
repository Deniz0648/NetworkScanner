# Phase 10 - Test Strategy

## Status
Completed on 2026-05-26.

## Coverage Added
- Unit
  - graph adapter visibility behavior (`L1` endpoint suppression)
- Integration
  - API client query/pipeline validation (`level`, `zoneId`, `expandedZones`)
- E2E (Playwright)
  - topology load -> search -> L2 -> expand -> alarm panel -> snapshot diff flow
- Performance
  - synthetic dataset benchmark for 2k and 5k node mapping

## Commands
- `npm test`
- `npm run test:e2e`
- `npm run test:perf`
