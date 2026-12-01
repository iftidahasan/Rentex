import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://localhost:5678';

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

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await login(page);
  
  await page.goto(`${BASE_URL}/invoices`, { waitUntil: 'networkidle' });
  await page.waitForSelector('tbody tr');
  
  // Set dark mode
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
  });
  await waitForPageReady(page);
  
  // Look for the reminder button (WhatsApp icon) in action column
  const reminderButtons = await page.locator('button[aria-label="Send WhatsApp reminder"]').all();
  console.log(`Found ${reminderButtons.length} reminder buttons`);
  
  if (reminderButtons.length > 0) {
    await reminderButtons[0].click();
    await page.waitForSelector('text=Send WhatsApp Reminder', { timeout: 5000 });
    await page.screenshot({ path: 'screenshots/v2/desktop/dark/14-invoice-reminder-modal.png', fullPage: true });
    console.log('✓ 14-invoice-reminder-modal.png');
    await page.keyboard.press('Escape');
  } else {
    console.log('No reminder buttons found - checking action column...');
    // Try clicking more actions on first row
    const moreActions = await page.locator('button[aria-label="More actions"]').first();
    await moreActions.click();
    await page.waitForTimeout(500);
    const reminderItem = page.getByRole('menuitem', { name: 'Send WhatsApp reminder' });
    if (await reminderItem.isVisible({ timeout: 2000 })) {
      await reminderItem.click();
      await page.waitForSelector('text=Send WhatsApp Reminder', { timeout: 5000 });
      await page.screenshot({ path: 'screenshots/v2/desktop/dark/14-invoice-reminder-modal.png', fullPage: true });
      console.log('✓ 14-invoice-reminder-modal.png (via More actions)');
      await page.keyboard.press('Escape');
    } else {
      console.log('Reminder menu item not visible');
    }
  }
  
  await page.close();
  await browser.close();
}

main().catch(console.error);
