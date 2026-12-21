# WatchBear

Anti-money-laundering alerts, shown as pictures instead of rows.

WatchBear is a case workspace for compliance analysts. Five detection rules flag suspicious transfers (large values, high-risk countries, smurfing, pass-through and unusual partners), and every alert opens with a chart that shows the pattern behind it: money split to stay under a limit, funds passing straight through an account, or a sudden new partner abroad.

Live demo: [watchbear.ch](https://watchbear.ch). All data is synthetic.

Built in the Fundamentals of Web Engineering course at ETH Zurich by Aram Vartanian, Brian Rüegg, Jane Jehmlich and Kai Schmidli.

## How it works

```
Browser ──> Next.js (pages, charts) ──/api/*──> FastAPI (read-only) ──SQL──> PostgreSQL
```

- **Frontend** (`frontend/nextjs`): Next.js 16 with the app router, Tailwind CSS, React Query, MUI X charts and d3 maps. The landing page lives in `src/components/landing`, the app in `src/app` (dashboard, investigations, client and alert pages, rules).
- **API** (`backend/src/main.py`): FastAPI with eight GET endpoints for alerts, clients, rules, comments, the timeline and alert visualizations. Queries are parameterised, and the API refuses every request that is not a read.
- **Database**: PostgreSQL 15. On first start the backend creates the schema (`backend/script.sql`), loads the synthetic data from `backend/CSVs`, and adds a small demo seed (`backend/demo_seed.sql`) with escalated cases and comments.
- **Demo mode**: visitors can change alert statuses, escalate cases and write comments, but those changes are saved only in their own browser (`src/lib/demoStore.ts`). Nothing a visitor does reaches the shared database.

## Run it locally

You need Docker.

```bash
cp .env.example .env   # then set your own POSTGRES_PASSWORD
docker compose up -d --build
```

Open [localhost:3020](http://localhost:3020). The first start loads 2.4 million transactions for 10,000 clients and takes a minute or two.

For frontend work with hot reload, keep the database and API in Docker and run Next.js directly:

```bash
docker compose up -d postgres backend
cd frontend/nextjs
yarn install
BACKEND_URL=http://localhost:8081 yarn dev -p 3020
```

pgAdmin is available for local inspection with `docker compose --profile tools up -d pgadmin` at [localhost:5050](http://localhost:5050).

## Project layout

```
backend/
  src/main.py        API endpoints
  src/db_init.py     schema setup, CSV loading, demo seed
  script.sql         database schema
  demo_seed.sql      escalations and comments for the demo
  CSVs/              synthetic data (transactions are gzipped)
frontend/nextjs/
  src/app/           app pages and chart components
  src/components/    shared UI, landing page
  src/lib/           demo store and shared types
docker-compose.yml   Postgres, API and frontend
```

## Security notes

- Every service binds to `127.0.0.1`; in production a reverse proxy (Caddy) serves the site over HTTPS.
- The browser can reach only the five read-only API routes the app uses. API docs are off by default.
- Secrets come from `.env`, which is never committed.
