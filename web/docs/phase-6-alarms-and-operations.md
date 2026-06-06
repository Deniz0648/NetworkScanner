# Phase 6 - Alarm and Operational View

## Status
Completed on 2026-05-26.

## Implemented
- Alarm overlay on graph:
  - Severity-based node border highlight
  - Resolved state opacity reduction
- Alarm panel:
  - Active alarm list
  - Click alarm -> sync graph/node selection
- Fault profile:
  - SNMP timeout
  - SSH fail
  - LLDP disabled
  - Partial data indicator
- Snapshot diff:
  - Snapshot picker (`current` / `previous`)
  - Added/updated/removed node highlight in graph (current view)
  - Diff summary list in panel

## Files
- `src/app/topology/page.tsx`
- `src/components/topology/topology-graph.tsx`
- `src/domain/graph/styles.ts`
