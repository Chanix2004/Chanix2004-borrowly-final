# Borrowly Mobile

This folder contains the React Native / Expo companion for the shared Borrowly system. It consumes the same API served by the root project rather than creating a second backend.

## Setup

From the `mobile/` directory, install dependencies with `pnpm install` or `npm install`. The app defaults to the public Laravel staging API at `https://borrowly-iljzqtva.manus.space`; override it with `EXPO_PUBLIC_API_BASE_URL` when using another backend, then run `npx expo start`. Use Expo Go on a device with internet access or the managed Expo preview.

The app stores the bearer token returned by `POST /api/auth/login` in AsyncStorage. It includes loading states, pull-to-refresh, search, request creation, return actions, and visible server error feedback.

## Shared endpoints

The app uses `POST /api/auth/login`, `GET /api/auth/session`, `GET /api/items`, `GET /api/loans`, `POST /api/loans`, `PATCH /api/loans/:loanId/status`, and `POST /api/auth/logout`. Admin inventory management uses `/api/admin/items`. Loan payloads use Laravel’s `item_id` and `due_date` names. Token-authenticated requests send `Authorization: Bearer <token>` and therefore do not rely on browser cookies or CSRF state.
