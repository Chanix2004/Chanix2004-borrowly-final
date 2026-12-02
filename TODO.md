# Borrowly Delivery Checklist

## Secure role-based borrowing workflow

- [x] A visitor can register and log in with an email and password of at least eight characters.
- [x] The system provides Admin and Standard User roles, seeds demo accounts, and shows role-appropriate navigation.
- [x] Standard users can browse/search/filter inventory, request an available item, view only their own loans, and return an approved loan.
- [x] Admins can create, update, and delete inventory records, approve/reject/return loan records, review all loans, manage user roles, and inspect audit events.
- [x] Item availability changes with the loan lifecycle and prevents duplicate active requests for the same item.

## Security controls and attack surfaces

- [x] All write requests require a session CSRF token and are rejected when the token is missing or invalid.
- [x] Login attempts are rate-limited, passwords are stored with scrypt hashes, cookies are HTTP-only, and suspicious events are logged.
- [x] Request bodies are validated, user-visible strings are escaped in the browser, and authorization/ownership checks prevent IDOR-style access.
- [x] Search and filter inputs are bounded and treated as data, not executable query fragments.
- [x] Admin item creation includes a file-upload field that validates type and size and writes generated filenames only.

## Working preview and API contract

- [x] The app serves a responsive web UI on the managed port and exposes a health endpoint.
- [x] REST-style endpoints for auth, items, loans, users, audit events, and summary metrics are documented in README.md.
- [x] The `mobile/` Expo client uses the same API contract, stores its session token, supports pull-to-refresh, loading, and validation feedback.
- [x] `public/manus-routes.json` reflects the app's page route set.

## Documentation and handoff

- [x] README.md includes setup, seeded accounts, security notes, testing commands, and API examples.
- [x] The implementation explains the Laravel/Sanctum mapping for the course repository.
- [x] The managed development process is declared and HTTP smoke checks pass before delivery.
