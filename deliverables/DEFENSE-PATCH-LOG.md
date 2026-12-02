# Defense and Patch Log — Borrowly

**Project:** Borrowly Campus Borrowing System  
**Blue team scope:** Borrowly staging application and source repository  
**Date:** December 2, 2026

## Controls implemented

| Area | Defense implemented | Code location / evidence |
| --- | --- | --- |
| Authentication | Passwords use salted `scryptSync`; login failures are rate-limited by IP/email key. | `server.js` authentication helpers and `/api/auth/login`. |
| Session security | HTTP-only session cookie; HTTPS Preview uses `SameSite=None; Secure`; local HTTP has an explicit development override. | `server.js` `cookieOptions()`. |
| CSRF | Browser mutations require `X-CSRF-Token` matching the authenticated session. | `server.js` `requireCsrf()`. |
| RBAC | Admin-only inventory, summary, user-role, and audit routes use role middleware. | `server.js` `requireRole('admin')`. |
| Ownership / IDOR | Standard users can only read their own loans and can only return their own approved loans. | `server.js` loan query and status transition checks. |
| Input validation | Bounded strings, email validation, password length, due-date validation, allowed status transitions, and structured JSON errors. | `validateItem()`, `validateLoan()`, auth routes. |
| Upload security | Only JPG, PNG, or WEBP files are accepted; files are limited to 5 MB and get generated filenames. | Multer configuration and `/api/items`. |
| Output safety | Browser-rendered user content is escaped before HTML insertion. | `public/app.js` `escapeHtml()`. |
| Auditability | Failed logins, forbidden access, ownership failures, CSRF failures, rejected uploads, and lifecycle changes are recorded. | `audit()` and admin Defense Log. |

## Patch history

### PATCH-001 — CSRF malformed-token hardening

**Observation:** A malformed CSRF token with a different byte length could cause a direct timing-safe comparison to throw instead of returning a clean security response.

**Fix:** Compare token lengths before calling `crypto.timingSafeEqual`. The API now returns HTTP 419 with `CSRF_INVALID` for missing, expired, or malformed browser tokens.

**Retest:** Passed. A missing CSRF header returned HTTP 419 and did not create a loan.

### PATCH-002 — Maintained upload dependency

**Observation:** The initial dependency install reported Multer 1.x deprecation/security warnings.

**Fix:** Upgraded the project to the maintained Multer 2 release and regenerated the lockfile.

**Retest:** Passed. `pnpm check` completed successfully and the server remained healthy.

### PATCH-003 — Preview-safe session cookies

**Observation:** The managed HTTPS Preview is embedded cross-site, so a default `SameSite=Lax` cookie can be omitted by the browser.

**Fix:** The Preview path uses `SameSite=None; Secure` HTTP-only cookies. `BORROWLY_LOCAL_COOKIES=true` is available only for direct plain-HTTP local development.

**Retest:** Passed. The HTTPS forwarding shell returned HTTP 200; token-authenticated API smoke checks also passed.

### PATCH-004 — Consistent API 404 responses

**Observation:** Unknown non-GET API methods could fall through to Express's HTML error response.

**Fix:** Added an API catch-all that returns the documented JSON `{ error: { code, message } }` envelope.

**Retest:** Passed. An unknown API route returned JSON `NOT_FOUND`.

## Local defense evidence

The verified smoke checks confirmed: health endpoint success; web shell asset success; invalid CSRF rejection; cross-user loan mutation rejected with HTTP 403; admin approval changed an item to reserved; and clean reseeding restored six available items, zero pending loans, zero active loans, and the two seeded demo users.

## Live blue-team exercise evidence

On December 2, 2026, the team performed a safe, authorized self-assessment against `https://borrowly-iljzqtva.manus.space`. The exercise did not test a peer system and did not create or delete borrowing records.

| Exercise | Detection / response | Result |
| --- | --- | --- |
| Unauthenticated session and inventory requests | Sanctum rejected both requests | HTTP 401 |
| Malformed bearer token | Sanctum rejected the request | HTTP 401 |
| Student attempted admin summary access | Admin middleware denied the request | HTTP 403 |
| Six failed logins for a nonexistent test identity | Rate limiter blocked the sixth attempt | Attempts 1–5: HTTP 401; attempt 6: HTTP 429 `RATE_LIMITED` |
| Seeded student login after the test | Valid authentication remained available | HTTP 200 |

The corresponding raw response summaries are recorded in the VAPT report under `LIVE-01` through `LIVE-06`. No credentials or bearer tokens were included in the evidence.

## Peer-test intake

During the authorized peer testing window, append each detected attack to the VAPT report and add a matching line below with the observed log event, affected route, patch commit, and retest result. Do not copy this local evidence as a peer vulnerability finding.
