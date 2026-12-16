# FoodX Backend

NestJS modular-monolith API for the FoodX multi-vendor restaurant ordering platform.

## Stack
- NestJS 12 + TypeScript
- PostgreSQL
- Prisma ORM contract tooling (currently Prisma 8 RC in this repository)

## Architecture conventions
Keep domain capabilities in modules: Auth, Users, Restaurants, Menu, Cart/Checkout, Orders, Payments, Admin. Use DTO validation at API boundaries, authenticated user context (never hard-coded user IDs), transaction-safe checkout, integer Ngwee amounts, provider-neutral payment interfaces, and idempotent payment/webhook handling.

## Local development
1. Copy `.env.example` to `.env` and set `DATABASE_URL`.
2. Install dependencies with `npm install`.
3. Apply the SQL migrations in `migrations/` to a development PostgreSQL database.
4. Start with `npm run start:dev`.

Do not commit secrets. Run `npm run build`, `npm test`, and `npm run lint` before opening a pull request.
