# MediSlot Clinic Appointment Booking System

## Examination details

- **Examination:** ITUE301 – SET B
- **Roll number:** 24DCE141
- **Batch:** C

## Technology stack

- Frontend: React and Vite
- Backend: Node.js and Express.js
- Database: MongoDB with Mongoose

## Initial setup

Install dependencies in each application folder:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

In another terminal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

The frontend development server prints its local URL. The backend listens on
port 5000 by default. Set `MONGO_URI` and a private `JWT_SECRET` in `backend/.env` to the MongoDB
connection string for your local development database before adding database
features. Set `CORS_ORIGIN` to the frontend origin when it differs from
`http://localhost:5173`.

Environment example files contain configuration placeholders only. Do not put
real credentials in source control.

## Seed doctor data

After configuring `backend/.env` and connecting to the intended development
database, run the repeatable seed script from the backend folder:

```powershell
npm run seed
```

The script inserts three sample doctors, including one unavailable doctor, and
leaves matching existing doctor records unchanged.

## REST API maturity

The API reaches **Richardson Maturity Model Level 2**, using resource-oriented URLs, HTTP methods, and meaningful status codes.
It does not claim Level 3 because hypermedia links and discoverable state transitions are not implemented.

## Frontend API and build evidence

Set `VITE_API_URL` in `frontend/.env` to the Express API base URL. The safe
example in `frontend/.env.example` uses `http://localhost:5000/api`.

The current frontend production build emits these JavaScript chunks:

| Chunk | Size | Gzip size |
|---|---:|---:|
| Main application | 329.33 kB | 106.99 kB |
| Lazy-loaded DoctorPanel | 0.34 kB | 0.23 kB |

These sizes were measured from the Vite production build. A comparable
pre-lazy-loading Task 1 build baseline is not present in the repository
history; that baseline needs to be measured before reporting a before/after
comparison.



## Cache performance evidence

Doctor list caching uses a 60-second TTL.

| Request | Run 1 | Run 2 | Run 3 | Average |
|---|---:|---:|---:|---:|
| Cache MISS | Not measured | Not measured | Not measured | Pending |
| Cache HIT | Not measured | Not measured | Not measured | Pending |

Replace these entries with actual Postman response times after testing.
The API response includes the `X-Cache` header to distinguish MISS and HIT.

## Scaling analysis

The application currently uses in-memory NodeCache and EventEmitter, which are local to one server process. With three API instances behind a load balancer, cache contents and invalidation would not be shared. A distributed Redis cache with shared invalidation or pub/sub would solve this. EventEmitter should be replaced with a message broker or distributed queue for reliable reminders. Database-level atomic constraints or transactions are also needed to prevent simultaneous bookings of the same slot across instances.
