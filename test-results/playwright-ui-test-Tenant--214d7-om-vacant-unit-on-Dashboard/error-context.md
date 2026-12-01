# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: playwright-ui-test.test.ts >> Tenant Lifecycle UI Tests >> Tenant onboarding wizard opens from vacant unit on Dashboard
- Location: playwright-ui-test.test.ts:50:3

# Error details

```
TimeoutError: page.waitForSelector: Timeout 15000ms exceeded.
Call log:
  - waiting for locator('#email') to be visible

```

# Page snapshot

```yaml
- generic [ref=e4]:
  - generic [ref=e5]:
    - heading "TexRP" [level=1] [ref=e12]
    - paragraph [ref=e13]: Offline-first POS for Bangladeshi shops
  - generic [ref=e14]:
    - tablist [ref=e15]:
      - tab "Sign In" [selected] [ref=e16] [cursor=pointer]
      - tab "Register" [ref=e17] [cursor=pointer]
    - generic [ref=e18]:
      - generic [ref=e19]:
        - generic [ref=e20]: Phone Number*
        - textbox "Phone Number" [ref=e22]
        - paragraph [ref=e23]: "Phone: 01XXXXXXXXX (11 digit)"
      - generic [ref=e25]:
        - generic [ref=e26]: Password*
        - generic [ref=e27]:
          - textbox "Password" [ref=e28]
          - generic:
            - button "Show password"
        - paragraph [ref=e29]: Password ontoto 8 character hote hobe
      - button "Sign In" [ref=e30] [cursor=pointer]
      - button "Forgot Password?" [ref=e32] [cursor=pointer]
      - button "Demo Login (auto-fill)" [ref=e34] [cursor=pointer]
      - generic [ref=e38]:
        - generic [ref=e39]: Or continue with
        - generic [ref=e44]:
          - button "Google" [ref=e45] [cursor=pointer]
          - button "Telegram" [ref=e52] [cursor=pointer]
  - generic [ref=e56]: Offline-first · Multi-tenant · Secure
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const BASE_URL = 'http://localhost:5173';
  4   | const API_URL = 'http://localhost:3000';
  5   | 
  6   | async function login(page) {
  7   |   await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
> 8   |   await page.waitForSelector('#email', { timeout: 15000 });
      |              ^ TimeoutError: page.waitForSelector: Timeout 15000ms exceeded.
  9   |   await page.fill('#email', 'demo@rentex.app');
  10  |   await page.fill('#password', 'demo123');
  11  |   await page.click('button[type="submit"]');
  12  |   await page.waitForURL(`${BASE_URL}/`, { timeout: 15000 });
  13  | }
  14  | 
  15  | test.describe('Tenant Lifecycle UI Tests', () => {
  16  |   test.beforeEach(async ({ page }) => {
  17  |     await login(page);
  18  |   });
  19  | 
  20  |   test('Dashboard loads with KPIs and unit grid', async ({ page }) => {
  21  |     await page.goto(`${BASE_URL}/`);
  22  |     await expect(page.locator('h1:has-text("Portfolio overview")')).toBeVisible();
  23  |     await expect(page.locator('.stat-card')).toHaveCount(5);
  24  |   });
  25  | 
  26  |   test('Occupancy page loads with unit cards and filters', async ({ page }) => {
  27  |     await page.goto(`${BASE_URL}/occupancy`);
  28  |     await expect(page.locator('h1:has-text("Occupancy")')).toBeVisible();
  29  |     await expect(page.locator('select[id="occProperty"]')).toBeVisible();
  30  |     await expect(page.locator('select[id="occBuilding"]')).toBeVisible();
  31  |     await expect(page.locator('select[id="occFloor"]')).toBeVisible();
  32  |     await expect(page.locator('select[id="occStatus"]')).toBeVisible();
  33  |   });
  34  | 
  35  |   test('Units page loads with table and filters', async ({ page }) => {
  36  |     await page.goto(`${BASE_URL}/units`);
  37  |     await expect(page.locator('h1:has-text("Rental units")')).toBeVisible();
  38  |     await expect(page.locator('table')).toBeVisible();
  39  |   });
  40  | 
  41  |   test('Tenants page loads with table and View Profile action', async ({ page }) => {
  42  |     await page.goto(`${BASE_URL}/tenants`);
  43  |     await expect(page.locator('h1:has-text("Tenants")')).toBeVisible();
  44  |     await expect(page.locator('table')).toBeVisible();
  45  |     // Check for View Profile action in inline actions
  46  |     const firstTenantRow = page.locator('tbody tr').first();
  47  |     await expect(firstTenantRow).toBeVisible();
  48  |   });
  49  | 
  50  |   test('Tenant onboarding wizard opens from vacant unit on Dashboard', async ({ page }) => {
  51  |     await page.goto(`${BASE_URL}/`);
  52  |     
  53  |     // Find a vacant unit card and click it to open drawer
  54  |     const vacantCard = page.locator('.badge-success:has-text("Available")').first();
  55  |     await expect(vacantCard).toBeVisible({ timeout: 10000 });
  56  |     
  57  |     // Click the parent unit card
  58  |     const unitCard = vacantCard.locator('..').locator('..');
  59  |     await unitCard.click();
  60  |     
  61  |     // Wait for drawer to open
  62  |     await page.waitForSelector('text=Available for Rent', { timeout: 5000 });
  63  |     
  64  |     // Click Onboard Tenant button
  65  |     await page.click('button:has-text("Onboard Tenant")');
  66  |     
  67  |     // Verify wizard opens
  68  |     await expect(page.locator('text=Onboard Tenant')).toBeVisible();
  69  |     await expect(page.locator('text=Step 1')).toBeVisible(); // or similar step indicator
  70  |   });
  71  | 
  72  |   test('Tenant onboarding wizard Step 1 - Tenant search', async ({ page }) => {
  73  |     await page.goto(`${BASE_URL}/occupancy`);
  74  |     
  75  |     // Find a vacant unit and click to open wizard
  76  |     const vacantCard = page.locator('.badge-success:has-text("Available")').first();
  77  |     const unitCard = vacantCard.locator('xpath=ancestor::button[contains(@class, "group")]');
  78  |     await unitCard.click();
  79  |     
  80  |     await page.waitForSelector('text=Available for Rent', { timeout: 5000 });
  81  |     await page.click('button:has-text("Onboard Tenant")');
  82  |     
  83  |     // Wizard should open
  84  |     await expect(page.locator('text=Onboard Tenant')).toBeVisible();
  85  |     
  86  |     // Step 1 should show tenant search
  87  |     await expect(page.locator('input[placeholder*="Search"]')).toBeVisible();
  88  |   });
  89  | 
  90  |   test('Tenant Profile page loads with ledger and actions', async ({ page }) => {
  91  |     // Go to tenants page first
  92  |     await page.goto(`${BASE_URL}/tenants`);
  93  |     
  94  |     // Click View Profile on first tenant
  95  |     const viewProfileBtn = page.locator('button:has-text("View Profile")').first();
  96  |     await expect(viewProfileBtn).toBeVisible({ timeout: 10000 });
  97  |     await viewProfileBtn.click();
  98  |     
  99  |     // Should navigate to tenant profile
  100 |     await page.waitForURL(/\/tenants\/[^/]+$/);
  101 |     
  102 |     // Verify profile elements
  103 |     await expect(page.locator('h1.page-title')).toBeVisible();
  104 |     await expect(page.locator('text=Security Deposit Ledger')).toBeVisible();
  105 |     await expect(page.locator('text=Transaction Ledger')).toBeVisible();
  106 |     await expect(page.locator('text=Agreement History')).toBeVisible();
  107 |   });
  108 | 
```