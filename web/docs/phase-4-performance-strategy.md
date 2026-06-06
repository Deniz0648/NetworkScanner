# Phase 4 - Large Scale Performance Strategy

## Status
Completed on 2026-05-26.

## Implemented
- Default cluster-first behavior:
  - L0 and L1 avoid endpoint-heavy rendering by default.
- Expand on demand:
  - L2 supports `expandedZones` query and UI actions (`Expand zone-a`, `Collapse all`).
- Level-of-detail:
  - Label visibility is reduced at low zoom (already active in graph component).
- Incremental update strategy:
  - Graph updates now include add/remove and in-place data updates.
- Render budget visibility:
  - Topology UI shows budget targets and pass/check status:
    - Initial load target: `<= 3000ms`
    - Interaction target: `>= 40 FPS`

## API/Client Notes
- `/api/read/admin` now accepts `expandedZones` query for zone-scoped endpoint expansion.
- Frontend query key includes expansion state to keep cache behavior deterministic.
