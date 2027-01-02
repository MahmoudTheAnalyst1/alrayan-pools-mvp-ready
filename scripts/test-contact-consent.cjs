'use strict';
// Run with Node and Playwright. Every request is intercepted before leaving Chromium.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://consent-test.invalid';
const pages = ['ar/pool-maintenance-uae.html', 'en/pool-maintenance-uae.html',
  'ar/pool-repair-uae.html', 'ar/pool-leak-detection-uae.html'];
const accept = '[data-consent-accept-all]';
const reject = '[data-consent-reject-all]';
const settings = '[data-open-consent-settings]';
const destinations = [['[data-phone-link]', 'click_call'], ['[data-wa-link]', 'click_whatsapp']];

async function commands(page) {
  return page.evaluate(() => (window.dataLayer || [])
    .filter(item => item[0] === 'event').map(item => [item[1], item[2]?.send_to || '']));
}

async function verifyContacts(page, analytics, marketing) {
  const expectedGa4 = await page.evaluate(() => window.AL_RAYAN_CONFIG?.ga4MeasurementId);
  assert.match(expectedGa4, /^G-[A-Z0-9]+$/, 'Consent test requires a configured GA4 destination');
  for (const [selector, event] of destinations) {
    const before = await commands(page);
    const link = page.locator('.hero-actions ' + selector);
    assert.match(await link.getAttribute('href'), event === 'click_call' ? /^tel:\+/ : /^https:\/\/wa\.me\//);
    await link.click();
    const added = (await commands(page)).slice(before.length);
    assert.deepEqual(added, analytics ? [[event, expectedGa4]] : [],
      page.url() + ' ' + event + ' must emit exactly one GA4 event to the configured property when analytics consent is granted');
    assert.equal((await commands(page)).filter(([name]) => name === 'conversion').length, 0,
      page.url() + ' ' + event + ' must not emit a Google Ads conversion from contact clicks');
  }
}

async function verifyState(page, analytics, marketing) {
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('alrayan_consent_v2')));
  assert.equal(state.analytics, analytics ? 'granted' : 'denied');
  assert.equal(state.marketing, marketing ? 'granted' : 'denied');
  assert.equal(await page.locator('.consent-banner').count(), 0);
  const lastUpdate = await page.evaluate(() => (window.dataLayer || [])
    .filter(row => row[0] === 'consent' && row[1] === 'update').at(-1)?.[2]);
  if (analytics || marketing || lastUpdate) {
    assert.equal(lastUpdate.analytics_storage, state.analytics);
    for (const field of ['ad_storage','ad_user_data','ad_personalization']) {
      assert.equal(lastUpdate[field], state.marketing);
    }
  }
  await verifyContacts(page, analytics, marketing);
}

async function verifyPage(browser, file) {
  const context = await browser.newContext({ viewport: {width:390, height:844},
    isMobile:true, hasTouch:true, serviceWorkers:'block' });
  const local = new Set(['/'+file, '/script.js', '/style.css', '/assets/site-config.js',
    '/assets/al-rayan-logo.png', '/assets/al-rayan-icon.png']);
  const errors = [], external = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && local.has(url.pathname)) {
      return route.fulfill({ path:path.join(root, url.pathname.slice(1)) });
    }
    external.push(url.href);
    return route.abort();
  });
  await context.addInitScript(() => {
    // Do not navigate, open the dialer or send messages. Keep the real click listeners.
    window.addEventListener('click', event => {
      if (event.target.closest('a')) event.preventDefault();
    }, true);
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  p.on('pageerror', err => errors.push(err.message));
  await p.goto(origin + '/' + file);
  const en = file.startsWith('en/');
  assert.equal(await p.locator(accept).innerText(), en ? 'Accept all' : 'قبول الكل');
  assert.equal(await p.locator(reject).innerText(), en ? 'Reject all' : 'رفض الكل');
  assert.equal(await p.locator('.consent-options input').count(), 2);
  assert.equal(await p.locator('.consent-options input:checked').count(), 0);
  for (const [width,height] of [[320,568],[360,640],[375,667],[412,915],[768,1024],[1366,800],[390,844]]) {
    await p.setViewportSize({width,height});
    const sizes = await p.locator('.consent-actions .consent-all').evaluateAll(buttons => buttons.map(btn => {
      const rect = btn.getBoundingClientRect(), css = getComputedStyle(btn);
      return [Math.round(rect.width), rect.height, rect.y, css.backgroundColor, css.color,
        css.fontSize, css.fontWeight, css.border, css.opacity];
    }));
    assert.equal(sizes.length, 2);
    assert.deepEqual(sizes[0],sizes[1], file + ': unequal choices at ' + width);
    assert.ok(sizes[0][1] >= 44);
    assert.ok(await p.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth &&
        box('.hero-actions').bottom <= box('.consent-banner').top &&
        box('.consent-actions').bottom <= innerHeight;
    }), file + ': consent overlap at ' + width);
  }
  await verifyContacts(p, false, false);
  assert.deepEqual(external, []);
  await p.locator(reject).click();
  await verifyState(p,false,false);
  await p.reload();
  await verifyState(p,false,false);
  assert.deepEqual(external, []);
  // Start a clean visit so Accept all is exercised on the first-visit banner.
  await p.evaluate(() => localStorage.removeItem('alrayan_consent_v2'));
  await p.reload();
  assert.equal(await p.locator('.consent-options input:checked').count(),0);
  await p.locator(accept).click();
  assert.deepEqual(await commands(p), [], 'Consent alone must not count as a contact');
  await verifyState(p,true,true);
  await p.reload();
  await verifyState(p,true,true);
  await p.locator(settings).click();
  assert.equal(await p.locator('.consent-options input:checked').count(), 2);
  await p.locator(reject).click();
  await verifyState(p,false,false);
  external.length = 0;
  await p.reload();
  await verifyState(p,false,false);
  assert.deepEqual(external, []);
  for (const analytics of [true, false]) {
    await p.locator(settings).click();
    await p.locator('.consent-options [name="analytics"]').setChecked(analytics);
    await p.locator('.consent-options [name="marketing"]').setChecked(!analytics);
    await p.locator('[data-consent-save]').click();
    await verifyState(p,analytics,!analytics);
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log('PASS',file,'equal buttons, defaults, reject, accept, reload, revoke, independent choices');
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try {
    for (const file of pages) await verifyPage(browser,file);
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
