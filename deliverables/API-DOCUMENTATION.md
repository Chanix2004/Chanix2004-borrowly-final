# Borrowly API Documentation

**Base URL:** the deployed Laravel/Express staging origin  
**Formats:** JSON unless an upload is explicitly multipart  
**Authentication:** browser session cookie or mobile bearer token

## Authentication headers

Browser requests use the HTTP-only `borrowly_session` cookie. For browser mutations, call `GET /api/auth/session` and send the returned `csrf` value as `X-CSRF-Token`.

The Expo client stores the `token` returned by `POST /api/auth/login` in AsyncStorage and sends:

```http
Authorization: Bearer <token>
Accept: application/json
```

Bearer-authenticated mobile writes do not rely on browser cookies or CSRF state.

## Endpoints

| Method | Route | Required payload / query | Response |
| --- | --- | --- | --- |
| GET | `/api/health` | None | `{ ok, service, timestamp }` |
| POST | `/api/auth/register` | `{ name, email, password }` | `{ user, csrf, token }` |
| POST | `/api/auth/login` | `{ email, password }` | `{ user, csrf, token }` |
| GET | `/api/auth/session` | Cookie or bearer token | `{ authenticated, user, csrf }` |
| POST | `/api/auth/logout` | CSRF for browser | `{ ok: true }` |
| GET | `/api/items` | `search`, `category`, `availability` optional | `{ items, categories }` |
| POST | `/api/admin/items` | Admin. Multipart: `name`, `category`, `condition`, `location`, `description`, optional `cover` | `{ item }` |
| PATCH | `/api/admin/items/:itemId` | Admin. JSON item fields | `{ item }` |
| DELETE | `/api/admin/items/:itemId` | Admin | `{ ok: true }` |
| GET | `/api/loans` | User sees own records; admin sees all | `{ loans }` |
| POST | `/api/loans` | `{ item_id, due_date?, notes? }` | `{ loan }` |
| PATCH | `/api/loans/:loanId/status` | Owner may send `{ status: "returned" }`; admin may send approved/rejected/returned | `{ loan }` |
| GET | `/api/admin/summary` | Admin | `{ summary }` |
| GET | `/api/admin/users` | Admin | `{ users }` |
| PATCH | `/api/admin/users/:userId/role` | Admin. `{ role: "user" | "admin" }` | `{ user }` |
| GET | `/api/admin/audit` | Admin | `{ events }` |

## Status lifecycle

A new request starts as `pending`. An admin can change it to `approved` or `rejected`. Approved requests reserve the item. An approved or borrowed request can become `returned`, which releases the item. Standard users cannot approve, reject, or mutate another user's loan.

## Error responses

Business and security failures use the Borrowly error envelope where the controller owns the response:

```json
{
  "error": {
    "code": "CSRF_INVALID",
    "message": "Your security token is missing or expired.",
    "fields": {}
  }
}
```

Common codes include `UNAUTHENTICATED`, `FORBIDDEN`, `CSRF_INVALID`, `VALIDATION_ERROR`, `ITEM_UNAVAILABLE`, `DUPLICATE_REQUEST`, `UPLOAD_INVALID`, `RATE_LIMITED`, and `NOT_FOUND`. Laravel may return its standard `{ "message": "..." }` JSON response for framework-level authentication, authorization, route-model-binding, and validation exceptions; clients should use the HTTP status as the primary signal.

## Laravel implementation

The official backend implements these routes through `AuthController`, `ItemController`, `LoanController`, and `AdminController`; protects token routes with `auth:sanctum`; uses Form Requests for payload validation; uses Policies for item and loan ownership; rate-limits login attempts; and validates uploads with `File::image()->max('5mb')`. The Expo client uses the same route names and response shapes.
