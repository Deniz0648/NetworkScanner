# Phase 2 - Frontend Foundation

## Status
Completed on 2026-05-26.

## Stack Baseline
- Next.js App Router + TypeScript
- ESLint + Prettier
- React Query (TanStack Query) for server state
- Zustand for UI state
- zod for runtime API response validation

## UI Foundation
- Design tokens and theme variables are defined in `src/app/globals.css`.
- Dark/light palettes are available via `data-theme` token switch.
- Theme is synced from Zustand state to document root by `src/providers/theme-sync.tsx`.
- Theme preference is persisted in local storage with Zustand `persist`.

## State Management
- Server state hooks:
  - `src/lib/api/topology-hooks.ts`
- UI state store:
  - `src/store/topology-ui-store.ts`
  - Includes selection, search, filters, viewport, theme.

## Typed HTTP Layer
- Shared HTTP client:
  - `src/lib/api/http-client.ts`
  - `GET` requests, standard HTTP error model, zod schema parse.
- Topology API client:
  - `src/lib/api/topology-client.ts`
  - Uses contract endpoints/constants from `src/domain/contracts/topology.ts`.

## Phase 2 Acceptance
- Next.js + TypeScript + ESLint + Prettier: done
- Design token baseline + dark/light mode: done
- TanStack Query + Zustand split: done
- Typed API client with zod runtime validation: done
