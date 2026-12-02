# Borrowly — Campus Borrowing System

Borrowly is an assignment-ready campus equipment borrowing system for **ITM 112 Information Assurance and Security 2** and **Free Elec. 104 Integrative Programming and Technologies 2**. Standard users browse equipment and request loans; administrators manage inventory, approve requests, manage roles, and review the audit log.

## Official submission structure

The official implementation is now a shared repository containing both clients:

```text
borrowly/
├── backend/       # Laravel 13 API, Sanctum, SQLite, migrations, seeders, policies
├── mobile/        # React Native / Expo client
├── public/        # Browser UI source synchronized into backend/public
├── deliverables/  # VAPT report, defense log, API documentation
└── README.md
```

`backend/` is the official backend for the final submission. The root Express files (`server.js`, `data/`, and the root `package.json`) are retained as a legacy preview/reference only; they are not the required Laravel implementation.

## Laravel backend setup

Requirements: PHP 8.3+, Composer, SQLite, and the PHP extensions listed by Laravel. From the repository root:

```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
mkdir -p database
 touch database/database.sqlite
php artisan migrate:fresh --seed
php artisan serve
```

The Laravel API is then available at `http://127.0.0.1:8000`. The browser UI is already copied into `backend/public`, so `/` serves Borrowly and `/api/health` is the readiness endpoint.

For a container deployment from inside `backend/`, use `backend/Dockerfile`. Manus-managed public staging uses the repository-root `Dockerfile.laravel`, which builds the same backend from the monorepo root. Provide a persistent `APP_KEY`, set `APP_ENV=production`, set `APP_DEBUG=false`, and provide the database/storage configuration required by the host.

## Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@borrowly.local` | `Admin123!` |
| Standard user | `student@borrowly.local` | `Student123!` |

The seeder creates six inventory items. New requests start as `pending`; an administrator can approve or reject them. Approved or borrowed items remain reserved until returned.

## Expo mobile app

```bash
cd mobile
npm install
npx expo start
```

Set the API origin in `mobile/api.ts` for the device running Expo. Use the computer’s LAN IP rather than `localhost` when testing on a physical device. The app logs in against the Laravel backend, persists the Sanctum bearer token in AsyncStorage, and sends `Authorization: Bearer <token>` on protected requests.

## API summary

All protected routes use Sanctum bearer authentication. Browser requests may also use the Laravel session and CSRF flow. See [`deliverables/API-DOCUMENTATION.md`](deliverables/API-DOCUMENTATION.md) for payloads and response details.

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | public | Readiness check |
| POST | `/api/auth/register` | public | Register a standard user |
| POST | `/api/auth/login` | public | Login and receive a bearer token |
| GET | `/api/auth/session` | Sanctum | Return the current user |
| POST | `/api/auth/logout` | Sanctum | Revoke the current token |
| GET | `/api/items` | Sanctum | Search/filter inventory |
| POST | `/api/admin/items` | Sanctum + admin | Create inventory item |
| PATCH | `/api/admin/items/{item}` | Sanctum + admin | Update inventory item |
| DELETE | `/api/admin/items/{item}` | Sanctum + admin | Delete an inventory item |
| GET | `/api/loans` | Sanctum | List the caller’s loans or all loans for admins |
| POST | `/api/loans` | Sanctum | Request a loan with `item_id`, optional `due_date`, and `notes` |
| PATCH | `/api/loans/{loan}/status` | Sanctum + policy | Approve, reject, borrow, or return a loan |
| GET | `/api/admin/summary` | Sanctum + admin | Dashboard metrics |
| GET | `/api/admin/users` | Sanctum + admin | User directory |
| PATCH | `/api/admin/users/{user}/role` | Sanctum + admin | Change a role |
| GET | `/api/admin/audit` | Sanctum + admin | Security and system audit events |

## Security controls

The Laravel implementation uses Sanctum bearer tokens, login throttling, Eloquent query binding, Form Request validation, `ItemPolicy` and `LoanPolicy`, admin middleware, ownership checks, upload MIME/type and size validation, generated storage paths, and audit events. `APP_DEBUG=false` is used for the deployment template. The VAPT report and defense/patch log document the required course evidence and safe proof-of-concept scenarios.

## Deliverables

- [`backend/README.md`](backend/README.md) — Laravel setup and backend handoff
- [`mobile/README.md`](mobile/README.md) — Expo setup and mobile API notes
- [`deliverables/API-DOCUMENTATION.md`](deliverables/API-DOCUMENTATION.md) — endpoint and payload reference
- [`deliverables/VAPT-REPORT.md`](deliverables/VAPT-REPORT.md) — vulnerability report template and verified controls
- [`deliverables/DEFENSE-PATCH-LOG.md`](deliverables/DEFENSE-PATCH-LOG.md) — detected attacks and fixes

## GitHub handoff

The current working copy is connected to the managed project repository, not to a personal GitHub repository. To let the assistant push this finished project to GitHub, enable/connect the GitHub integration in Manus settings and then provide the repository owner/name or URL, for example `your-user/borrowly` or `https://github.com/your-user/borrowly`.

Do **not** paste a personal access token into chat. After GitHub access is connected and the target repository is identified, the repository can be added as the destination and pushed without exposing credentials.
