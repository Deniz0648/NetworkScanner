# Phase 1 - Product Scope and Data Contract

## Status
Completed on 2026-05-26.

## 1) Primary Use Cases
- NOC Monitoring: live topology health visibility across site, zone, backbone, access and endpoints.
- Fault Analysis: trace degraded/down paths and isolate impacted segments quickly.
- Inventory Discovery: visualize discovered devices and links with device metadata.
- Alarm Triage: prioritize and process alarms by severity and lifecycle state.

## 2) Visualization Levels
- L0 (Site/Zone Summary): only site and zone abstractions are shown.
- L1 (Backbone/Distribution): core/distribution/access infrastructure is shown, endpoint noise is reduced.
- L2 (Access + Endpoints): full detail view including camera/PC endpoint clusters.

## 3) Backend API Contract (Frozen v1)
- `GET /api/read/admin`
  - Query:
    - `level`: `L0 | L1 | L2`
    - `zoneId` (optional): zone-focused L2 read
  - Response: `AdminReadResponseSchema`
- `GET /api/read/history`
  - Response: `HistoryReadResponseSchema`
- `GET /api/alarms`
  - Response: `AlarmsResponseSchema`

Contract sources:
- Schemas: `src/domain/contracts/topology.ts`
- Mock routes:
  - `src/app/api/read/admin/route.ts`
  - `src/app/api/read/history/route.ts`
  - `src/app/api/alarms/route.ts`

## 4) Entity Identity and Type Rules
- Node identity: `node.id` must be globally unique and stable across snapshots.
- Edge identity: `edge.id` must be globally unique and stable across snapshots.
- Node references:
  - `siteId`: owning site
  - `zoneId`: owning zone
- Edge references:
  - `source` and `target` must reference existing node IDs in the same snapshot.

Supported node types:
- `site | zone | core | distribution | access | camera | pc | server`

Supported edge link types:
- `uplink | downlink | lldp | lacp | stp`

## 5) Health and Alarm Fields
- Health domain: `healthy | degraded | down | unknown` (node + edge).
- Alarm severity domain: `critical | major | minor | warning | info`.
- Alarm status domain: `active | acknowledged | resolved`.

## 6) Alarm Severity and Status Visual Standard
Source: `src/domain/constants/alarm-style.ts`

Severity mapping:
- `critical`: color `#dc2626`, icon `octagon-alert`
- `major`: color `#ea580c`, icon `triangle-alert`
- `minor`: color `#ca8a04`, icon `circle-alert`
- `warning`: color `#2563eb`, icon `alert-circle`
- `info`: color `#0891b2`, icon `info`

Status mapping:
- `active`: opacity `1.00`, badge `ACTIVE`
- `acknowledged`: opacity `0.75`, badge `ACK`
- `resolved`: opacity `0.45`, badge `RESOLVED`

## 7) Change Control
- This document and `src/domain/contracts/topology.ts` are the normative reference for Phase 1.
- Any contract changes after this point require versioning notes and migration impact statement.
