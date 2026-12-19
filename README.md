# RKIVE Frontend

Next.js client for RKIVE, a research defense management system. It provides role-specific dashboards and review drawers for students, advisers, panelists, Department Heads, Deans, and administrators, including signature consent, defense scheduling, and signed document downloads.

## Tech Stack

- Next.js 15 (App Router) and React 19
- TypeScript
- Tailwind CSS 3
- Redux Toolkit and RTK Query
- React Toastify, Lucide icons, Framer Motion

## Prerequisites

- Node.js 22.18+ or 24+
- npm
- A running RKIVE API

## Setup

```bash
npm install
```

Create `.env.local`:

```env
NEXT_PUBLIC_HOST=http://localhost:8000
```

`NEXT_PUBLIC_HOST` is the API origin without `/api`. RTK Query appends `/api` itself.

## Running Locally

```bash
npm run dev
```

Open `http://localhost:3000/auth/login`. The development server writes to `.next-dev`, while production builds use `.next`.

Production build:

```bash
npm run build
npm start
```

## Checks

```bash
npx tsc --noEmit   # typecheck
npm run lint       # ESLint
node --test tests/*.mjs
npm run build      # production build
```

The `tests/*.mjs` suites import TypeScript modules directly, so they require a Node version with type stripping enabled by default (22.18+ or 24+).

## Routes

| Area | Path |
| --- | --- |
| Authentication | `/auth/login`, `/auth/register` |
| Student / applicant | `/user/...` |
| Adviser | `/faculty/...` |
| Panelist | `/panel/...` |
| Department Head | `/department-head` |
| Dean | `/dean` |
| Administrator | `/admin/...` |
| Profile and e-signature | `/profile` |

## Project Structure

```text
rkive_front/
├── app/                  # App Router routes grouped by role
├── components/
│   ├── common/           # shared UI, dashboards, workflow drawers
│   └── utils/
├── constants/
├── hooks/
├── redux/
│   ├── features/         # auth API slice and auth state
│   ├── services/         # RTK Query base API
│   └── store.ts
├── styles/
├── tests/                # node:test suites
├── public/
├── next.config.ts
└── tailwind.config.ts
```

Workflow API types and mutations live in `redux/features/authApiSlice.ts`. Shared review UI lives in `components/common/workflow/`.

## Additional Documentation

- [Authentication and registration](AUTHENTICATION.md)
