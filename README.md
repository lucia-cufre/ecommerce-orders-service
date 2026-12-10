# E-commerce Orders Service

Orders service with multi-currency VAT pricing, payment expiration and reliable
email notifications. Node.js, TypeScript, PostgreSQL, React.

Customers create orders from existing products, apply discount coupons, simulate
payments and request refunds. Unpaid orders expire automatically after 10 minutes,
and a confirmation email is sent in the background after a successful payment.

## Requirements

- Node.js 22+ (an `.nvmrc` is included: run `nvm use`)
- Docker

## Getting started

```bash
# 0. Use Node 22 (from .nvmrc) in every new terminal; older versions fail
nvm use

# 1. Start PostgreSQL
docker compose up -d

# 2. Install and configure the backend
cd backend
npm install
cp .env.example .env

# 3. Create the database tables, generate the Prisma client and load the sample data
npx prisma migrate dev
npx prisma generate
npm run db:seed

# 4. Run the API (terminal 1)
npm run dev:api

# 5. Run the background worker (terminal 2)
cd backend
nvm use
npm run dev:worker
```

The API runs at http://localhost:3000 (health check: `GET /health`).

> The database is exposed on port **5433** to avoid conflicts with a local
> PostgreSQL installation on the default port 5432.

Then the frontend, in a third terminal:

```bash
# 6. Install and run the React app (terminal 3, from the repo root)
cd frontend
nvm use
npm install
npm run dev
```

The app runs at http://localhost:5173 and calls the API at http://localhost:3000. To
point it at another API, set `VITE_API_URL` (for example in `frontend/.env.local`).

- **Shop** (`/`): browse products and add them to the cart.
- **Cart** (`/cart`): checkout with email and an optional coupon. This creates the order
  and starts its 10-minute payment window.
- **My orders** (`/orders`): the customer's orders by email; pay (simulated success or
  failure) and request a refund.
- **Management** (`/management`): all orders with filters; approve, reject or retry
  refunds.

Sample data (from `npm run db:seed`):

| Customer | Country / currency | Coupons |
|---|---|---|
| `alice@example.com` | GB / GBP (20% VAT) | `WELCOME10` (all), `FURNI20` (furniture), `OLD15` (expired) |
| `sean@example.com` | IE / EUR (23% VAT) | `TECH15` (electronics) |
| `emma@example.com` | GB / GBP | none |

## Environment variables

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://customer1:customer1@localhost:5433/orders?schema=public` |
| `PORT` | API port (optional, default 3000) | `3000` |
| `EMAIL_FAILURE_RATE` | Share of simulated emails that fail, from 0 to 1 (default 0.3) | `0.3` |
| `REFUND_FAILURE_RATE` | Share of simulated refunds that fail, from 0 to 1 (default 0) | `0` |

## API

All amounts are integers in minor units (pence / cents).

### Customer

| Method | Path | Description |
|---|---|---|
| `POST` | `/orders` | Create an order (the customer enters the payment section) |
| `GET` | `/orders?email=` | The customer's orders, paginated |
| `GET` | `/orders/:id?email=` | Order details, with the actions available to the customer |
| `POST` | `/orders/:id/payments?email=` | Simulated payment attempt: body `{ "success": true \| false }` |
| `POST` | `/orders/:id/refund?email=` | Request a full refund of a paid order |

### Management

| Method | Path | Description |
|---|---|---|
| `GET` | `/management/orders` | All orders, with optional filters (`email`, `paymentStatus`, `page`, `pageSize`) |
| `GET` | `/management/orders/:id` | Order details with customer, payment attempts and confirmation email status |
| `POST` | `/management/orders/:id/refund/approve` | Approve a requested refund (processed in the background) |
| `POST` | `/management/orders/:id/refund/reject` | Reject a requested refund (the order stays paid) |
| `POST` | `/management/orders/:id/refund/retry` | Retry a refund the payment provider couldn't process |

### Other

| Method | Path | Description |
|---|---|---|
| `GET` | `/products` | Product catalogue, with whether each product can be bought |
| `GET` | `/health` | API and database status (used by a load balancer in production) |


## Project structure

