const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const targets = [
  ['ar-services', '/ar/pool-services-uae.html'],
  ['ar-maintenance', '/ar/pool-maintenance-uae.html'],
  ['ar-cleaning', '/ar/pool-cleaning-uae.html'],
  ['ar-construction-renovation', '/ar/pool-construction-renovation-uae.html'],
  ['en-construction-renovation', '/en/pool-construction-renovation-uae.html']
];
const publishedTargets = [
  ['published-ar-maintenance', '/cities/dubai/pool-maintenance.html'],
  ['published-en-maintenance', '/en/pool-maintenance-uae.html']
];
const out = path.join(process.cwd(), 'visual-review');
fs.mkdirSync(out, { recursive: true });

async function preparePage(browser, url, marketing) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  // Keep production consent and click code, while stubbing only the remote Google loader for deterministic observation.
  await page.route('**/gtag/js*', route => route.fulfill({
    status: 200, contentType: 'application/javascript', body: '/* deterministic Google tag test stub */'
  }));
  await page.addInitScript(({ marketingConsent }) => {
    // Keep Playwright clicks trusted while preventing anchor navigation in this test harness.
    window.addEventListener('click', e => e.preventDefault(), true);
    localStorage.setItem('alrayan_consent_v2', JSON.stringify({
      analytics: 'granted', marketing: marketingConsent ? 'granted' : 'denied'
    }));
    window.__gtagCalls = [];
    window.gtag = (...args) => window.__gtagCalls.push(args);
  }, { marketingConsent: marketing });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  // Do not depend on a private test-only marker: production pages may run an older but valid handler.
  // The granted-consent click assertions below prove that tracking is actually wired.
  await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 10000 });
  return page;
}

async function verifyOneClick(page, selector, ga4Event, label) {
  const link = page.locator(selector).first();
  if (!(await link.count())) throw new Error(label + ': missing ' + selector);
  const before = await page.evaluate(eventName => ({
    conversions: window.__gtagCalls.filter(a => a[0] === 'event' && a[1] === 'conversion').length,
    ga4: window.__gtagCalls.filter(a => a[0] === 'event' && a[1] === eventName).length
  }), ga4Event);
  await link.click({ noWaitAfter: true });
  await page.waitForFunction(({ eventName, prior }) =>
    (window.__gtagCalls || []).filter(a => a[0] === 'event' && a[1] === eventName).length > prior.ga4,
  { eventName: ga4Event, prior: before }, { timeout: 5000 });
  const after = await page.evaluate(eventName => ({
    conversions: window.__gtagCalls.filter(a => a[0] === 'event' && a[1] === 'conversion'),
    ga4: window.__gtagCalls.filter(a => a[0] === 'event' && a[1] === eventName)
  }), ga4Event);
  if (after.conversions.length !== before.conversions) {
    throw new Error(label + ': contact click incorrectly emitted an Ads conversion; delta=' + (after.conversions.length - before.conversions));
  }
  if (after.ga4.length - before.ga4 !== 1) {
    throw new Error(label + ': expected exactly one GA4 ' + ga4Event + ' event; delta=' + (after.ga4.length - before.ga4));
  }
  const expectedGa4 = await page.evaluate(() => window.AL_RAYAN_CONFIG?.ga4MeasurementId);
  if (!/^G-[A-Z0-9]+$/.test(expectedGa4) || after.ga4[after.ga4.length - 1][2]?.send_to !== expectedGa4) {
    throw new Error(label + ': GA4 click event has an incorrect destination');
  }
  if (ga4Event === 'click_whatsapp') {
    const message = await link.evaluate(a => new URL(a.href).searchParams.get('text') || '');
    if (/\b(?:gclid|gbraid|wbraid)\b/i.test(message)) {
      throw new Error(label + ': advertising click ID leaked into the WhatsApp message');
    }
  }
}

