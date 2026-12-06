# E-commerce Orders Service

Orders service with multi-currency VAT pricing, payment expiration and reliable
email notifications. Node.js, TypeScript, PostgreSQL, React.

## Requirements

- Node.js 22+
- Docker

## Getting started

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Install and configure the backend
cd backend
npm install
cp .env.example .env

# 3. Run the API
npm run dev:api
```

The API runs at http://localhost:3000 (health check: `GET /health`).

TODO: migrations, seed, worker, frontend.

## Architecture

TODO: production architecture diagram.

- `docs/requirements-map-v1.png`: my first-hour analysis of the requirements
- `docs/architecture-local.png`: the components implemented locally

## Technical decisions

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

### Dependencies

- Prisma is pinned to 7.10.1 to match `@prisma/client`; 8.0 is still a release candidate.

TODO: background worker (polling Postgres), outbox pattern, expiration.

## Assumptions

See [ASSUMPTIONS.md](./ASSUMPTIONS.md).

## Known limitations

- No authentication: customers are identified only by email.

## Tests

TODO

## Production readiness

TODO

## AI-assisted development

- **Choosing a validation library:** Claude suggested Zod. I asked how express-validator
  would compare, reviewed both approaches and two external articles, and decided to keep
  Zod because of the type inference.
- **Architecture diagram:** I sketched the architecture by hand and used Claude to turn
  it into a clean Excalidraw diagram and to review it.

  ## Future improvements

- **Customer identity out of the URL.** Customers currently send their email as a query
  parameter (`GET /orders?email=...`). Emails in URLs end up in browser history and
  server access logs, so a first step would be sending it in a header
  (`X-Customer-Email`). The proper solution is authentication: the customer logs in and
  calls `GET /me/orders`, with their identity taken from the token instead of the request.
  - Customers are identified only by email, sent as a query parameter. This scopes their
  data, but it isn't authentication: anyone who knows a customer's email can see their
  orders.