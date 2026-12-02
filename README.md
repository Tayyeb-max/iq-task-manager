# Task Manager

A small full-stack task manager: a responsive Next.js UI on top of a REST API and a PostgreSQL database. It also includes a page that uses the public GitHub REST API.

- **Live demo:** https://iq-task-manager-omega.vercel.app
- **GitHub integration page:** https://iq-task-manager-omega.vercel.app/integrations

| Task list | GitHub integration |
| --- | --- |
| ![Task list](docs/screenshots/tasks-desktop.png) | ![GitHub integration](docs/screenshots/github-integration.png) |

## Features

- List, add, edit and delete tasks
- Mark tasks as completed (optimistic update, rolled back if the request fails)
- Filter by All / Active / Completed, with a progress bar
- Works on phones and desktops (screenshots: [tasks](docs/screenshots/tasks-mobile.png), [GitHub page](docs/screenshots/github-integration-mobile.png))
- REST API with input validation, consistent JSON errors and correct status codes
- GitHub profile and repository lookup through a cached server route

## Tech stack

| Layer | Choice |
| --- | --- |
| Front end | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Back end | Next.js route handlers (REST), zod for validation |
| Database | PostgreSQL 16 with Prisma 7 (pg driver adapter) |
| Tests | Vitest (API handlers run against a real Postgres test database) |
| CI | GitHub Actions: lint, type check, tests, production build |
| Hosting | Vercel + Neon Postgres |

## Setup instructions

**Prerequisites:** Node.js 20.19 or newer, npm, and Docker (or any PostgreSQL 14+ server).

```bash
git clone https://github.com/Tayyeb-max/iq-task-manager.git
cd iq-task-manager

# 1. Environment variables
cp .env.example .env

# 2. Start PostgreSQL (port 5487, creates the iq_tasks and iq_tasks_test databases)
docker compose up -d

# 3. Install dependencies (also generates the Prisma client)
npm install

# 4. Create the tables and add a few sample tasks
npx prisma migrate deploy
npm run db:seed

# 5. Run the app
npm run dev
```

Open http://localhost:3000.

Using your own PostgreSQL instead of Docker: create two databases (one for the app and one whose name contains `test`) and point `DATABASE_URL` and `TEST_DATABASE_URL` in `.env` at them.

### Environment variables

| Name | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string used by the app and Prisma |
| `TEST_DATABASE_URL` | for tests | Separate database for `npm test`; its name must contain `test` because the tests truncate the table |
| `GITHUB_TOKEN` | no | Any GitHub personal access token (no scopes). Raises the GitHub API limit from 60 to 5000 requests/hour |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Vitest: validation, API handlers (real database) and GitHub client tests |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run db:migrate` | Create/apply migrations in development (`prisma migrate dev`) |
| `npm run db:deploy` | Apply existing migrations (`prisma migrate deploy`) |
| `npm run db:seed` | Insert sample tasks into an empty database |

## REST API

Base path: `/api/tasks`. Request and response bodies are JSON.

| Method | Endpoint | Description | Success |
| --- | --- | --- | --- |
| `GET` | `/api/tasks` | Get all tasks, newest first. Optional `?status=all\|active\|completed` | `200` |
| `POST` | `/api/tasks` | Create a task. Body: `{ "title": string, "description"?: string, "completed"?: boolean }` | `201` + `Location` header |
| `GET` | `/api/tasks/:id` | Get one task | `200` |
| `PATCH` | `/api/tasks/:id` | Update a task. Send any of `title`, `description`, `completed` (`PUT` is accepted too) | `200` |
| `DELETE` | `/api/tasks/:id` | Delete a task | `204` |

Validation rules: `title` is required, trimmed, 1 to 200 characters; `description` is optional, up to 2000 characters (an empty string clears it); `completed` must be a boolean.

Successful responses wrap the result in `data`. Errors use one shape:

```json
{ "error": { "message": "Validation failed.", "fields": { "title": "Title is required." } } }
```

| Status | When |
| --- | --- |
| `400` | Invalid JSON, failed validation, or an id that is not a positive integer |
| `404` | No task with that id |
| `500` | Unexpected server error (details are logged, not returned) |

Examples:

```bash
curl http://localhost:3000/api/tasks
curl -X POST http://localhost:3000/api/tasks -H "Content-Type: application/json" -d '{"title":"Write README"}'
curl -X PATCH http://localhost:3000/api/tasks/1 -H "Content-Type: application/json" -d '{"completed":true}'
curl -X DELETE http://localhost:3000/api/tasks/1
```

## Database schema

One table, `tasks`, managed with Prisma migrations ([`prisma/schema.prisma`](prisma/schema.prisma), [`prisma/migrations`](prisma/migrations)).

```prisma
model Task {
  id          Int      @id @default(autoincrement())
  title       String   @db.VarChar(200)
  description String?  @db.VarChar(2000)
  completed   Boolean  @default(false)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@index([completed])
  @@map("tasks")
}
```

SQL from the migration:

```sql
CREATE TABLE "tasks" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(2000),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "tasks_completed_idx" ON "tasks"("completed");
```

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `SERIAL` | Primary key |
| `title` | `VARCHAR(200)` | Required |
| `description` | `VARCHAR(2000)` | Optional, `NULL` when empty |
| `completed` | `BOOLEAN` | Defaults to `false`; indexed for the status filter |
| `created_at` | `TIMESTAMP(3)` | Set on insert |
| `updated_at` | `TIMESTAMP(3)` | Updated by Prisma on every change |

## API integration (GitHub REST API)

**API used:** the public [GitHub REST API](https://docs.github.com/en/rest) (no key required):
`GET https://api.github.com/users/{username}` and `GET https://api.github.com/users/{username}/repos?per_page=100&sort=pushed&type=owner`.

