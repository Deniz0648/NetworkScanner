# Phase 8 - Security and Authorization

## Status
Completed on 2026-05-26.

## Implemented
- Role-based view:
  - `admin` and `readonly` UI mode selector
  - readonly mode disables topology mutation-oriented controls
- Sensitive field masking:
  - selected node metadata masks sensitive keys in readonly mode
- API auth integration (current mock architecture):
  - `/api/read/admin` requires `app_session=valid` cookie
  - role resolved from `app_role` cookie (`admin` or `readonly`)
  - unauthorized requests return HTTP 401

## Notes
- This is a mock-compatible auth bridge for current phase.
- Next phase can replace cookie mock with real JWT/session middleware.
