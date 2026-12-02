# Borrowly — Campus Borrowing System

Borrowly is a working shared-system prototype for the ITM 112 Information Assurance and Security 2 and Free Elec. 104 Integrative Programming and Technologies 2 finals project. It models a campus equipment desk where standard users request shared gear and admins manage the catalog, approvals, users, and defense log.

The managed preview runs a small Express API with a file-backed JSON store so the demo is self-contained. The public API is REST-shaped and the `mobile/` folder contains an Expo client that consumes the same API. For a production course repository, the route and policy structure maps cleanly to Laravel controllers, Sanctum token middleware, Form Requests, Policies, migrations, and Storage.

## Run the preview

```bash
pnpm install
pnpm dev
```

The server listens on `PORT` or `3000`. `GET /api/health` returns a simple readiness response. Run `pnpm check` for JavaScript syntax validation.

The managed preview uses an HTTP-only `SameSite=None; Secure` session cookie so login works inside the public HTTPS preview iframe. If you run the server directly over plain HTTP on localhost, set `BORROWLY_LOCAL_COOKIES=true` for a development-only `SameSite=Lax` cookie.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@borrowly.local` | `Admin123!` |
| Standard User | `student@borrowly.local` | `Student123!` |

The demo data seeds six inventory items. User requests start as `pending`; an admin can approve or decline them from Workbench. An approved item becomes reserved until the user marks it returned.

## Security controls included

Passwords are hashed with Node's `scryptSync`; session cookies are HTTP-only; bearer tokens are returned for the mobile client; write requests from the browser require a CSRF token; login attempts are limited per IP/email key; item and loan request bodies are bounded and validated; ownership checks prevent a standard user from mutating another user's loan; admin routes enforce role checks; upload MIME type and file size are validated; filenames are generated server-side; and suspicious events are recorded in the admin Defense Log.

Search and filters are handled as bounded values and never interpolated into a query. The browser escapes text before injecting it into admin and loan views. In a Laravel version, keep the same behavior through Eloquent parameter binding, Blade escaping, Form Requests, Policies, `auth:sanctum`, `RateLimiter`, and `Storage` disk validation.

## API summary

All JSON errors use `{ "error": { "code": "...", "message": "...", "fields": {} } }`.

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | public | Readiness check |
| POST | `/api/auth/register` | public | Create a standard user; requires `name`, `email`, `password` |
| POST | `/api/auth/login` | public | Start a session; returns `user`, `csrf`, and bearer `token` |
| GET | `/api/auth/session` | session/token | Return the current user and CSRF token |
| POST | `/api/auth/logout` | session/token | End the current session |
| GET | `/api/items?search=&category=&availability=` | session/token | Search and filter inventory |
| POST | `/api/items` | admin + CSRF | Multipart item creation with optional `cover` image |
| PATCH | `/api/items/:itemId` | admin + CSRF | Update an inventory item |
| DELETE | `/api/items/:itemId` | admin + CSRF | Delete an item without active requests |
| GET | `/api/loans` | session/token | Users see their own loans; admins see all |
| POST | `/api/loans` | session/token | Create a request with `itemId`, optional `dueDate`, and `notes` |
| PATCH | `/api/loans/:loanId/status` | owner/admin | Owner may return; admin may approve, reject, or return |
| GET | `/api/admin/summary` | admin | Inventory and queue metrics |
| GET | `/api/admin/users` | admin | Role directory |
| PATCH | `/api/admin/users/:userId/role` | admin + CSRF | Change a user's role with `{ "role": "user" | "admin" }` |
| GET | `/api/admin/audit` | admin | Recent security and system events |

Browser writes send `X-CSRF-Token` from `/api/auth/session`. Mobile writes use the returned bearer token; the server treats bearer-authenticated requests as non-cookie API requests.

## Course handoff

For Laravel, create migrations for `users`, `items`, `loans`, and `audit_events`; use Sanctum for `/api` token auth; add `ItemPolicy` and `LoanPolicy`; use Form Requests for `StoreItemRequest` and `CreateLoanRequest`; add `throttle` middleware to login; configure `APP_DEBUG=false`; and write suspicious events through a dedicated audit service or channel. The `mobile/` client can keep the same route names and payload shapes.

For the VAPT report, safe proof-of-concept scenarios include accessing another user's loan by changing `loanId`, sending a write without the CSRF header, uploading a non-image file, sending an oversized field, testing login throttling, and verifying that standard users receive `403` on admin endpoints. Do not delete data or perform denial-of-service testing against a peer target.

## Submission deliverables

The assignment-ready artifacts are collected in [`deliverables/`](./deliverables/): [deliverables overview](./deliverables/DELIVERABLES.md), [VAPT report](./deliverables/VAPT-REPORT.md), [defense and patch log](./deliverables/DEFENSE-PATCH-LOG.md), and [API documentation](./deliverables/API-DOCUMENTATION.md). The VAPT report intentionally separates verified local evidence from the peer-group findings your team must capture during the authorized testing window.

## Project map

`server.js` contains the API and security controls. `public/` contains the responsive Borrowly UI. `data/store.json` is created on first run and is intentionally ignored from Git. `mobile/` is the Expo client. `plan.md` records the design and implementation decisions, while `TODO.md` preserves the assignment acceptance clauses.
