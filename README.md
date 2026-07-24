<p align="center">
  <img src="public/Finovaq-favicon.png" alt="Finovaq Logo" width="64" height="64" />
</p>

<h1 align="center">Finovaq</h1>
<p align="center"><strong>Premium Personal Finance & Expense Intelligence Platform</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon-00E5BF?style=flat-square&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/License-AGPL-green?style=flat-square" alt="AGPL License" />
</p>

---

## Table of Contents

1. [Overview](#overview)
2. [Live Features](#live-features)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Database Schema](#database-schema)
7. [Authentication & Security](#authentication--security)
8. [Subscription & Payments](#subscription--payments)
9. [ML Categorization Service](#ml-categorization-service)
10. [Environment Variables](#environment-variables)
11. [Getting Started](#getting-started)
12. [Running Migrations](#running-migrations)
13. [Deployment](#deployment)
14. [Subscription Tiers](#subscription-tiers)
15. [Contributing](#contributing)
16. [License](#license)

---

## Overview

**Finovaq** is a production-quality personal finance SaaS application built with Next.js 16. It goes far beyond a basic CRUD app — it provides granular expense analytics, ML-powered transaction auto-categorization, bank statement PDF import, smart spending insights, anomaly detection, predictive budget forecasting, and a Razorpay-powered subscription system.

The design philosophy is clean, data-focused, and premium. Every architectural decision prioritizes type safety, security, and scalability over cleverness.

---

## Live Features

### 📊 Dashboard

- Monthly and previous-month spending comparison
- Budget utilization bar with remaining budget display
- Highest spend category card
- Average daily spend with month-over-month delta
- Interactive dual-line spending architecture chart (current month vs. previous month by calendar day)
- Category distribution donut chart
- Per-category budget utilization breakdown

### 💸 Expense Management

- Create, edit, and delete individual expenses
- Full pagination with filtering by category, search term, and date interval
- Expense date picker with calendar
- Category selector (system defaults + user custom categories)

### 📥 Bank Statement Import (PDF)

- Upload HDFC Bank statement PDFs directly in the browser
- Client-side PDF text extraction using PDF.js (no file upload to server)
- Proprietary coordinate-based column parser handles date, narration, withdrawal/deposit amount, and balance columns
- Multi-page statement support with narration continuation line detection
- Batch ML categorization of all extracted transactions in a single HTTP request
- Inline category override before confirming import
- Free tier: 2 imports/month · Pro tier: unlimited

### 🧠 ML Auto-Categorization

- FastAPI + TF-IDF machine learning backend (separate Python service)
- Narration pre-processing pipeline: strips UPI handles, transaction IDs, reference numbers, banking noise prefixes before sending to the model
- Per-transaction confidence score
- Custom rule override support
- Graceful fallback to "Other" category if the ML service is unavailable
- Batch endpoint for bulk statement import

### 📈 Insights

- 6-month spending velocity chart
- Anomaly detection: flags any category with ≥ 20% spend increase vs. prior month
- Savings opportunity scanner: identifies recurring merchants and high-value single transactions
- Predictive end-of-month spending forecast based on daily run rate vs. set budget
- Category breakdown progress bars

### 🗂️ Transactions

- Full transaction history table with server-side pagination
- Search and category filter

### ⚙️ Settings

- Profile management (name, email, currency, password change)
- Currency selector (drives all monetary formatting across the app)
- Category architect: add and delete custom user-defined categories
- Monthly budget and per-category budget configuration
- Subscription status display and import quota usage

### 💳 Pricing / Subscriptions

- Razorpay-powered payment flow (INR and USD)
- Monthly and annual billing toggle (20% annual discount)
- Payment verified server-side against Razorpay API before upgrading — no client-side bypass possible
- Webhook handler for asynchronous plan activation and cancellation

---

## Tech Stack

| Layer       | Technology                                               |
| ----------- | -------------------------------------------------------- |
| Framework   | Next.js 16 (App Router, Turbopack)                       |
| Language    | TypeScript 5                                             |
| Styling     | Tailwind CSS 4 + shadcn/ui                               |
| Charts      | Recharts                                                 |
| Forms       | React Hook Form + Zod                                    |
| State       | Zustand (UI state), TanStack Query (server state)        |
| ORM         | Prisma 7 (custom output path)                            |
| Database    | PostgreSQL via Neon (serverless)                         |
| Auth        | Custom PBKDF2 password hashing + jose HS256 JWT sessions |
| Payments    | Razorpay Orders API + Webhook                            |
| ML Service  | Python FastAPI (external service, `ML_API_URL`)          |
| PDF Parsing | PDF.js (client-side, browser only)                       |
| Font        | Outfit (Google Fonts)                                    |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (Client)                        │
│  React Server Components · Client Components · React Hook Form  │
│  PDF.js (client-side PDF parsing) · Razorpay Checkout SDK       │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP / Server Actions
┌────────────────────────────▼────────────────────────────────────┐
│                     Next.js 16 Server                           │
│                                                                 │
│  proxy.ts          ← Edge auth guard (jose JWT verification)    │
│                                                                 │
│  app/actions/      ← Server Actions (auth, expenses, budgets,   │
│                       categories, subscription)                 │
│                                                                 │
│  app/api/          ← API Route Handlers                         │
│    webhooks/razorpay/  ← Razorpay webhook (HMAC verified)       │
│                                                                 │
│  lib/              ← Auth, session, Prisma client, parsers,     │
│                       currency formatters, validators           │
│                                                                 │
│  services/         ← ML categorization service client           │
└────────┬────────────────────────────────┬───────────────────────┘
         │ Prisma                          │ fetch()
┌────────▼────────┐              ┌─────────▼──────────────┐
│  PostgreSQL     │              │  FastAPI ML Service    │
│  (Neon)         │              │  /predict              │
│                 │              │  /predict-batch        │
└─────────────────┘              └────────────────────────┘
```

### Key Design Decisions

**Server Actions over API Routes**: All data mutations are Next.js Server Actions. This avoids building a redundant REST API layer while retaining full type safety from client to database.

**Client-side PDF Parsing**: The HDFC statement PDF is parsed entirely in the browser using PDF.js. No file is ever uploaded to the server — only the extracted transaction rows are sent as JSON. This avoids file storage complexity and keeps processing off the server.

**Coordinate-based PDF Parser**: Standard PDF text extraction loses column context. The HDFC parser reads raw PDF.js `transform` coordinates to determine which column each text token belongs to (date, narration, withdrawal, deposit, balance) — making it robust to whitespace-based parsing failures.

**jose JWTs for Sessions**: Sessions are signed HS256 JWTs stored as `httpOnly` cookies. The `SESSION_SECRET` must be at least 32 characters and is validated at startup — there is no insecure fallback.

**Razorpay Payment Verification**: After the client-side Razorpay checkout, `upgradeUserToProAction` verifies the `paymentId` and `orderId` against Razorpay's API (status must be `captured`, order `userId` note must match the calling user) before granting PRO. The Razorpay webhook is the canonical plan activation path; the server action handles immediate post-checkout UX.

---

## Project Structure

```
expense-tracker/
│
├── app/
│   ├── (dashboard)/              # Protected route group
│   │   ├── layout.tsx            # Auth fallback + dashboard shell
│   │   ├── dashboard/            # Dashboard page
│   │   ├── expenses/             # Expense list + CRUD modals
│   │   ├── transactions/         # Transaction history + PDF import
│   │   ├── insights/             # Analytics & forecast page
│   │   ├── settings/             # Profile, budget, category settings
│   │   ├── pricing/              # Subscription / upgrade page
│   │   └── _components/          # Shared dashboard components
│   ├── actions/                  # Next.js Server Actions
│   │   ├── auth.ts               # login, signup, logout, updateUser
│   │   ├── expense.ts            # CRUD, dashboard stats, insights, budgets, bulk import
│   │   ├── category.ts           # getCat, createCustom, deleteCustom
│   │   └── subscription.ts       # status, import quota, Razorpay order, upgrade
│   ├── api/
│   │   └── webhooks/razorpay/    # Razorpay webhook handler (HMAC verified)
│   ├── login/                    # Public login page
│   ├── signup/                   # Public signup page
│   ├── layout.tsx                # Root layout (font, toaster)
│   └── globals.css               # Global styles
│
├── components/
│   ├── dashboard/                # Chart and stat card components
│   ├── layout/                   # Sidebar, navbar, dashboard shell
│   └── ui/                       # shadcn/ui primitives
│
├── lib/
│   ├── auth.ts                   # hashPassword, verifyPassword, getSession, getCurrentUser
│   ├── session.ts                # signSession, verifySession (jose JWT)
│   ├── prisma.ts                 # PrismaClient singleton
│   ├── razorpay-client.ts        # Loads Razorpay checkout SDK in browser
│   ├── currency.ts               # Currency formatter
│   ├── utils.ts                  # clsx/cn helper
│   ├── parsers/
│   │   ├── hdfc-parser.ts        # Coordinate-based HDFC PDF parser
│   │   ├── index.ts              # Parser registry
│   │   └── types.ts              # Parser interfaces
│   └── generated/prisma/         # Auto-generated Prisma client (gitignored)
│
├── services/
│   ├── prediction.service.ts     # ML categorization client (single + batch)
│   ├── expense.service.ts
│   └── analytics.service.ts
│
├── hooks/
│   ├── use-expenses.ts
│   ├── use-insights.ts
│   └── use-transactions.ts
│
├── store/
│   └── ui-store.ts               # Zustand UI store (sidebar, modal state)
│
├── constants/
│   ├── categories.ts             # Predefined category list
│   └── navigation.ts             # Sidebar nav items
│
├── types/                        # Shared TypeScript types
│
├── prisma/
│   ├── schema.prisma             # Database schema
│   └── migrations/               # Migration history
│
├── proxy.ts                      # Next.js 16 edge auth proxy (replaces middleware)
├── prisma.config.ts              # Prisma CLI configuration
├── next.config.ts                # Next.js configuration
└── .env                          # Environment variables (never commit)
```

---

## Database Schema

```prisma
model User {
  id                     String     @id @default(cuid())
  email                  String     @unique
  name                   String
  password               String                     // PBKDF2-SHA512, stored as saltHex:hashHex
  currency               String     @default("USD") // ISO 4217
  plan                   String     @default("FREE")
  subscriptionStatus     String     @default("INACTIVE")
  razorpayCustomerId     String?
  razorpaySubscriptionId String?
  monthlyImportCount     Int        @default(0)
  lastImportResetDate    DateTime   @default(now())
  createdAt              DateTime   @default(now())
}

model Category {
  id     String  @id @default(cuid())
  name   String
  userId String?  // null = system default, non-null = user custom category

  @@unique([name, userId])
}

model Expense {
  id          String   @id @default(cuid())
  amount      Float
  description String?
  expenseDate DateTime
  categoryId  String
  userId      String
  createdAt   DateTime @default(now())
}

model Budget {
  id         String    @id @default(cuid())
  amount     Float
  month      Int       // 1–12
  year       Int
  categoryId String?   // null = overall monthly budget
  userId     String
  createdAt  DateTime  @default(now())

  @@unique([userId, month, year, categoryId])
}
```

### Category Model

Categories are shared between users using a `userId: null` convention. System-default categories (Food, Travel, Bills, etc.) have `userId: null` and are visible to all users. Custom user categories have `userId` set and are only visible to the creator.

### Budget Model

The `@@unique([userId, month, year, categoryId])` constraint means one overall budget per user per month, and one budget per category per month — enforced at the database level. An upsert pattern in `updateBudgetAction` handles create-or-update transparently.

---

## Authentication & Security

### Session Management

- Passwords are hashed with **PBKDF2-SHA512** (100,000 iterations, 32-byte output, random 16-byte salt). Comparison is performed with `crypto.timingSafeEqual` on raw byte buffers to prevent timing attacks.
- Sessions are signed **HS256 JWTs** (`jose` library) with a 7-day expiry, stored as `httpOnly; SameSite=Lax` cookies. The signing key is derived from `SESSION_SECRET`.
- `SESSION_SECRET` must be ≥ 32 characters. The server **throws at startup** if it is missing or too short — there is no fallback to a known string.

### Route Protection — Two Layers

1. **`proxy.ts` (edge)**: Verifies the JWT on every request to a protected path before Next.js renders anything. Invalid or missing cookies redirect to `/login` with a `callbackUrl`. Logged-in users attempting to reach `/login` or `/signup` are redirected to `/dashboard`.
2. **`requireAuth()` (server actions)**: Every mutating server action calls `requireAuth()` which re-verifies the session independently, so actions are never reliant solely on the edge guard.

### Webhook Security

The Razorpay webhook at `/api/webhooks/razorpay` verifies the `x-razorpay-signature` header using HMAC-SHA256 with `RAZORPAY_WEBHOOK_SECRET`. Verification is **mandatory** — requests without the header or with the wrong signature return `401`. The HMAC comparison uses `crypto.timingSafeEqual` to prevent timing-based attacks.

### Payment Verification

`upgradeUserToProAction` verifies every payment against the Razorpay API before writing to the database:

1. Fetches the payment by `paymentId` — must have `status: "captured"`
2. Verifies `payment.order_id` matches the `orderId` passed by the client
3. Fetches the order and checks `notes.userId` matches the authenticated user

---

## Subscription & Payments

### Tiers

| Feature                | Free         | Pro            |
| ---------------------- | ------------ | -------------- |
| Manual expense logging | ✅ Unlimited | ✅ Unlimited   |
| Bank statement imports | 2 / month    | ✅ Unlimited   |
| ML auto-categorization | ✅ Standard  | ✅ Full engine |
| Custom categories      | ❌           | ✅             |
| Category-level budgets | ❌           | ✅             |
| Anomaly detection      | ❌           | ✅             |
| Savings scanner        | Basic        | Advanced       |
| Priority support       | ❌           | ✅             |

### Payment Flow

1. User clicks **Upgrade to PRO** → `createRazorpayOrderAction` creates an order via Razorpay Orders REST API
2. Razorpay Checkout SDK opens in-browser
3. On payment success, the client receives `razorpay_payment_id` and `razorpay_order_id`
4. `upgradeUserToProAction` is called server-side — verifies payment then sets `plan: PRO`
5. Razorpay also fires a webhook to `/api/webhooks/razorpay` for `payment.captured` — this is the canonical upgrade path

### Import Quota Reset

`monthlyImportCount` is reset to 0 automatically at the start of a new calendar month by `getUserSubscriptionStatusAction` — no cron job required.

---

## ML Categorization Service

The ML service is a separate Python FastAPI application that exposes two endpoints:

```
POST /predict        — Categorize a single transaction description
POST /predict-batch  — Categorize multiple descriptions in one request
```

### Narration Pre-processing

Before sending to the ML model, the `cleanNarration()` function in `prediction.service.ts` strips:

- UPI virtual payment handles (`@paytm`, `@okaxis`, etc.)
- Banking prefixes (`UPI`, `NEFT`, `IMPS`, `RTGS`, `IMPS`, `ACH`, `CHQ`, `REF`)
- Numeric reference/transaction IDs (≥ 6 digits)
- Alphanumeric transaction IDs (≥ 8 chars with digits)
- Single/double-character artifacts

This gives the ML model clean merchant names rather than raw bank narration strings.

### Fallback Behavior

If the ML service is unreachable or returns a non-OK status, `categorizeTransaction` returns `{ category: "Other", confidence: 0.0, isFallback: true }` — the UI marks fallback predictions so users know to review them.

---

## Environment Variables

Create a `.env` file in the project root. **Never commit this file.**

```bash
# PostgreSQL connection string (Neon or any Postgres provider)
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require

# JWT signing secret — REQUIRED, minimum 32 characters
# Generate: openssl rand -hex 32
SESSION_SECRET=your_64_char_hex_secret_here

# ML categorization service base URL (server-side only — no NEXT_PUBLIC_ prefix)
ML_API_URL=https://your-ml-service.onrender.com

# Razorpay credentials (from Razorpay Dashboard)
RAZORPAY_KEY_ID="rzp_live_xxxxxxxxxxxx"
RAZORPAY_KEY_SECRET="your_razorpay_secret"

# Razorpay webhook signing secret (set in Razorpay Dashboard → Webhooks)
RAZORPAY_WEBHOOK_SECRET="your_webhook_signing_secret"
```

| Variable                  | Required        | Description                                                             |
| ------------------------- | --------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`            | ✅              | PostgreSQL connection string                                            |
| `SESSION_SECRET`          | ✅              | JWT signing key (≥ 32 chars). Server throws at startup if absent.       |
| `ML_API_URL`              | ✅              | Base URL of the FastAPI ML service. Server throws at startup if absent. |
| `RAZORPAY_KEY_ID`         | ✅ for payments | Razorpay public key ID                                                  |
| `RAZORPAY_KEY_SECRET`     | ✅ for payments | Razorpay secret key                                                     |
| `RAZORPAY_WEBHOOK_SECRET` | ✅ for webhooks | HMAC webhook signing secret                                             |

> ⚠️ `SESSION_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are startup-validated. The server will refuse to start without them rather than silently using a known fallback value.

---

## Getting Started

### Prerequisites

- Node.js ≥ 20
- npm ≥ 10
- A PostgreSQL database (Neon free tier works out of the box)
- A Razorpay account (test mode keys are fine for development)
- The ML categorization service running locally or deployed

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/AviralMehrotra/Finovaq.git
cd expense-tracker

# 2. Install dependencies
npm install

# 3. Create your environment file
cp .env.example .env
# Fill in all required variables

# 4. Generate Prisma client
npx prisma generate

# 5. Apply database migrations
npx prisma migrate deploy

# 6. (Optional) Seed default categories
npx tsx script.ts

# 7. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Development Commands

| Command                     | Description                                   |
| --------------------------- | --------------------------------------------- |
| `npm run dev`               | Start Next.js dev server with Turbopack       |
| `npm run build`             | Build production bundle                       |
| `npm run start`             | Start production server                       |
| `npm run lint`              | Run ESLint                                    |
| `npx prisma studio`         | Open Prisma Studio (database GUI)             |
| `npx prisma migrate dev`    | Create and apply a new migration              |
| `npx prisma migrate deploy` | Apply pending migrations (production)         |
| `npx prisma generate`       | Regenerate Prisma client after schema changes |

---

## Running Migrations

The project uses Prisma Migrate. The Prisma client is generated to a custom path (`lib/generated/prisma`) and is automatically regenerated on `npm install` via the `postinstall` script.

```bash
# Create a new migration after modifying schema.prisma
npx prisma migrate dev --name describe_your_change

# Apply all pending migrations (use in CI/CD)
npx prisma migrate deploy

# Reset the database (drops all data — development only)
npx prisma migrate reset
```

---

## Deployment

### Vercel (Recommended)

1. Push to GitHub and import the repo in Vercel
2. Set all environment variables in the Vercel dashboard under **Settings → Environment Variables**
3. Add a build command override if needed: `npx prisma generate && next build`
4. Set the **Razorpay webhook URL** in the Razorpay Dashboard to `https://your-domain.com/api/webhooks/razorpay`

### Docker / Self-hosted

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

### Important Production Checklist

- [ ] `SESSION_SECRET` is a fresh random value (not the dev secret)
- [ ] `RAZORPAY_WEBHOOK_SECRET` is set to your live webhook secret
- [ ] Razorpay keys are live keys, not test keys
- [ ] Database has `sslmode=require` in the connection string
- [ ] Webhook URL is registered in the Razorpay Dashboard and active
- [ ] `ML_API_URL` points to your deployed ML service

---

## Subscription Tiers

### Free Starter

- Unlimited manual expense logging
- 2 bank statement PDF imports per month
- 17 predefined system expense categories
- Global monthly budget tracking
- Full dashboard analytics

### Pro Tier — ₹299/month or $5/month

Everything in Free, plus:

- Unlimited bank statement PDF imports
- Custom category architect (create and delete custom tags)
- Category-level budget limits
- Advanced savings opportunity scanner with estimated annual savings
- Spending anomaly detection (≥ 20% month-over-month category increase)
- Priority support

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Follow the existing code conventions (Server Actions over API routes, Prisma for all DB access, Zod for validation, no unnecessary dependencies)
4. Commit with a descriptive message following Conventional Commits
5. Open a Pull Request

---

## License

This project is licensed under the **GNU Affero General Public License v3 License** — see the [LICENSE](./LICENSE) file for details.

---

<p align="center">Built by <a href="https://github.com/AviralMehrotra">Aviral Mehrotra</a></p>
