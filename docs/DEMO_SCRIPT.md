# RenTEX Demo Day Script

## Live Demo
**Production:** https://rentex.fly.dev/

## Demo objective
Show that a landlord or property management company can operate a multi-property rental portfolio from one web dashboard.

### Demo Credentials
- **Email:** `demo@rentex.app`
- **Password:** `demo123`
- Or click **Fill Demo** on the login page

## 7-Minute Walkthrough (Aligned with Spark2Ship Level 4: 6 Required Beats)

| Time | Beat | Screen / Artifact | Key Scripted Points & Live Actions |
|------|------|-------------------|-----------------------------------|
| **0:00–0:40** | **1. Project & Problem** | Deck Slides 1–2 | "In Bangladesh, multi-property landlords & management firms lose track of partial cash/bKash rent across notebooks. **RenTEX** unifies Owners → Units → Invoices → Reconciled BDT Dues → WhatsApp Reminders." |
| **0:40–1:25** | **2. Real Feedback & Scope Discipline** | Deck Slide 4 + `FEEDBACK.md` | Cite **actual** Pitch Arena / tester `Keep/Change/Ask` feedback from `FEEDBACK.md`—specifically guarding P0 correctness before P1 and keeping WhatsApp honest (`opened_whatsapp` only, SMS `"Coming Soon"`). |
| **1:25–2:10** | **3. AI Engineering Team & Roadblocks** | Deck Slides 5–6 + `DEVLOG.md` + `AUDIT/` | Show `AGENTS.md`, `prompts/`, and `AUDIT/` token-efficient workflow. Share **2–3 concrete roadblocks beaten**: (1) `requireOrgAccess(sessionId, '')` + 357 TS errors caught by independent audit, (2) `@fastify/static` / DB root prod trap, (3) Dec 1 billing-period boundary catch (`WF-1`). |
| **2:10–3:00** | **4a. Live Portfolio** | Browser: Login → Dashboard → Properties | Log in (`demo@rentex.app`), show live DB KPIs (2 properties, 4 buildings, 19 units, occupancy, 12-mo chart) & 2 registered Owners. |
| **3:00–4:30** | **4b. Live Rent Collection & Receipt** | Dashboard / Invoices → Payments → Receipt | Generate Dec invoice (or pick partial invoice) → 1-click **Record Payment (`৳5,000` bKash)** → show **Printable BDT Receipt** → show outstanding & Dashboard reconcile live. |
| **4:30–5:25** | **4c. Signature Feature: Honest Bilingual WhatsApp** | Invoices → WhatsApp Modal | Click **Remind via WhatsApp** on remaining due → show `8801X` validation, toggle English / বাংলা template, open `wa.me` link *(do not press Send)* → verify `opened_whatsapp` history & disabled SMS `"Coming Soon"`. |
| **5:25–6:10** | **4d. Expenses & Owner Statement** | Expenses → Reports (Owner Statement) | Add unit-linked expense (`৳2,350`), open **Owner Statement** for Rahim Uddin, export CSV / preview print. |
| **6:10–7:00** | **5. Deployment & Sales Plan** | Deck Slides 8–9 + `DEPLOY.md` | Single-process Node + SQLite (`NODE_ENV=production npm start`, backed by `45+` tests & `DEPLOY.md`); BDT 1,500–4,500/mo tiered SaaS pricing for BD landlords/PMCs. |

## Demo preparation
- Use seeded or prepared database records, not hardcoded UI values.
- Verify every demo login and workflow before presenting.
- Keep a backup dataset and reset instructions.
- Have screenshots/video as a fallback, but demonstrate the live application first.
- Do not expose real tenant personal information.
- If P1 reminders are ready, test the WhatsApp link on the demo phone and desktop, verify the seeded tenant phone number is valid and confirm the history status is `opened_whatsapp`.
- If P1 reminders are not ready, skip the reminder step. The P0 demo must still be complete without it.