**How it works:**

1. The `/integrations` page has a search box. It calls this app's own endpoint, `GET /api/github/:username`, so the browser never talks to GitHub directly and an optional `GITHUB_TOKEN` stays on the server.
2. The route handler ([`src/app/api/github/[username]/route.ts`](src/app/api/github/%5Busername%5D/route.ts)) validates the username with zod (GitHub's username rules), then [`src/lib/github.ts`](src/lib/github.ts) requests the user and their repositories in parallel with the recommended `Accept` and `X-GitHub-Api-Version` headers.
3. The response is reduced to what the UI needs: profile details, total stars and forks across the user's own (non-fork) repositories, top languages, and the six most-starred repositories.
4. Caching: GitHub responses are kept in the Next.js data cache for 10 minutes (`next: { revalidate: 600 }`) and the endpoint sends `Cache-Control: s-maxage=600, stale-while-revalidate`, so repeated lookups don't use up the 60 requests/hour anonymous limit.
5. Error handling: unknown users return `404` with a readable message, GitHub rate limiting returns `429` with the reset time, network or unexpected GitHub errors return `502`, and invalid usernames return `400`. The UI shows these messages in place of the results.

The integration is covered by unit tests with a mocked `fetch` ([`tests/github.test.ts`](tests/github.test.ts)).

**Commit with this work:** [`35ae533` Add GitHub REST API integration page](https://github.com/Tayyeb-max/iq-task-manager/commit/35ae533a4473455dc4ffb551030ef81c3e2f86c0)

**Screenshots:**

![GitHub integration](docs/screenshots/github-integration.png)

Error state for an unknown user:

![GitHub user not found](docs/screenshots/github-not-found.png)

## Tests and CI

```bash
docker compose up -d   # the API tests need the iq_tasks_test database
npm test
```

- `tests/validation.test.ts`: zod rules for create, update and ids
- `tests/tasks-api.test.ts`: every route handler against a real Postgres database (migrated once, truncated before each test): status codes, validation errors, 404s, filtering
- `tests/github.test.ts`: GitHub client mapping, headers, 404, rate limit and network errors

[GitHub Actions](.github/workflows/ci.yml) runs lint, type check, tests (with a Postgres service container) and a production build on every push and pull request.

## Project structure

```
prisma/                 schema, migrations, seed script
src/app/                pages and API route handlers
  api/tasks/            GET, POST /api/tasks
  api/tasks/[id]/       GET, PATCH/PUT, DELETE /api/tasks/:id
  api/github/[username] GitHub integration endpoint
  integrations/         GitHub integration page
src/components/         task list and GitHub UI components
src/lib/                Prisma client, validation, HTTP helpers, GitHub client
tests/                  Vitest tests
```

## Deployment

The live demo runs on Vercel with a Neon PostgreSQL database. To deploy your own copy: create a Vercel project, attach a Postgres database that provides `DATABASE_URL`, run `npx prisma migrate deploy` against it once, and deploy (`npm run build` generates the Prisma client and builds the app).
