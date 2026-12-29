# Clinic Management API

Backend API for a clinic. Patients manage a health profile, request appointments, and upload medical reports. Doctors search is by specialization, and a doctor can see a patient's profile and reports only after an accepted or completed appointment.

## Stack

- Node.js 20+
- Express.js
- MySQL 8
- Multer for report uploads

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy the environment file and set your MySQL password and a JWT secret:

```bash
cp .env.example .env
```

3. Create the database and tables. Either run the migration script:

```bash
npm run migrate
```

or import the schema export directly:

```bash
mysql -u root -p < database/schema.sql
```

4. Start the server:

```bash
npm start
```

The API listens on `http://localhost:3000`. Health check: `GET /api/health`.

## Docker

One-command start of MySQL and the API:

```bash
docker compose up --build
```

The schema in `database/schema.sql` is applied automatically on the first database start. The API is available at `http://localhost:3000`.

To send real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` before starting Compose. If SMTP is not configured, or if sending fails, the appointment is still saved and the status change is kept.

## Environment

See `.env.example`.

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port, default `3000` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `JWT_ACCESS_SECRET` | Secret used to sign short-lived access tokens (falls back to `JWT_SECRET` if unset) |
| `JWT_REFRESH_SECRET` | Separate secret used to sign rotating refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime, default `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime, default `7d` |
| `UPLOAD_DIR` | Folder for stored report files |
| `SMTP_*` | Optional mail settings |

## Authentication

Send the token from register or login as:

```http
Authorization: Bearer <token>
```

Register with `role` set to `PATIENT` or `DOCTOR`. A doctor must also send `specialization`.

## API

All JSON responses use `{ "success": true, "data": ... }` or `{ "success": false, "message": "..." }`.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register a patient or doctor; returns `accessToken`, `refreshToken`, and legacy `token` alias |
| POST | `/api/auth/login` | Public | Log in; returns `accessToken`, `refreshToken`, and legacy `token` alias |
| POST | `/api/auth/refresh` | Public | Rotate `refreshToken` and issue a new token pair (reusing a revoked token revokes all user sessions) |
| POST | `/api/auth/logout` | Public | Revoke the supplied `refreshToken` |
| GET | `/api/doctors?specialization=` | Authenticated | Search doctors by specialization |
| GET | `/api/patients/me` | Patient | View date of birth, blood group, and allergies |
| PUT | `/api/patients/me` | Patient | Update date of birth, blood group, and allergies |
| GET | `/api/patients/:patientId` | Doctor | View a patient profile after an accepted or completed appointment |
| GET | `/api/patients/:patientId/reports` | Doctor | List that patient's reports under the same rule |
| POST | `/api/appointments` | Patient | Request an appointment with `doctorId`, `appointmentDate`, and `reason` |
| GET | `/api/appointments` | Patient or doctor | List the authenticated user's appointments |
| GET | `/api/appointments/:id` | Participant | View one appointment |
| PATCH | `/api/appointments/:id/status` | Assigned doctor | Accept, reject, or complete an appointment |
| POST | `/api/appointments/:id/notes` | Assigned doctor | Add a note |
| GET | `/api/appointments/:id/notes` | Patient or assigned doctor | Read notes |
| PATCH | `/api/notes/:id` | Note author | Edit a note. Patients receive 403 |
| DELETE | `/api/notes/:id` | Note author | Delete a note. Patients receive 403 |
| POST | `/api/reports` | Patient | Upload one report. Multipart fields: `title` and `file` |
| GET | `/api/reports` | Patient | List the patient's reports |
| GET | `/api/reports/:id/download` | Owner, or doctor with access | Download a report |
| DELETE | `/api/reports/:id` | Owning patient | Delete the report row and the stored file |

### Rate limiting

In-memory rate limiting is enabled via `express-rate-limit` (no extra environment variables required):

- **Global (`/api/*`, excluding `/api/health`)**: `200` requests per IP per 15 minutes.
- **Auth (`POST /api/auth/register`, `/login`, `/refresh`)**: `20` requests per IP per 15 minutes.
- Responses include standard `RateLimit-*` headers and return HTTP `429` in the `{ "success": false, "message": "..." }` format when exceeded.
- For multi-instance deployments, swap the default in-memory store for a shared Redis store using `rate-limit-redis`.

### Appointment rules

Statuses are `REQUESTED`, `ACCEPTED`, `REJECTED`, and `COMPLETED`.

- A new request starts as `REQUESTED`.
- Only the assigned doctor can change status. Patients cannot.
- `REQUESTED` can become `ACCEPTED` or `REJECTED`.
- `ACCEPTED` can become `COMPLETED` only after that doctor has added at least one note.
- Email is sent to the doctor when a request is created, and to the patient when the request is accepted or rejected.
- An email failure does not roll back the appointment write.

### Report rules

- One file per upload.
- Allowed types: PDF, JPG, JPEG, PNG.
- Maximum size: 5 MB.
- `title` is required.

## API documentation files

- OpenAPI: `swagger.yaml`
- Postman collection: `postman/Clinic-Management.postman_collection.json`
- Database schema export: `database/schema.sql`

Import the Postman collection, set `baseUrl` to `http://localhost:3000`, then run register and login. The collection stores the returned token.

## Tests

```bash
npm test
```

These tests cover appointment status rules and report file checks. They do not need a running database.

## Example requests

Register a doctor:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Dr Meera Shah","email":"meera@example.com","password":"password1","role":"DOCTOR","specialization":"Cardiology"}'
```

Register a patient:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Asha Verma","email":"asha@example.com","password":"password1","role":"PATIENT"}'
```

Request an appointment:

```bash
curl -X POST http://localhost:3000/api/appointments \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"doctorId":1,"appointmentDate":"2026-12-30","reason":"Chest pain follow-up"}'
```
