# RenTEX UI/UX Improvement Suggestions

Based on analysis of the current codebase (Preact + Tailwind, Bangladesh-first rent management).

---

## 🎯 Current State Assessment

**Strengths:**
- Solid design system in `index.css` (buttons, forms, cards, tables, modals, badges)
- Consistent component library: Modal, FormField, FormGrid, InlineActionRow, EmptyState, Toaster
- Command palette with keyboard shortcuts (⌘K)
- Dark mode support with localStorage persistence
- Good accessibility: ARIA labels, focus-visible rings, semantic HTML
- Bangladesh-first: BDT formatting, Asia/Dhaka dates, Bangla templates
- WhatsApp Click-to-Chat flow implemented with preview/edit/history

**Areas for Improvement:**

---

## 1. Navigation & Information Architecture

### 1.1 Sidebar Organization
**Current:** Flat 11-item list
**Suggested:** Group by workflow
```
📊 Portfolio
  ├─ Dashboard
  ├─ Occupancy
  └─ Reports

🏠 Assets
  ├─ Properties
  ├─ Buildings   (new - separate from properties)
  ├─ Units
  └─ Floors      (new - nested under buildings)

👥 People
  ├─ Tenants
  ├─ Owners      (new - for management companies)
  └─ Contacts    (new - emergency contacts, guarantors)

📄 Agreements & Billing
  ├─ Agreements
  ├─ Invoices
  ├─ Payments
  └─ Reminders   (new - dedicated reminder center)

💰 Finance
  ├─ Expenses
  └─ Chart of Accounts (future)

⚙️ Settings
  └─ Settings (organization, members, templates, integrations)
```

### 1.2 Mobile Navigation
- Add bottom tab bar for primary actions on mobile (< 640px)
- Keep sidebar as drawer, but add floating action button (FAB) for "Create" actions

### 1.3 Breadcrumb Navigation
Add breadcrumbs on all pages except Dashboard:
```
Dashboard > Properties > Green Heights > Building A > Unit 301
```

---

## 2. Dashboard Enhancements

### 2.1 KPI Cards
- Add sparkline micro-charts (7-day trend) to each stat card
- Color-code outstanding card: green (0), amber (<30 days), red (>30 days overdue)
- Add "vs last month" delta indicators

### 2.2 Monthly Chart
- Replace custom bar chart with **Chart.js** or **Recharts** for:
  - Tooltips on hover
  - Responsive resize
  - Legend toggle (billed/collected/expenses)
  - Y-axis formatting in BDT

### 2.3 Property Occupancy
- Add vacancy cost calculation: `vacant_units × avg_rent = monthly loss`
- Click property name → navigate to property detail

### 2.4 Quick Actions
- Make context-aware: show "Generate Rent" only if active agreements exist
- Add "Record Payment" if outstanding > 0

---

## 3. Tables & Data Display

### 3.1 Column Visibility & Density
- Add column picker (eye icon in header) to show/hide columns
- Add density toggle: Comfortable / Compact / Condensed
- Persist preferences in localStorage per page

### 3.2 Inline Actions (InlineActionRow)
**Current Issues:**
- Primary button + dropdown menu = crowded on mobile
- Expandable row pushes content down awkwardly

**Suggested:**
- On mobile: convert to **action sheet** (bottom modal) on row click
- On desktop: keep inline, but use **split button** pattern (primary action + chevron for menu)
- Replace expandable row with **side panel** (slide-in from right) for detail/edit forms

### 3.3 Row Selection & Bulk Actions
- Add checkbox column for multi-select
- Bulk actions bar appears at bottom when >0 selected:
  - Bulk status change
  - Export selected
  - Send bulk reminders (future)

### 3.4 Virtual Scrolling
For tables > 100 rows, implement virtual scrolling (react-window style) to maintain 60fps.

---

## 4. Forms & Modals

### 4.1 Form UX
- **Auto-focus** first invalid field on submit error
- **Debounced validation** (300ms) on blur, not onChange
- **Auto-save draft** to localStorage for long forms (agreements, properties)
- **Unsaved changes warning** on navigation away

### 4.2 Modal Improvements
- **Size persistence**: remember last used size per modal type
- **Draggable header** for large modals (invoices, agreements)
- **Keyboard shortcuts**: Enter to submit, Escape to close (already works)
- **Focus trap** (already implemented via native dialog semantics)

### 4.3 Date Inputs
- Replace native `<input type="date">` with custom date picker for:
  - Bangla calendar support (future)
  - Quick presets: "This Month", "Last Month", "Next Month"
  - Range picker for filters

