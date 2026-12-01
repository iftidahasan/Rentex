import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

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

async function waitForPageReady(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

async function captureDark(page, url, filename, viewport) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
  });
  await waitForPageReady(page);
  const dir = path.dirname(filename);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: filename, fullPage: true });
  console.log(`✓ ${filename}`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  
  // Desktop dark
  const desktopPage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await login(desktopPage);
  
  const desktopPages = [
    { path: '/', name: '01-login.png' },
    { path: '/register', name: '02-register.png' },
    { path: '/', name: '03-dashboard.png' },
    { path: '/properties', name: '04-properties.png' },
    { path: '/units', name: '05-units.png' },
    { path: '/tenants', name: '06-tenants.png' },
    { path: '/agreements', name: '07-agreements.png' },
    { path: '/invoices', name: '08-invoices.png' },
    { path: '/payments', name: '09-payments.png' },
    { path: '/expenses', name: '10-expenses.png' },
    { path: '/reports', name: '11-reports.png' },
    { path: '/occupancy', name: '12-occupancy.png' },
    { path: '/settings', name: '13-settings.png' },
  ];
  
  for (const p of desktopPages) {
    await captureDark(desktopPage, `${BASE_URL}${p.path}`, `screenshots/v2/desktop/dark/${p.name}`);
  }
  
  // Invoice reminder modal (needs an invoice with outstanding)
  await desktopPage.goto(`${BASE_URL}/invoices`, { waitUntil: 'networkidle' });
  await desktopPage.waitForSelector('tbody tr');
  // Find first invoice with outstanding > 0 and click reminder
  const rows = await desktopPage.locator('tbody tr').all();
  for (const row of rows) {
    const text = await row.innerText();
    if (text.includes('Partial') || text.includes('Issued') || text.includes('Overdue')) {
      await row.getByRole('button', { name: 'More actions' }).click();
      await desktopPage.getByRole('menuitem', { name: 'Send WhatsApp reminder' }).click();
      await desktopPage.waitForSelector('text=Send WhatsApp Reminder', { timeout: 5000 });
      await captureDark(desktopPage, `${BASE_URL}/invoices`, `screenshots/v2/desktop/dark/14-invoice-reminder-modal.png`);
      await desktopPage.keyboard.press('Escape');
      break;
    }
  }
  
  await desktopPage.close();
  
  // Mobile dark (iPhone 15: 393x852)
  const mobilePage = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  await login(mobilePage);
  
  const mobilePages = [
    { path: '/login', name: '01-login.png' },
    { path: '/register', name: '02-register.png' },
    { path: '/', name: '03-dashboard.png' },
    { path: '/properties', name: '04-properties.png' },
    { path: '/units', name: '05-units.png' },
    { path: '/tenants', name: '06-tenants.png' },
    { path: '/agreements', name: '07-agreements.png' },
    { path: '/invoices', name: '08-invoices.png' },
    { path: '/payments', name: '09-payments.png' },
    { path: '/expenses', name: '10-expenses.png' },
    { path: '/reports', name: '11-reports.png' },
    { path: '/occupancy', name: '12-occupancy.png' },
    { path: '/settings', name: '13-settings.png' },
  ];
  
  for (const p of mobilePages) {
    await captureDark(mobilePage, `${BASE_URL}${p.path}`, `screenshots/v2/mobile/dark/${p.name}`);
  }
  
  await mobilePage.close();
  await browser.close();
  console.log('\n✅ All dark mode screenshots captured!');
}

main().catch(console.error);
