# Clinic Management API

Backend REST API for a clinic management system. Patients manage their health profile, request appointments, and upload medical reports. Doctors search by specialization, manage appointment statuses, add clinical notes, and access a patient's profile and reports only after an accepted or completed appointment.

## Live Deployment

| Item | Value |
| --- | --- |
| Hosting | AWS EC2 |
| Public Elastic IP | `13.48.9.220` |
| Production Base URL | `https://13.48.9.220` |
| Health Check Endpoint | [https://13.48.9.220/api/health](https://13.48.9.220/api/health) |
| Local Development URL | `http://localhost:3000` |
| Application | Node.js 20+ and Express.js |
| Database | MySQL 8 |
| Container Management | Docker Compose |
| Reverse Proxy | Nginx (`nginx/1.28.3 (Ubuntu)` on EC2) |
| HTTPS | Let's Encrypt IP-address certificate via Certbot |

> Note: Production and local URLs are kept separate. The repository's Nginx config is a version-controlled template and is not automatically deployed to the live EC2 host.

## Stack

- Node.js 20+ & Express.js (`routes` → `controllers` → `services`)
- MySQL 8 (`mysql2/promise` connection pool)
- JWT authentication (short-lived access tokens + rotating SHA-256–hashed refresh tokens)
- `express-validator` for route-level request validation
- `express-rate-limit` for in-memory rate limiting
- Multer for medical report uploads (PDF, JPG, JPEG, PNG; max 5 MB)
- Nodemailer for non-blocking appointment email notifications
- Docker Compose & Nginx reverse proxy

## Architecture

```text
Internet (HTTPS: 13.48.9.220)
   |
   v
AWS EC2 — Elastic IP 13.48.9.220
  Security Group: inbound 80 & 443 open (3000 & 3306 closed publicly)
   |
   v
Nginx Reverse Proxy (ports 80 / 443, Let's Encrypt IP TLS certificate)
  - Terminates TLS on port 443
  - Serves /.well-known/acme-challenge/ on port 80 for Certbot renewals
  - Redirects normal HTTP traffic to HTTPS
  - Forwards X-Real-IP, X-Forwarded-For, X-Forwarded-Proto; client_max_body_size 15M
   |
   v
Docker: Node.js + Express API (127.0.0.1:3000, trust proxy = 1)
   |
   v
Docker: MySQL 8 (internal Docker network, DB_HOST=db, port 3306 private)
```

- **TLS termination:** Nginx terminates HTTPS on port `443` and proxies requests over loopback to the Express container bound strictly to `127.0.0.1:3000` (so public traffic cannot bypass Nginx).
- **Private database networking:** The Express container connects to MySQL through the internal Docker Compose network using hostname `db`. Port `3306` is not published publicly.

## Local Development

1. Install dependencies:

```bash
npm install
```

2. Copy the environment file and set your MySQL password along with two separate JWT secrets (`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`):

```bash
cp .env.example .env
```

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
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

For auto-reload during development, run `npm run dev`.

Local API base URL: `http://localhost:3000`. Health check: `GET http://localhost:3000/api/health`.

## Docker Compose

Start MySQL and the API locally with Docker:

```bash
docker compose up -d --build
```

The schema in `database/schema.sql` is applied automatically on first database volume initialization. In Docker Compose:

- `DB_HOST` defaults to `db` (the MySQL service hostname on the internal Docker network).
- The API binds to `127.0.0.1:3000` only.
- MySQL port `3306` stays private on the internal Docker network (not published to the host).

To send real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. If SMTP is unconfigured or fails, appointment creation and status updates still succeed.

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

## Production Deployment on EC2

This repository stores the deployment templates (`docker-compose.yml` and `deploy/nginx/clinic-api.conf`). Updating files in Git does **not** automatically change the running EC2 host or `/etc/nginx/`.

### 1. AWS Security Group

- Allow inbound **HTTP (`80`)** from `0.0.0.0/0` (and `::/0` if IPv6 is enabled).
- Allow inbound **HTTPS (`443`)** from `0.0.0.0/0` (and `::/0` if IPv6 is enabled).
- Restrict **SSH (`22`)** to your own IP.
- Keep ports **`3000`** and **`3306`** closed publicly.

### 2. Application & Docker Compose on EC2

```bash
cd ~/clinic-management-api
git pull origin main

# Ensure .env defines DB_HOST=db, DB_USER, DB_PASSWORD, DB_NAME,
# JWT_ACCESS_SECRET, and JWT_REFRESH_SECRET (never commit .env)
docker compose up -d --build --force-recreate api
docker compose ps
```

### 3. Nginx & Let's Encrypt IP Certificate Sequence

The Let's Encrypt IP-address certificate for `13.48.9.220` has **already been issued** on the EC2 server. Do not re-issue it unless you are provisioning a fresh server.

The complete setup sequence is:

1. **Install and configure Nginx on the EC2 host** (`sudo apt update && sudo apt install -y nginx`, `sudo mkdir -p /var/www/certbot`).
2. **Configure HTTP on port `80`** with `server_name 13.48.9.220;`.
3. **Configure the ACME challenge location** at `location ^~ /.well-known/acme-challenge/ { root /var/www/certbot; default_type text/plain; }` so HTTP-01 validation works over port `80`.
4. **Issue the Let's Encrypt IP-address certificate** (first-time setup only; requires Certbot 5.4+ and Let's Encrypt's 6-day `shortlived` profile with automatic renewal):
   ```bash
   sudo certbot certonly --preferred-profile shortlived \
     --webroot --webroot-path /var/www/certbot \
     --ip-address 13.48.9.220 \
     --deploy-hook "systemctl reload nginx"
   ```
5. **Enable the HTTPS server block on port `443`** once `/etc/letsencrypt/live/13.48.9.220/fullchain.pem` and `/etc/letsencrypt/live/13.48.9.220/privkey.pem` exist. EC2 runs `nginx/1.28.3 (Ubuntu)`, so use:
   ```nginx
   listen 443 ssl default_server;
   listen [::]:443 ssl default_server;
   http2 on;
   ```
   Proxy HTTPS traffic to `http://127.0.0.1:3000`.
6. **Redirect normal HTTP traffic to HTTPS** (`return 301 https://$host$request_uri;` inside port `80` `location /`) while keeping `/.well-known/acme-challenge/` accessible over HTTP for automatic certificate renewals.
7. **Copy/review the Nginx config template** (`deploy/nginx/clinic-api.conf` → `/etc/nginx/sites-available/clinic-api`, symlinked to `/etc/nginx/sites-enabled/clinic-api`).
8. **Validate the config:**
   ```bash
   sudo nginx -t
   ```
9. **Reload Nginx:**
   ```bash
   sudo systemctl reload nginx
   ```
10. **Verify HTTPS access:**
    ```bash
    curl -i https://13.48.9.220/api/health
    ```

> Note: When bootstrapping a brand-new server before the certificate files exist, temporarily comment out the port `443` server block and proxy port `80` `location /` to `http://127.0.0.1:3000` so `sudo nginx -t` passes for Certbot's initial issuance.

## Environment Variables

See [`.env.example`](.env.example). Never commit `.env` or real secrets.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` (`production` in Compose) | Runtime environment |
| `PORT` | No | `3000` | HTTP port the Express API listens on |
| `DB_HOST` | No | `127.0.0.1` (`db` in Compose) | MySQL hostname (`db` inside Docker Compose) |
| `DB_PORT` | No | `3306` | MySQL port |
| `DB_USER` | Yes in Compose (`:?`) | `root` (in app code & `migrate.js`) | MySQL username |
| `DB_PASSWORD` | Yes in Compose (`:?`) | empty string (in app code & `migrate.js`) | MySQL password (also sets `MYSQL_ROOT_PASSWORD` on first DB volume init) |
| `DB_NAME` | Yes in app code | `clinic_management` (in Compose) | MySQL database name (`database/schema.sql` creates `clinic_management`) |
| `JWT_ACCESS_SECRET` | Yes | — | Secret used to sign short-lived access tokens |
| `JWT_REFRESH_SECRET` | Yes | — | Separate secret used to sign rotating refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token lifetime |
| `UPLOAD_DIR` | No | `uploads` | Directory for uploaded report files |
| `SMTP_HOST` | No | empty (skips email) | SMTP server hostname |
| `SMTP_PORT` | No | `587` | SMTP server port |
| `SMTP_SECURE` | No | `false` | Use TLS (`true`/`false`) for SMTP |
| `SMTP_USER` | No | empty | SMTP username |
| `SMTP_PASS` | No | empty | SMTP password |
| `SMTP_FROM` | No | `clinic@localhost` | Sender address for notification emails |

*(All variables read by `src/config/env.js` and `src/db/migrate.js` are listed above and included as placeholders in `.env.example`.)*

## Authentication

Register or log in to receive a short-lived `accessToken` (default `15m`) and a rotating `refreshToken` (default `7d`). For backward compatibility, auth responses also include `token` aliased to `accessToken`.

Send the access token on protected requests as:

```http
Authorization: Bearer <accessToken>
```

- When an access token expires, protected endpoints return `401 Unauthorized` prompting a refresh.
- Call `POST /api/auth/refresh` with `{ "refreshToken": "<refreshToken>" }` to rotate the token pair. Refresh tokens are stored in MySQL as SHA-256 hashes (never plaintext). Presenting an already-revoked refresh token triggers reuse detection, revokes all active refresh tokens for that user, and returns `401 Unauthorized`.
- Call `POST /api/auth/logout` with `{ "refreshToken": "<refreshToken>" }` to revoke the token (idempotent `200 OK`).
- Register with `role` set to `PATIENT` or `DOCTOR`. A doctor must also send `specialization`.

## API Reference

All JSON responses follow `{ "success": true, ... }` or `{ "success": false, "message": "..." }` (validation failures also include `"errors": [...]`).

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Database connectivity health check (`200` healthy, `503` DB unreachable; excluded from rate limiting) |
| POST | `/api/auth/register` | Public | Register a patient or doctor; returns `accessToken`, `refreshToken`, and legacy `token` alias |
| POST | `/api/auth/login` | Public | Log in; returns `accessToken`, `refreshToken`, and legacy `token` alias |
| POST | `/api/auth/refresh` | Public | Rotate `refreshToken` and issue a new token pair (reusing a revoked token revokes all user sessions) |
| POST | `/api/auth/logout` | Public | Revoke the supplied `refreshToken` |
| GET | `/api/doctors?specialization=` | Authenticated | Search doctors by exact specialization (case-insensitive) |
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
| PATCH | `/api/notes/:id` | Note author | Edit a note (patients receive `403`) |
| DELETE | `/api/notes/:id` | Note author | Delete a note (patients receive `403`) |
| POST | `/api/reports` | Patient | Upload one report (`multipart/form-data`: `title` and `file`) |
| GET | `/api/reports` | Patient | List the patient's reports |
| GET | `/api/reports/:id/download` | Owner, or doctor with access | Download a report |
| DELETE | `/api/reports/:id` | Owning patient | Delete the report row and the stored file |

### Rate limiting

In-memory rate limiting is enabled via `express-rate-limit` (no extra environment variables required). Express uses `app.set('trust proxy', 1)` so client IPs are read accurately from Nginx's `X-Forwarded-For` header.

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
- Allowed types: PDF, JPG, JPEG, PNG (extension and MIME type must match).
- Maximum size: 5 MB (returns `413` if exceeded). Nginx allows `15M` request bodies to cover multipart overhead.
- `title` is required.

## Testing the Deployed API

- **Production Base URL:** `https://13.48.9.220`
- **Health Check:** [https://13.48.9.220/api/health](https://13.48.9.220/api/health)
- **Local Base URL:** `http://localhost:3000` (or `http://localhost:8080` when testing with `docker-compose.local-nginx.yml`)

### Health Check (`curl`)

```bash
curl -i https://13.48.9.220/api/health
```

### Postman Collection & Environments

1. Import the collection [`postman/Clinic-Management.postman_collection.json`](postman/Clinic-Management.postman_collection.json) (generated by [`scripts/build-postman.js`](scripts/build-postman.js)).
2. Import the four environment files from `postman/environments/`:

| Environment File | Postman Name | `baseUrl` | When to select it |
| --- | --- | --- | --- |
| [`local.postman_environment.json`](postman/environments/local.postman_environment.json) | `Clinic Management - Local` | `http://localhost:3000` | Node.js API running directly on your host (`npm start` / `npm run dev`) with local MySQL |
| [`docker-local.postman_environment.json`](postman/environments/docker-local.postman_environment.json) | `Clinic Management - Docker Local` | `http://localhost:3000` | API + MySQL running via `docker compose up -d --build` (no Nginx) |
| [`docker-nginx-local.postman_environment.json`](postman/environments/docker-nginx-local.postman_environment.json) | `Clinic Management - Docker + Nginx Local` | `http://localhost:8080` | Full local stack via `docker compose -f docker-compose.yml -f docker-compose.local-nginx.yml up -d --build` behind Nginx |
| [`production.postman_environment.json`](postman/environments/production.postman_environment.json) | `Clinic Management - Production` | `https://13.48.9.220` | Deployed API on AWS EC2 behind host-level Nginx with HTTPS |

3. Pick the matching environment from Postman's top-right environment dropdown before sending requests:
   - The collection default `baseUrl` remains **`http://localhost:3000`** if no environment is selected.
   - **Health Check** is at the top of the collection with **No Auth**.
   - Every environment contains its own placeholder variables (`accessToken` and `refreshToken` marked as `secret` with empty values, plus empty `doctorId`, `patientId`, `appointmentId`, `noteId`, and `reportId`) so switching environments stays isolated and clean.
   - Test scripts automatically save tokens and created resource IDs into the **active environment** (falling back to collection variables only when no environment is selected).
   - Protected requests send `Authorization: Bearer {{accessToken}}`; **Logout** revokes `{{refreshToken}}` and clears both token variables.

### Example Requests (Production)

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

Log in and receive `accessToken` + `refreshToken`:

```bash
curl -X POST https://13.48.9.220/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"asha@example.com","password":"password1"}'
```

Request an appointment using the access token:

```bash
curl -X POST https://13.48.9.220/api/appointments \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"doctorId":1,"appointmentDate":"2026-12-30","reason":"Chest pain follow-up"}'
```

Rotate tokens:

```bash
curl -X POST https://13.48.9.220/api/auth/refresh \
  -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"
```

Log out (revoke the refresh token):

```bash
curl -X POST https://13.48.9.220/api/auth/logout \
  -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"
```

## API Specification & Documentation Files

- **OpenAPI 3.0.3 spec:** [`swagger.yaml`](swagger.yaml) — static specification file only. **Interactive Swagger UI is not mounted on the Express server.** To browse it interactively, open `swagger.yaml` in Swagger Editor, Postman, Redoc, or a VS Code OpenAPI preview extension.
- **Postman collection:** [`postman/Clinic-Management.postman_collection.json`](postman/Clinic-Management.postman_collection.json)
- **Database schema export:** [`database/schema.sql`](database/schema.sql)

## Tests

```bash
npm test
```

The unit tests in [`tests/rules.test.js`](tests/rules.test.js) cover appointment status transition rules and report file validation checks. They do not require a running database.
