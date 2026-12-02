# Borrowly Implementation Plan

## Product scope

Borrowly is a campus borrowing system shared by the ITM 112 security project and the Free Elec. 104 mobile project. It lets students browse an item catalog, request an item, track a loan, and mark an approved loan as returned. Admins manage inventory, approve or reject requests, manage users, and review an audit trail.

The working preview uses a small Express service with a file-backed data layer so the system is self-contained in the managed preview. The API contract is deliberately REST-shaped and documented so the same resources can be moved to Laravel controllers, Sanctum middleware, migrations, and policies without changing the mobile client contract.

## Implementation approach

- **Server:** Node.js + Express, file-backed JSON persistence under `data/store.json`, signed HTTP-only session cookies, CSRF tokens, rate-limited login, request validation, upload validation, and an audit log.
- **Web client:** Responsive vanilla HTML/CSS/JavaScript with a dashboard shell, browse/search/filter experience, user loan view, admin inventory and request management, and accessible dialogs/toasts.
- **Mobile companion:** Expo/React Native TypeScript starter under `mobile/`, using the same `/api/auth`, `/api/items`, and `/api/loans` contract, persistent token storage, pull-to-refresh, loading states, and server validation feedback.
- **Data model:** users, items, loans, and audit events. Ownership is enforced at the route layer: standard users can only see and mutate their own loans; admins can manage the whole system.
- **Upload:** admins can attach a small image to an inventory item. The server restricts MIME type and size and stores it under `public/uploads/` with a generated filename.

## User flows

1. A visitor signs in or creates a standard-user account. Demo accounts are provided in the README.
2. The Explore view shows available inventory, search, category and availability filters, and a quick borrow action.
3. A standard user requests an item. The request appears in My loans as Pending until an admin approves or rejects it.
4. An admin sees summary metrics, pending requests, inventory controls, user role management, and recent security/audit events.
5. When a request is approved, the item is reserved. The user can return it from My loans; the item then becomes available again.
6. Suspicious activity such as failed logins, forbidden access, invalid CSRF, rejected uploads, and invalid ownership attempts is recorded in the audit log.

## Design direction

### Candidate styles

- **Quiet campus utility** — 0.06 probability: warm paper surfaces, cobalt accents, and straightforward information hierarchy.
- **Midnight library** — 0.07 probability: deep ink background, lime signal color, editorial serif headings, and luminous inventory cards.
- **Civic software** — 0.08 probability: pale concrete canvas, black typography, orange action color, and strict modular panels.

### Chosen style: Midnight library

- **Design movement:** Editorial dashboard meets contemporary campus library signage.
- **Core principles:** calm scanning, strong status clarity, tactile cards, and purposeful density.
- **Color philosophy:** ink and midnight blue make the workspace feel trustworthy; acid-lime signals availability and success; amber handles attention states; soft blue-white text keeps long sessions legible.
- **Layout paradigm:** a narrow rail-like top header leads into a split content canvas: a wide catalog stream and a compact “your shelf” status column. Admin workflows use stacked workbench panels rather than generic centered grids.
- **Signature elements:** lime “available” indicator dots, bookplate-style item labels, and a small stacked-loan status strip.
- **Interaction philosophy:** actions are direct and reversible where possible; status changes are explained in plain language, with toast feedback and optimistic visual refresh only after the server confirms.
- **Animation:** 160–220ms fades and small upward reveals for cards; no distracting loops. Status dots pulse only for pending requests.
- **Typography system:** Inter for UI and metadata, Space Grotesk for display labels and compact headings. The browser fallback stack keeps the app usable without external font loading.
- **Brand essence:** Borrowly is the calm, accountable way for campus communities to share equipment. Personality: trusted, practical, quietly bold.
- **Brand voice:** direct, warm, and specific. Example lines: “Find the thing your project needs.” “Your shelf is clear; make the next request count.”
- **Wordmark/logo:** a simple stacked “B” bookplate mark: two offset rounded rectangles with a lime spine cutout, paired with the Borrowly wordmark.
- **Signature brand color:** Borrowly Lime `#D8FF58`.

## Project structure

```text
server.js                 Express API, security middleware, persistence, seeds
public/index.html         Web shell and semantic page regions
public/styles.css         Borrowly visual system and responsive layout
public/app.js             Browser state, API calls, rendering, and interactions
public/manus-routes.json  Page route manifest for the managed preview
public/uploads/            Validated item cover uploads
data/store.json           Seeded demo data and local persistence
mobile/App.tsx            Expo mobile companion screen
mobile/api.ts             Shared mobile API helper and session persistence
mobile/README.md           Device setup and endpoint usage
README.md                 Runbook, seeded accounts, security notes, API summary
TODO.md                   Outcome-based delivery checklist
```

## Delivery workflow

The project will be implemented in the managed project directory, diagnostics will be registered for JavaScript/JSON, the web process will be declared through the managed runtime, and the preview will be verified through HTTP requests. A final checkpoint will be pushed to the canonical project repository after the implementation and checks pass.
