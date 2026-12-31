<p align="center">
  <img src="public/logo.png" alt="RKIVE logo" width="88">
</p>

<h1 align="center">RKIVE Frontend</h1>

<p align="center">Next.js web client for RKIVE, a research defense management and repository system for academic institutions.</p>

The client provides role-based workspaces for students, applicants, advisers, panelists, Department Heads, Deans, and administrators, along with the approved research repository.

## Key capabilities

- Role-based dashboards for students, advisers, panelists, Department Heads, Deans, and administrators
- Student and panel applicant registration with review status and corrections
- Panel nomination, defense application, review, and scheduling workspaces
- E-signature capture and consent, notifications, and signed document downloads
- Research repository browsing, search, bookmarks, and manuscript submission

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3
- Redux Toolkit and RTK Query
- React Toastify and Lucide icons

## Requirements

- Node.js 22.18+ or 24+ (the test suites import TypeScript directly)
- npm
- A running RKIVE API

## Setup

```bash
npm install
```

Create `.env.local` in this directory:

```env
NEXT_PUBLIC_HOST=http://localhost:8000
```

`NEXT_PUBLIC_HOST` is the API origin without `/api`; RTK Query appends `/api`.

## Run

```bash
npm run dev
```

Open `http://localhost:3000/auth/login`. Development output is written to `.next-dev`, while production builds use `.next`.

Production build:

```bash
npm run build
npm start
```

## GitHub deployment

Vercel builds production from `main` in `JunJayr/rkive-front`. Check the
deployment status on the pushed commit before testing `/auth/login`. No
manual CLI deployment is needed for normal updates.

Set `RKIVE_API_ORIGIN` in the Vercel production environment to the backend
HTTPS origin without a trailing slash. The `/api/` rewrite keeps session
cookies on the frontend domain. Keep `NEXT_PUBLIC_HOST` for local development.
Preview deployments require a separately configured API origin.

## Checks

```bash
npx tsc --noEmit
npm run lint
node --test tests/*.mjs
npm run build
```

## Role areas

- Authentication: `/auth/login`, `/auth/register`
- Student / applicant: `/user/...`
- Adviser: `/faculty/...`
- Panelist: `/panel/...`
- Department Head: `/department-head`
- Dean: `/dean`
- Administrator: `/admin/...`
- Profile and e-signature: `/profile`

## Documentation

- [Authentication and registration](AUTHENTICATION.md)
- [Backend repository](https://github.com/JunJayr/rkive-back)
