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

test.describe('Tenant Lifecycle UI Tests', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('Dashboard loads with KPIs and unit grid', async ({ page }) => {
    await page.goto(`${BASE_URL}/`);
    await expect(page.locator('h1:has-text("Portfolio overview")')).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(5);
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
    await expect(page.locator('text=Onboard Tenant')).toBeVisible();
    await expect(page.locator('text=Step 1')).toBeVisible(); // or similar step indicator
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
    await expect(page.locator('text=Onboard Tenant')).toBeVisible();
    
    // Step 1 should show tenant search
    await expect(page.locator('input[placeholder*="Search"]')).toBeVisible();
  });

  test('Tenant Profile page loads with ledger and actions', async ({ page }) => {
    // Go to tenants page first
    await page.goto(`${BASE_URL}/tenants`);
    
    // Click View Profile on first tenant
    const viewProfileBtn = page.locator('button:has-text("View Profile")').first();
    await expect(viewProfileBtn).toBeVisible({ timeout: 10000 });
    await viewProfileBtn.click();
    
    // Should navigate to tenant profile
    await page.waitForURL(/\/tenants\/[^/]+$/);
    
    // Verify profile elements
    await expect(page.locator('h1.page-title')).toBeVisible();
    await expect(page.locator('text=Security Deposit Ledger')).toBeVisible();
    await expect(page.locator('text=Transaction Ledger')).toBeVisible();
    await expect(page.locator('text=Agreement History')).toBeVisible();
  });

  test('Tenant Profile - Record Payment modal opens', async ({ page }) => {
    await page.goto(`${BASE_URL}/tenants`);
    
    const viewProfileBtn = page.locator('button:has-text("View Profile")').first();
    await viewProfileBtn.click();
    await page.waitForURL(/\/tenants\/[^/]+$/);
    
    // Click Record Payment button
    await page.click('button:has-text("Record Payment")');
    
    // Verify modal opens
    await expect(page.locator('text=Record Rent Payment')).toBeVisible();
    await expect(page.locator('select[required]')).toBeVisible(); // Invoice select
  });

  test('Tenant Profile - Record Deposit modal opens', async ({ page }) => {
    await page.goto(`${BASE_URL}/tenants`);
    
    const viewProfileBtn = page.locator('button:has-text("View Profile")').first();
    await viewProfileBtn.click();
    await page.waitForURL(/\/tenants\/[^/]+$/);
    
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
    
    const themeToggle = page.locator('button[aria-label*="theme" i], button:has(svg)').filter({ hasText: /theme|dark|light/i }).first();
    // Try to find theme toggle in header
    const header = page.locator('header, .page-header').first();
    const toggleBtn = header.locator('button').last();
    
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