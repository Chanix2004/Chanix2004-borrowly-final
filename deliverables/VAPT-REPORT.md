# VAPT Report — Borrowly Borrowing System

**Project:** Borrowly Campus Borrowing System  
**Course:** ITM 112 — Information Assurance and Security 2  
**Assessment mode:** Authorized, safe proof-of-concept testing only  
**Date:** December 2, 2026

## Scope and rules

The local Borrowly staging process was tested only through non-destructive HTTP requests. No denial-of-service activity, destructive SQL actions, data deletion, account lockout, or peer-system testing was performed. Peer-group findings must be added by the assigned red team during the scheduled testing window and must include the authorized target, timestamp, request evidence, severity, and remediation.

## Executive summary

Borrowly implements several baseline controls required by the project brief: role-based access control, ownership checks, CSRF validation for browser writes, bearer-token support for the mobile client, login rate limiting, validated image uploads, bounded inputs, escaped browser rendering, secure session cookies for HTTPS Preview, and a security audit trail.

The local verification below confirmed that missing CSRF tokens are rejected, standard users cannot mutate another user's loan, admin-only summary routes require an administrator, and approved loans reserve their inventory item. These are implementation-verification results, not peer-group vulnerability claims.

## Verified local controls

| ID | Control checked | Severity if absent | Result | Evidence |
| --- | --- | ---: | --- | --- |
| LOC-01 | Missing CSRF token on `POST /api/loans` | High | Pass | Server returned HTTP 419 with `CSRF_INVALID`. |
| LOC-02 | Ownership check on `PATCH /api/loans/:loanId/status` | High | Pass | A second standard user received HTTP 403 with `FORBIDDEN`. |
| LOC-03 | Admin authorization on `/api/admin/summary` | High | Pass | Endpoint is protected by the admin role middleware. |
| LOC-04 | Loan lifecycle reservation | Medium | Pass | Admin approval changed the item from available to reserved. |
| LOC-05 | Upload validation | Medium | Implemented | Multer accepts only JPG, PNG, or WEBP and limits files to 5 MB. |
| LOC-06 | Login throttling | Medium | Implemented | Five failed attempts for the same IP/email key trigger HTTP 429. |
| LOC-07 | Suspicious-event logging | Medium | Implemented | Failed logins, forbidden access, CSRF failures, and rejected uploads are written to the audit log. |

## Authorized self-assessment exercise

On December 2, 2026, a non-destructive security exercise was run against the Borrowly staging URL, `https://borrowly-iljzqtva.manus.space`. This is blue-team evidence from the project’s own system, not a claim about a peer group or an unauthorized target. No loans were created, no records were deleted, and no destructive or denial-of-service activity was used.

| Test ID | Simulated attack | Observed result | Defense evidence |
| --- | --- | --- | --- |
| LIVE-01 | Request `/api/auth/session` without authentication | HTTP 401 `Unauthenticated.` | Sanctum protected route rejected the request. |
| LIVE-02 | Request `/api/items` without authentication | HTTP 401 `Unauthenticated.` | Sanctum protected route rejected the request. |
| LIVE-03 | Request `/api/items` with a malformed bearer token | HTTP 401 `Unauthenticated.` | Invalid token did not grant access. |
| LIVE-04 | Standard student requests `/api/admin/summary` | HTTP 403 `Administrator access is required.` | Admin middleware blocked privilege escalation. |
| LIVE-05 | Six failed logins for a nonexistent test identity | Attempts 1–5 returned HTTP 401; attempt 6 returned HTTP 429 `RATE_LIMITED` | Login throttling activated without affecting the seeded account. |
| LIVE-06 | Login with the seeded student account after the throttle test | HTTP 200 | Normal authentication remained available. |

## Peer-group finding template

Copy this block once per verified peer finding. Replace every placeholder before submitting.

### Finding [PEER-###] — [short title]

- **Target:** [assigned staging URL and group identifier]
- **Authorization window:** [date/time and authorization reference]
- **Tester:** [name/team]
- **Severity:** [Critical / High / Medium / Low / Informational]
- **Affected route or feature:** [route, page, or field]
- **Impact:** [what an unauthorized user could see or do]
- **Safe reproduction steps:**
  1. [step performed within scope]
  2. [step performed within scope]
  3. [safe observable result]
- **Proof of concept:** [screenshot filename, sanitized request/response, or log excerpt]
- **Root cause:** [missing policy, validation, session control, etc.]
- **Recommended fix:** [specific code/configuration remediation]
- **Retest result:** [Pass / Fail / Pending]

## Severity guidance

Use Critical only for a demonstrated compromise of core system control or sensitive data at scale. Use High for authentication bypass, cross-user data access, privilege escalation, or arbitrary file execution. Use Medium for meaningful but constrained impact such as stored XSS, unsafe upload, or missing rate limits. Use Low for limited information disclosure or defense-in-depth gaps. Use Informational for observations without direct exploit impact.

## Submission evidence to attach

Attach the final peer-target scope authorization, screenshots or sanitized request/response evidence, the completed findings table, and retest notes. Do not attach real passwords, session tokens, private keys, or unredacted personal information.