```
backend/
├── prisma/
│   ├── schema.prisma          data model
│   ├── migrations/            SQL migrations
│   └── seed.ts                sample customers, coupons and products
├── src/
│   ├── app.ts                 Express app (routes + error handler)
│   ├── server.ts              API entry point
│   ├── worker.ts              background worker entry point
│   ├── jobs/                  expire-orders, process-outbox, process-refunds
│   ├── lib/                   prisma client, errors, error handler, email, payment provider
│   ├── routes/                orders (customer), management and products routes
│   └── service/
│       ├── types.ts
│       ├── products/          product list
│       └── orders/
│           ├── customer.ts    create order, customer list and details
│           ├── management.ts  management list and details
│           ├── payment.ts     simulated payments
│           ├── refund.ts      request, approve, reject and retry refunds
│           ├── pricing.ts     prices, coupons and VAT (pure function)
│           └── utils/         schemas (Zod), mappers, shared helpers
└── tests/                     integration and unit tests (Vitest)

frontend/
├── index.html                 Pico CSS from a CDN
└── src/
    ├── App.tsx                routes and cart state
    ├── styles.css             small additions to Pico
    ├── api/                   API client, one file per area (orders, management, products)
    ├── components/            order breakdown, pagination
    └── pages/                 products, cart, my orders, order, management pages
```

## Architecture

- `docs/requirements-map-v1.png`: my first-hour analysis of the requirements (flows, endpoints and entities)
- `docs/architecture-local.png`: the components implemented locally
- `docs/database.png`: data model
- `docs/architecture-production.png`: proposed production architecture

![Production architecture](docs/architecture-production.png)

- **React app**: the shop and management interface.
- **API** (Express): validates requests and writes to PostgreSQL.
- **Worker**: same codebase, separate process, with three jobs: `expire-orders` (every
  30 s), `process-outbox` (5 s) and `process-refunds` (10 s).
- **PostgreSQL**: the single source of truth.

The API and the worker never call each other: they only share the database. If the
worker is down, payments keep working and pending jobs run when it comes back. In
production the same design runs with several API and worker instances (the code is
already safe with many). Colors show what is implemented, simulated or still needed;
details in the table below.

### Implemented, simulated and needed for production

| Component | Local | Production |
|---|---|---|
| API | Implemented | Several instances behind a load balancer |
| Worker | Implemented, polling PostgreSQL | Separate deployment; optionally a queue between the outbox and the workers |
| Scheduled jobs | `setInterval` inside the worker | A scheduler that runs each job once per interval |
| Database | PostgreSQL in Docker | Managed PostgreSQL with backups |
| Email | Simulated | Real email provider |
| Payments and refunds | Simulated | Payment provider integration |
| Frontend | One React app, management at `/management` | Separate shop and admin apps served by a CDN |
| Authentication | None, customers identified by email | Identity provider: customer login, staff SSO with 2FA and roles |
| Load balancer | Not needed locally | HTTPS, rate limiting and health checks (`GET /health`) |
| Secrets, logs and CI/CD | `.env` files, console logs | Secrets manager, logs, metrics and alerts, CI/CD running tests and migrations |

## Technical decisions

### Stack

- **Node.js 22 + TypeScript + Express 5.** Express 5 forwards errors from async handlers
  to the error middleware, so routes don't need a `try/catch`.
- **ES modules.** Prisma 7 works best as ESM; TypeScript only type-checks (`noEmit`) and
  `tsx` runs the code.
- **PostgreSQL + Prisma 7.** Prisma is pinned to 7.10.1 to match `@prisma/client`, since
  8.0 is still a release candidate. Prisma 7 requires a database adapter
  (`@prisma/adapter-pg`).
- **Vitest** for tests, with **supertest** for the API.
- **React 19 + Vite + React Router.** Vite is the setup the React team recommends for a
  client-only app: fast dev server and a static build. A framework like Next.js would add
  server rendering and its own backend layer, which this project doesn't need since the
  backend is Express.
- **Pico CSS** (from a CDN) for a clean, responsive layout without writing much CSS,
  since visual design isn't a priority. Pages keep their state with plain React hooks;
  the cart lives in memory and the customer's email in `localStorage`.

### Request validation: Zod

I don't use Zod in my current day-to-day work, but I have used it in past projects.
When Claude suggested it for this project, I compared it with express-validator and
read the following articles before deciding:

