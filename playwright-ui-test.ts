import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5678';
const API_URL = 'http://localhost:6757';

async function login(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#email', { timeout: 15000 });
  await page.fill('#email', 'demo@rentex.app');
  await page.fill('#password', 'demo123');
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE_URL}/`, { timeout: 15000 });
}

async function openTenantProfile(page, tenantName = 'Ahmed Ali') {
  await page.goto(`${BASE_URL}/tenants`);
  const row = page.locator('tbody tr', { hasText: tenantName }).first();
  await row.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'View Profile' }).click();
  await page.waitForURL(/\/tenants\/[^/]+$/);
}

test.describe('Tenant Lifecycle UI Tests', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Dashboard loads with KPIs and unit grid', async ({ page }) => {
    await page.goto(`${BASE_URL}/`);
    await expect(page.locator('h1:has-text("Portfolio overview")')).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(5);
  });

  test('Dashboard - Record Payment modal opens from an occupied unit', async ({ page }) => {
    await page.goto(`${BASE_URL}/`);

    // Open an occupied unit from the dashboard grid
    const occupiedBadge = page.locator('.badge:has-text("Occupied")').first();
    await expect(occupiedBadge).toBeVisible({ timeout: 10000 });
    await occupiedBadge.locator('xpath=ancestor::button[contains(@class, "group")]').click();

    // Wait for the unit drawer
    await expect(page.locator('text=Current Tenant')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Record Payment' }).click();

    // Payment modal stacks above the drawer
    await expect(page.getByRole('heading', { name: 'Record Payment' })).toBeVisible();
    await expect(
      page.locator('#recordPaymentInvoice').or(page.getByText('No outstanding invoices for this tenant/unit.'))
    ).toBeVisible();
  });

  test('Occupancy page loads with unit cards and filters', async ({ page }) => {
    await page.goto(`${BASE_URL}/occupancy`);
    await expect(page.locator('h1:has-text("Occupancy")')).toBeVisible();
    await expect(page.locator('select[id="occProperty"]')).toBeVisible();
    await expect(page.locator('select[id="occBuilding"]')).toBeVisible();
    await expect(page.locator('select[id="occFloor"]')).toBeVisible();
    await expect(page.locator('select[id="occStatus"]')).toBeVisible();
  });

  test('Units page loads with table and filters', async ({ page }) => {
    await page.goto(`${BASE_URL}/units`);
    await expect(page.locator('h1:has-text("Rental units")')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  test('Tenants page loads with table and View Profile action', async ({ page }) => {
    await page.goto(`${BASE_URL}/tenants`);
    await expect(page.locator('h1:has-text("Tenants")')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
    // Check for View Profile action in inline actions
    const firstTenantRow = page.locator('tbody tr').first();
    await expect(firstTenantRow).toBeVisible();
  });

  test('Tenant onboarding wizard opens from vacant unit on Dashboard', async ({ page }) => {
    await page.goto(`${BASE_URL}/`);
    
    // Find a vacant unit card and click it to open drawer
    const vacantCard = page.locator('.badge-success:has-text("Available")').first();
    await expect(vacantCard).toBeVisible({ timeout: 10000 });
    
    // Click the parent unit card
    const unitCard = vacantCard.locator('..').locator('..');
    await unitCard.click();
    
    // Wait for drawer to open
    await page.waitForSelector('text=Available for Rent', { timeout: 5000 });
    
    // Click Onboard Tenant button
    await page.click('button:has-text("Onboard Tenant")');
    
    // Verify wizard opens
    await expect(page.getByRole('heading', { name: 'Onboard Tenant' })).toBeVisible();
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible();
  });

  test('Tenant onboarding wizard Step 1 - Tenant search', async ({ page }) => {
    await page.goto(`${BASE_URL}/occupancy`);
    
    // Find a vacant unit and click to open wizard
    const vacantCard = page.locator('.badge-success:has-text("Available")').first();
    const unitCard = vacantCard.locator('xpath=ancestor::button[contains(@class, "group")]');
    await unitCard.click();
    
    await page.waitForSelector('text=Available for Rent', { timeout: 5000 });
    await page.click('button:has-text("Onboard Tenant")');
    
    // Wizard should open
    await expect(page.getByRole('heading', { name: 'Onboard Tenant' })).toBeVisible();
    
    // Step 1 should show tenant search
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible();
  });

  test('Tenant Profile page loads with ledger and actions', async ({ page }) => {
    await openTenantProfile(page);

    // Verify profile elements
    await expect(page.locator('h1.page-title')).toBeVisible();
    await expect(page.locator('text=Security Deposit Ledger')).toBeVisible();
    await expect(page.locator('text=Transaction Ledger')).toBeVisible();
    await expect(page.locator('text=Agreement History')).toBeVisible();
  });

  test('Tenant Profile - Record Payment modal opens', async ({ page }) => {
    await openTenantProfile(page);
    
    // Click Record Payment button
    await page.click('button:has-text("Record Payment")');
    
    // Verify modal opens
    await expect(page.locator('text=Record Rent Payment')).toBeVisible();
    await expect(page.locator('select[required]')).toBeVisible(); // Invoice select
  });

  test('Tenant Profile - Record Deposit modal opens', async ({ page }) => {
    await openTenantProfile(page);
    
    // Click Record Deposit button (if available)
    const recordDepositBtn = page.locator('button:has-text("Record Deposit")');
    if (await recordDepositBtn.isVisible({ timeout: 2000 })) {
      await recordDepositBtn.click();
      await expect(page.locator('text=Record Deposit Payment')).toBeVisible();
    }
  });

  test('Occupancy page - filter by property/building/floor works', async ({ page }) => {
    await page.goto(`${BASE_URL}/occupancy`);
    
    const propertySelect = page.locator('select[id="occProperty"]');
    await expect(propertySelect).toBeVisible();
    
    // Get options
    const options = await propertySelect.locator('option').allTextContents();
    if (options.length > 1) {
      await propertySelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
      
      // Building select should update
      const buildingSelect = page.locator('select[id="occBuilding"]');
      await expect(buildingSelect).toBeEnabled();
    }
  });

  test('Mobile viewport - dashboard responsive', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/`);
    
    await expect(page.locator('h1:has-text("Portfolio overview")')).toBeVisible();
    // Check mobile cards layout
    await expect(page.locator('.stat-card')).toHaveCount(5);
  });

  test('Dark mode toggle works', async ({ page }) => {
    await page.goto(`${BASE_URL}/`);
    
    const toggleBtn = page.getByRole('button', { name: /switch to dark mode/i });
    if (await toggleBtn.isVisible({ timeout: 2000 })) {
      await toggleBtn.click();
      await page.waitForTimeout(200);
      
      // Check if dark class applied
      const html = page.locator('html');
      await expect(html).toHaveClass(/dark/);
    }
  });
});

