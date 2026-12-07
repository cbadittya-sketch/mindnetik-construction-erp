# Mindnetik Construction ERP

A full-stack construction and real-estate ERP: BOQ and estimation at the centre, connected to procurement, site measurement, subcontracts, RA billing, project controls, sales and CRM, accounting, HR and payroll.

**Stack:** Next.js 15 (App Router, server actions), PostgreSQL with Drizzle ORM, signed-cookie sessions with role-based permissions checked on the server. It runs on Vercel with a Supabase (or any PostgreSQL) database.

The old single-file clickable demo is kept at `public/demo/index.html` and is served at `/demo`.

## What it does

### BOQ and estimation
- **Standard structure:** Bill → Division → Sub-division → Item. Ten bills, from Preliminaries to Provisional sums, PC sums and dayworks.
- **Residential template:** about 260–300 items, sized automatically from floor area and floor count. Superstructure is measured floor by floor.
- **Item types:** measured, provisional sum, prime cost sum, daywork.
- **Quantity take-off sheet per item:** description, number × length × width × height. Bulk quantity import by pasting from Excel.
- **Rate build-up:** material × (1 + wastage % + leads and lifts %) + labour + equipment + subcontract.
- **Rate library:** about 160 Mindnetik indicative rates, plus CSV import of the PWD Schedule of Rates or your own schedule.
- **Markups:** overhead, contingency and profit compound on measured work and dayworks. PS and PC sums are carried at face value. VAT is added on top.
- **Validation and quality score:** zero quantity or rate (blocks submission), rate ±20% from library, duplicate descriptions, concrete or steel units, preliminaries over 15%, PS/PC over 15%, large items with no take-off, budget overrun over 10%.
- **Submission and approval:** Draft → Submitted → Under review → Approved, or Returned with a comment.
  - The approval matrix depends on value: up to Tk 10 Cr, PM; Tk 10–30 Cr, PM → Finance; above that, PM → Finance → Director.
  - The register shows who has each BOQ now and for how many days. Anything waiting more than 2 days is flagged overdue.
- **Locked baseline after approval:** versions Rev A, B and so on, with snapshot comparison.
- **Change orders:** PM approves. Changes over Tk 50 lakh also need Finance. Each approved change creates a new revision.
- **Phase release:** a bill must be released by the PM before anything can be spent against it.
- **Reports:**
  - Standard BOQ, with preambles, a collection page per bill and a General Summary showing the amount in Taka words.
  - Tender BOQ: overhead and profit are built into each rate, and contingency is shown as a provisional sum.
  - Abstract of cost and quantities, rate analysis, and cost estimate.
  - Every report prints to PDF from the browser and exports to Excel with live formulas.
- **Estimate analysis:** cost per m² and per sft, estimate vs budget per bill, cost by resource, biggest items, and sensitivity to steel, cement, labour and delay.
- **Audit log** of every change.

### Connected modules
- **Requisitions** check against the BOQ balance: a hard stop at 100%, an alert at 80%, and a block if the bill isn't released. Each one then flows to a **PO**, then **goods receipt**, then **stock**, then the **vendor bill** (VAT/AIT deducted, posted to accounts), then **payment** (posted).
- **Site measurement book:**
  - A photo is required for every entry.
  - Work must be recorded within 48 hours.
  - Entries can't exceed the BOQ quantity.
  - PM verification updates progress.
- **Subcontract RFQs** are generated from BOQ lines. Bids are compared line by line against BOQ rates, with a flag above +10%. Awarding creates a work order.
- **RA billing:**
  - Gross value = verified quantities × contract rates.
  - Deductions: retention 5%, advance recovery 10%, AIT 5%.
  - Certifying posts the bill to accounts, and receiving the client's payment posts the receipt.
- **Project controls (EVM):** PV from an S-curve schedule, EV from verified work, AC from accounts. Shows CPI, SPI, EAC and an S-curve chart.
- **Sales and CRM:** leads, units, bookings and sales with an automatic 25-part payment schedule, collections with overdue aging, and cheques. Clearing a cheque marks the instalment paid and posts the receipt.
- **Accounting:** double-entry vouchers, created automatically by every module, plus manual journals. Includes a chart of accounts with balances and a trial balance.
- **HR and payroll:** employees, attendance (check-in), leave approval, and a monthly payroll run that posts the salary voucher.
- **Admin:**
  - 10 roles: Estimator, Project Manager, Finance Controller, Director, Procurement Officer, Site Engineer, Sales Manager, Accountant, HR Officer, Admin.
  - A permission matrix, and user management.
- **My queue and the notification bell:** show what each person needs to act on, across projects.

## Run locally

```bash
cp .env.example .env        # fill DATABASE_URL, DIRECT_URL and AUTH_SECRET
npm install
npm run db:push             # creates the tables
npm run db:seed             # loads demo data (3 projects, ~835 BOQ items, sales, procurement, accounts, HR)
npm run dev                 # http://localhost:3000
```

Demo logins all use the password `demo1234`: `estimator@`, `pm@`, `finance@`, `director@`, `procurement@`, `site@`, `sales@`, `accounts@`, `hr@` and `admin@`, each followed by `demo.mindnetik.com`. The login page has one-click buttons for each role when `DEMO_MODE=true`.

## Deploy on Cloudflare (Workers) + Supabase

1. Create the Supabase database as in step 1 below, then run `npm run db:push` and `npm run db:seed` with its URLs in `.env`.
2. Cloudflare dashboard → *Workers & Pages → Create → Import a repository* → pick this repo.
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
3. *Settings → Variables and secrets*: add `DATABASE_URL` (Supabase **transaction pooler**, port 6543), `AUTH_SECRET` and `DEMO_MODE`. Redeploy.
4. Optional: add a custom domain under *Settings → Domains & Routes*.

On Workers, the app opens a database connection per request, because Workers cannot share sockets between requests. That is why the pooler URL matters.

## Deploy (Supabase + Vercel)

1. **Supabase:** create a project. Under *Project Settings → Database → Connection string*, copy:
   - the **Transaction pooler** URL (port 6543) as `DATABASE_URL`
   - the **Direct** or **Session** URL (port 5432) as `DIRECT_URL`
2. On your computer, with those values in `.env`, run `npm run db:push` and then `npm run db:seed`.
3. **Vercel:** *Add New → Project → Import* this GitHub repo. Add the environment variables `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` (a long random string) and `DEMO_MODE`, then deploy.
4. For a real client, set `DEMO_MODE=false`, create real users under *Admin → Users*, and change or deactivate the demo accounts.

## Not done yet
- Bangla language switch and dark mode.
- BIM/IFC or CAD import for take-off. Take-off is a measurement sheet plus Excel paste.
- Official PWD Schedule of Rates data. The structure and import are ready, but the official file must be supplied.
- Email or SMS notifications. Approvals appear in My queue and the bell.
- Multi-company setup. One company per deployment.
- Photo storage is in the database, which is fine for a demo. Move it to Supabase Storage for production volumes.
- Automated test suite. Flows were tested end to end in a browser.
