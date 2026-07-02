# Nearby — meet people around you, right now

A location-based dating app. Users set their location, flip on "available to
meet now" with a time window, and browse other available people nearby
sorted by distance. Mutual likes create a match with real-time chat.

## How it works

- **Discovery is availability-gated.** You only show up to others (and only
  see others) while `isAvailableNow` is true and hasn't expired
  (`availableUntil`). This is the core mechanic: it's not a static swipe
  deck, it's "who's free to meet nearby right now."
- **Geospatial matching.** Locations are stored as GeoJSON points with a
  MongoDB `2dsphere` index; discovery uses `$geoNear` to sort candidates by
  distance within a configurable radius (default 5km, max 50km).
- **Matching.** Liking someone records a `Like`. When both sides have liked
  each other, a `Match` is created and both users are notified over
  Socket.io.
- **Chat.** Messages are scoped to a match and persisted; delivery is
  real-time via Socket.io rooms (`match:<id>`), with REST endpoints for
  history.

## Stack

- **Backend**: Node.js, Express, MongoDB/Mongoose, JWT auth, Socket.io.
- **Frontend**: React (Vite), React Router, socket.io-client.

## Project layout

```
backend/
  models/        User, Like, Match, Message (Mongoose schemas)
  controllers/   auth, users, discovery (nearby), matches, messages
  routes/        Express routers, wired to controllers
  middleware/    JWT auth guard, request validation, error handling
  sockets/       Socket.io auth + room wiring
  tests/         Jest + Supertest integration tests (mongodb-memory-server)
frontend/
  src/context/   AuthContext (JWT/session), SocketContext
  src/pages/     Login, Signup, Profile, Nearby, Matches, Chat
  src/api/       fetch-based API client
```

## Running locally

### Option A: Docker Compose

```
docker compose up --build
```

Backend on `:5000`, frontend on `:5173`, MongoDB on `:27017`.

### Option B: Manually

Requires Node 18+ and a MongoDB instance.

```
# Backend
cd backend
cp .env.example .env   # edit MONGODB_URI / JWT_SECRET as needed
npm install
npm run dev             # http://localhost:5000

# Frontend (separate shell)
cd frontend
cp .env.example .env    # set VITE_API_URL if backend isn't on :5000
npm install
npm run dev              # http://localhost:5173
```

### Backend tests

```
cd backend
npm test
```

Tests spin up an in-memory MongoDB (`mongodb-memory-server`), so no external
database is needed. First run downloads a MongoDB binary (~80MB).

## Core API

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account (name, email, password, DOB, gender, interestedIn) |
| POST | `/api/auth/login` | Log in, returns JWT |
| GET | `/api/users/me` | Current user profile |
| PATCH | `/api/users/me` | Update bio/city/photos/preferences |
| PATCH | `/api/users/me/location` | Set current lat/lng |
| PATCH | `/api/users/me/availability` | Toggle "available to meet now" + duration |
| GET | `/api/users/nearby?radius=` | Nearby available users, sorted by distance |
| POST | `/api/matches/like/:userId` | Like a user (mutual like → match) |
| POST | `/api/matches/pass/:userId` | Pass on a user |
| GET | `/api/matches` | List your matches |
| GET | `/api/messages/:matchId` | Message history for a match |
| POST | `/api/messages/:matchId` | Send a message (also broadcast over Socket.io) |

All routes except `/api/auth/*` require `Authorization: Bearer <token>`.

## Notes / things to harden before real-world use

- Photo upload is a plain URL string field — wire up real image upload
  (e.g. S3 + signed URLs) before shipping.
- No rate limiting, reporting/moderation, or push notifications yet.
- `availableUntil` is checked at query time; a scheduled job to flip
  `isAvailableNow` off would keep data tidier but isn't required for
  correctness since discovery already filters on the timestamp.
