# EventHive API

EventHive is a REST API for discovering events and booking tickets. It is built with Express 5 and TypeScript, uses PostgreSQL through parameterized `pg` queries, and follows a layered route → controller → service → repository structure.

## Tech stack

- Node.js and TypeScript
- Express 5
- PostgreSQL with `pg` (no ORM)
- Zod request validation
- JWT authentication
- bcrypt password hashing

## Features

- Attendee and organizer registration and login
- Public event listing, search, and event details
- Organizer event creation, editing, and deletion
- Seat-aware ticket bookings and cancellations
- Role-based authentication and resource ownership checks
- Transactional booking and event seat updates

## Setup

Requirements: Node.js and a reachable PostgreSQL database.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a local `.env` file using the template below. Set a strong, private `JWT_SECRET` and a valid PostgreSQL `DATABASE_URL`.
3. Create the database named in `DATABASE_URL`, then initialize its tables:
   ```bash
   npm run migrate
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```

The API is mounted at `/api/v1`. The default port is `3000`.

### Environment variables

```env
DATABASE_URL=postgresql://user:password@localhost:5432/eventhive
JWT_SECRET=replace-this-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=3000
```

`DATABASE_URL` and `JWT_SECRET` are required. The server fails at startup with a clear error if either is missing. `JWT_EXPIRES_IN` and `PORT` are optional.

### Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Run the API with `tsx` watch mode |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled server |
| `npm run migrate` | Create the database tables |

## Deployment

- **Live URL:** https://assignment-2-level-2-murex.vercel.app (API base: `/api/v1`)
- **Interview video link:** https://drive.google.com/drive/folders/1J7DiqyDc-K5V9FvYahWmR2RUVoUZ8857?usp=drive_link

### Deploying to Vercel

- Push the repository to GitHub and import it in the Vercel dashboard. Use the Express framework preset with no custom build settings.
- Set these environment variables for the Production environment: `DATABASE_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN`. `PORT` is not needed on Vercel.
- Run `npm run migrate` once against the production database so the tables exist. On Vercel the entry point is `src/app.ts`, so `initializeDatabase()` in `src/server.ts` does not run.
- If deployment protection is enabled, turn it off so the public production URL is reachable.

## API reference

All responses are JSON. Send `Content-Type: application/json` with JSON request bodies. Protected routes require `Authorization: Bearer <token>`. Signup and login are public. The `organizer` and `attendee` roles are assigned at signup; signup defaults to `attendee`.

Validation errors use this format:

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [
    { "field": "tickets_booked", "message": "Must be at least 1" }
  ]
}
```

### 1. Sign up

**POST** `/api/v1/auth/signup`  
**Access:** Public  
**Headers:** `Content-Type: application/json`

Request:

```json
{
  "name": "Avery Smith",
  "email": "avery@example.com",
  "password": "secret123",
  "role": "attendee"
}
```

Success (`201`):

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Avery Smith",
    "email": "avery@example.com",
    "role": "attendee",
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` validation error (including a missing or non-object body); `409` email already registered.

### 2. Log in

**POST** `/api/v1/auth/login`  
**Access:** Public  
**Headers:** `Content-Type: application/json`

Request:

```json
{ "email": "avery@example.com", "password": "secret123" }
```

Success (`200`):

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<jwt>",
    "user": {
      "id": 1,
      "name": "Avery Smith",
      "email": "avery@example.com",
      "role": "attendee"
    }
  }
}
```

**Errors:** `400` validation error; `401` invalid email or password.

### 3. Create an event

**POST** `/api/v1/events`  
**Access:** Authenticated organizer  
**Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

Request:

```json
{
  "title": "TypeScript Summit",
  "description": "A day of talks and workshops.",
  "category": "Technology",
  "date": "2026-09-10T09:00:00.000Z",
  "location": "Downtown Hall",
  "total_seats": 150,
  "price": 25
}
```

Success (`201`):

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Summit",
    "description": "A day of talks and workshops.",
    "category": "Technology",
    "date": "2026-09-10T09:00:00.000Z",
    "location": "Downtown Hall",
    "total_seats": 150,
    "available_seats": 150,
    "price": "25.00",
    "organizer_id": 2,
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` validation error; `401` missing or invalid token; `403` user is not an organizer.

### 4. List and search events

**GET** `/api/v1/events`  
**Access:** Public  
**Headers:** None
**Request body:** None

