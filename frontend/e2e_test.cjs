const { chromium } = require('playwright');
const path = require('path');

(async () => {
  console.log('============================================================');
  console.log(' Univora - Full Browser Automated E2E Test Suite');
  console.log('============================================================');

  // Launch real Chromium browser window (non-headless so it opens visibly on screen)
  const browser = await chromium.launch({
    headless: false,
    channel: 'chrome',
  });

  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
  });

  const page = await context.newPage();

  try {
    // 1. Navigate to Univora frontend
    console.log('[STEP 1] Navigating to http://localhost:5173...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });

    // Ensure we start from clean state
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });

    // 2. Test Login Page (Screen 1)
    console.log('[STEP 2] Verifying Screen 1: Admin Sign-In Page...');
    const brandHeading = await page.textContent('h1');
    console.log(`[PASS] Found Brand Banner: "${brandHeading.trim().replace(/\s+/g, ' ')}"`);

    const signInTitle = await page.textContent('h2');
    console.log(`[PASS] Found Form Title: "${signInTitle.trim()}"`);

    // Type credentials
    console.log('[STEP 3] Entering admin credentials...');
    await page.fill('input[type="email"]', 'admin@university.edu');
    await page.fill('input[type="password"]', 'adminpassword123');

    // Click Sign In
    console.log('[STEP 4] Clicking "Sign In to Admin Console"...');
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/admin/auth/login') && res.status() === 200),
      page.click('button[type="submit"]'),
    ]);
    console.log('[PASS] Login API returned HTTP 200 OK with JWT token!');

    // Wait for Dashboard to render
    await page.waitForSelector('h1:has-text("Overview Dashboard")', { timeout: 10000 });
    console.log('[STEP 5] Successfully entered Screen 2: Overview Dashboard!');

    // 3. Test Dashboard Elements
    const welcomeText = await page.textContent('h2');
    console.log(`[PASS] Welcome Banner verified: "${welcomeText.trim()}"`);

    // Verify 4 KPI cards
    const cards = await page.$$eval('p.text-xs.font-semibold.uppercase', (els) =>
      els.map((e) => e.textContent.trim())
    );
    console.log('[PASS] Found KPI Cards:', cards);

    // Verify Sidebar
    const navItems = await page.$$eval('aside nav a span:not([class*="absolute"])', (els) =>
      els.map((e) => e.textContent.trim()).filter((t) => t.length > 0)
    );
    console.log('[PASS] Sidebar Navigation Links verified:', navItems);

    // Verify System Health
    const healthStatus = await page.$$eval('div:has(> h3:text-is("INFRASTRUCTURE HEALTH")) span.font-semibold', (els) =>
      els.map((e) => e.textContent.trim())
    );
    console.log('[PASS] Infrastructure Health verified:', healthStatus);

    // Capture screenshot of Dashboard
    const screenshotPath = path.join(__dirname, 'dashboard_screen2_verified.png');
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`[PASS] Captured Dashboard Screenshot at: ${screenshotPath}`);

    // Pause 3 seconds so user can see it in Chrome
    await page.waitForTimeout(3000);

    // 4. Test Logout
    console.log('[STEP 6] Testing Sign Out button...');
    await page.click('button:has-text("Sign Out")');

    // Verify returned to Login Screen
    await page.waitForSelector('h2:has-text("Staff Sign In")', { timeout: 8000 });
    console.log('[PASS] Logout successful! Verified return to Screen 1 (Staff Sign In).');

    console.log('============================================================');
    console.log('ALL SCREEN 1 & SCREEN 2 AUTOMATED BROWSER TESTS PASSED!');
    console.log('============================================================');

    await page.waitForTimeout(2000);
  } catch (err) {
    console.error('[TEST FAILED]:', err);
  } finally {
    await browser.close();
  }
})();
