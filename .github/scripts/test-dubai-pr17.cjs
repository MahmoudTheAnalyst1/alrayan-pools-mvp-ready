const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const scope = process.env.TEST_SCOPE || 'all';
const pages = [
  'cities/dubai/index.html',
  'cities/dubai/pool-design.html',
  'cities/dubai/pool-construction.html',
  'cities/dubai/pool-building.html',
  'cities/dubai/pool-maintenance.html',
  'cities/dubai/pool-cleaning.html',
  'cities/dubai/pool-renovation.html',
  'cities/dubai/leak-detection.html',
  'cities/dubai/water-disinfection.html',
  'cities/dubai/equipment-supply.html',
  'cities/dubai/pool-repair.html',
  'cities/dubai/filter-maintenance.html',
  'cities/dubai/pump-maintenance.html',
  'cities/dubai/equipment-installation.html'
];
const out = path.join(process.cwd(), 'artifacts');
const shots = path.join(out, 'screenshots');
fs.mkdirSync(shots, { recursive: true });
const results = [];
const failures = [];
const record = (name, pass, detail) => {
  results.push({ name, pass, detail: detail || '' });
  if (!pass) failures.push({ name, detail: detail || 'assertion failed' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const file of pages) {
      const modes = (scope === 'nav' || scope === 'cta') ? ['mobile'] : ['desktop', 'mobile'];
      for (const mode of modes) {
        const mobile = mode === 'mobile';
        const context = await browser.newContext(mobile
          ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }
          : { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
        await context.addInitScript(() => {
          try { localStorage.setItem('alrayan_tracking_consent_v1', 'rejected'); } catch (_) {}
        });
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', e => pageErrors.push(e.message));
        const response = await page.goto(base + '/' + file, { waitUntil: 'domcontentloaded' });
        record(file + ' ' + mode + ' HTTP 200', !!response && response.status() === 200, response ? String(response.status()) : 'no response');
        await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
        record(file + ' ' + mode + ' Arabic RTL document', await page.locator('html[lang="ar"][dir="rtl"]').count() === 1);
        record(file + ' ' + mode + ' title and H1', (await page.title()).trim().length > 10 && await page.locator('h1').count() > 0);
        record(file + ' ' + mode + ' no browser page errors', pageErrors.length === 0, pageErrors.join(' | '));
        const nav = page.locator('header .nav');
        const toggle = page.locator('header .nav-toggle');
        if (scope !== 'cta') {
        if (mobile) {
          record(file + ' mobile menu toggle visible', await toggle.isVisible().catch(() => false));
          await toggle.click();
          const menuReady = await page.waitForFunction(() => {
            const menu = document.querySelector('header .nav');
            if (!menu || !menu.classList.contains('open')) return false;
            const style = getComputedStyle(menu);
            const rect = menu.getBoundingClientRect();
            return style.visibility === 'visible' &&
              rect.width > 0 && rect.left >= -1 && rect.right <= window.innerWidth + 1;
          }, null, { timeout: 8000 }).then(() => true).catch(() => false);
          record(file + ' mobile menu opens and finishes transition', menuReady);
          await page.screenshot({ path: path.join(shots, file.split('/').pop().replace('.html','') + '-mobile-menu.png'), fullPage: false });
          const firstNav = nav.locator('a').first();
          if (await firstNav.count()) {
            const href = await firstNav.getAttribute('href');
            const resolvedHref = await firstNav.evaluate(el => el.href);
            await firstNav.evaluate(el => {
              el.addEventListener('click', () => {
                const menu = el.closest('.nav');
                sessionStorage.setItem('__alrayan_nav_closed_after_click',
                  String(!!menu && !menu.classList.contains('open')));
              }, { once: true });
            });
            await firstNav.click();
            await page.waitForURL(url => url.href === resolvedHref, { timeout: 15000 });
            const closedAfterHandler = await page.evaluate(() =>
              sessionStorage.getItem('__alrayan_nav_closed_after_click') === 'true');
            record(file + ' mobile navigation closes after selection', closedAfterHandler, href || '');
            const target = new URL(resolvedHref);
            if (target.hash) {
              const targetId = decodeURIComponent(target.hash.slice(1));
              const destinationExists = await page.locator('[id="' + targetId.replace(/"/g, '\\"') + '"]').count() === 1;
              record(file + ' mobile nav destination exists on resolved page', destinationExists, resolvedHref);
            }
          } else {
            record(file + ' mobile navigation link exists', false, 'No navigation links found');
          }
          await page.goto(base + '/' + file, { waitUntil: 'domcontentloaded' });
        } else {
          record(file + ' desktop navigation visible', await nav.isVisible().catch(() => false));
          record(file + ' desktop menu toggle hidden', !(await toggle.isVisible().catch(() => false)));
          const firstNav = nav.locator('a').first();
          if (await firstNav.count()) {
            const href = await firstNav.getAttribute('href');
            await firstNav.click().catch(() => {});
            const hash = new URL(href || '', base + '/' + file).hash;
            record(file + ' desktop nav destination exists', !!hash && await page.locator(decodeURIComponent(hash)).count() === 1, href);
            await page.goto(base + '/' + file, { waitUntil: 'domcontentloaded' });
          }
        }
        }
        if (scope === 'nav') { await context.close(); continue; }
        const primary = page.locator('.page-hero .btn-primary, .hero-actions .btn-primary').first();
        if (await primary.count()) {
          const href = await primary.getAttribute('href');
          record(file + ' primary CTA points to contact', !!href && /(?:index\.html)?#contact$/.test(href));
          if (href) {
            await primary.click().catch(() => {});
            record(file + ' primary CTA reaches contact section', page.url().includes('#contact') && await page.locator('#contact').count() === 1);
          }
        } else {
          record(file + ' primary CTA exists', false, 'No primary hero CTA found');
        }
        await page.goto(base + '/' + file, { waitUntil: 'domcontentloaded' });
        await page.screenshot({ path: path.join(shots, file.split('/').pop().replace('.html','') + '-' + mode + '.png'), fullPage: true });
        await context.close();
      }
    }

    if (scope !== 'nav') {
    // Validate form behaviour on the homepage while intercepting window.open.
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(() => {
      try { localStorage.setItem('alrayan_tracking_consent_v1', 'rejected'); } catch (_) {}
      window.__openedUrls = [];
      window.open = (url) => { window.__openedUrls.push(String(url)); return {}; };
    });
    const page = await context.newPage();
    const homeResponse = await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
    record('homepage for contact form HTTP 200', !!homeResponse && homeResponse.status() === 200);
    const form = page.locator('#quote-form');
    record('contact form exists', await form.count() === 1);
    record('required fields block empty submission', !(await form.evaluate(el => el.checkValidity())));
    await form.locator('button[type="submit"]').click();
    record('empty submission remains on page', !page.url().includes('wa.me'));
    await form.locator('input[name="name"]').fill('اختبار Playwright');
    await form.locator('input[name="phone"]').fill('0501234567');
    await form.locator('select[name="city"]').selectOption({ label: 'دبي' });
    await form.locator('select[name="service"]').selectOption({ label: 'صيانة المسابح' });
    await form.locator('textarea[name="details"]').fill('اختبار آلي فقط - لا ترسل هذه الرسالة');
    record('valid form passes browser validation', await form.evaluate(el => el.checkValidity()));
    await form.locator('button[type="submit"]').click();
    const opened = await page.evaluate(() => window.__openedUrls || []);
    record('form prepares exactly one WhatsApp URL', opened.length === 1, JSON.stringify(opened));
    if (opened[0]) {
      const u = new URL(opened[0]);
      const text = u.searchParams.get('text') || '';
      record('WhatsApp destination is the configured company number', u.hostname === 'wa.me' && u.pathname === '/971568020563', opened[0].split('?')[0]);
      record('prepared message includes form data', text.includes('اختبار Playwright') && text.includes('0501234567') && text.includes('دبي') && text.includes('صيانة المسابح'));
      record('prepared message is marked as test-only', text.includes('اختبار آلي فقط'));
    }
    record('form does not navigate to external WhatsApp', !page.url().startsWith('https://wa.me/'));
    await page.screenshot({ path: path.join(shots, 'homepage-contact-form.png'), fullPage: true });
    await context.close();
    }
  } finally {
    await browser.close();
  }
  const report = { testedAt: new Date().toISOString(), targetCommit: process.env.SITE_SHA || process.env.GITHUB_SHA || 'unknown', pageCount: pages.length, viewports: ['desktop 1440x1000', 'mobile 390x844'], total: results.length, passed: results.filter(x => x.pass).length, failed: failures.length, results, failures };
  fs.writeFileSync(path.join(out, 'playwright-pr17-report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(out, 'playwright-pr17-report.md'), '# PR #17 Playwright report\n\n' + report.passed + '/' + report.total + ' checks passed.\n\n' + results.map(x => '- [' + (x.pass ? 'PASS' : 'FAIL') + '] ' + x.name + (x.detail ? ' — ' + x.detail : '')).join('\n'));
  console.log(JSON.stringify({ total: report.total, passed: report.passed, failed: report.failed, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
})();