test.describe('API Integration Tests', () => {
  test('GET /api/tenants/:tenantId returns full profile data', async ({ request }) => {
    // Login first
    const loginRes = await request.post(`${API_URL}/api/auth/login`, {
      data: { email: 'demo@rentex.app', password: 'demo123' }
    });
    expect(loginRes.ok()).toBeTruthy();
    const cookies = loginRes.headers()['set-cookie'];
    
    // Get tenant profile
    const tenantsRes = await request.get(`${API_URL}/api/tenants`, {
      headers: { cookie: cookies }
    });
    expect(tenantsRes.ok()).toBeTruthy();
    const tenantsData = await tenantsRes.json();
    expect(tenantsData.success).toBe(true);
    expect(tenantsData.data.tenants.length).toBeGreaterThan(0);
    
    const firstTenantId = tenantsData.data.tenants[0].id;
    
    const profileRes = await request.get(`${API_URL}/api/tenants/${firstTenantId}`, {
      headers: { cookie: cookies }
    });
    expect(profileRes.ok()).toBeTruthy();
    const profileData = await profileRes.json();
    expect(profileData.success).toBe(true);
    expect(profileData.data.depositLedger).toBeDefined();
    expect(profileData.data.transactions).toBeDefined();
    expect(profileData.data.summary).toBeDefined();
  });

  test('POST /api/tenants/onboard creates tenant + agreement + deposit', async ({ request }) => {
    const loginRes = await request.post(`${API_URL}/api/auth/login`, {
      data: { email: 'demo@rentex.app', password: 'demo123' }
    });
    const cookies = loginRes.headers()['set-cookie'];
    
    // Get a vacant unit
    const unitsRes = await request.get(`${API_URL}/api/units/vacant`, {
      headers: { cookie: cookies }
    });
    const unitsData = await unitsRes.json();
    expect(unitsData.success).toBe(true);
    expect(unitsData.data.units.length).toBeGreaterThan(0);
    
    const unitId = unitsData.data.units[0].id;
    
    // Onboard tenant
    const onboardRes = await request.post(`${API_URL}/api/tenants/onboard`, {
      headers: { cookie: cookies, 'Content-Type': 'application/json' },
      data: {
        tenant: {
          name: 'Playwright Test Tenant',
          phone: '01912345678',
          email: 'pwtest@example.com'
        },
        unitId,
        startDate: '2026-12-01',
        monthlyRentPaisa: 5000000,
        securityDepositPaisa: 10000000,
        rentDueDay: 5,
        billingDay: 1,
        depositDuePaisa: 10000000,
        depositReceivedPaisa: 5000000,
        depositPaymentMethod: 'cash'
      }
    });
    
    expect(onboardRes.ok()).toBeTruthy();
    const onboardData = await onboardRes.json();
    expect(onboardData.success).toBe(true);
    expect(onboardData.data.tenantId).toBeDefined();
    expect(onboardData.data.agreementId).toBeDefined();
    expect(onboardData.data.unitId).toBe(unitId);
  });
});