### 4.4 Phone Input
- Add **cleave.js** or custom mask for Bangladesh formats:
  - `+880 1X XXXX XXXX`
  - `01X XXXX XXXX`
- Auto-normalize on blur
- Show validation state inline

---

## 5. WhatsApp Reminder Flow (P1 Feature)

### 5.1 Current Flow Analysis
```
Invoices Table → "Remind" button → Modal loads context → Shows templates → User edits → "Open WhatsApp" → Popup opens → User presses Send in WhatsApp → System logs "opened_whatsapp"
```

### 5.2 UX Issues & Fixes

| Issue | Fix |
|-------|-----|
| Modal loads async, shows skeleton | Pre-fetch reminder context on hover/focus of "Remind" button |
| No character count | Show `160/1600` char counter (WhatsApp limit) |
| No template variable picker | Add `{{tenant}}`, `{{unit}}`, `{{amount}}`, `{{due}}`, `{{org}}` chips above textarea |
| Language toggle = radio buttons | Use **segmented control** (pill buttons) for EN/BN |
| History buried at bottom | Move history to **side panel** or accordion with "View All" link |
| "Coming Soon" SMS looks like disabled button | Style as **badge + tooltip** not a button |
| No confirmation after WhatsApp opens | Add toast: "WhatsApp opened — press Send to deliver" (already done) |
| No way to copy message if popup blocked | Add "Copy Message" button next to "Open WhatsApp" |

### 5.3 Reminder Center (New Page)
Create `/reminders` page with:
- **Queue view**: All invoices with `outstanding_paisa > 0` and valid phone
- **Bulk send**: Select multiple → "Send Reminders" → opens each in new tab sequentially
- **Template manager**: Edit org-level templates (EN/BN) with live preview
- **History log**: Filterable by date, tenant, status, language
- **Analytics**: Reminders sent, open rate (if trackable), response rate

### 5.4 Smart Reminders (Future)
- Auto-schedule: "3 days before due", "on due date", "7 days overdue"
- Per-tenant preferences: channel, language, frequency
- Escalation: if no payment after 2 reminders → flag for call

---

## 6. Mobile-First Responsive Design

### 6.1 Breakpoint Strategy
```css
/* Current: sm:640px, md:768px, lg:1024px, xl:1280px */
/* Add: */
xs: 480px  /* Small phones */
3xl: 1536px /* Ultra-wide */
```

### 6.2 Mobile Patterns
| Desktop | Mobile |
|---------|--------|
| Sidebar nav | Bottom tab bar (4-5 tabs) + hamburger for rest |
| Data tables | Card list view (stacked fields) |
| Modal forms | Full-screen bottom sheet |
| Inline actions | Swipe actions (left: edit, right: more) |
| Multi-column forms | Single column, grouped sections |

### 6.3 Touch Targets
- Minimum 48×48px for all interactive elements
- Increase padding on buttons/inputs on touch devices
- Disable hover states on touch (use `@media (hover: hover)`)

---

## 7. Accessibility (a11y) Improvements

### 7.1 Current Gaps
- [ ] Skip to main content link
- [ ] Heading hierarchy audit (h1→h2→h3)
- [ ] Color contrast: check amber/red badges on dark mode
- [ ] Focus order in modals (trap works, but verify)
- [ ] Screen reader announcements for toasts (aria-live="polite" ✓)
- [ ] Form error association (aria-describedby on inputs)

### 7.2 Quick Wins
- Add `aria-live="assertive"` for error toasts
- Ensure all icons have `aria-hidden="true"` + adjacent text
- Add `lang="en"` on HTML, `lang="bn"` on Bangla content sections

---

## 8. Performance & Perceived Speed

### 8.1 Loading States
- **Skeleton screens** already implemented ✓
- Add **progressive loading**: load critical data first (KPIs), then charts, then tables
- **Stale-while-revalidate**: show cached data immediately, refresh in background

### 8.2 Code Splitting
- Lazy-load heavy pages: Reports, Settings, Reminder Center
- Dynamic import for Chart.js only on Dashboard

### 8.3 Caching
- React Query / SWR for server state (if migrating from custom hooks)
- Cache API responses with 30s stale time for list views

---

## 9. Visual Design Polish

