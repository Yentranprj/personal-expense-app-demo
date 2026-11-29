# Personal Expense App

A personal accounting app I built end to end to answer one question: am I making progress toward financial independence?

**Live demo (sample data, no login):** https://personal-expense-app-demo.vercel.app · **Product case study:** https://yentranprj.github.io/portfolio/

![Dashboard](docs/screenshots/dashboard.png)

## Context

I tracked my money in a spreadsheet. It could tell me what I spent. It could not tell me whether I was getting closer to the goals I cared about.

## The decision: accounting, not budgeting

Budgeting apps ask what you should spend. I wanted to know where the money went and what it bought me. So every entry moves money between places (income, expense, savings funds, investments), and the app reports the things that answer my question: net worth, progress toward a FIRE (financial independence) number, and emergency-fund runway in months.

| My Goals | Analytics (dark) |
| --- | --- |
| ![My Goals](docs/screenshots/my-goals.png) | ![Analytics, dark theme](docs/screenshots/analytics-dark.png) |

| Transactions | Phone |
| --- | --- |
| ![Transactions](docs/screenshots/transactions.png) | <img src="docs/screenshots/dashboard-phone.png" width="240" alt="Dashboard on a phone"> |

## What it does

Six pages (Dashboard, My Goals, Transactions, Analytics, Investments, Settings), a six-step add-transaction drawer built for under 30 seconds, recurring transactions that wait for my review before anything is booked, a VND/USD toggle, light and dark themes, and layouts checked from 360 px phones to 2560 px screens.

## How I built it

React, TypeScript, Vite, TanStack Query, Recharts, Tailwind CSS and Supabase (Postgres with row-level security). Over 1,300 unit tests plus Playwright end-to-end suites, and CI on every pull request.

- **Separate environments.** Development runs against a second free Supabase project with sample data. The dev server, seed, reset and end-to-end scripts check which project they are pointed at and refuse the wrong one.
- **A demo with no backend.** The public demo is the same codebase with a mock data layer swapped in by a Vite alias, so the bundle contains no Supabase code. A parity test fails if a query changes without its mock twin.
- **Correctness.** Multi-month totals are never entered as one lump sum, because the FIRE number and runway depend on how many months the data spans. A bug where the FIRE goal used lifetime instead of annualized expenses was fixed at the root and covered by tests.

The hard part was deciding what each number should mean, not writing the code.

## Run it

```bash
npm ci
VITE_MOCK_DATA=true npx vite
```

This is the same build as the public demo: sample data, no backend, no network. The backend setup is tied to my own environment guards, so it is not documented as a turnkey fork.

## License

MIT, see [LICENSE](LICENSE).
