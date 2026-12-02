# Borrowly Laravel Backend

This is the official Laravel backend for the Borrowly ITM 112 and Free Elec. 104 submission. It uses Laravel 13, Laravel Sanctum bearer tokens, SQLite for local setup, Eloquent models, Form Requests, Policies, admin middleware, validated public-disk uploads, and an audit-events table.

## Setup

```bash
cp .env.example .env
php artisan key:generate
mkdir -p database
touch database/database.sqlite
php artisan storage:link
php artisan migrate:fresh --seed
php artisan serve --host=0.0.0.0 --port=8000
```

Seed accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@borrowly.local` | `Admin123!` |
| Standard user | `student@borrowly.local` | `Student123!` |

Set `APP_DEBUG=false` for staging and production. For MySQL, replace the SQLite variables in `.env` with the database host, port, database, username, and password.

## API

The API is documented in the repository-level `deliverables/API-DOCUMENTATION.md`. Login returns a Sanctum token. Send it as `Authorization: Bearer <token>` to authenticated routes. Main routes include `GET /api/items`, `POST /api/loans`, `GET /api/loans`, `PATCH /api/loans/{loan}/status`, and admin routes under `/api/admin`.

## Security model

Standard users can only list their own loans and return their own approved/borrowed loans. Administrators manage inventory, approve requests, manage roles, and inspect audit events. Uploads are limited to JPG, PNG, and WEBP images up to 5 MB. Login is rate-limited by email/IP key. Search values use Eloquent query bindings. Laravel policies, Form Requests, Sanctum middleware, hashed passwords, and `APP_DEBUG=false` provide the blue-team baseline.
