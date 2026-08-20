# Case Tracker — Backend API

The RESTful API service for **Case Tracker**, handling authentication, role-based authorization, case lifecycle workflows, file uploads, comments, and immutable audit logs.

Built with **Node.js**, **Express**, **MongoDB**, and **Mongoose**.

---

## Features

- **Authentication & RBAC:**
  - JWT (JSON Web Tokens) with configurable expiry.
  - Password hashing using `bcryptjs`.
  - Role-Based Access Control (`Manager` vs `Agent`).
- **Deterministic State Machine:**
  - Strict lifecycle validation (`backend/utils/transitions.js`):
    - `New` ➔ `Assigned` (Manager only)
    - `Assigned` ➔ `In Progress` (Assigned Agent only)
    - `In Progress` ➔ `Submitted` (Assigned Agent only)
    - `Submitted` ➔ `Cleared` / `Discrepant` (Manager only)
  - Reassignment allowed only in `Assigned` and `In Progress` states.
- **Append-Only Audit Trail:**
  - Automatic audit log creation on every status transition, assignment, verdict, and upload.
- **File Management:**
  - Multipart upload handler using `multer` with configurable file size limits and mimetype checks.
  - Secure static serving and stream download endpoint.
- **Input Validation & Error Handling:**
  - Request body sanitation and rule checking with `express-validator`.
  - Centralized error-handling middleware for consistent JSON error responses.

---

## Tech Stack

- **Runtime:** Node.js (v18+)
- **Framework:** Express.js 4
- **Database:** MongoDB / Mongoose ODM
- **Security & Auth:** `jsonwebtoken`, `bcryptjs`, `cors`
- **Validation:** `express-validator`
- **File Uploads:** `multer`
- **Logging & Utilities:** `morgan`, `dotenv`

---

## Project Structure

```
backend/
├── config/
│   └── db.js                 # MongoDB connection logic (local or Atlas)
├── controllers/
│   ├── authController.js     # Login and user verification
│   ├── caseController.js     # Case CRUD, status transitions, verdicts
│   ├── commentController.js  # Add and fetch comments
│   ├── documentController.js # File upload and secure download
│   └── userController.js     # Agent listing and user lookup
├── middleware/
│   ├── auth.js               # JWT verification middleware
│   ├── roleCheck.js          # Role-based route authorization
│   ├── upload.js             # Multer storage configuration and filters
│   └── errorHandler.js       # Centralized error handler
├── models/
│   ├── User.js               # User accounts (Manager, Agent)
│   ├── Case.js               # Core case entity and status tracking
│   ├── Document.js           # File metadata and case references
│   ├── Comment.js            # Team notes and discussions
│   └── AuditLog.js           # Historical immutable action logs
├── routes/
│   ├── authRoutes.js         # /api/auth
│   ├── caseRoutes.js         # /api/cases
│   ├── documentRoutes.js     # /api/documents
│   └── userRoutes.js         # /api/users
├── utils/
│   └── transitions.js        # State machine transition rules & helpers
├── uploads/                  # Local directory for stored files
├── seed.js                   # Demo data seeder script
├── server.js                 # Express server bootstrap
├── .env.example              # Environment variables template
└── package.json
```

---

## Environment Variables

All configurations are read from `backend/.env`:

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | Port the Express server listens on | `5000` |
| `NODE_ENV` | Environment mode (`development` / `production`) | `development` |
| `MONGO_URI` | MongoDB connection URI (local or Atlas) | `mongodb://127.0.0.1:27017/case-tracker` |
| `JWT_SECRET` | Secret key used to sign JSON Web Tokens | `your_super_secret_jwt_key` |
| `JWT_EXPIRES_IN` | Duration before JWT expires | `7d` |
| `CLIENT_ORIGIN` | Allowed CORS frontend origins (comma-separated) | `http://localhost:5173,https://your-app.netlify.app` |
| `MAX_FILE_SIZE_MB` | Maximum allowed file upload size in MB | `10` |
| `SEED_MANAGER_EMAIL` | Manager email created by `npm run seed` | `manager@demo.com` |
| `SEED_MANAGER_PASSWORD` | Manager password created by `npm run seed` | `Manager@123` |
| `SEED_AGENT_EMAIL` | Agent 1 email created by `npm run seed` | `agent@demo.com` |
| `SEED_AGENT_PASSWORD` | Agent 1 password created by `npm run seed` | `Agent@123` |
| `SEED_AGENT2_EMAIL` | Agent 2 email created by `npm run seed` | `agent2@demo.com` |
| `SEED_AGENT2_PASSWORD` | Agent 2 password created by `npm run seed` | `Agent2@123` |

---

## Getting Started

### 1. Installation

```bash
cd backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Open .env and set your MONGO_URI, JWT_SECRET, and CLIENT_ORIGIN
```

### 3. Seed Database

Populate demo users (1 Manager, 2 Agents) and a sample case:

```bash
npm run seed
```

### 4. Run the Server

```bash
# Development mode (with auto-restart via nodemon)
npm run dev

# Production start
npm start
```

API will be live at `http://localhost:5000`.

---

## API Endpoints

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

### Authentication & Users
| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | No | — | Log in with email and password |
| `GET` | `/api/auth/me` | Yes | Any | Return logged-in user details |
| `GET` | `/api/users?role=Agent` | Yes | Manager | List users filtered by role |

### Case Management
| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| `POST` | `/api/cases` | Yes | Manager | Create a new case |
| `GET` | `/api/cases` | Yes | Any | List cases with search, filter, and pagination |
| `GET` | `/api/cases/:id` | Yes | Owner/Manager | Get case details, documents, comments, and audit log |
| `PATCH` | `/api/cases/:id/assign` | Yes | Manager | Assign or reassign case to an agent |
| `PATCH` | `/api/cases/:id/status` | Yes | Agent | Update status (`In Progress` or `Submitted`) |
| `PATCH` | `/api/cases/:id/verdict` | Yes | Manager | Final verdict (`Cleared` or `Discrepant`) |

### Documents & Comments
| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| `POST` | `/api/cases/:id/documents` | Yes | Agent | Upload supporting evidence file |
| `GET` | `/api/documents/:docId/download` | Yes | Owner/Manager | Download uploaded file |
| `POST` | `/api/cases/:id/comments` | Yes | Owner/Manager | Post a comment/note on a case |
| `GET` | `/api/health` | No | — | Healthcheck status endpoint |

---

## Deployment (Render / Railway)

1. Connect the backend repository to your host (e.g. Render Web Service).
2. Set build command: `npm install`
3. Set start command: `npm start`
4. Configure all environment variables in the host dashboard (`MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, etc.).
5. Run `npm run seed` once to initialize demo accounts on the production database.
