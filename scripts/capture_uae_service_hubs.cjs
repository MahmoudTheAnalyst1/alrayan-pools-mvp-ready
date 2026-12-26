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
const out = path.join(process.cwd(), 'visual-review');
fs.mkdirSync(out, { recursive: true });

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
      await page.addInitScript(() => {
        localStorage.setItem('alrayan_consent_v2', JSON.stringify({analytics:'granted', marketing:'granted'}));
        window.__gtagCalls = [];
        window.gtag = (...args) => window.__gtagCalls.push(args);
      });
      await page.goto(base + route, { waitUntil: 'networkidle', timeout: 60000 });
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
      await page.waitForTimeout(400);
      const layout = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        images: [...document.images].filter(i => i.getAttribute('src') && (!i.complete || !i.naturalWidth)).map(i => i.currentSrc || i.src),
        language: document.documentElement.lang,
        direction: document.documentElement.dir
      }));
      if (layout.scrollWidth > layout.width + 1) failures.push(name + ' ' + device + ': horizontal overflow ' + layout.scrollWidth + '/' + layout.width);
      if (layout.images.length) failures.push(name + ' ' + device + ': failed images ' + layout.images.join(', '));
      if (name.startsWith('ar-') && (layout.language !== 'ar-AE' || layout.direction !== 'rtl')) failures.push(name + ': wrong Arabic language/direction');
      if (name.startsWith('en-') && (layout.language !== 'en-AE' || layout.direction !== 'ltr')) failures.push(name + ': wrong English language/direction');

      // Verify each new page's actual delegated click handlers and consent gate.
      const phone = page.locator('a[data-phone-link]').first();
      const whatsapp = page.locator('a[data-wa-link]').first();
      if (!(await phone.count()) || !(await whatsapp.count())) failures.push(name + ': missing contact action');
      else {
        await phone.evaluate(el => el.setAttribute('href', '#phone-test'));
        await phone.click();
        await whatsapp.evaluate(el => el.setAttribute('href', '#whatsapp-test'));
        await whatsapp.click();
        const sent = await page.evaluate(() => window.__gtagCalls.filter(args => args[0] === 'event' && args[1] === 'conversion'));
        if (sent.length !== 2) failures.push(name + ': expected one Ads conversion per trusted phone/WhatsApp click, got ' + sent.length);
        if (sent.some(args => args[2]?.send_to !== 'AW-18651048834/MXikCImJ7NQdEILXwb1F')) failures.push(name + ': wrong conversion destination');
        const ga4 = await page.evaluate(() => window.__gtagCalls.filter(args => args[0] === 'event').map(args => args[1]));
        if (!ga4.includes('click_call') || !ga4.includes('click_whatsapp')) failures.push(name + ': missing GA4 contact event names');
      }
      if (pageErrors.length) failures.push(name + ' ' + device + ': JS/console errors: ' + pageErrors.join(' | '));
      const filename = path.join(out, name + '-' + device + '.png');
      await page.screenshot({ path: filename, fullPage: true, animations: 'disabled' });
      console.log(name + ' ' + device + ': ' + layout.width + 'px, images=' + (layout.images.length ? 'FAIL' : 'OK'));
      await page.close();

      // Explicitly verify marketing denial suppresses Ads conversion on each new page.
      const denied = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await denied.addInitScript(() => {
        localStorage.setItem('alrayan_consent_v2', JSON.stringify({analytics:'granted', marketing:'denied'}));
        window.__gtagCalls = [];
        window.gtag = (...args) => window.__gtagCalls.push(args);
      });
      await denied.goto(base + route, { waitUntil: 'networkidle', timeout: 60000 });
      await denied.locator('a[data-phone-link]').first().evaluate(el => el.setAttribute('href', '#phone-test'));
      await denied.locator('a[data-phone-link]').first().click();
      await denied.locator('a[data-wa-link]').first().evaluate(el => el.setAttribute('href', '#whatsapp-test'));
      await denied.locator('a[data-wa-link]').first().click();
      const deniedConversions = await denied.evaluate(() => window.__gtagCalls.filter(args => args[0] === 'event' && args[1] === 'conversion').length);
      if (deniedConversions) failures.push(name + ': Ads conversion fired despite marketing consent denied');
      await denied.close();
    }
  }
  await browser.close();
  console.log('New UAE hub screenshots captured: ' + (targets.length * 2));
  if (failures.length) {
    failures.forEach(f => console.error('FAIL ' + f));
    process.exit(1);
  }
  console.log('PASS all five UAE pages: mobile/desktop layout, images, language direction, trusted contact conversion and marketing consent gate.');
})().catch(e => { console.error(e); process.exit(1); });