Optional query parameter: `search` searches event titles and descriptions, for example `/api/v1/events?search=TypeScript`.

Success (`200`):

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Summit",
      "description": "A day of talks and workshops.",
      "category": "Technology",
      "date": "2026-09-10T09:00:00.000Z",
      "location": "Downtown Hall",
      "total_seats": 150,
      "available_seats": 150,
      "price": "25.00",
      "organizer_id": 2,
      "created_at": "2026-01-15T12:00:00.000Z",
      "updated_at": "2026-01-15T12:00:00.000Z"
    }
  ]
}
```

**Errors:** No endpoint-specific client error responses.

### 5. Get event details

**GET** `/api/v1/events/:id`  
**Access:** Public  
**Headers:** None
**Request body:** None

Success (`200`):

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Summit",
    "description": "A day of talks and workshops.",
    "category": "Technology",
    "date": "2026-09-10T09:00:00.000Z",
    "location": "Downtown Hall",
    "total_seats": 150,
    "available_seats": 150,
    "price": "25.00",
    "organizer_id": 2,
    "organizer": {
      "id": 2,
      "name": "Morgan Lee",
      "email": "morgan@example.com"
    },
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` invalid id; `404` event not found.

### 6. Update an event

**PATCH** `/api/v1/events/:id`  
**Access:** Authenticated organizer who owns the event  
**Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

Provide at least one of `title`, `description`, `category`, `date`, `location`, `total_seats`, or `price`. Any other keys are ignored.

Request:

```json
{ "total_seats": 180, "price": 30 }
```

Success (`200`):

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Summit",
    "description": "A day of talks and workshops.",
    "category": "Technology",
    "date": "2026-09-10T09:00:00.000Z",
    "location": "Downtown Hall",
    "total_seats": 180,
    "available_seats": 180,
    "price": "30.00",
    "organizer_id": 2,
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-16T12:00:00.000Z"
  }
}
```

**Errors:** `400` invalid id, validation error, or requested seats below confirmed tickets sold; `401` missing or invalid token; `403` user is not an organizer or does not own the event; `404` event not found.

### 7. Delete an event

**DELETE** `/api/v1/events/:id`  
**Access:** Authenticated organizer who owns the event  
**Headers:** `Authorization: Bearer <token>`
**Request body:** None

Success (`200`):

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Errors:** `400` invalid id or event has confirmed bookings; `401` missing or invalid token; `403` user is not an organizer or does not own the event; `404` event not found.

### 8. Create a booking

**POST** `/api/v1/bookings`  
**Access:** Authenticated user  
**Headers:** `Authorization: Bearer <token>`, `Content-Type: application/json`

Request:

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Success (`201`):

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 3,
    "tickets_booked": 2,
    "total_price": "50.00",
    "status": "confirmed",
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` validation error, event has passed, or insufficient seats; `401` missing or invalid token; `403` user is booking their own event; `404` event not found.

### 9. List the current user's bookings

**GET** `/api/v1/bookings`  
**Access:** Authenticated user  
**Headers:** `Authorization: Bearer <token>`
**Request body:** None

Success (`200`):

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Summit",
        "date": "2026-09-10T09:00:00.000Z",
        "location": "Downtown Hall"
      },
      "tickets_booked": 2,
      "total_price": "50.00",
      "status": "confirmed",
      "created_at": "2026-01-15T12:00:00.000Z"
    }
  ]
}
```

**Errors:** `401` missing or invalid token.

### 10. Cancel a booking

**PATCH** `/api/v1/bookings/:id/cancel`  
**Access:** Authenticated booking owner  
**Headers:** `Authorization: Bearer <token>`
**Request body:** None

Success (`200`):

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 3,
    "tickets_booked": 2,
    "total_price": "50.00",
    "status": "cancelled",
    "created_at": "2026-01-15T12:00:00.000Z",
    "updated_at": "2026-01-16T12:00:00.000Z"
  }
}
```

**Errors:** `400` invalid id or event has started; `401` missing or invalid token; `403` booking belongs to another user; `404` booking not found; `409` booking is already cancelled.

## Business rules

- When an organizer changes `total_seats`, `available_seats` is recalculated as the new total minus confirmed tickets already sold. The total cannot be reduced below confirmed tickets.
- An event with confirmed bookings cannot be deleted.
- A booking can only be cancelled by its owner, before the event starts, and only once. Cancelling restores the booked seats.
- Organizers cannot book their own events.