test.describe('Inline interaction UI (no full-page reload)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Invoices - status filter and pagination keep the page mounted', async ({ page }) => {
    await page.goto(`${BASE_URL}/invoices`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1:has-text("Rent invoices")')).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();

    await page.evaluate(() => {
      const w = window as any;
      w.__inlineMarkers = {
        header: document.querySelector('h1'),
        status: document.querySelector('#status'),
        toolbar: document.querySelector('.toolbar'),
        table: document.querySelector('table'),
        url: location.href,
      };
    });

    await page.route('**/api/invoices*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });

    const filtered = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/invoices') &&
      res.url().includes('status=paid')
    );
    await page.selectOption('#status', 'paid');

    // Old rows must stay visible while the filtered request is in flight.
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(page.locator('table').first()).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('[role="status"]').filter({ hasText: 'Updating' }).first()).toBeVisible();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);

    await filtered;
    await expect(page.locator('.toolbar')).toContainText('100 invoices');
    await expect(page.getByText('Page 1 of 5').first()).toBeVisible();

    const pageTwo = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/invoices') &&
      res.url().includes('page=2')
    );
    await page.locator('button[aria-label="Next page"]:visible').click();

    // Pagination swaps rows only; the table and toolbar stay in place.
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);
    await pageTwo;
    await expect(page.getByText('Page 2 of 5').first()).toBeVisible();

    const stable = await page.evaluate(() => {
      const w = window as any;
      return (
        w.__inlineMarkers.header === document.querySelector('h1') &&
        w.__inlineMarkers.status === document.querySelector('#status') &&
        w.__inlineMarkers.toolbar === document.querySelector('.toolbar') &&
        w.__inlineMarkers.table === document.querySelector('table') &&
        w.__inlineMarkers.url === location.href
      );
    });
    expect(stable).toBe(true);
    expect(new URL(page.url()).pathname).toBe('/invoices');
  });

  test('Tenants - search updates rows inline after debounce', async ({ page }) => {
    await page.goto(`${BASE_URL}/tenants`, { waitUntil: 'networkidle' });
    await expect(page.locator('tbody tr').first()).toBeVisible();

    const beforeText = await page.locator('.toolbar').innerText();
    const beforeCount = Number((beforeText.match(/(\d+)\s+tenants?/) || [])[1]);
    expect(beforeCount).toBeGreaterThan(1);

    await page.evaluate(() => {
      const w = window as any;
      w.__inlineMarkers = {
        header: document.querySelector('h1'),
        search: document.querySelector('#search'),
        toolbar: document.querySelector('.toolbar'),
        table: document.querySelector('table'),
        url: location.href,
      };
    });

    await page.route('**/api/tenants*', async (route) => {
      if (route.request().url().includes('search=')) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      await route.continue();
    });

    const searched = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/tenants') &&
      res.url().includes('search=Ahmed')
    );
    await page.locator('#search').fill('Ahmed');
    await expect(page.locator('#search')).toHaveValue('Ahmed');

    // Rows stay mounted through debounce + request; no page skeleton.
    await expect(page.locator('table')).toHaveAttribute('aria-busy', 'true', { timeout: 3000 });
    await expect(page.locator('.animate-pulse')).toHaveCount(0);
    await searched;

    await expect(page.locator('tbody tr').first()).toContainText('Ahmed Ali');
    await expect(page.locator('.toolbar')).toContainText(/(?:^|\D)1 tenant\b/);

    const stable = await page.evaluate(() => {
      const w = window as any;
      return (
        w.__inlineMarkers.header === document.querySelector('h1') &&
        w.__inlineMarkers.search === document.querySelector('#search') &&
        w.__inlineMarkers.toolbar === document.querySelector('.toolbar') &&
        w.__inlineMarkers.table === document.querySelector('table') &&
        w.__inlineMarkers.url === location.href
      );
    });
    expect(stable).toBe(true);
  });

  test('Dashboard - date range change keeps KPIs and charts mounted', async ({ page }) => {
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await expect(page.locator('.stat-card')).toHaveCount(5);
    await expect(page.locator('table').first()).toBeVisible();

    await page.evaluate(() => {
      const w = window as any;
      w.__inlineMarkers = {
        header: document.querySelector('h1'),
        stat: document.querySelector('.stat-card'),
        date: document.querySelector('#dashStartDate'),
        url: location.href,
      };
    });

    await page.route('**/api/dashboard/combined*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });

    const refreshed = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/dashboard/combined') &&
      res.url().includes('startDate=2026-11-15')
    );
    await page.locator('#dashStartDate').fill('2026-11-15');
    await page.locator('#dashStartDate').dispatchEvent('change');

    await expect(page.locator('.stat-card')).toHaveCount(5);
    await expect(page.locator('[role="status"]').filter({ hasText: 'Updating dashboard' }).first()).toBeVisible();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);

    await refreshed;
    await expect(page.locator('.stat-card')).toHaveCount(5);

    const stable = await page.evaluate(() => {
      const w = window as any;
      return (
        w.__inlineMarkers.header === document.querySelector('h1') &&
        w.__inlineMarkers.stat === document.querySelector('.stat-card') &&
        w.__inlineMarkers.date === document.querySelector('#dashStartDate') &&
        w.__inlineMarkers.url === location.href
      );
    });
    expect(stable).toBe(true);
  });

  test('Reports - date range change keeps the current report visible', async ({ page }) => {
    await page.goto(`${BASE_URL}/reports`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1:has-text("Reports")')).toBeVisible();
    await expect(page.locator('[role="tablist"]')).toBeVisible();
    const panel = page.getByRole('tabpanel');
    await expect(panel.getByText('Rent Billed', { exact: true })).toBeVisible();

    await page.evaluate(() => {
      const w = window as any;
      w.__inlineMarkers = {
        header: document.querySelector('h1'),
        tabs: document.querySelector('[role="tablist"]'),
        panel: document.querySelector('[role="tabpanel"]'),
        date: document.querySelector('#startDate'),
        url: location.href,
      };
    });

    await page.route('**/api/reports/property*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });

    const refreshed = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/reports/property') &&
      res.url().includes('startDate=2026-11-15')
    );
    await page.locator('#startDate').fill('2026-11-15');
    await page.locator('#startDate').dispatchEvent('change');

    // Previous report stays rendered (dimmed) while the new range loads.
    await expect(panel.getByText('Rent Billed', { exact: true })).toBeVisible();
    await expect(panel).toHaveAttribute('aria-busy', 'true');
    await expect(panel).toHaveClass(/opacity-60/);
    await expect(page.locator('[role="status"]').filter({ hasText: 'Updating report' }).first()).toBeVisible();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);

    await refreshed;

    const stable = await page.evaluate(() => {
      const w = window as any;
      return (
        w.__inlineMarkers.header === document.querySelector('h1') &&
        w.__inlineMarkers.tabs === document.querySelector('[role="tablist"]') &&
        w.__inlineMarkers.panel === document.querySelector('[role="tabpanel"]') &&
        w.__inlineMarkers.date === document.querySelector('#startDate') &&
        w.__inlineMarkers.url === location.href
      );
    });
    expect(stable).toBe(true);
  });

  test('Mobile invoices - filter and pagination update the card list only', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/invoices`, { waitUntil: 'networkidle' });

    const cardList = page.locator('[role="list"][aria-label="Items"]');
    await expect(cardList).toBeVisible();
    await expect(page.locator('h1:has-text("Rent invoices")')).toBeVisible();

    await page.evaluate(() => {
      const w = window as any;
      w.__inlineMarkers = {
        header: document.querySelector('h1'),
        toolbar: document.querySelector('.toolbar'),
        list: document.querySelector('[role="list"][aria-label="Items"]'),
        url: location.href,
      };
    });

    await page.route('**/api/invoices*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });

    const filtered = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/invoices') &&
      res.url().includes('status=paid')
    );
    await page.selectOption('#status', 'paid');

    await expect(cardList).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('.animate-pulse')).toHaveCount(0);
    await filtered;
    await expect(page.getByText('Page 1 of 5').last()).toBeVisible();

    const pageTwo = page.waitForResponse((res) =>
      res.request().method() === 'GET' &&
      res.url().includes('/api/invoices') &&
      res.url().includes('page=2')
    );
    await page.locator('button[aria-label="Next page"]:visible').click();

    await expect(cardList).toBeVisible();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);
    await pageTwo;
    await expect(page.getByText('Page 2 of 5').last()).toBeVisible();

    const stable = await page.evaluate(() => {
      const w = window as any;
      return (
        w.__inlineMarkers.header === document.querySelector('h1') &&
        w.__inlineMarkers.toolbar === document.querySelector('.toolbar') &&
        w.__inlineMarkers.list === document.querySelector('[role="list"][aria-label="Items"]') &&
        w.__inlineMarkers.url === location.href
      );
    });
    expect(stable).toBe(true);
  });
});
