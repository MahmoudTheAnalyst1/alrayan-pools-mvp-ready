const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const EMIRATES = [
  { slug: 'dubai', name: 'دبي' },
  { slug: 'abu-dhabi', name: 'أبوظبي' },
  { slug: 'sharjah', name: 'الشارقة' },
  { slug: 'ajman', name: 'عجمان' },
  { slug: 'ras-al-khaimah', name: 'رأس الخيمة' },
  { slug: 'fujairah', name: 'الفجيرة' },
  { slug: 'umm-al-quwain', name: 'أم القيوين' }
];

function collectFaqNodes(value, output) {
  if (!value) return;
  if (Array.isArray(value)) {
    value.forEach((item) => collectFaqNodes(item, output));
    return;
  }
  if (typeof value !== 'object') return;
  const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
  if (types.includes('FAQPage')) output.push(value);
  Object.values(value).forEach((item) => {
    if (item && typeof item === 'object') collectFaqNodes(item, output);
  });
}

async function dataLayerSnapshot(page) {
  return page.evaluate(() => (window.dataLayer || []).map((entry) => {
    if (entry && typeof entry === 'object' && Object.prototype.hasOwnProperty.call(entry, 'event')) {
      return { kind: 'event', name: entry.event, params: entry };
    }
    const args = Array.from(entry || []);
    return { kind: 'command', name: args[0], action: args[1], params: args[2] };
  }));
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {

    const homePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const homeResponse = await homePage.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
    assert.ok(homeResponse && homeResponse.ok(), 'Homepage did not return HTTP 200 for picture-source validation');
    const mismatchedPictureSources = await homePage.locator('picture').evaluateAll((pictures) => pictures.flatMap((picture) => {
      const image = picture.querySelector('img');
      const source = picture.querySelector('source');
      if (!image || !source) return [];
      const imageCandidates = (image.getAttribute('srcset') || image.getAttribute('src') || '').split(',');
      const sourceCandidates = (source.getAttribute('srcset') || '').split(',');
      const imagePath = (imageCandidates[0] || '').trim().split(' ')[0];
      const sourcePath = (sourceCandidates[0] || '').trim().split(' ')[0];
      return imagePath && sourcePath && new URL(imagePath, document.baseURI).pathname !== new URL(sourcePath, document.baseURI).pathname
        ? [{ image: imagePath, source: sourcePath, alt: image.alt }]
        : [];
    }));
    assert.deepEqual(mismatchedPictureSources, [], 'Homepage picture sources must match their corresponding semantic image');
    await homePage.close();
    console.log('PASS homepage picture sources match their corresponding images');

    for (const emirate of EMIRATES) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      page.setDefaultTimeout(10000);
      const url = BASE_URL + '/cities/' + emirate.slug + '/';
      const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
      assert.ok(response && response.ok(), emirate.slug + ': hub page did not return HTTP 200');

      await page.waitForFunction(() => {
        const link = document.querySelector('a[href*="wa.me"]');
        return !!(link && link.href.includes('text='));
      });
      const phoneLinks = await page.locator('a[href^="tel:"]').evaluateAll((links) => links.map((link) => link.href));
      assert.ok(phoneLinks.length > 0, emirate.slug + ': missing phone CTA');
      assert.ok(phoneLinks.every((href) => href === 'tel:+971568020563'), emirate.slug + ': inconsistent phone destination');

      const whatsappHref = await page.locator('a[href*="wa.me"]').first().evaluate((link) => link.href);
      const whatsappText = new URL(whatsappHref).searchParams.get('text') || '';
      assert.ok(whatsappText.includes(emirate.name), emirate.slug + ': WhatsApp message is missing emirate context');

      const quoteLinks = await page.locator('a[href*="#contact"]').evaluateAll((links) => links
        .map((link) => ({ href: link.href, text: (link.textContent || '').replace(/\s+/g, ' ').trim() }))
        .filter((link) => /اطلب|طلب عرض|تقييم|استشارة/.test(link.text)));
      assert.ok(quoteLinks.length > 0, emirate.slug + ': missing quote/assessment CTA');
      for (const link of quoteLinks) {
        const target = new URL(link.href);
        assert.equal(target.searchParams.get('city'), emirate.slug, emirate.slug + ': CTA did not pass emirate context: ' + link.text);
        assert.equal(target.hash, '#contact', emirate.slug + ': CTA does not target the contact form');
        assert.ok(target.pathname === '/' || target.pathname === '/index.html', emirate.slug + ': quote CTA does not route to homepage form');
      }

      const visibleQuestions = await page.locator('main details summary').evaluateAll((items) =>
        items.map((item) => (item.textContent || '').replace(/\s+/g, ' ').trim()));
      assert.ok(visibleQuestions.length >= 3, emirate.slug + ': fewer than three visible FAQ entries');
      const jsonBlocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      const faqNodes = [];
      for (const raw of jsonBlocks) collectFaqNodes(JSON.parse(raw), faqNodes);
      assert.ok(faqNodes.length > 0, emirate.slug + ': missing FAQPage structured data');
      const faq = faqNodes[0];
      assert.equal(faq.mainEntity.length, visibleQuestions.length, emirate.slug + ': FAQ schema count differs from visible FAQ count');
      const schemaQuestions = faq.mainEntity.map((item) => item.name);
      assert.ok(schemaQuestions.every((question) => visibleQuestions.includes(question)), emirate.slug + ': FAQ schema does not match visible questions');

      const formPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const formResponse = await formPage.goto(linkForCity(quoteLinks[0].href), { waitUntil: 'domcontentloaded' });
      assert.ok(formResponse && formResponse.ok(), emirate.slug + ': quote form destination did not load');
      await formPage.waitForFunction(() => {
        const select = document.querySelector('.quote-form select[name="city"]');
        return !!(select && select.value);
      });
      const selectedCity = await formPage.locator('.quote-form select[name="city"]').inputValue();
      assert.equal(selectedCity, emirate.name, emirate.slug + ': quote form did not prefill the emirate');
      await formPage.close();
      await page.close();
      console.log('PASS emirate hub: ' + emirate.slug + ' — FAQ/schema, phone, WhatsApp and quote context');
    }

    for (const templatePath of ['/', '/cities/dubai/', '/cities/dubai/pool-maintenance.html', '/privacy.html']) {
      const templatePage = await browser.newPage({ viewport: { width: 390, height: 844 } });
      const templateResponse = await templatePage.goto(BASE_URL + templatePath, { waitUntil: 'domcontentloaded' });
      assert.ok(templateResponse && templateResponse.ok(), 'Footer template did not load: ' + templatePath);
      await templatePage.locator('[data-open-consent-settings]').waitFor();
      await templatePage.close();
      console.log('PASS privacy settings control visible: ' + templatePath);
    }

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.route('https://www.googletagmanager.com/gtag/js**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
    await page.locator('.consent-banner').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('alrayan_tracking_consent_v1')), null);
    assert.equal(await page.locator('#alrayan-ga4').count(), 0, 'GA4 loaded before consent');

    await page.locator('[data-consent="rejected"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('alrayan_tracking_consent_v1')), 'rejected');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('.consent-banner').count(), 0, 'rejected choice was not persisted');
    assert.equal(await page.locator('#alrayan-ga4').count(), 0, 'GA4 loaded after a persisted rejection');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('[data-consent="accepted"]').click();
    await page.waitForFunction(() => !!document.getElementById('alrayan-ga4'));
    let commands = await dataLayerSnapshot(page);
    assert.ok(commands.some((item) => item.kind === 'command' && item.name === 'consent' && item.action === 'update' && item.params.analytics_storage === 'granted'),
      'acceptance did not update Consent Mode to granted');

    await page.evaluate(() => {
      document.addEventListener('click', (event) => {
        if (event.target.closest && event.target.closest('a[href^="tel:"], a[href*="wa.me"]')) event.preventDefault();
      }, true);
    });
    await page.locator('a[href^="tel:"]').first().dispatchEvent('click');
    await page.locator('a[href*="wa.me"]').first().dispatchEvent('click');
    let events = await dataLayerSnapshot(page);
    assert.ok(events.some((item) => item.kind === 'event' && item.name === 'click_call'), 'click_call was not measured after consent');
    assert.ok(events.some((item) => item.kind === 'event' && item.name === 'click_whatsapp'), 'click_whatsapp was not measured after consent');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('[data-consent="rejected"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('alrayan_tracking_consent_v1')), 'rejected');
    commands = await dataLayerSnapshot(page);
    assert.ok(commands.some((item) => item.kind === 'command' && item.name === 'consent' && item.action === 'update' && item.params.analytics_storage === 'denied'),
      'withdrawal did not update Consent Mode to denied');
    const callCountBefore = events.filter((item) => item.kind === 'event' && item.name === 'click_call').length;
    await page.locator('a[href^="tel:"]').first().dispatchEvent('click');
    events = await dataLayerSnapshot(page);
    const callCountAfter = events.filter((item) => item.kind === 'event' && item.name === 'click_call').length;
    assert.equal(callCountAfter, callCountBefore, 'click_call continued after consent withdrawal');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('[data-consent="accepted"]').click();
    await page.waitForFunction(() => !!document.getElementById('alrayan-ga4'));
    await page.locator('input[name="name"]').fill('اختبار آلي');
    await page.locator('input[name="phone"]').fill('+971500000000');
    await page.locator('select[name="city"]').selectOption({ label: 'دبي' });
    await page.locator('select[name="service"]').selectOption({ label: 'صيانة المسابح' });
    await page.locator('.quote-form').evaluate((form) => {
      window.open = () => ({ opener: null });
      form.requestSubmit();
      form.requestSubmit();
    });
    const handoffEvents = (await dataLayerSnapshot(page)).filter((item) => item.kind === 'event' && item.name === 'quote_whatsapp_handoff_attempt');
    assert.equal(handoffEvents.length, 1, 'duplicate quote_whatsapp_handoff_attempt event detected');
    assert.equal(handoffEvents[0].params.submission_status, 'whatsapp_handoff', 'quote_whatsapp_handoff_attempt was not identified as a WhatsApp handoff');
    assert.equal((await dataLayerSnapshot(page)).filter((item) => item.kind === 'event' && item.name === 'generate_lead').length, 0,
      'WhatsApp handoff was incorrectly counted as a completed lead');
    console.log('PASS consent and analytics: no pre-consent GA4, persisted reject, later accept/withdrawal, click events, one handoff, no fake lead');
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

function linkForCity(href) {
  return href;
}
