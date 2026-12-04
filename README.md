# FlowForge

A warehouse execution "control tower": a scaled-down take on a warehouse
execution system (WES), built for CSC 480.

**The core loop**

1. Orders come in and are turned into pick tasks, reserving stock in specific bins.
2. A greedy assigner hands open tasks to idle workers and robots every 2 seconds.
3. A simulator carries out the tasks and can raise exceptions (stockout, jam,
   worker down).
4. A supervisor watches throughput, work in progress and exceptions on a live
   console, and can reassign or expedite work.

## Status

**The MVP loop works end to end.** Orders flow from intake through assignment and
picking to completion, with exceptions, rerouting and a live console. See
[Known limitations](#known-limitations) for what's left out, and
[`CHANGELOG.md`](CHANGELOG.md) for what has shipped.

Authentication is **off** for the MVP: every endpoint is open, so don't expose
this to the internet as is.

## Tech stack

| Part | Stack |
|---|---|
| Frontend (`frontend/`) | Next.js (App Router), React, TypeScript, Tailwind |
| Backend (`backend/`) | FastAPI, SQLAlchemy, Alembic, Python 3.12 |
| Database | MySQL 8.0 |
| Running it | Docker Compose for MySQL and the backend; Node for the frontend |
| Tests and CI | pytest on SQLite and MySQL, ESLint, GitHub Actions |

## Running locally

You need Docker Desktop, Node 20 or newer, and git. **Docker needs real free disk
space**: keep at least 10 GB free. With the disk nearly full, Docker commands hang
instead of failing.

**0. Get the Firebase values first.** Everything except `/health` needs a signed-in
user, so nothing works without them. From the Firebase console (Project settings):
the web app's `apiKey`, `authDomain`, `projectId` and `appId`; the emails allowed to
sign in; and the simulator account's password.

**1. Configure and start the backend**

```bash
cp backend/.env.example backend/.env
```

In `backend/.env`, replace the `change-me` passwords and set:

- `FIREBASE_PROJECT_ID`: the `projectId`. Without it every signed-in request gets 401.
- `ADMIN_EMAILS`: the comma-separated emails allowed in, including
  `simadmin@flowforge.local`. Empty means nobody can sign in.
- `FIREBASE_WEB_API_KEY`, `SIM_ADMIN_EMAIL`, `SIM_ADMIN_PASSWORD`: the simulator's login.

```bash
docker compose up -d --build                        # MySQL and the backend on port 8080
docker compose exec backend python -m app.seed      # load the demo warehouse
```

Use `--build` the first time and whenever `requirements.txt` or the `Dockerfile`
changes (version 0.17.0 added `scipy`, so rebuild once after pulling it). Code changes
reload on their own. The backend runs `alembic upgrade head` every time it starts.
Upgrading an existing database past migration 0006 (UUID keys) deletes its data, so run
the seed again.

- API docs: http://localhost:8080/docs
- Health check: http://localhost:8080/health

**2. Configure and start the frontend**

```bash
cd frontend
npm ci
cp .env.example .env.local      # fill in the four NEXT_PUBLIC_FIREBASE_* values
npm run dev
```

Open http://localhost:3000/console and sign in with an allowlisted account. Restart
`npm run dev` after changing `.env.local`.

**Troubleshooting**

| You see | Cause |
|---|---|
| Docker commands hang | The disk is nearly full (`df -h /`). Free space, then restart Docker Desktop. |
| Every request gets 401, even signed in | `FIREBASE_PROJECT_ID` is missing from `backend/.env`. Recreate the container after adding it: `docker compose up -d backend`. |
| "This account doesn't have access" (403) | The email isn't in `ADMIN_EMAILS`. |
| "Sign-in isn't configured" | The `NEXT_PUBLIC_FIREBASE_*` values are missing from `frontend/.env.local`. |
| The simulator logs "tick failed" with 401 or 403 | Its `SIM_ADMIN_*` values are missing, or its email isn't in `ADMIN_EMAILS`. |
| `DATABASE_URL is not set` | `backend/.env` is missing; copy it from `.env.example`. |

**Without Docker**

The backend tests and the assigner comparison need only Python 3.12; they use their
own in-memory database. The frontend can run on mock data with no backend or sign-in
(`NEXT_PUBLIC_USE_MOCKS=true`), which also shows the Setup wireframes.

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/pytest -q
.venv/bin/python -m app.modules.simulation.compare
```

## Running the demo

1. Start the simulator in its own terminal. It keeps running until you press Ctrl+C.

   ```bash
   docker compose exec backend python -m app.modules.simulation.cli run
   ```

2. On the console, under **Order generator**, click **Start**. You can also call
   `POST /api/v1/generator/start` with `{"order_rate": 6, "seed": 480}` to set the rate.
3. Watch workers pick up tasks on the grid and orders complete on the live board.
4. Reassign a stuck task or expedite an order from the controls.

To force a failure on a task that's currently assigned:

```bash
docker compose exec backend python -m app.modules.simulation.cli trigger --task-id <task id> --type stockout
```

The types are `stockout`, `jam` and `worker_down`. To raise the random rates, pass
flags such as `--p-jam 0.15` to `run`. The defaults are in
[`backend/.env.example`](backend/.env.example).

**What to expect**

- **Stock runs out.** The seed holds 624 pairs and picks only remove stock. Orders
  average about 4 pairs, so that's about 5 minutes at 30 orders/min or 26 at 6/min.
  Low-stock shoes run out much sooner.
- **Rejected orders are intended.** An order that stock can't cover gets a 409
  `insufficient_stock` and writes nothing. The generator counts these.
- **Some exceptions wait for a supervisor.** A jam or stockout with no other bin to
  move to leaves the task in `exception` until someone reassigns it.

**Reset between runs.** This deletes the database volume (not the images) and gives
you full stock again; the backend recreates the tables on start:

```bash
docker compose down -v
docker compose up -d
docker compose exec backend python -m app.seed
```

## API

All routes are under `/api/v1`, except `/health` and `/auth`. The full reference is at
http://localhost:8080/docs.

| Area | Endpoints |
|---|---|
| Orders | `GET`, `POST /orders`; `GET /orders/{id}`; `POST /orders/{id}/expedite` |
| Tasks | `GET /tasks`; `POST /tasks/{id}/reassign`, `/pick`, `/exceptions` |
| Exceptions | `GET /exceptions` |
| Workers | `GET`, `POST /workers`; `GET`, `PUT`, `DELETE /workers/{id}` |
| Warehouse | `GET /locations` |
| Metrics | `GET /events/metrics`; `GET /events/metrics/throughput` |
| Generator | `GET /generator`; `POST /generator/start`, `/stop` |
| Assigner | `POST /assignments/run` runs one pass by hand |
| Simulator | `GET /simulation/assignments/active`; `POST /simulation/workers/{id}/recover` |

Errors are always `{"detail", "code"}`. A 409 always means a state conflict, such as
`version_conflict` or `invalid_transition`.

## Known limitations

- **The assigner only looks at distance.** Every planner minimizes travel for the
  current pass; none weighs deadlines or future orders. Expedite moves an order to the
  front of the queue but doesn't change who gets assigned.
- **Everything needs a login.** Every route except `/health` and `/auth` requires a
  signed-in user whose email is in `ADMIN_EMAILS`, reads included; writes also need the
  supervisor role (admins have it). Set `ADMIN_EMAILS` in `backend/.env`, including the
  simulator's `SIM_ADMIN_EMAIL`; an empty list means nobody can sign in. With
  `NEXT_PUBLIC_USE_MOCKS=true` the frontend uses mock data and needs no login.
- **The Setup pages are wireframes.** They have no backend yet, so they only appear with
  `NEXT_PUBLIC_USE_MOCKS=true`.
- **One backend instance.** The assigner loop assumes a single instance.
- **Stuck tasks hold no stock.** Other orders can take that stock in the meantime, so a
  reassigned task can hit another stockout.
- **The simulator keeps its recovery list in memory.** Restart it during an outage and
  that worker stays down until `POST /simulation/workers/{id}/recover`.

## Scope

- **MVP:** order intake, task generation, greedy assignment, simulated execution,
  workforce management, a console with reassign and expedite, and exception handling
  with automatic rerouting.
- **Growth goals:** waves, SLA tracking, bottleneck highlighting.
- **Stretch goals:** real pathfinding and beating the greedy baseline (both built; see
  Assigner above), a separate picker app.

## Assigner

Four planners, from the design doc's 2 x 2: matching strategy (greedy, or Hungarian
via `scipy.optimize.linear_sum_assignment`) x cost function (Manhattan, or the real
walking distance round the racks, by BFS over the floor in `warehouse/grid.py`).

| | Manhattan | Walking path |
|---|---|---|
| **Greedy** | `greedy_v1` (baseline) | `greedy_path` |
| **Hungarian** | `hungarian_manhattan` | `hungarian_path` |

The background loop uses `ASSIGNER_ALGORITHM` (default `greedy_v1`);
`POST /assignments/run` takes any of them as `algorithm`. The simulator always walks
the real path, so it's the ground truth for comparing them:

```bash
cd backend && python -m app.modules.simulation.compare            # all four, 30 simulated minutes
python -m app.modules.simulation.compare --order-rate 40 --json results.json
```

The comparison runs each planner on its own in-memory database with the seeded floor
and the same order stream, so it needs no Docker and finishes in a few minutes. Results
for three seeds, and what they mean, are in [ASSIGNER.md](ASSIGNER.md).

## Tests

```bash
cd backend && pip install -r requirements.txt && pytest -q   # in-memory SQLite, no Docker needed
pytest tests/unit -q                                         # business logic only, no HTTP (fast)
docker compose exec backend pytest -q                        # same tests on the MySQL test database
docker compose exec -e TEST_DATABASE_URL= backend pytest -q  # same tests on SQLite, inside Docker
cd frontend && npm run lint && npm test && npm run build   # npm test: Vitest component tests
```

Backend tests are split by layer. `tests/unit/` calls the business code directly
(allocation, the assigner, task transitions, the simulator's planning, rerouting, the
allowlist, ids). `tests/integration/` goes through the HTTP API.

Backend tests use an in-memory SQLite database unless `TEST_DATABASE_URL` is set; inside
Docker it points at a separate MySQL test database, never the dev one. Some skips are
expected on either database, so no single run is skip-free:

- On SQLite, two race tests (10 cases) skip because they need MySQL row locking.
- On MySQL, the four `test_compare.py` tests skip because the compare tool only runs on
  its own in-memory SQLite database.

Run both to cover every test. CI runs the backend tests on both databases, the frontend
lint and build, and a Docker build on every pull request and on pushes to `main`.

## Repository layout

```
backend/
  app/
    main.py              app entry point; registers every module's router
    seed.py              the demo warehouse
    core/                config, database, errors, request logging, Firebase token check
    modules/<feature>/   router.py, models.py, schemas.py, service.py
  alembic/versions/      database migrations (latest: 0006, UUID keys)
  tests/unit/            business logic, called directly
  tests/integration/     the HTTP API, through FastAPI's TestClient
frontend/
  app/(portal)/          pages: console, metrics, exceptions, orders, admin
  app/console/           console panels: grid-map, controls, live-board, workforce
  components/, lib/, types/, mocks/
docker-compose.yml       MySQL and the backend for local development
```

[`ARCHITECTURE.md`](ARCHITECTURE.md) explains how the parts connect.

## Team

| Person | Worked on |
|---|---|
| Kanayo (team lead) | Schema, orders, tasks, assignment, generator; integration |
| Kendyn | Simulator, exceptions, picking, metrics |
| Brock | Auth |
| Aalan | Grid map and controls |
| Jayden | Live board and portal pages |
| Trent | Workforce, request logging, CI |

## Contributing

1. Branch off `main` and open a pull request. It needs one approval, with all review
   conversations resolved and CI passing.
2. Change a table only through a new Alembic migration. Never edit an existing one.
3. If you change a response in a `schemas.py`, update the matching frontend type in
   the same PR.
4. Never commit `.env`, `.env.local` or service-account files.
