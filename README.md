# Student Project Management Platform

A full-stack academic project management platform built for college students, faculty guides, and university administrators. Supports project creation, team collaboration, document submissions (PDF, DOCX, PPTX), progress tracking, faculty review feedback, and role-based administration.

## Architecture & Directory Structure

```
.
├── backend/
│   ├── config/          # Environment & Supabase / local SQLite client configuration
│   ├── controllers/     # Request handlers for auth, projects, teams, documents, feedback, admin
│   ├── middleware/      # Authentication, role-based access control, upload validation
│   ├── routes/          # Express Router modules mounted under /api
│   ├── services/        # Persistence & storage abstraction (Supabase + local SQLite fallback)
│   ├── utils/           # Input validators, password hashing, token helpers
│   └── app.ts           # Express app assembly
├── database/
│   ├── schema.sql       # PostgreSQL tables, indexes, constraints, triggers
│   ├── policies.sql     # Supabase Row Level Security (RLS) & storage policies
│   └── storage_setup.md # Supabase Storage bucket configuration guide
├── src/
│   ├── components/      # Reusable UI primitives, status indicators, modals, tables
│   ├── context/         # AuthContext (in-memory Bearer token + session restoration)
│   ├── layouts/         # Responsive sidebar + top bar application shell
│   ├── pages/           # All 12 role-scoped pages (Dashboards, Projects, Teams, Docs, Feedback, Users)
│   ├── services/        # Typed REST API client
│   ├── App.tsx          # React Router & protected role routes
│   └── main.tsx         # Application entry point
├── server.ts            # Full-stack Express + Vite server entrypoint
├── .env.example         # Environment variable template
└── package.json
```

## Running Locally in Visual Studio Code

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your Supabase project credentials in `.env`:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_ANON_KEY`: Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key (kept strictly on the backend)
- `SUPABASE_STORAGE_BUCKET`: `project-documents`

> **Zero-Config Local Preview Mode:** If `SUPABASE_URL` is not configured, the Express backend automatically runs against a persistent local SQLite relational database (`data/platform.db`) and local disk storage (`uploads/`) with full `scrypt` password hashing, signed session tokens, and identical role-based authorization.

### 3. Configure Supabase Database & Storage

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run `database/schema.sql`.
3. Follow `database/storage_setup.md` to create the private `project-documents` bucket.
4. Run `database/policies.sql` in the **SQL Editor** to enable Row Level Security policies.

### 4. Start the Application

```bash
npm run dev
```

The Express API and Vite frontend run together at `http://localhost:3000`.

### 5. First-Run Admin Account

When starting with an empty database, visit `/login` and use the **Initial Admin Setup** form to create the primary administrator account (or register Student and Faculty accounts via `/register`). Administrators can then assign faculty guides to projects and manage user roles from `/admin/users`.

## REST API Endpoints

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/setup-admin`, `GET /api/auth/me`, `GET /api/auth/bootstrap-status`
- **Projects**: `GET /api/projects`, `GET /api/projects/:id`, `POST /api/projects`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`
- **Teams**: `GET /api/projects/:id/team`, `POST /api/projects/:id/team`, `DELETE /api/projects/:id/team/:studentId`, `GET /api/students/directory`
- **Documents**: `GET /api/documents`, `GET /api/projects/:id/documents`, `POST /api/projects/:id/documents`, `GET /api/documents/:id/download`, `DELETE /api/documents/:id`
- **Feedback**: `GET /api/feedback`, `GET /api/projects/:id/feedback`, `POST /api/projects/:id/feedback`
- **Faculty**: `GET /api/faculty/projects`, `PUT /api/projects/:id/assign-faculty`
- **Admin**: `GET /api/admin/users`, `GET /api/admin/projects`, `PUT /api/admin/users/:id/role`, `DELETE /api/admin/users/:id`
