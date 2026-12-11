const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = (process.env.BASE_URL || 'https://mahmoudtheanalyst1.github.io/alrayan-pools-mvp-ready').replace(/\/$/, '');
const pages = [
  { name: 'home', url: base + '/' },
  { name: 'service', url: base + '/cities/dubai/pool-design.html' },
  { name: 'emirate', url: base + '/cities/dubai/' }
];
const widths = [320, 360, 390, 414, 520, 768, 1024, 1440];
const out = path.join(process.cwd(), 'visual-review');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  const screenshots = [];

  // Explicitly test the first-visit privacy banner and its interaction with fixed contact actions.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', error => failures.push('consent @ 390px JS: ' + error.message));
    await page.goto(pages[0].url, { waitUntil: 'networkidle', timeout: 60000 });
    const banner = page.locator('.consent-banner');
    if (!(await banner.isVisible())) failures.push('first visit: privacy banner is not visible');
    for (const selector of ['.float-call', '.float-wa']) {
      const visibility = await page.locator(selector).evaluate(el => getComputedStyle(el).visibility);
      if (visibility !== 'hidden') failures.push('privacy banner visible but ' + selector + ' was not hidden');
    }
    await page.locator('[data-consent="rejected"]').click();
    if (await banner.count()) failures.push('privacy banner did not close after rejection');
    for (const selector of ['.float-call', '.float-wa']) {
      const visibility = await page.locator(selector).evaluate(el => getComputedStyle(el).visibility);
      if (visibility === 'hidden') failures.push(selector + ' stayed hidden after privacy choice');
    }
    await page.close();
  }

  for (const target of pages) {
    for (const width of widths) {
      const height = width <= 414 ? 844 : width <= 768 ? 1024 : 1000;
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width <= 414 ? 2 : 1 });
      page.on('pageerror', error => failures.push(target.name + ' @ ' + width + 'px JS: ' + error.message));
      await page.addInitScript(() => localStorage.setItem('alrayan_tracking_consent_v1', 'rejected'));
      await page.goto(target.url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.evaluate(async () => {
        const images = [...document.images].filter(img => img.getAttribute('src'));
        images.forEach(img => { img.loading = 'eager'; });
        const step = Math.max(300, Math.floor(innerHeight * 0.65));
        for (let y = 0; y < document.body.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise(resolve => setTimeout(resolve, 90));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(500);
      const layout = await page.evaluate(() => {
        const box = selector => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height, visibility:getComputedStyle(el).visibility, href:el.getAttribute('href') };
        };
        const overlapsContent = selector => {
          const action = document.querySelector(selector);
          if (!action) return false;
          const a = action.getBoundingClientRect();
          const content = [...document.querySelectorAll('img:not(.lux-hero-image), figure, p, h1, h2, h3, h4, figcaption, .breadcrumbs, .lux-section-heading, .lux-hero-assurances')];
          return content.some(el => {
            if (action.contains(el)) return false;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false;
            const r = el.getBoundingClientRect();
            if (r.width < 8 || r.height < 8 || r.bottom <= 0 || r.top >= innerHeight) return false;
            return a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top;
          });
        };
        return {
          viewport: innerWidth,
          document: document.documentElement.scrollWidth,
          imageFailures: [...document.images].filter(img => img.getAttribute('src') && (!img.complete || img.naturalWidth === 0)).map(img => img.currentSrc || img.src),
          call: box('.float-call'),
          whatsapp: box('.float-wa'),
          navToggle: box('.nav-toggle'),
          heroAssurances: box('.lux-hero-assurances'),
          callContentOverlap: overlapsContent('.float-call'),
          whatsappContentOverlap: overlapsContent('.float-wa')
        };
      });
      if (layout.document > layout.viewport + 1) failures.push(target.name + ' @ ' + width + 'px horizontal overflow: ' + layout.document + 'px / ' + layout.viewport + 'px');
      if (layout.imageFailures.length) failures.push(target.name + ' @ ' + width + 'px failed images: ' + layout.imageFailures.join(', '));
      if (!layout.call || !layout.whatsapp) failures.push(target.name + ' @ ' + width + 'px missing floating contact actions');
      else {
        if (!layout.call.href.startsWith('tel:+971568020563')) failures.push(target.name + ' @ ' + width + 'px invalid call URL: ' + layout.call.href);
        if (!layout.whatsapp.href.startsWith('https://wa.me/971568020563')) failures.push(target.name + ' @ ' + width + 'px invalid WhatsApp URL: ' + layout.whatsapp.href);
        const overlap = layout.call.left < layout.whatsapp.right && layout.call.right > layout.whatsapp.left && layout.call.top < layout.whatsapp.bottom && layout.call.bottom > layout.whatsapp.top;
        if (overlap) failures.push(target.name + ' @ ' + width + 'px floating call and WhatsApp buttons overlap');
        if (layout.callContentOverlap && layout.call.visibility !== 'hidden') failures.push(target.name + ' @ ' + width + 'px call action covers visible text or image');
        if (layout.whatsappContentOverlap && layout.whatsapp.visibility !== 'hidden') failures.push(target.name + ' @ ' + width + 'px WhatsApp action covers visible text or image');
        if (!layout.callContentOverlap && layout.call.visibility === 'hidden') failures.push(target.name + ' @ ' + width + 'px call action stayed hidden although the corner is clear');
        if (!layout.whatsappContentOverlap && layout.whatsapp.visibility === 'hidden') failures.push(target.name + ' @ ' + width + 'px WhatsApp action stayed hidden although the corner is clear');
      }
      if (width <= 414) {
        const toggle = page.locator('.nav-toggle').first();
        if (await toggle.count()) {
          await toggle.click();
          const expanded = await toggle.getAttribute('aria-expanded');
          const open = await page.locator('.nav.open').count();
          if (expanded !== 'true' || !open) failures.push(target.name + ' @ ' + width + 'px mobile drawer did not open');
          await page.keyboard.press('Escape');
        }
      }
      if (width === 390 || width === 1440) {
        const file = path.join(out, target.name + '-' + (width === 390 ? 'mobile' : 'desktop') + '.png');
        await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
        screenshots.push(file);
      }
      await page.close();
      console.log(target.name + ': ' + width + 'px responsive/contact checks OK');
    }
  }

  // Verify the contact form only records a hand-off and does not claim a confirmed lead.
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => {
      localStorage.setItem('alrayan_tracking_consent_v1', 'rejected');
      window.__openedWhatsApp = null;
      window.open = (url, target) => { window.__openedWhatsApp = { url, target }; return { opener: null }; };
    });
    await page.goto(pages[0].url, { waitUntil: 'networkidle', timeout: 60000 });
    await page.locator('#quote-form [name="name"]').fill('Test Visitor');
    await page.locator('#quote-form [name="phone"]').fill('0500000000');
    await page.locator('#quote-form [name="city"]').selectOption({ label: 'دبي' });
    await page.locator('#quote-form [name="service"]').selectOption({ label: 'صيانة المسابح' });
    await page.locator('#quote-form button[type="submit"]').click();
    const handoff = await page.evaluate(() => window.__openedWhatsApp);
    if (!handoff || !handoff.url.startsWith('https://wa.me/971568020563?text=') || handoff.target !== '_blank') failures.push('contact form did not prepare the expected WhatsApp hand-off');
    const status = await page.locator('#quote-form .form-status').textContent();
    if (!status || !status.includes('راجع البيانات')) failures.push('contact form did not show the WhatsApp hand-off status');
    await page.close();
  }


  // Test GA4 directly with a local stub: consent gating, event names, and no duplicate/false leads.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => {
      window.__openedWhatsApp = null;
      window.open = (url, target) => { window.__openedWhatsApp = { url, target }; return { opener: null }; };
    });
    await context.route('**/assets/site-config.js', route => route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: "window.AL_RAYAN_CONFIG={domain:'http://127.0.0.1:4173/',phoneNumber:'+971568020563',whatsappNumber:'971568020563',gtmId:'',ga4MeasurementId:'G-W6K9DE9Q6P',clarityProjectId:'',metaPixelId:'',requireAnalyticsConsent:true};"
    }));
    let gaRequests = 0;
    await context.route('https://www.googletagmanager.com/gtag/js?id=G-W6K9DE9Q6P', route => {
      gaRequests += 1;
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    });
    const page = await context.newPage();
    page.on('pageerror', error => failures.push('GA4 @ 390px JS: ' + error.message));
    await page.goto(pages[0].url, { waitUntil: 'networkidle', timeout: 60000 });
    if (!(await page.locator('.consent-banner').isVisible())) failures.push('GA4: first visit did not show consent banner');
    if (gaRequests !== 0 || await page.locator('#alrayan-ga4').count()) failures.push('GA4: analytics loaded before consent');
    await page.locator('[data-consent="accepted"]').click();
    await page.waitForFunction(() => { const script = document.getElementById('alrayan-ga4'); return !!script && script.src === 'https://www.googletagmanager.com/gtag/js?id=G-W6K9DE9Q6P'; }, { timeout: 10000 });
    await page.evaluate(() => {
      document.addEventListener('click', event => {
        const link = event.target.closest && event.target.closest('a');
        if (link && !link.hidden && (link.href.startsWith('tel:') || link.href.includes('wa.me/') || link.href.includes('/cities/'))) event.preventDefault();
      }, true);
    });
    const readEvents = () => page.evaluate(() => (window.dataLayer || []).filter(item => item && item[0] === 'event').map(item => item[1]));
    let events = await readEvents();
    if (events.filter(name => name === 'page_view').length !== 1) failures.push('GA4: expected exactly one page_view after consent, got ' + events.filter(name => name === 'page_view').length);
    await page.locator('.float-call').click();
    await page.locator('.float-wa').click();
    await page.locator('.lux-service-card a').first().click();
    await page.locator('.lux-emirates-grid a').first().click();
    await page.locator('#quote-form [name="name"]').fill('Test Visitor');
    await page.locator('#quote-form [name="phone"]').fill('0500000000');
    await page.locator('#quote-form [name="city"]').selectOption({ label: 'دبي' });
    await page.locator('#quote-form [name="service"]').selectOption({ label: 'صيانة المسابح' });
    await page.locator('#quote-form button[type="submit"]').click();
    const handoff = await page.evaluate(() => window.__openedWhatsApp);
    if (!handoff || !handoff.url.startsWith('https://wa.me/971568020563?text=')) failures.push('GA4: form did not prepare the expected WhatsApp hand-off');
    events = await readEvents();
    for (const required of ['page_view', 'click_call', 'click_whatsapp', 'click_service', 'click_location', 'form_submit']) {
      const count = events.filter(name => name === required).length;
      if (count !== 1) failures.push('GA4: expected exactly one ' + required + ', got ' + count);
    }
    if (events.includes('generate_lead')) failures.push('GA4: WhatsApp hand-off incorrectly counted as a confirmed lead');
    if (gaRequests !== 1) failures.push('GA4: expected one gtag.js request, got ' + gaRequests);
    await context.close();
  }

  // A rejected visitor must not load GA4 or enqueue analytics events.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => localStorage.setItem('alrayan_tracking_consent_v1', 'rejected'));
    await context.route('**/assets/site-config.js', route => route.fulfill({
      status: 200, contentType: 'application/javascript',
      body: "window.AL_RAYAN_CONFIG={phoneNumber:'+971568020563',whatsappNumber:'971568020563',gtmId:'',ga4MeasurementId:'G-W6K9DE9Q6P',requireAnalyticsConsent:true};"
    }));
    let gaRequests = 0;
    await context.route('https://www.googletagmanager.com/gtag/js?id=G-W6K9DE9Q6P', route => {
      gaRequests += 1;
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    });
    const page = await context.newPage();
    await page.goto(pages[0].url, { waitUntil: 'networkidle', timeout: 60000 });
    if (gaRequests !== 0 || await page.locator('#alrayan-ga4').count()) failures.push('GA4: rejected consent still loaded analytics');
    if (await page.evaluate(() => (window.dataLayer || []).some(item => item && item[0] === 'event'))) failures.push('GA4: rejected consent queued analytics events');
    await context.close();
  }

  await browser.close();
  console.log('Screenshots captured: ' + screenshots.length);
  if (failures.length) {
    console.error('VISUAL REVIEW FAILURES');
    failures.forEach(item => console.error(' - ' + item));
    process.exit(1);
  }
  console.log('VISUAL REVIEW PASS: responsive layouts, consent banner, contact buttons, form hand-off, images and JavaScript checks passed.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
