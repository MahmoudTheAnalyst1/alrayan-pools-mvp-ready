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

    // Production measurement ownership: GA4 is loaded directly by script.js.
    // Do not configure GTM alongside direct GA4 until a deliberate migration
    // removes the direct GA4 loader and adds container-level duplicate-tag tests.
    const productionConfigPage = await browser.newPage();
    const productionConfigResponse = await productionConfigPage.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
    assert.ok(productionConfigResponse && productionConfigResponse.ok(), 'Production config page did not load');
    const productionMeasurementConfig = await productionConfigPage.evaluate(() => ({
      ga4MeasurementId: window.AL_RAYAN_CONFIG?.ga4MeasurementId || '',
      gtmId: window.AL_RAYAN_CONFIG?.gtmId || ''
    }));
    assert.match(productionMeasurementConfig.ga4MeasurementId, /^G-[A-Z0-9]+$/,
      'Direct GA4 must remain configured as the single analytics implementation');
    assert.equal(productionMeasurementConfig.gtmId, '',
      'GTM must remain unconfigured while direct GA4 owns analytics; otherwise a GTM GA4 tag could duplicate collection');
    await productionConfigPage.close();
    console.log('PASS production measurement ownership: direct GA4 only; GTM remains disabled to prevent duplicate GA4 tags');

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const thirdPartyRequests = [];
    await context.route('**/assets/site-config.js', (route) => route.fulfill({
      status: 200, contentType: 'application/javascript',
      body: "window.AL_RAYAN_CONFIG={domain:'https://alrayanpools.ae/',phoneNumber:'+971568020563',whatsappNumber:'971568020563',gtmId:'GTM-TEST123',ga4MeasurementId:'G-TEST12345',googleAdsConversionId:'AW-18651048834',googleAdsConversionLabel:'MXikCImJ7NQdEILXwb1F',clarityProjectId:'abcde',metaPixelId:'12345678901',consentVersion:2};"
    }));
    await context.route(/https:\/\/(www\.googletagmanager\.com|www\.clarity\.ms|connect\.facebook\.net)\//, async (route) => {
      thirdPartyRequests.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
    await page.locator('.consent-banner').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('alrayan_consent_v2')), null);
    assert.equal(await page.locator('#alrayan-google-tag, #alrayan-gtm').count(), 0, 'optional tags loaded before consent');
    assert.deepEqual(thirdPartyRequests, [], 'third-party requests occurred before consent');
    assert.equal(await page.locator('input[name="analytics"]').isChecked(), false);
    assert.equal(await page.locator('input[name="marketing"]').isChecked(), false);

    await page.locator('[data-consent-reject-all]').click();
    let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('alrayan_consent_v2')));
    assert.equal(saved.analytics, 'denied');
    assert.equal(saved.marketing, 'denied');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('.consent-banner').count(), 0, 'reject-all choice was not persisted');
    assert.equal(await page.locator('#alrayan-google-tag, #alrayan-gtm').count(), 0, 'tags loaded after reject-all');

    const fbqCalls = () => page.evaluate(() => (window.fbq && window.fbq.queue ? window.fbq.queue.map((args) => Array.from(args)) : []));
    const requestsBeforeMarketingOnly = thirdPartyRequests.length;
    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="marketing"]').check();
    await page.locator('[data-consent-save]').click();
    saved = await page.evaluate(() => JSON.parse(localStorage.getItem('alrayan_consent_v2')));
    assert.equal(saved.analytics, 'denied');
    assert.equal(saved.marketing, 'granted', 'marketing acceptance implicitly accepted analytics');
    const marketingOnlyRequests = thirdPartyRequests.slice(requestsBeforeMarketingOnly);
    assert.ok(marketingOnlyRequests.some((url) => url.includes('clarity.ms/tag/abcde')), 'configured Clarity did not load after marketing consent');
    assert.ok(marketingOnlyRequests.some((url) => url.includes('connect.facebook.net/en_US/fbevents.js')), 'configured Meta Pixel did not load after marketing consent');
    assert.ok(!marketingOnlyRequests.some((url) => url.includes('gtm.js?id=GTM-TEST123')), 'GTM loaded despite direct GA4/Ads ownership and explicit container disablement');
    assert.ok(marketingOnlyRequests.some((url) => url.includes('/gtag/js?id=AW-18651048834')), 'Google tag did not load for opted-in Google Ads marketing');
    assert.ok(!marketingOnlyRequests.some((url) => url.includes('/gtag/js?id=G-TEST12345')), 'GA4-specific loader was requested without analytics permission');
    const marketingConsentCommands = await dataLayerSnapshot(page);
    assert.ok(marketingConsentCommands.some((item) => item.kind === 'command' && item.name === 'consent' && item.action === 'default'),
      'Consent Mode defaults were not initialized for marketing-only consent');
    const marketingConsentUpdate = marketingConsentCommands.filter((item) => item.kind === 'command' && item.name === 'consent' && item.action === 'update').at(-1);
    assert.equal(marketingConsentUpdate?.params?.analytics_storage, 'denied', 'analytics storage was not denied for marketing-only consent');
    assert.equal(marketingConsentUpdate?.params?.ad_storage, 'granted', 'ad storage was not granted after marketing consent');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="marketing"]').uncheck();
    await page.locator('[data-consent-save]').click();
    assert.ok((await fbqCalls()).some((args) => args[0] === 'consent' && args[1] === 'revoke'), 'Meta Pixel consent was not revoked');
    assert.equal(await page.locator('#alrayan-gtm').count(), 0, 'GTM loader remained after marketing consent withdrawal');
    const leadCallsAfterWithdrawal = (await fbqCalls()).filter((args) => args[0] === 'track' && args[1] === 'Lead').length;
    assert.equal(leadCallsAfterWithdrawal, 0, 'marketing Lead event was emitted without an opted-in confirmed lead');
    thirdPartyRequests.length = 0;

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="analytics"]').check();
    await page.locator('[data-consent-save]').click();
    await page.waitForFunction(() => !!document.getElementById('alrayan-google-tag'));
    saved = await page.evaluate(() => JSON.parse(localStorage.getItem('alrayan_consent_v2')));
    assert.equal(saved.analytics, 'granted');
    assert.equal(saved.marketing, 'denied', 'analytics acceptance implicitly accepted marketing');
    assert.ok(await page.locator('#alrayan-google-tag[src*="gtag/js?id=AW-18651048834"]').count(), 'shared Google tag loader was not retained after analytics acceptance');
    assert.ok((await dataLayerSnapshot(page)).some((item) => item.kind === 'command' && item.name === 'config' && item.action === 'G-TEST12345'), 'GA4 config was not initialized after analytics acceptance');
    assert.ok(!thirdPartyRequests.some((url) => /gtm\.js|clarity\.ms|connect\.facebook\.net/.test(url)), 'marketing tag loaded after analytics-only acceptance');

    await page.evaluate(() => {
      document.addEventListener('click', (event) => {
        if (event.target.closest && event.target.closest('a[href^="tel:"], a[href*="wa.me"]')) event.preventDefault();
      }, true);
    });
    await page.locator('a[href^="tel:"]').first().click();
    let events = await dataLayerSnapshot(page);
    const callCountBeforeWithdrawal = events.filter((item) => item.kind === 'command' && item.name === 'event' && item.action === 'click_call' && item.params?.send_to === 'G-TEST12345').length;
    assert.equal(callCountBeforeWithdrawal, 1, 'analytics click event was not recorded exactly once');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="analytics"]').uncheck();
    await page.locator('[data-consent-save]').click();
    assert.equal(await page.evaluate(() => window['ga-disable-G-TEST12345']), true, 'GA4 collection was not disabled on analytics withdrawal');
    assert.equal(await page.locator('#alrayan-google-tag').count(), 1, 'shared Google tag loader should remain installed after analytics withdrawal');
    await page.locator('a[href^="tel:"]').first().dispatchEvent('click');
    events = await dataLayerSnapshot(page);
    assert.equal(events.filter((item) => item.kind === 'command' && item.name === 'event' && item.action === 'click_call' && item.params?.send_to === 'G-TEST12345').length, callCountBeforeWithdrawal,
      'analytics event continued after analytics withdrawal');



    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="analytics"]').check();
    await page.locator('input[name="marketing"]').check();
    await page.locator('[data-consent-save]').click();
    await page.waitForFunction(() => !!document.getElementById('alrayan-google-tag'));
    assert.ok(!thirdPartyRequests.some((url) => url.includes('gtm.js?id=GTM-TEST123')), 'GTM loader unexpectedly enabled after both consent categories');
    const gaConfigCountBeforeRepeat = (await dataLayerSnapshot(page)).filter((item) => item.kind === 'command' && item.name === 'config' && item.action === 'G-TEST12345').length;
    const metaInitCountBeforeRepeat = (await fbqCalls()).filter((args) => args[0] === 'init').length;
    const metaPageViewCountBeforeRepeat = (await fbqCalls()).filter((args) => args[0] === 'track' && args[1] === 'PageView').length;
    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('[data-consent-save]').click();
    const gaConfigCountAfterRepeat = (await dataLayerSnapshot(page)).filter((item) => item.kind === 'command' && item.name === 'config' && item.action === 'G-TEST12345').length;
    assert.equal(gaConfigCountAfterRepeat, gaConfigCountBeforeRepeat, 're-saving consent duplicated GA4 config/page_view initialization');
    assert.equal((await fbqCalls()).filter((args) => args[0] === 'init').length, metaInitCountBeforeRepeat, 're-saving consent duplicated Meta Pixel init');
    assert.equal((await fbqCalls()).filter((args) => args[0] === 'track' && args[1] === 'PageView').length, metaPageViewCountBeforeRepeat, 're-saving consent duplicated Meta PageView');
    // Trusted contact clicks are analytics interactions, never confirmed Ads conversions.
    await page.evaluate(() => {
      document.addEventListener('click', (event) => {
        if (event.target.closest && event.target.closest('a[href^="tel:"], a[href*="wa.me"]')) event.preventDefault();
      }, true);
    });
    const trackedCount = async (eventName) => (await dataLayerSnapshot(page)).filter((item) =>
      item.kind === 'command' && item.name === 'event' && item.action === eventName &&
      item.params?.send_to === 'G-TEST12345').length;
    const conversionCount = async () => (await dataLayerSnapshot(page)).filter((item) =>
      item.kind === 'command' && item.name === 'event' && item.action === 'conversion').length;
    const conversionsBeforeContactClicks = await conversionCount();
    const callsBefore = await trackedCount('click_call');
    const whatsappBefore = await trackedCount('click_whatsapp');
    await page.locator('a[href^="tel:"]').first().click();
    assert.equal(await trackedCount('click_call'), callsBefore + 1,
      'one trusted phone click must record exactly one GA4 click_call event to the configured destination');
    assert.equal(await conversionCount(), conversionsBeforeContactClicks,
      'phone click incorrectly emitted an Ads conversion');
    await page.locator('a[href*="wa.me"]').first().click();
    assert.equal(await trackedCount('click_whatsapp'), whatsappBefore + 1,
      'one trusted WhatsApp click must record exactly one GA4 click_whatsapp event to the configured destination');
    assert.equal(await conversionCount(), conversionsBeforeContactClicks,
      'WhatsApp click incorrectly emitted an Ads conversion');
    const whatsappHref = await page.locator('a[href*="wa.me"]').first().getAttribute('href');
    const whatsappMessage = new URL(whatsappHref, BASE_URL).searchParams.get('text') || '';
    assert.doesNotMatch(whatsappMessage, /\b(?:gclid|gbraid|wbraid)\b/i,
      'WhatsApp message leaked advertising click identifiers');
    await page.locator('a[href*="wa.me"]').first().dispatchEvent('click');
    assert.equal(await trackedCount('click_whatsapp'), whatsappBefore + 1,
      'synthetic WhatsApp click incorrectly emitted a GA4 contact event');
    assert.equal(await conversionCount(), conversionsBeforeContactClicks,
      'synthetic WhatsApp click incorrectly emitted an Ads conversion');

    await page.reload({ waitUntil: 'domcontentloaded' });
    saved = await page.evaluate(() => JSON.parse(localStorage.getItem('alrayan_consent_v2')));
    assert.equal(saved.analytics, 'granted');
    assert.equal(saved.marketing, 'granted');
    assert.equal(await page.locator('.consent-banner').count(), 0, 'saved independent choices were not retained after reload');

    await page.locator('input[name="name"]').fill('اختبار آلي');
    await page.locator('input[name="phone"]').fill('+971500000000');
    await page.locator('select[name="city"]').selectOption({ label: 'دبي' });
    await page.locator('input[name="area"]').fill('منطقة اختبار آلي');
    await page.locator('select[name="service"]').selectOption({ label: 'صيانة المسابح' });
    await page.locator('.quote-form').evaluate((form) => {
      window.open = (url) => { window.__lastOpenedWhatsAppUrl = url; return { opener: null }; };
      form.requestSubmit();
      form.requestSubmit();
    });
    const handoffEvents = (await dataLayerSnapshot(page)).filter((item) => item.kind === 'command' && item.name === 'event' && item.action === 'quote_whatsapp_handoff_attempt' && item.params?.send_to === 'G-TEST12345');
    assert.equal(handoffEvents.length, 1, 'duplicate quote_whatsapp_handoff_attempt event detected');
    assert.equal(handoffEvents[0].params.submission_status, 'whatsapp_handoff', 'handoff was not identified as a WhatsApp handoff');
    const handoffMessage = await page.evaluate(() => new URL(window.__lastOpenedWhatsAppUrl).searchParams.get('text'));
    assert.ok(handoffMessage.includes('المنطقة: منطقة اختبار آلي'), 'optional area field was not included in the WhatsApp request');
    assert.equal((await dataLayerSnapshot(page)).filter((item) => item.kind === 'command' && item.name === 'event' && item.action === 'generate_lead').length, 0,
      'WhatsApp handoff was incorrectly counted as a completed lead');

    await page.locator('[data-open-consent-settings]').click();
    await page.locator('.consent-banner').waitFor();
    await page.locator('input[name="analytics"]').uncheck();
    await page.locator('[data-consent-save]').click();
    assert.equal(await page.locator('#alrayan-google-tag').count(), 1,
      'shared Google tag loader should remain installed; analytics collection is disabled via ga-disable flag');
    assert.equal(await page.locator('#alrayan-gtm').count(), 0,
      'GTM was enabled despite the approved direct Google Tag implementation');
    assert.equal(await page.evaluate(() => window['ga-disable-G-TEST12345']), true,
      'GA4 disable flag was not set after analytics withdrawal with marketing still accepted');
    assert.ok((await fbqCalls()).some((args) => args[0] === 'consent' && args[1] === 'grant'),
      'marketing consent was not active after analytics withdrawal');
    await context.close();

    const legacyContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await legacyContext.route('**/assets/site-config.js', (route) => route.fulfill({
      status: 200, contentType: 'application/javascript',
      body: "window.AL_RAYAN_CONFIG={ga4MeasurementId:'G-TEST12345',gtmId:'GTM-TEST123',clarityProjectId:'abcde',metaPixelId:'12345678901'};"
    }));
    await legacyContext.route(/https:\/\/(www\.googletagmanager\.com|www\.clarity\.ms|connect\.facebook\.net)\//, (route) =>
      route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
    const legacyPage = await legacyContext.newPage();
    await legacyPage.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
    await legacyPage.evaluate(() => localStorage.setItem('alrayan_tracking_consent_v1', 'accepted'));
    await legacyPage.reload({ waitUntil: 'domcontentloaded' });
    await legacyPage.locator('.consent-banner').waitFor();
    assert.equal(await legacyPage.locator('input[name="analytics"]').isChecked(), false, 'legacy accept was incorrectly migrated to analytics consent');
    assert.equal(await legacyPage.locator('input[name="marketing"]').isChecked(), false, 'legacy accept was incorrectly migrated to marketing consent');
    assert.equal(await legacyPage.locator('#alrayan-google-tag, #alrayan-gtm').count(), 0, 'legacy acceptance loaded optional tags');
    assert.equal(await legacyPage.evaluate(() => localStorage.getItem('alrayan_consent_v2')), null);
    await legacyContext.close();
    console.log('PASS independent consent: default deny, analytics-only, marketing-only, both, independent withdrawal, persistence, safe legacy migration, no fake/duplicate leads');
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
