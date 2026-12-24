<<<<<<< HEAD
# NAMMA KANAKKU (நம்ம கணக்கு)

**நம்ம குடும்பம் • நம்ம தொழில் • நம்ம கணக்கு**  
*Complete Family & Own-Lorry Business Management Web Application*

Built with **React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons + Recharts + Supabase (PostgreSQL + Auth + RLS)**.

---

## Features Implemented

- **Bilingual Tamil & English UI** (`தமிழ்` / `English` toggle in header, persisted, using **Noto Sans Tamil**, INR `₹`, `DD-MM-YYYY`, `Asia/Kolkata`).
- **Separate Ledgers + Consolidated Dashboard**
  - Lorry Business P&L, trips, customer dues, diesel & maintenance.
  - Family household income, expenses, budgets, savings goals.
  - Cash & Bank account balances calculated strictly from real cash movements.
- **Strict Accounting Rules**
  1. Business income is not automatically family income.
  2. Business-to-family transfers are recorded as `transfer` — never counted as income or expense.
  3. Loan repayments split **Principal** (liability reduction) vs **Interest** (expense).
  4. Pending customer invoices are receivables, never counted as cash received.
  5. Trip advances are stored as `trip_payments` (`isAdvance = true`) — never double-counted.
  6. Exact paise-level arithmetic (`src/lib/accounting.ts`) eliminates floating-point bugs.
  7. Duplicate transaction detection + soft delete + complete audit log trail.
- **Voice Quick Entry** (`ta-IN` & `en-IN` Web Speech API) with mandatory review/edit before saving.
- **Reports & Exports**: CSV, real Excel (`.xlsx`), and Print/PDF statements.
- **Vehicle Document Expiry Reminders**: Insurance, Fitness (FC), Permit, Road Tax.
- **Family Members & Permissions**: Owner, Admin, Member, Viewer (Read-only), revoke access.
- **Explicit Demo Mode**: Sample data is ONLY loaded when the user clicks **Explore Demo Mode**. Real accounts start empty.

---

## Project Structure

```
namma-kanakku/
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql      # All 18 PostgreSQL tables (NUMERIC money, indexes)
│   │   └── 002_rls_and_functions.sql   # RLS policies + atomic RPC transactions
│   └── seed_categories.sql             # Bilingual system categories
├── src/
│   ├── components/                     # Layout, Logo, VoiceEntryModal, Modal, StatCard
│   ├── context/AppContext.tsx          # Auth, Supabase/Local/Demo state, audit logging
│   ├── data/                           # categories.ts, demoData.ts
│   ├── i18n/translations.ts            # Full English & Tamil dictionary
│   ├── lib/                            # accounting.ts, format.ts, voiceParser.ts, supabase.ts
│   ├── pages/                          # All 11 modules & views
│   └── types/index.ts                  # Shared TypeScript interfaces
├── .env.example
└── package.json
```

---

## Local Development

```bash
cd namma-kanakku
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

---

## Supabase Cloud Setup (Multi-Device Family Sync)

1. Create a new project at [https://supabase.com](https://supabase.com).
2. In the **SQL Editor**, run in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
   - `supabase/seed_categories.sql`
3. Copy `.env.example` to `.env` and fill in your **Project URL** and **Anon public key** (never put `service_role` in browser code!):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```
4. Restart `npm run dev` (or redeploy).

> **Note:** When `.env` is not configured, the app runs honestly in **Local Mode** (browser storage) or **Demo Mode** (clearly labelled sample data) and never pretends cloud sync is active.

---

## Deployment (Vercel / Netlify)

### Vercel
1. Push `namma-kanakku` to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Framework preset: **Vite**, Build command: `npm run build`, Output directory: `dist`.
4. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Deploy!

### Netlify
1. Import repository in [Netlify](https://netlify.com).
2. Build command: `npm run build`, Publish directory: `dist`.
3. Add the same `VITE_*` environment variables and deploy.
=======
# namma-kanakku
Family Finance &amp; Own Lorry Business Management Web App
>>>>>>> 55e85e38e406d018cc1d84de5a33f8768bb47920