async function verifyConsentDenied(browser, url, label) {
  const page = await preparePage(browser, url, false);
  // Use real Playwright clicks (isTrusted=true); a capture-phase preventDefault listener
  // prevents navigation without mutating hrefs or suppressing the production click handler.
  const phone = page.locator('a[data-phone-link], a[href^="tel:"]').first();
  const whatsapp = page.locator('a[data-wa-link], a[href*="wa.me"]').first();
  if (!(await phone.count())) {
    await page.close();
    throw new Error(label + ': missing phone contact anchor in denied-consent test');
  }
  if (!(await whatsapp.count())) {
    await page.close();
    throw new Error(label + ': missing WhatsApp contact anchor in denied-consent test');
  }
  await phone.click();
  await whatsapp.click();
  const conversions = await page.evaluate(() => window.__gtagCalls.filter(a => a[0] === 'event' && a[1] === 'conversion').length);
  await page.close();
  if (conversions !== 0) throw new Error(label + ': Ads conversion fired with marketing consent denied (' + conversions + ')');
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  for (const [name, route] of targets) {
    for (const [device, width, height, scale] of [
      ['mobile', 390, 844, 2],
      ['desktop', 1440, 1000, 1]
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
      const pageErrors = [];
      page.on('pageerror', e => pageErrors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
      await page.route('**/gtag/js*', route => route.fulfill({
        status: 200, contentType: 'application/javascript', body: '/* deterministic Google tag test stub */'
      }));
      await page.addInitScript(() => {
        // Prevent test-anchor navigation while preserving trusted bubbling click events.
        window.addEventListener('click', e => e.preventDefault(), true);
        localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'granted' }));
        window.__gtagCalls = [];
        window.gtag = (...args) => window.__gtagCalls.push(args);
      });
      await page.goto(base + route, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 10000 });
      await page.evaluate(async () => {
        document.documentElement.style.scrollBehavior = 'auto';
        document.body.style.scrollBehavior = 'auto';
        for (const img of document.images) if (img.getAttribute('src')) img.loading = 'eager';
        const reveal = [...document.querySelectorAll('.reveal-on-scroll')];
        for (const el of reveal) {
          window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - 120));
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          await new Promise(r => setTimeout(r, 60));
        }
        window.scrollTo(0, document.body.scrollHeight);
        await new Promise(r => setTimeout(r, 150));
        const hidden = reveal.filter(el => !el.classList.contains('is-visible'));
        if (hidden.length) throw new Error('Hidden reveal blocks: ' + hidden.length);
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(250);
      const layout = await page.evaluate(() => ({
        width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        images: [...document.images].filter(i => i.getAttribute('src') && (!i.complete || !i.naturalWidth)).map(i => i.currentSrc || i.src),
        language: document.documentElement.lang, direction: document.documentElement.dir
      }));
      if (layout.scrollWidth > layout.width + 1) failures.push(name + ' ' + device + ': horizontal overflow ' + layout.scrollWidth + '/' + layout.width);
      if (layout.images.length) failures.push(name + ' ' + device + ': failed images ' + layout.images.join(', '));
      if (name.startsWith('ar-') && (layout.language !== 'ar-AE' || layout.direction !== 'rtl')) failures.push(name + ': wrong Arabic language/direction');
      if (name.startsWith('en-') && (layout.language !== 'en-AE' || layout.direction !== 'ltr')) failures.push(name + ': wrong English language/direction');
      try {
        if (device === 'mobile') {
          await verifyOneClick(page, 'a[data-phone-link]', 'click_call', name + ' phone');
          await verifyOneClick(page, 'a[data-wa-link]', 'click_whatsapp', name + ' WhatsApp');
        }
      } catch (e) { failures.push(e.message); }
      if (pageErrors.length) failures.push(name + ' ' + device + ': JS/console errors: ' + pageErrors.join(' | '));
      await page.screenshot({ path: path.join(out, name + '-' + device + '.png'), fullPage: true, animations: 'disabled' });
      console.log(name + ' ' + device + ': ' + layout.width + 'px, images=' + (layout.images.length ? 'FAIL' : 'OK'));
      await page.close();
    }
    try { await verifyConsentDenied(browser, base + route, name); }
    catch (e) { failures.push(e.message); }
  }

  // Verify the same tracking contract on representative existing site pages served by the same local QA build.
  for (const [name, route] of publishedTargets) {
    try {
      const page = await preparePage(browser, base + route, true);
      await verifyOneClick(page, 'a[data-phone-link]', 'click_call', name + ' phone');
      await verifyOneClick(page, 'a[data-wa-link]', 'click_whatsapp', name + ' WhatsApp');
      await page.close();
      await verifyConsentDenied(browser, base + route, name);
      console.log(name + ': local GA4 clicks, zero Ads click conversions and denied-consent checks PASS');
    } catch (e) { failures.push(name + ': ' + e.message); }
  }

  await browser.close();
  console.log('New UAE hub screenshots captured: ' + (targets.length * 2));
  if (failures.length) {
    failures.forEach(f => console.error('FAIL ' + f));
    process.exit(1);
  }
  console.log('PASS: five new pages + two published pages; exactly one GA4 event per trusted click with correct destination and zero Ads click conversions.');
})().catch(e => { console.error(e); process.exit(1); });
