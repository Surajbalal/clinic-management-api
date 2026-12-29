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

The schema in `database/schema.sql` is applied automatically on the first database start. The API binds to `127.0.0.1:3000` (local-only, behind Nginx at `https://13.48.9.220` in production), and MySQL port `3306` remains private on the internal Docker network.

To send real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` before starting Compose. If SMTP is not configured, or if sending fails, the appointment is still saved and the status change is kept.

### Testing Nginx Reverse Proxy Locally

To test the Nginx proxy headers, timeouts, and upload size limit locally without changing `docker-compose.yml`:

```bash
docker compose -f docker-compose.yml -f docker-compose.local-nginx.yml up -d --build
curl -i http://localhost:8080/api/health
```

Stop the local stack when done:

```bash
docker compose -f docker-compose.yml -f docker-compose.local-nginx.yml down
```

## Production Architecture

```text
Internet (HTTPS: 13.48.9.220)
   |
   v
AWS EC2 — Elastic IP 13.48.9.220
  Security Group: inbound 80 & 443 open (3000 & 3306 closed publicly)
   |
   v
Nginx Reverse Proxy (ports 80/443, Let's Encrypt IP TLS certificate)
   |  (X-Real-IP, X-Forwarded-For, X-Forwarded-Proto; client_max_body_size 15M)
   v
Docker: Node.js + Express API (127.0.0.1:3000, trust proxy = 1)
   |
   v
Docker: MySQL 8 (internal Docker network, port 3306 private)
```

## Manual Production Deployment on EC2

Run these steps manually after merging this branch to `main`:

### 1. AWS Security Group

- In the EC2 Security Group **Inbound rules**:
  - Allow HTTP (`80`) from `0.0.0.0/0` (and `::/0` if IPv6 is enabled).
  - Allow HTTPS (`443`) from `0.0.0.0/0` (and `::/0` if IPv6 is enabled).
  - Keep SSH (`22`) restricted to your own IP.
  - **Do NOT open ports `3000` or `3306` publicly.**

### 2. Pull Code, Generate JWT Secrets, and Start Docker

```bash
cd ~/clinic-management-api
git pull origin main

# Generate two separate strong secrets for JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Update .env (set DB_HOST=db, DB_USER, DB_PASSWORD, DB_NAME, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET)
nano .env

# Rebuild and recreate the API container with the locked-down 127.0.0.1:3000 binding
docker compose up -d --build --force-recreate api
docker compose ps
```

### 3. Configure Nginx & Enable HTTPS (Let's Encrypt IP Certificate)

IP address certificates require **Certbot 5.4+** and use Let's Encrypt's **6-day `shortlived` profile** (Certbot handles automatic renewals using the `/.well-known/acme-challenge/` path kept open on port `80`).

```bash
# Install Nginx (if not already installed) and create the ACME webroot
sudo apt update
sudo apt install -y nginx
sudo mkdir -p /var/www/certbot

# Copy the version-controlled Nginx template and enable it
sudo cp deploy/nginx/clinic-api.conf /etc/nginx/sites-available/clinic-api
sudo ln -sf /etc/nginx/sites-available/clinic-api /etc/nginx/sites-enabled/clinic-api
sudo rm -f /etc/nginx/sites-enabled/default

# Test and reload Nginx
sudo nginx -t && sudo systemctl reload nginx

# Ensure Certbot 5.4+ is installed, then issue the Let's Encrypt IP certificate
sudo certbot certonly --preferred-profile shortlived --webroot --webroot-path /var/www/certbot --ip-address 13.48.9.220 --deploy-hook "systemctl reload nginx"

# Uncomment the HTTPS server block and the port 80 redirect in /etc/nginx/sites-available/clinic-api
sudo nano /etc/nginx/sites-available/clinic-api
sudo nginx -t && sudo systemctl reload nginx
```

### 4. Verify Production

```bash
curl -i https://13.48.9.220/api/health
```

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

Import the Postman collection, set `baseUrl` to `https://13.48.9.220` (or `http://localhost:3000` for local development), then run register and login. The collection stores `accessToken` and `refreshToken` automatically.

## Tests

```bash
npm test
```

These tests cover appointment status rules and report file checks. They do not need a running database.

## Example requests

Register a doctor:

```bash
curl -X POST https://13.48.9.220/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Dr Meera Shah","email":"meera@example.com","password":"password1","role":"DOCTOR","specialization":"Cardiology"}'
```

Register a patient:

```bash
curl -X POST https://13.48.9.220/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Asha Verma","email":"asha@example.com","password":"password1","role":"PATIENT"}'
```

Request an appointment:

```bash
curl -X POST https://13.48.9.220/api/appointments \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"doctorId":1,"appointmentDate":"2026-12-30","reason":"Chest pain follow-up"}'
```