- [Why You Should Use Zod Instead of TypeScript Alone](https://dev.to/rbobr/why-you-should-use-zod-instead-of-typescript-alone-427b)
- [What is Zod and why you should be using it with TypeScript](https://www.linkedin.com/pulse/what-zod-why-you-should-using-your-typescript-dos-santos-guimar%C3%A3es-d2mrf/)

I chose Zod because TypeScript types only exist at compile time, so they don't protect
the API from invalid input at runtime (for example a negative quantity or a missing email).
With Zod, a single schema gives both the runtime validation and the TypeScript type
(`z.infer`), so the two can't drift apart. It also isn't tied to Express, so the same
schemas can be reused in tests or in the worker.

### Design decisions

- **Money in minor units** (integers), and prices copied into each order line, so later
  price changes don't affect existing orders.
- **Concurrency through conditional updates**: stock, payments and expiration only update
  if the condition still holds (`inStock >= quantity`, `paymentStatus = pending AND
  expiresAt > now`), so two racing requests can't both succeed; the loser gets a `409`.
  Order creation is one transaction, so a failure never loses stock.
- **The 10-minute rule** is checked when paying, so it holds even if the worker is late;
  the worker expires due orders in bulk and returns their stock.
- **Worker polling PostgreSQL instead of a queue (Redis/BullMQ)**: the outbox table
  already gives persistence, retries and scheduling, so a queue would be an extra
  component without a need at this scale.
- **Transactional outbox for emails**: the payment and the email task are saved in one
  transaction, so the email never slows the payment down and is never lost. Workers take
  events with `FOR UPDATE SKIP LOCKED`, retry with exponential backoff and mark them
  `failed` after 5 attempts. Delivery is at least once.
- **Refunds processed by the worker**, because the provider call can be slow or fail.
  The customer requests, management approves or rejects, and failed refunds can be
  retried. A successful refund returns the stock.
- **`availableActions` computed by the backend** for each view, so the frontend doesn't
  repeat business rules. Another customer's order returns `404`, not `403`.

## Assumptions

See [ASSUMPTIONS.md](./ASSUMPTIONS.md).

## Tests

```bash
docker compose exec db createdb -U customer1 orders_test   # once
cd backend && npm test
```

I tested the rules where a bug costs money or breaks a promise to the customer: pricing
and VAT, stock, the 10-minute window, emails and refunds. Most are integration tests
against a real PostgreSQL (`orders_test`, never the development database), because the
key guarantees (transactions, conditional updates, row locks) live in the database. Jobs
are called directly and time is simulated by moving `expiresAt`. The frontend only
displays what the API returns, so I tested it manually.

| File | What it covers |
|---|---|
| `pricing.test.ts` | VAT per country and currency, general and category coupons, invalid coupons, rounding |
| `orders.test.ts` | Totals, stock reservation, full rollback when stock runs out, customers only see their own orders |
| `payments.test.ts` | Failed attempt stays payable, success writes the outbox event, paying twice, paying after 10 minutes |
| `jobs.test.ts` | Expiry returns stock and never touches paid orders; emails retried with backoff, given up after 5 attempts |
| `refunds.test.ts` | Full flow with stock returned, duplicate requests, rejection is final, failed refunds can be retried |

## Known limitations

- **No authentication**: customers are identified only by email, so anyone who knows an
  email can see that customer's orders, and the management API is open.
- **Coupons aren't marked as used**, since the data model has no field for it.
- **Emails are sent inside the outbox transaction**, which would hold database locks
  during network calls with a real provider.

## Production readiness

Beyond the components in the architecture table:

- **Authentication and authorization**: staff SSO with roles, checked on every
  `/management` route, an audit log of refund decisions, and customer accounts so the
  identity comes from a token instead of an email in the URL.
- **Idempotency keys** on provider calls (outbox event ID, refund ID), so a retry after
  a crash never charges, refunds or emails twice.
- **Migrations** with `prisma migrate deploy` in CI/CD, and **alerts** on emails or
  refunds marked as `failed`.
- **Later**: a message queue for higher volumes, sending emails outside the transaction,
  automatic refund retries, and notifying support of new refund requests.

## AI-assisted development

I used Claude as a planning partner, reviewer and pair programmer, while keeping the
decisions and the ownership of the code.

- **Planning:** I drew the requirements map, the architecture and the data model by hand;
  Claude reviewed them, found missing requirements and turned them into clean diagrams
  and the Prisma schema.
- **Research:** UK and Irish VAT rates, VAT before or after discounts, and Zod compared
  with express-validator (see above).
- **Review:** Claude found bugs in my pricing function and in the customer order list;
  the integration tests found a timezone bug in the outbox query, which I fixed.
- **Correcting the AI:** I wrote "cancel a payment" meaning a refund, and Claude turned it
  into a separate "cancel order" feature. I checked the requirements and we removed it.
- **Questioning decisions:** I asked whether a failed refund could be retried. It
  couldn't, so I changed the rule.

Examples of my prompts:

- *"Why are all the requests stored in the same api file? What if I have 100
  requests?"* We split the frontend API client into one file per area.
- *"Why are we using Vite in the frontend? I don't understand the choice."*
- *"Why do refunds need a worker? Can't we process them directly when management
  approves?"* Claude explained the trade-offs (slow or failing provider calls,
  asynchronous refunds, crash safety), and I decided to keep the worker.
