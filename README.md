# WatchBear

Anti-money-laundering alerts, shown as pictures instead of rows.

**Live demo: [watchbear.ch](https://watchbear.ch)**, with 10,000 synthetic clients, 2.4 million transactions and 55,530 alerts. All data is made up.

## Why

Banks run rules over every transaction to catch money laundering. Each hit becomes an alert, and a compliance officer has to decide whether it is real. Today that usually means a table of transactions, a spreadsheet export and a lot of scrolling, just to work out what actually happened. Most of the time goes into reconstructing the story, not judging it.

WatchBear turns that story into a picture. Open an alert and you see the pattern behind it straight away: money split into small payments to stay under a limit, funds that arrive and leave again within days, or a client who suddenly starts paying a new partner abroad.

## What it does

- **Rapid triage.** Filter and sort the alert queue by rule, status, amount and date, and see on the dashboard where alerts pile up over time.
- **One place to work a case.** Set a status, escalate a case and leave comments for the next analyst, right next to the evidence.
- **Explainable alerts.** Every alert names the rule it broke and opens on the transactions behind it, drawn as a chart.

## The five rules

| Rule | Raises an alert when | What the alert shows |
|---|---|---|
| Large value | One payment of CHF 100,000 or more | All of the client's payments by size, the big one stands out |
| High-risk jurisdiction | Money to or from a high-risk country, from CHF 10,000 | A world map of the client's partners, the flagged country outlined |
| Smurfing | Ten or more payments in a week, each just under CHF 10,000 | Daily bars against the limit and a running total that climbs past it |
| Pass-through | Over CHF 50,000 in and out again within a week | Money in and money out side by side |
| Unusual pattern | A month far above the client's own average | Where the extra money came from and went, by country and partner |

## Who built it

WatchBear started as a team project in the Fundamentals of Web Engineering course at ETH Zurich, built by Aram Vartanian, Brian Rüegg, Jane Jehmlich and Kai Schmidli. Aram later redesigned it, rebuilt the landing page, hardened it for a public demo and runs it at watchbear.ch.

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

## License

All rights reserved. The code is here to read, not to reuse. See [LICENSE](LICENSE).
