# SafeRide backend

Node.js + Express 5 + MySQL 8 API for the SafeRide school bus tracker.

## Setup

1. **Install dependencies**
   ```powershell
   cd backend
   npm install
   ```
2. **Configure** – copy `.env.example` to `.env` and set at least `DB_PASSWORD` and `JWT_SECRET`.
   ```powershell
   Copy-Item .env.example .env
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # paste into JWT_SECRET
   ```
3. **Create the database, tables and demo data**
   ```powershell
   npm run db:setup     # safe to re-run; seeds only an empty database
   npm run db:reset     # drops all SafeRide tables and starts over
   ```
4. **Run the API** (http://localhost:4000)
   ```powershell
   npm run dev          # restarts on file changes
   ```
5. **Run the React app** in another terminal from the project root:
   ```powershell
   npm run dev          # http://localhost:5181, proxies /api and /uploads to :4000
   ```

Demo logins: `admin@saferide.com / admin123`, `ravi@saferide.com / driver123`, `priya@parent.com / parent123`
(`meena@parent.com` is a pending parent for testing approval).

## How it works

| Piece | Where |
|---|---|
| Schema (10 tables) | `sql/schema.sql` |
| Demo data | `src/seed.js` |
| Auth (bcrypt + JWT, rate-limited login) | `src/routes/auth.js`, `src/middleware/auth.js` |
| Role-filtered data snapshot | `src/services/state.js` → `GET /api/state` |
| Live updates (Server-Sent Events) | `src/realtime.js` → `GET /api/events` |
| Distance alerts + auto-drop | `src/services/trips.js` |
| Image uploads (saved to `uploads/`) | `src/services/uploads.js` |

- The driver's device (simulation or GPS) posts the bus position to `POST /api/buses/:id/trip/position` about once a second.
- The server checks every boarded student against the distances their parent chose (2 km, 1.5 km, 1 km). It sends each alert once per day, using the `alert_flags` table to remember which ones went out. If auto-drop is on, it also marks a student dropped when the bus comes within 120 m of their home.
- Every write broadcasts a `changed` event, and clients then re-fetch `/api/state`. Bus positions are sent only to admins, that bus's driver and its students' parents.
- Permissions are checked on the server:
  - Drivers can only change their own bus and its students.
  - Parents can only see their own children and set their children's home location.
  - Only admins can approve parents, assign drivers or move students between buses.
- If no position arrives for 2 minutes, the server marks the trip offline.

## API

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/login`, `/api/auth/register` | public |
| GET | `/api/state`, `/api/events?token=` | signed in |
| POST | `/api/notifications/read` | signed in |
| PUT | `/api/me/alert-prefs` | parent |
| POST / PATCH / DELETE | `/api/users`, `/api/users/:id/status`, `/api/users/:id` | admin |
| POST / DELETE | `/api/buses`, `/api/buses/:id` | admin |
| PUT | `/api/buses/:id/driver` | admin |
| PATCH / PUT | `/api/buses/:id`, `/api/buses/:id/stops` | admin, bus driver |
| POST / DELETE | `/api/buses/:id/images`, `/api/buses/:id/images/:index` | admin, bus driver |
| POST / DELETE | `/api/buses/:id/attendance/board-all`, `/api/buses/:id/attendance/today` | admin, bus driver |
| POST | `/api/buses/:id/trip/start` · `/position` · `/stop` | admin, bus driver |
| POST / PATCH / DELETE | `/api/students`, `/api/students/import`, `/api/students/:id` | admin, driver (own bus) |
| POST | `/api/students/:id/attendance` | admin, driver (own bus) |
| PUT | `/api/students/:id/home` | the child's parent |
| POST | `/api/admin/reset-demo` | admin (off in production unless `ALLOW_DEMO_RESET=true`) |

## Production notes

- Set `NODE_ENV=production` and a strong `JWT_SECRET`. The server refuses to start without one.
- Serve over HTTPS. The SSE stream sends the JWT in the query string because `EventSource` can't set headers.
- Serve the built front-end (`npm run build` → `dist/`) and the API from the same origin, or reverse-proxy `/api` and `/uploads` to this server.
- Put the server behind HTTP/2 (most reverse proxies do this). Each open tab holds one SSE connection, and HTTP/1.1 browsers allow only about 6 per host.
