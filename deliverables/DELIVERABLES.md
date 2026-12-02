# Borrowly Deliverables Package

## 1. Hardened Laravel App / Staging Submission

The working Borrowly prototype is available in the managed project Preview and is checkpointed in the canonical project repository. It includes role-based authentication, inventory CRUD, borrowing workflows, search/filtering, validated uploads, CSRF protection, rate-limited login, ownership checks, secure cookies, audit logging, seeded accounts, a health endpoint, and a deployment Dockerfile.

The current managed Preview implementation uses Express with file-backed persistence so it can run self-contained in the project environment. The README documents the direct Laravel/Sanctum mapping required for a course Laravel repository: migrations, Sanctum, Form Requests, Policies, throttling, Storage validation, and audit events.

### Seeded accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@borrowly.local` | `Admin123!` |
| Standard User | `student@borrowly.local` | `Student123!` |

## 2. VAPT Report

See [VAPT-REPORT.md](./VAPT-REPORT.md). It contains safe proof-of-concept checks verified against Borrowly and a section to add findings from the assigned peer group's staging system. Do not claim the local findings as peer-group findings; replace the placeholders with target-specific evidence captured only during the authorized window.

## 3. Defense and Patch Log

See [DEFENSE-PATCH-LOG.md](./DEFENSE-PATCH-LOG.md). It records the controls implemented in Borrowly, the suspicious events logged by the application, and the local validation evidence.

## 4. API Documentation

See [API-DOCUMENTATION.md](./API-DOCUMENTATION.md). It lists methods, routes, authentication headers, payloads, response shapes, and the mobile-client integration contract.

## 5. Final submission checklist

Before submission, the group should replace the managed Preview reference with the final Laravel staging URL and GitHub repository URL, export screenshots of the web/mobile demo, attach the completed peer-target VAPT findings, include the final defense log export, and demonstrate the Expo app on a physical device or APK. The safe local checks and source code are already included in this package.