### 9.1 Color System
**Current:** Primary blue, semantic colors (green/red/amber/blue)
**Suggest:** Add **brand accent** for Bangladesh context
- Primary: `#2563EB` (blue-600) — keep
- Accent: `#059669` (emerald-600) — for "BDT/Success" actions
- Warning: `#D97706` (amber-600) — for overdue/attention

### 9.2 Typography
- Add **tabular-nums** to all currency displays (already done ✓)
- Use **system font stack** for better Bangla rendering:
  ```css
  font-family: 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
  ```
- Line height: 1.6 for body, 1.3 for headings

### 9.3 Spacing Scale
Standardize on 4px base unit (already Tailwind default)
- Card padding: 16px (p-4) → 24px (p-6) on lg
- Section gap: 24px (gap-6)
- Component gap: 16px (gap-4)

### 9.4 Empty States
Current: Good illustrations ✓
Add: **Onboarding empty states** with guided setup:
- "Add your first property" → opens property wizard
- "No tenants yet" → link to tenant import (CSV)

---

## 10. Feature-Specific UX

### 10.1 Property/Unit Hierarchy
Current: Properties → Units (flat)
**Suggest:** Visual tree navigator
```
Green Heights (Property)
  ├─ Building A
  │   ├─ Floor 1: Unit 101, 102
  │   └─ Floor 2: Unit 201, 202
  └─ Building B
      └─ Floor 1: Unit 101
```
- Collapsible tree in sidebar or dedicated page
- Drag-drop to reorganize (future)

### 10.2 Agreement Wizard
Multi-step form for creating agreements:
1. Select Property → Building → Unit
2. Select Tenant (or create new)
3. Terms: rent, deposit, dates, billing cycle
4. Review & Generate First Invoice

### 10.3 Payment Recording
- **Quick pay** from invoice row: pre-fills amount = outstanding
- **Partial payment** indicator: show remaining balance after submit
- **Receipt preview** before final submit

### 10.4 Reports Page
- **Report builder**: drag-drop dimensions/measures
- **Scheduled reports**: email PDF weekly/monthly
- **Export**: CSV, PDF, Excel with BDT formatting

---

## 11. Developer Experience (for future work)

### 11.1 Component Storybook
Document all components in Storybook with:
- Props table
- Interactive controls
- Accessibility notes
- RTL/Bangla preview

### 11.2 Design Tokens
Extract to `tailwind.config.js`:
```js
theme: {
  extend: {
    colors: {
      brand: { primary: '#2563EB', accent: '#059669' },
      bangladesh: { green: '#006A4E', red: '#F42A41' }, // flag colors
    },
    fontFamily: {
      bengali: ['Noto Sans Bengali', 'sans-serif'],
    },
  }
}
```

### 11.3 E2E Test Scenarios
Critical paths to cover:
- Login → Dashboard → Generate Rent → Record Payment → Send Reminder
- Multi-org switch
- Dark mode toggle persistence
- Mobile responsive breakpoints

---

## 12. Priority Matrix

| Priority | Effort | Impact | Items |
|----------|--------|--------|-------|
| **P0** (Demo Day) | Low | High | Fix reminder modal UX, add char counter, template chips, copy button |
| **P0** | Low | High | Mobile table → card list, bottom tab nav |
| **P0** | Medium | High | Breadcrumb navigation, column picker |
| **P1** (Post-Demo) | Medium | High | Reminder Center page, bulk send, template manager |
| **P1** | Medium | Medium | Property tree navigator, agreement wizard |
| **P2** | High | Medium | Report builder, scheduled reports |
| **P2** | Low | Low | Storybook, design tokens extraction |

---

## 13. Quick Wins (Do This Week)

1. **Add character counter** to reminder textarea
2. **Add template variable chips** above reminder textarea
3. **Convert SMS "Coming Soon"** to badge + tooltip
4. **Add "Copy Message"** button in reminder modal
5. **Pre-fetch reminder context** on button hover
6. **Mobile table → card view** for Invoices/Tenants/Payments
7. **Add breadcrumbs** to all pages
8. **Fix color contrast** on amber/red badges in dark mode

---

## 14. Bangladesh-Specific Considerations

- **Bangla numerals** option: `১২৩৪৫৬৭৮৯০` for display
- **Friday/Thursday weekend** awareness in date pickers
- **Bangla month names** in all date displays (already in reminders)
- **RTL support** for future Bangla-heavy views
- **bKash/Nagad/Rocket** branding in payment method selector (add logos)
- **NID format validation** for tenant ID reference

---

*Generated from codebase analysis on 2026-11-30. Priorities aligned with Dec 1 Demo Day deadline.*