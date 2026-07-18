# Smart Expense Analyzer (Finovaq) - Project Specification

## Project Overview

Smart Expense Analyzer (Finovaq) is a modern personal finance and expense analytics platform.

The application allows users to:

- [x] Track expenses
- [x] Categorize spending
- [x] Set budgets
- [x] Analyze spending behavior
- [x] View trends through charts
- [x] Receive financial insights
- [ ] Eventually receive predictions and recommendations using Python analytics

This is not a simple CRUD project.

The goal is to build a production-quality SaaS application that demonstrates:

- [x] Modern Next.js architecture
- [x] Relational database design
- [x] Analytics workflows
- [x] Data visualization
- [ ] Future AI/ML integration

---

## Tech Stack

### Frontend

- [x] Next.js 16 (App Router)
- [x] TypeScript
- [x] Tailwind CSS
- [x] shadcn/ui
- [x] React Hook Form
- [x] Zod
- [x] Recharts

### Backend

- [x] Next.js Server Actions
- [x] Next.js Route Handlers (Middleware proxies)

### Database

- [x] PostgreSQL
- [x] Neon

### ORM

- [x] Prisma ORM (custom output path: `lib/generated/prisma`)

### Analytics Service (Planned)

- [ ] Python
- [ ] FastAPI
- [ ] Pandas
- [ ] NumPy
- [ ] Scikit-learn

---

## Design Philosophy

Prioritize:

- [x] Clean architecture
- [x] Type safety
- [x] Scalability
- [x] Maintainability
- [x] Reusable components

Avoid:

- [x] Over-engineering
- [x] Premature optimization
- [x] Unnecessary abstractions

---

## Current Development Stage

Completed:

- [x] Next.js setup
- [x] Tailwind setup
- [x] shadcn setup
- [x] Neon database setup
- [x] Prisma setup
- [x] Prisma migrations / db push
- [x] Category seed data
- [x] Expense CRUD system
- [x] Premium style variables & Outift typeface integration
- [x] Brand alignment to Finovaq (Favicon, logos, name references)
- [x] Country-Wise Preferred Currency selection & formatter

Currently building:

- [x] Phase 1, Phase 2, Phase 3 completed. Ready for future backend service integration.

---

## Database Schema

### User

Represents an application user.

Fields:

- [x] id
- [x] email
- [x] name
- [x] password
- [x] currency (ISO 4217 code, e.g. USD, INR)
- [x] createdAt

Relationships:

- [x] has many Expenses
- [x] has many Budgets

---

### Category

Represents predefined expense categories.

Predefined classifications:

- [x] Food
- [x] Groceries
- [x] Travel
- [x] Shopping
- [x] Bills
- [x] Entertainment
- [x] Healthcare
- [x] Education
- [x] Housing
- [x] Transportation
- [x] Fuel
- [x] Utilities
- [x] Investments
- [x] Insurance
- [x] Transfers
- [x] Income
- [x] Other

Relationships:

- [x] has many Expenses

---

### Expense

Represents a single user expense.

Fields:

- [x] id
- [x] amount
- [x] description
- [x] expenseDate
- [x] createdAt
- [x] userId
- [x] categoryId

Relationships:

- [x] belongs to User
- [x] belongs to Category

---

### Budget

Represents a monthly budget.

Fields:

- [x] id
- [x] amount
- [x] month
- [x] year
- [x] createdAt
- [x] userId

Relationships:

- [x] belongs to User

---

## Planned Features

### Phase 1 (MVP) - [COMPLETED]

- [x] Authentication
- [x] Expense CRUD
- [x] Expense categories
- [x] Dashboard
- [x] Spending charts

### Phase 2 - [COMPLETED]

- [x] Budget tracking
- [x] Budget utilization
- [x] Spending insights

### Phase 3

- [ ] Python analytics service
- [x] Trend analysis (Recharts grids)
- [x] Smart recommendations (Insights detail metrics)

### Phase 4

- [x] Spending prediction (Insights forecast engine)
- [x] Auto categorization (AI Classifier search engine)
- [ ] Alerts

---

## Project Structure

- [x] app/
- [x] components/
- [x] lib/
- [x] prisma/
- [x] hooks/
- [x] services/
- [x] types/
- [x] constants/
- [x] store/

---

## UI Design

The application follows a premium fintech dashboard design.

Pages:

- [x] Dashboard
- [x] Add Expense
- [x] Transactions
- [x] Insights
- [x] Settings

Layout:

- [x] Fixed sidebar
- [x] Top navbar
- [x] Responsive design
- [x] Analytics cards
- [x] Charts
- [x] Tables

Design goals:

- [x] Clean
- [x] Professional
- [x] Data-focused
- [x] Minimal clutter

---

## Development Rules

When helping:

1. Prefer Server Components when possible.
2. Use Server Actions before creating API routes.
3. Use Prisma for all database access.
4. Use Zod for validation.
5. Use TypeScript strictly.
6. Explain architectural decisions.
7. Follow Next.js App Router best practices.
8. Suggest scalable patterns.
9. Do not introduce unnecessary dependencies.
10. Keep the MVP scope focused.
