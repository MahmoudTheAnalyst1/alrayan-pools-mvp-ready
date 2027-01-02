const { chromium } = require('playwright');
const axe = require('axe-core');
const { normalizeInternalUrlForAliasCheck } = require('./url-alias-utils.cjs');

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
// gtag queues Arguments objects; older instrumentation may queue {event: ...} objects.
// Normalize both formats so the QA checks real GA4 events without weakening counts.
async function quoteEvents(page, names) {
  return page.evaluate((eventNames) => (window.dataLayer || []).flatMap((entry) => {
    if (entry && typeof entry === 'object' && eventNames.includes(entry.event)) return [entry];
    const args = Array.from(entry || []);
    return args[0] === 'event' && eventNames.includes(args[1])
      ? [{ event: args[1], ...(args[2] || {}) }] : [];
  }), names);
}
const services = [
  ['equipment-installation', 'تركيب معدات المسابح'],
  ['equipment-supply', 'توريد معدات المسابح'],
  ['filter-maintenance', 'صيانة فلاتر المسابح'],
  ['leak-detection', 'كشف تسربات المسابح'],
  ['pool-building', 'بناء المسابح'],
  ['pool-cleaning', 'تنظيف المسابح'],
  ['pool-construction', 'إنشاء المسابح'],
  ['pool-design', 'تصميم المسابح'],
  ['pool-maintenance', 'صيانة المسابح'],
  ['pool-renovation', 'تجديد المسابح'],
  ['pool-repair', 'إصلاح المسابح'],
  ['pump-maintenance', 'صيانة مضخات المسابح'],
  ['water-disinfection', 'تعقيم مياه المسابح']
];
const emirates = [
  ['dubai', 'دبي'],
  ['abu-dhabi', 'أبوظبي'],
  ['sharjah', 'الشارقة'],
  ['ajman', 'عجمان'],
  ['ras-al-khaimah', 'رأس الخيمة'],
  ['fujairah', 'الفجيرة'],
  ['umm-al-quwain', 'أم القيوين']
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    // Avoid transient scroll-reveal opacity during color-contrast auditing.
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const privacyResponse = await page.goto(baseUrl + '/privacy.html', { waitUntil: 'domcontentloaded' });
    if (!privacyResponse || privacyResponse.status() !== 200) throw new Error('Privacy policy did not return HTTP 200');
    const privacyText = await page.locator('main').innerText();
    if (!privacyText.includes('لا تُحمّل أداة GA4 إلا بعد موافقتك الصريحة على التحليلات')
        || !privacyText.includes('ولا تُحمّل أدوات التسويق المهيأة مثل Google Tag Manager أو Meta Pixel أو Clarity إلا بعد موافقتك على التسويق')
        || !privacyText.includes('ولا تُضاف إليها وسوم GA4 أو التحليلات')) {
      throw new Error('Privacy policy does not match the analytics-only GA4 / marketing-only GTM consent implementation');
    }
    console.log('PASS privacy policy accurately describes independent analytics and marketing consent');

    const homeResponse = await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    if (!homeResponse || homeResponse.status() !== 200) throw new Error('Homepage did not return HTTP 200');
    const heroPhone = page.locator('a[data-phone-link][data-cta="lux_hero_phone"]');
    const heroWhatsApp = page.locator('a[data-wa-link][data-cta="lux_hero_whatsapp"]');
    if (await heroPhone.count() !== 1 || await heroPhone.getAttribute('href') !== 'tel:+971568020563') {
      throw new Error('Homepage hero must expose the verified direct phone CTA');
    }
    if (await heroWhatsApp.count() !== 1 || !(await heroWhatsApp.getAttribute('href')).startsWith('https://wa.me/971568020563')) {
      throw new Error('Homepage hero must expose the verified WhatsApp CTA');
    }
    console.log('PASS homepage hero exposes verified phone and WhatsApp contact actions');
    
    // Exercise real, trusted Playwright clicks on telephone and WhatsApp CTAs.
    // External navigation is prevented so QA never starts a call or sends a message.
    const contactPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await contactPage.addInitScript(() => {
      localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'granted' }));
      window.__qaGtagEvents = [];
      window.gtag = (...args) => { window.__qaGtagEvents.push(args); };
      document.addEventListener('click', (event) => {
        const link = event.target.closest && event.target.closest('a[data-phone-link], a[data-wa-link]');
        if (link) event.preventDefault();
      }, true);
    });
    const contactResponse = await contactPage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    if (!contactResponse || contactResponse.status() !== 200) throw new Error('Contact-click test homepage did not return HTTP 200');
    await contactPage.locator('a[data-phone-link]').first().click();
    const phoneClickEvents = await contactPage.evaluate(() => window.__qaGtagEvents.slice());
    const phoneConversions = phoneClickEvents.filter((args) => args[0] === 'event' && args[1] === 'conversion');
    const phoneAnalytics = phoneClickEvents.filter((args) => args[0] === 'event' && args[1] === 'click_call');
    if (phoneConversions.length !== 0 || phoneAnalytics.length !== 1) {
      throw new Error('Telephone click must emit no Ads conversion and exactly one click_call event; got conversions=' + phoneConversions.length + ', click_call=' + phoneAnalytics.length);
    }
    if (phoneAnalytics[0][2]?.send_to !== 'G-W6K9DE9Q6P') {
      throw new Error('Telephone click was not routed exclusively to the configured GA4 measurement ID');
    }
    await contactPage.locator('a[data-wa-link]').first().click();
    const contactClickEvents = await contactPage.evaluate(() => window.__qaGtagEvents.slice());
    const allContactConversions = contactClickEvents.filter((args) => args[0] === 'event' && args[1] === 'conversion');
    const whatsappAnalytics = contactClickEvents.filter((args) => args[0] === 'event' && args[1] === 'click_whatsapp');
    if (allContactConversions.length !== 0 || whatsappAnalytics.length !== 1) {
      throw new Error('WhatsApp click must emit no Ads conversion and exactly one click_whatsapp event; total conversions=' + allContactConversions.length + ', click_whatsapp=' + whatsappAnalytics.length);
    }
    if (whatsappAnalytics[0][2]?.send_to !== 'G-W6K9DE9Q6P') {
      throw new Error('WhatsApp click was not routed exclusively to the configured GA4 measurement ID');
    }
    const whatsappText = await contactPage.locator('a[data-wa-link]').first().evaluate(a => new URL(a.href).searchParams.get('text') || '');
    if (/\b(?:gclid|gbraid|wbraid)\b/i.test(whatsappText)) {
      throw new Error('Advertising click identifiers leaked into the WhatsApp contact message');
    }
    console.log('PASS trusted telephone/WhatsApp clicks: exactly one GA4 event per click, correct GA4 destination, zero Ads conversions and no click-ID leak; external actions blocked');
    await contactPage.close();


    // Verify service/emirate context on all 91 existing service pages.
    for (const [citySlug, cityName] of emirates) {
      for (const [slug, label] of services) {
        const path = '/cities/' + citySlug + '/' + slug + '.html';
        const response = await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
        if (!response || response.status() !== 200) throw new Error(path + ': page did not return HTTP 200');
        const mismatchedPictureSources = await page.locator('picture').evaluateAll((pictures) => pictures.flatMap((picture) => {
          const image = picture.querySelector('img');
          const source = picture.querySelector('source');
          if (!image || !source) return [];
          const imageCandidates = (image.getAttribute('srcset') || image.getAttribute('src') || '').split(',');
          const sourceCandidates = (source.getAttribute('srcset') || '').split(',');
          const imagePath = (imageCandidates[0] || '').trim().split(' ')[0];
          const sourcePath = (sourceCandidates[0] || '').trim().split(' ')[0];
          return imagePath && sourcePath && new URL(imagePath, document.baseURI).pathname !== new URL(sourcePath, document.baseURI).pathname
            ? [{ image: imagePath, source: sourcePath }]
            : [];
        }));
        if (mismatchedPictureSources.length) throw new Error(path + ': picture source does not match its semantic image: ' + JSON.stringify(mismatchedPictureSources));
        await page.waitForFunction(() => {
          const link = document.querySelector('a[data-wa-link], a[href*="wa.me"]');
          if (!link) return false;
          try { return new URL(link.href).searchParams.has('text'); } catch (_) { return false; }
        }, undefined, { timeout: 8000 });

        if (!(await page.locator('link[rel~="icon"]').count())) throw new Error(path + ': favicon link is missing');
        const fontLinkCount = await page.locator('link[href*="fonts.googleapis.com"]').count();
        const sourceResponse = await page.request.get(baseUrl + path);
        const sourceHtml = await sourceResponse.text();
        if (!fontLinkCount || !sourceHtml.includes('rel="preload"') || !sourceHtml.includes("this.rel='stylesheet'")) throw new Error(path + ': non-blocking Arabic font preload is missing');
        const footerPhone = page.locator('footer.footer a[data-phone-link]').first();
        if (await footerPhone.count()) {
          const targetHeight = await footerPhone.evaluate((a) => a.getBoundingClientRect().height);
          if (targetHeight < 24) throw new Error(path + ': footer phone touch target is below 24px');
        }
        const floatingLinks = await page.locator('a.float-call, a.float-wa').count();
        if (floatingLinks && !(await page.locator('[data-floating-contact-region][role="region"]').count())) throw new Error(path + ': floating contact links are outside a named region');
        if (!(await page.locator('.service-page-image picture source[media*="max-width"]').count())) throw new Error(path + ': mobile 1x source is missing for the service hero image');
        const waHref = await page.locator('a[data-wa-link], a[href*="wa.me"]').first().evaluate((a) => a.href);
        const waText = new URL(waHref).searchParams.get('text') || '';
        if (!waText.includes(label) || !waText.includes(cityName)) {
          throw new Error(path + ': WhatsApp link is missing service/emirate context');
        }

        const quoteCta = page.locator('a[data-cta][href*="#contact"], a[data-cta][href*="#quote"], .hero-actions a.btn-primary[href*="#contact"], .hero-actions a.btn-primary[href*="#quote"], .side-cta a.btn-primary[href*="#contact"], .side-cta a.btn-primary[href*="#quote"], .content-section a.btn-primary[href*="#contact"], .content-section a.btn-primary[href*="#quote"]').first();
        if (!(await quoteCta.count())) throw new Error(path + ': no explicit quote CTA was found');
        const quoteHref = await quoteCta.evaluate((a) => a.href);
        const quoteUrl = new URL(quoteHref);
        if (quoteUrl.pathname !== '/' || quoteUrl.searchParams.get('city') !== citySlug || quoteUrl.searchParams.get('service') !== slug || quoteUrl.hash !== '#contact') {
          throw new Error(path + ': quote CTA is missing the correct prefilled city/service');
        }
        const navigationLinksUnchanged = await page.evaluate(async () => {
          const html = await fetch(window.location.pathname).then((response) => response.text());
          const original = new DOMParser().parseFromString(html, 'text/html');
          const selector = 'nav a[href*="#contact"], footer a[href*="#contact"], nav a[href*="#quote"], footer a[href*="#quote"]';
          const before = [...original.querySelectorAll(selector)].map((a) => a.getAttribute('href'));
          const after = [...document.querySelectorAll(selector)].map((a) => a.getAttribute('href'));
          return JSON.stringify(before) === JSON.stringify(after);
        });
        if (!navigationLinksUnchanged) {
          throw new Error(path + ': ordinary navigation/footer contact link destination changed at runtime');
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        if (overflow) throw new Error(path + ': horizontal overflow at 390px');
      }
    }
    console.log('PASS all 91 service pages: CTA context, WhatsApp context, HTTP 200 and mobile overflow');

    // Exercise the real visible CTA, prefill and WhatsApp handoff for all 91 city/service combinations.
    for (const [citySlug, cityName] of emirates) {
      for (const [slug, label] of services) {
        const path = '/cities/' + citySlug + '/' + slug + '.html';
        await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
        const cta = page.locator('a[href*="service=' + slug + '"]:visible').first();
        if (!(await cta.count())) throw new Error(path + ': no visible quote CTA points to the prefilled homepage form');
        const ctaUrl = new URL(await cta.evaluate((a) => a.href));
        if (ctaUrl.searchParams.get('city') !== citySlug || ctaUrl.searchParams.get('service') !== slug || ctaUrl.hash !== '#contact') {
          throw new Error(path + ': quote CTA carries incorrect emirate/service context');
        }
        await cta.click();
        await page.waitForURL((url) => url.pathname === '/' && url.searchParams.get('city') === citySlug && url.searchParams.get('service') === slug);
        const cityValue = await page.locator('select[name="city"]').inputValue();
        const serviceValue = await page.locator('select[name="service"]').inputValue();
        if (cityValue !== cityName) throw new Error(path + ': emirate was not prefilled (' + cityValue + ')');
        if (serviceValue !== label) throw new Error(path + ': service was not prefilled (' + serviceValue + ')');

        await page.evaluate(() => {
          window.__handoffCalls = [];
          window.open = (url) => { window.__handoffCalls.push(url); return { opener: window }; };
        });
        await page.locator('input[name="name"]').fill('اختبار آلي');
        await page.locator('input[name="phone"]').fill('+971500000000');
        await page.locator('input[name="area"]').fill('منطقة اختبار آلي');
        await page.locator('textarea[name="details"]').fill('Automated QA only. No message will be sent.');
        await page.locator('form.quote-form').evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
        await page.waitForFunction(() => window.__handoffCalls && window.__handoffCalls.length === 1);
        const message = await page.evaluate(() => new URL(window.__handoffCalls[0]).searchParams.get('text'));
        if (!message.includes('الإمارة: ' + cityName) || !message.includes('الخدمة: ' + label) || !message.includes('الهاتف: +971500000000') || !message.includes('المنطقة: منطقة اختبار آلي')) {
          throw new Error(path + ': generated WhatsApp message is missing form details or neighborhood');
        }
        const handoffCount = await page.evaluate(() => window.__handoffCalls.length);
        if (handoffCount !== 1) throw new Error(path + ': duplicate WhatsApp handoff detected');
        console.log('PASS quote journey ' + citySlug + '/' + slug);
      }
    }

    // Exercise the dedicated English LTR quote journey without sending a real WhatsApp message.
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'denied' })));
    const deniedClickIdResponse = await page.goto(baseUrl + '/en/request-assessment.html?gclid=QA-CLICK-DENIED-123', { waitUntil: 'domcontentloaded' });
    if (!deniedClickIdResponse || deniedClickIdResponse.status() !== 200) throw new Error('English quote utility page did not return HTTP 200');
    const deniedClickIdState = await page.evaluate(() => ({
      urlHasClickId: new URL(window.location.href).searchParams.has('gclid'),
      stored: sessionStorage.getItem('alrayan_ads_click_ids_v1')
    }));
    if (deniedClickIdState.urlHasClickId || deniedClickIdState.stored) throw new Error('Ad click identifier was retained without marketing consent');
    await page.evaluate(() => localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'granted' })));
    await page.goto(baseUrl + '/en/request-assessment.html?gclid=QA-CLICK-GRANTED-456', { waitUntil: 'domcontentloaded' });
    const grantedClickIdState = await page.evaluate(() => JSON.parse(sessionStorage.getItem('alrayan_ads_click_ids_v1') || 'null'));
    if (!grantedClickIdState || grantedClickIdState.identifiers.gclid !== 'QA-CLICK-GRANTED-456') throw new Error('Marketing-consented ad click identifier was not preserved for backend attribution');
    await page.evaluate(() => localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'denied' })));
    await page.reload({ waitUntil: 'domcontentloaded' });
    const withdrawnClickIdState = await page.evaluate(() => ({
      urlHasClickId: new URL(window.location.href).searchParams.has('gclid'),
      stored: sessionStorage.getItem('alrayan_ads_click_ids_v1')
    }));
    if (withdrawnClickIdState.urlHasClickId || withdrawnClickIdState.stored) throw new Error('Marketing consent withdrawal did not clear ad click identifiers');
    const englishQuoteResponse = await page.goto(baseUrl + '/en/request-assessment.html', { waitUntil: 'domcontentloaded' });
    if (!englishQuoteResponse || englishQuoteResponse.status() !== 200) throw new Error('English quote utility page did not return HTTP 200');
    const englishFormInfo = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      form: !!document.querySelector('form.quote-form#quote-form'),
      robots: document.querySelector('meta[name="robots"]')?.content || ''
    }));
    if (!englishFormInfo.lang.toLowerCase().startsWith('en') || englishFormInfo.dir !== 'ltr' || !englishFormInfo.form || englishFormInfo.robots !== 'noindex,follow') {
      throw new Error('English quote page language, direction, form or noindex contract is incorrect');
    }
    await page.addScriptTag({ content: axe.source });
    const englishAxe = await page.evaluate(async () => axe.run(document));
    if (englishAxe.violations.length) throw new Error('English quote form Axe violations: ' + englishAxe.violations.map((item) => item.id).join(', '));
    const englishOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      offenders: [...document.querySelectorAll('body *')].map((element) => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, id: element.id, className: typeof element.className === 'string' ? element.className : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), position: getComputedStyle(element).position };
      }).filter((item) => item.width > 0 && (item.right > window.innerWidth + 1 || item.left < -1)).slice(0, 20)
    }));
    if (englishOverflow.scrollWidth > englishOverflow.innerWidth) throw new Error('English quote form has horizontal overflow at mobile width: ' + JSON.stringify(englishOverflow));
    await page.evaluate(() => {
      window.__englishHandoffCalls = [];
      window.open = (url) => { window.__englishHandoffCalls.push(url); return { opener: window }; };
    });
    await page.locator('input[name="name"]').fill('QA English');
    await page.locator('select[name="city"]').selectOption({ label: 'Dubai' });
    await page.locator('select[name="service"]').selectOption({ label: 'Pool maintenance' });
    await page.locator('input[name="area"]').fill('QA Community');
    await page.locator('textarea[name="details"]').fill('Automated test only. No message will be sent.');
    await page.locator('input[name="phone"]').fill('123');
    await page.locator('form.quote-form').evaluate((form) => form.requestSubmit());
    await page.waitForFunction(() => !!document.querySelector('input[name="phone"]')?.validationMessage);
    if (await page.evaluate(() => window.__englishHandoffCalls.length)) throw new Error('Invalid English phone number opened WhatsApp');
    await page.locator('input[name="phone"]').fill('+971500000000');
    await page.locator('form.quote-form').evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
    await page.waitForFunction(() => window.__englishHandoffCalls && window.__englishHandoffCalls.length === 1);
    const englishMessage = await page.evaluate(() => new URL(window.__englishHandoffCalls[0]).searchParams.get('text'));
    for (const phrase of ['Name: QA English', 'Phone: +971500000000', 'Emirate: Dubai', 'Area: QA Community', 'Service: Pool maintenance']) {
      if (!englishMessage.includes(phrase)) throw new Error('English WhatsApp message is missing: ' + phrase);
    }
    if (englishMessage.includes('الاسم:') || englishMessage.includes('الإمارة:')) throw new Error('English WhatsApp message contains Arabic field labels');
    const englishQuoteEvents = await quoteEvents(page, ['quote_form_start','quote_form_validation_error','quote_request_submit_attempt','quote_whatsapp_handoff_attempt','quote_request_confirmed']);
    const countEvent = (name) => englishQuoteEvents.filter((item) => item.event === name).length;
    if (countEvent('quote_form_validation_error') !== 1 || countEvent('quote_request_submit_attempt') !== 1 || countEvent('quote_whatsapp_handoff_attempt') !== 1 || countEvent('quote_request_confirmed') !== 0) {
      throw new Error('English quote event separation or duplicate protection failed: ' + JSON.stringify(englishQuoteEvents));
    }
    if (englishQuoteEvents.some((item) => item.send_to !== 'G-W6K9DE9Q6P')) {
      throw new Error('English quote event sent to a destination other than the configured GA4 property');
    }
    const analyticsPayload = JSON.stringify(englishQuoteEvents);
    for (const privateValue of ['QA English', '+971500000000', 'QA Community', 'Automated test only']) {
      if (analyticsPayload.includes(privateValue)) throw new Error('Personal form data leaked into analytics event payloads');
    }
    console.log('PASS English quote journey: LTR form, invalid phone, localized WhatsApp handoff, no duplicate, no PII analytics and no false confirmed lead');
    
    // Exercise the optional backend adapter with a deterministic CORS stub: first reject, then accept.
    // No real CRM, customer record, or WhatsApp message is contacted.
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.setItem('alrayan_consent_v2', JSON.stringify({ analytics: 'granted', marketing: 'denied' })));
    await page.goto(baseUrl + '/en/request-assessment.html', { waitUntil: 'domcontentloaded' });
    const qaPageOrigin = new URL(baseUrl).origin;
    let backendAttemptCount = 0;
    const backendCalls = [];
    await page.route('https://qa-backend.example/lead', async (route) => {
      const request = route.request();
      const headers = {
        'access-control-allow-origin': qaPageOrigin,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type, idempotency-key',
        'access-control-max-age': '0'
      };
      if (request.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers });
        return;
      }
      if (request.method() !== 'POST') {
        await route.fulfill({ status: 405, headers, body: 'Method not allowed' });
        return;
      }
      backendAttemptCount += 1;
      backendCalls.push({
        key: request.headers()['idempotency-key'] || '',
        payload: request.postDataJSON()
      });
      if (backendAttemptCount === 1) {
        await route.fulfill({ status: 400, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ accepted: false }) });
      } else {
        await route.fulfill({ status: 200, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ accepted: true, request_id: 'QA-LEAD-REF-0001' }) });
      }
    });
    await page.evaluate(() => {
      window.AL_RAYAN_CONFIG.leadSubmissionEndpoint = 'https://qa-backend.example/lead';
      window.AL_RAYAN_CONFIG.leadSubmissionAllowedOrigin = 'https://qa-backend.example';
      window.__backendWhatsAppCalls = [];
      window.open = (url) => { window.__backendWhatsAppCalls.push(url); return { opener: window }; };
    });
    await page.locator('input[name="name"]').fill('QA Backend Person');
    await page.locator('input[name="phone"]').fill('+971500000001');
    await page.locator('select[name="city"]').selectOption({ label: 'Dubai' });
    await page.locator('select[name="service"]').selectOption({ label: 'Pool maintenance' });
    await page.locator('input[name="area"]').fill('QA Backend Community');
    await page.locator('textarea[name="details"]').fill('Private backend test payload only.');
    await page.locator('form.quote-form').evaluate((form) => form.requestSubmit());
    await page.waitForFunction(() => (document.querySelector('.form-status')?.textContent || '').includes('could not confirm'));
    const backendFailureState = await page.evaluate(() => ({
      fieldsEnabled: [...document.querySelectorAll('.quote-form input, .quote-form select, .quote-form textarea')].every((field) => !field.disabled),
      submitEnabled: [...document.querySelectorAll('.quote-form button[type="submit"], .quote-form input[type="submit"]')].every((button) => !button.disabled)
    }));
    if (!backendFailureState.fieldsEnabled || !backendFailureState.submitEnabled) throw new Error('Backend rejection did not restore the form for retry');
    await page.locator('form.quote-form').evaluate((form) => form.requestSubmit());
    await page.waitForFunction(() => (document.querySelector('.form-status')?.textContent || '').includes('QA-LEAD-REF-0001'));
    const backendEvents = await quoteEvents(page, ['quote_request_submit_attempt','quote_request_confirmed','quote_whatsapp_handoff_attempt']);
    const backendOutcome = await page.evaluate(() => {
      return {
        fieldsEnabled: [...document.querySelectorAll('.quote-form input, .quote-form select, .quote-form textarea')].every((field) => !field.disabled),
        submitEnabled: [...document.querySelectorAll('.quote-form button[type="submit"], .quote-form input[type="submit"]')].every((button) => !button.disabled),
        status: document.querySelector('.form-status')?.textContent || '',
        whatsappCalls: window.__backendWhatsAppCalls.length
      };
    });
    backendOutcome.events = backendEvents;
    if (backendEvents.some((item) => item.send_to !== 'G-W6K9DE9Q6P')) {
      throw new Error('Backend quote event sent to a destination other than the configured GA4 property');
    }
    if (backendAttemptCount !== 2 || !backendCalls[0].key || backendCalls[0].key !== backendCalls[1].key) throw new Error('Backend retry did not reuse the same idempotency key');
    if (backendCalls[1].payload.name !== 'QA Backend Person' || backendCalls[1].payload.phone !== '+971500000001') throw new Error('Backend did not receive the expected test-only quote payload');
    if (backendOutcome.events.filter((item) => item.event === 'quote_request_submit_attempt').length !== 2
      || backendOutcome.events.filter((item) => item.event === 'quote_request_confirmed').length !== 1
      || backendOutcome.events.some((item) => item.event === 'quote_whatsapp_handoff_attempt')) {
      throw new Error('Backend event separation or accepted-lead gating failed: ' + JSON.stringify(backendOutcome.events));
    }
    const backendAnalytics = JSON.stringify(backendOutcome.events);
    for (const privateValue of ['QA Backend Person', '+971500000001', 'QA Backend Community', 'Private backend test payload', 'QA-LEAD-REF-0001']) {
      if (backendAnalytics.includes(privateValue)) throw new Error('Backend test PII or CRM reference leaked into analytics');
    }
    if (!backendOutcome.fieldsEnabled || !backendOutcome.submitEnabled || backendOutcome.whatsappCalls !== 0) throw new Error('Accepted backend response did not restore the form or incorrectly opened WhatsApp');
    console.log('PASS backend adapter: HTTPS allowlisted origin, rejected-response retry/idempotency, accepted-only confirmation, no CRM reference or PII in analytics, and bilingual UI state');


    const schema = await page.evaluate(async () => {
      const response = await fetch('/cities/dubai/pool-renovation.html');
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nodes = [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
        try { const data = JSON.parse(script.textContent); return data['@graph'] || [data]; } catch (_) { return []; }
      });
      const service = nodes.find((node) => node['@type'] === 'Service');
      const breadcrumb = nodes.find((node) => node['@type'] === 'BreadcrumbList');
      return { serviceType: service?.serviceType, serviceId: service?.['@id'], crumb: breadcrumb?.itemListElement?.[2] };
    });
    if (schema.serviceType !== 'تجديد حمامات السباحة' || !(schema.serviceId || '').includes('pool-renovation.html#service') || schema.crumb?.item !== 'https://alrayanpools.ae/cities/dubai/pool-renovation.html') {
      throw new Error('Dubai renovation structured data does not match the page');
    }
    console.log('PASS Dubai renovation structured data');

    // Audit every indexable URL in the production sitemap with axe-core.
    const sitemapResponse = await page.request.get(baseUrl + '/sitemap.xml');
    if (!sitemapResponse.ok()) throw new Error('Sitemap could not be fetched for accessibility audit');
    const sitemap = await sitemapResponse.text();
    const sitemapPaths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
    if (sitemapPaths.length < 90) throw new Error('Expected at least 90 sitemap URLs, found ' + sitemapPaths.length);

    // Regression: keep Dubai/Ras Al Khaimah discovery paths canonical and crawlable.
    const targetServiceSlugs = services.map(([slug]) => slug);
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    const homepagePaths = await page.locator('a[href]').evaluateAll((links) => links.map((link) => new URL(link.href).pathname));
    const homepageRelativeCityHrefs = await page.locator('a[href]').evaluateAll((links) => links.map((link) => link.getAttribute('href') || '').filter((href) => /^cities\/(dubai|ras-al-khaimah)\//.test(href)));
    if (homepageRelativeCityHrefs.length) throw new Error('Homepage contains base-dependent city links: ' + homepageRelativeCityHrefs.join(', '));
    if (homepagePaths.includes('/cities/dubai/index.html')) throw new Error('Homepage still links to the non-canonical Dubai index.html alias');
    for (const hubPath of ['/cities/dubai/', '/cities/ras-al-khaimah/']) {
      if (!homepagePaths.includes(hubPath)) throw new Error('Homepage is missing a direct canonical link to ' + hubPath);
    }
    if (!homepagePaths.includes('/cities/ras-al-khaimah/')) throw new Error('Homepage footer/city grid does not expose the Ras Al Khaimah hub');

    for (const citySlug of ['dubai', 'ras-al-khaimah']) {
      const hubPath = '/cities/' + citySlug + '/';
      const expectedServicePaths = targetServiceSlugs.map((slug) => '/cities/' + citySlug + '/' + slug + '.html');
      for (const path of [hubPath, ...expectedServicePaths]) {
        if (!sitemapPaths.includes(path)) throw new Error(path + ': missing from XML sitemap');
        const response = await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
        if (!response || response.status() !== 200) throw new Error(path + ': target URL did not return HTTP 200');
        if (response.url() !== baseUrl + path) throw new Error(path + ': unexpected redirect or URL normalization to ' + response.url());
        const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
        const expectedCanonical = 'https://alrayanpools.ae' + path;
        if (canonical !== expectedCanonical) throw new Error(path + ': canonical mismatch (' + canonical + ')');
        const robots = (await page.locator('meta[name="robots"]').getAttribute('content') || '').toLowerCase();
        if (!robots.includes('index') || robots.includes('noindex')) throw new Error(path + ': robots meta does not permit indexing');
        const xRobots = (response.headers()['x-robots-tag'] || '').toLowerCase();
        if (xRobots.includes('noindex')) throw new Error(path + ': X-Robots-Tag blocks indexing');
        const schemaTypes = await page.locator('script[type="application/ld+json"]').evaluateAll((scripts) => {
          const types = [];
          const visit = (value) => {
            if (!value || typeof value !== 'object') return;
            if (Array.isArray(value)) { value.forEach(visit); return; }
            const declared = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
            declared.filter(Boolean).forEach((type) => types.push(type));
            Object.values(value).forEach(visit);
          };
          scripts.forEach((script) => visit(JSON.parse(script.textContent || 'null')));
          return types;
        });
        for (const requiredType of ['WebPage', 'Service', 'FAQPage']) {
          if (!schemaTypes.includes(requiredType)) throw new Error(path + ': missing or invalid JSON-LD type ' + requiredType);
        }
        const linkPaths = await page.locator('a[href]').evaluateAll((links) => links.map((link) => new URL(link.href).pathname));
        const relativeCityHrefs = await page.locator('a[href]').evaluateAll((links) => links.map((link) => link.getAttribute('href') || '').filter((href) => /^cities\/(dubai|ras-al-khaimah)\//.test(href)));
        if (relativeCityHrefs.length) throw new Error(path + ': base-dependent internal city links remain: ' + relativeCityHrefs.join(', '));
        if (path === hubPath) {
          for (const servicePath of expectedServicePaths) {
            if (!linkPaths.includes(servicePath)) throw new Error(path + ': missing crawlable service link ' + servicePath);
          }
        } else if (!linkPaths.includes(hubPath)) {
          throw new Error(path + ': missing crawlable return link to its emirate hub');
        }
      }
      console.log('PASS canonical sitemap and internal crawl graph: ' + citySlug + ' hub + ' + expectedServicePaths.length + ' service pages');
    }

    // Prove browser URL resolution honors <base href="/"> for relative and absolute hrefs.
    await page.setContent('<base href="https://alrayanpools.ae/"><a id="relative" href="cities/dubai/pool-maintenance.html">relative</a><a id="absolute" href="/cities/ras-al-khaimah/pool-cleaning.html">absolute</a>');
    const baseResolution = await page.evaluate(() => ({
      baseURI: document.baseURI,
      relative: document.querySelector('#relative').href,
      absolute: document.querySelector('#absolute').href
    }));
    if (baseResolution.baseURI !== 'https://alrayanpools.ae/' ||
        baseResolution.relative !== 'https://alrayanpools.ae/cities/dubai/pool-maintenance.html' ||
        baseResolution.absolute !== 'https://alrayanpools.ae/cities/ras-al-khaimah/pool-cleaning.html') {
      throw new Error('Browser <base> URL resolution regression: ' + JSON.stringify(baseResolution));
    }
    console.log('PASS browser <base href="/"> resolution: relative and root-relative links resolve to expected canonical URLs');

    // Crawl all 28 Dubai/Ras Al Khaimah pages and resolve anchors exactly as Chromium does.
    const affectedPaths = ['/', ...['dubai', 'ras-al-khaimah'].flatMap((citySlug) => [
      '/cities/' + citySlug + '/',
      ...targetServiceSlugs.map((slug) => '/cities/' + citySlug + '/' + slug + '.html')
    ])];
    const discoveredInternalTargets = new Set();
    let internalAnchorCount = 0;
    const duplicateTargetAliases = [];
    for (const sourcePath of affectedPaths) {
      const response = await page.goto(baseUrl + sourcePath, { waitUntil: 'domcontentloaded' });
      if (!response || response.status() !== 200) throw new Error(sourcePath + ': source page did not return HTTP 200 during link crawl');
      const browserLinks = await page.locator('a[href]').evaluateAll((links) => links.map((link) => ({
        raw: link.getAttribute('href'),
        resolved: link.href,
        baseURI: document.baseURI
      })));
      const sourceTargets = new Map();
      for (const link of browserLinks) {
        if (!link.raw) continue;
        const target = new URL(link.resolved);
        if (target.origin !== new URL(baseUrl).origin) continue;
        internalAnchorCount += 1;
        if (target.pathname === '/cities/dubai/index.html') throw new Error(sourcePath + ': non-canonical Dubai index.html link remains');
        const normalizedPath = target.pathname.replace(/\\/g, '/');
        const aliasKey = normalizeInternalUrlForAliasCheck(target);
        if (sourceTargets.has(aliasKey) && sourceTargets.get(aliasKey) !== normalizedPath) {
          duplicateTargetAliases.push({ sourcePath, target: aliasKey, hrefs: [sourceTargets.get(aliasKey), normalizedPath] });
        } else {
          sourceTargets.set(aliasKey, normalizedPath);
        }
        discoveredInternalTargets.add(normalizedPath);
      }
    }
    const internalTargetResults = await Promise.all([...discoveredInternalTargets].map(async (path) => {
      const response = await page.request.get(new URL(path, baseUrl).href);
      return { path, status: response.status() };
    }));
    const brokenInternalTargets = internalTargetResults.filter((result) => result.status !== 200);
    if (brokenInternalTargets.length) throw new Error('Broken internal targets discovered from browser-resolved Dubai/Ras Al Khaimah links: ' + JSON.stringify(brokenInternalTargets));
    if (duplicateTargetAliases.length) throw new Error('Duplicate internal path aliases detected: ' + JSON.stringify(duplicateTargetAliases));
    console.log('PASS browser-resolved internal link HTTP crawl: ' + affectedPaths.length + ' source pages, ' + internalAnchorCount + ' internal anchors, ' + internalTargetResults.length + ' unique targets, 0 broken responses, 0 duplicate aliases');
    let totalViolations = 0;
    let severeViolations = 0;
    for (const path of sitemapPaths) {
      const response = await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
      if (!response || response.status() !== 200) throw new Error(path + ': sitemap URL did not return HTTP 200');
      await page.addScriptTag({ content: axe.source });
      const result = await page.evaluate(async () => axe.run(document));
      totalViolations += result.violations.length;
      const severe = result.violations.filter((item) => item.impact === 'critical' || item.impact === 'serious');
      severeViolations += severe.length;
      const ids = result.violations.map((item) => item.id + ':' + item.impact).join(', ');
      console.log('AXE ' + path + ': ' + (ids || '0 violations'));
      if (result.violations.length) {
        for (const violation of result.violations) {
          const nodes = violation.nodes.map((node) => ({
            target: node.target,
            html: (node.html || '').slice(0, 240),
            failureSummary: (node.failureSummary || '').slice(0, 500)
          }));
          console.log('AXE DETAIL ' + path + ' ' + violation.id + ': ' + JSON.stringify(nodes));
        }
        throw new Error(path + ': Axe violations: ' + result.violations.map((item) => item.id + ' (' + item.impact + ')').join(', '));
      }
    }
    console.log('PASS Axe sitemap audit: ' + sitemapPaths.length + ' pages, ' + totalViolations + ' total violation instances, ' + severeViolations + ' serious/critical');
    if (totalViolations !== 0) throw new Error('Expected zero Axe violations across the sitemap, found ' + totalViolations);

    await page.goto(baseUrl + '/cities/dubai/pool-maintenance.html', { waitUntil: 'domcontentloaded' });
    const imagePriority = await page.locator('.service-page-image img').first().evaluate((img) => ({ loading: img.loading, fetchPriority: img.fetchPriority || img.getAttribute('fetchpriority'), srcset: img.srcset }));
    if (imagePriority.loading !== 'eager' || imagePriority.fetchPriority !== 'high') throw new Error('Service hero image is not prioritized for loading');
    if (imagePriority.srcset.includes('@2x')) throw new Error('Mobile service hero still offers an oversized 2x image');
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
    if (!(await page.locator('.lux-services-grid picture source[media*="max-width"]').count())) throw new Error('Homepage service cards are missing mobile 1x picture sources');
    await page.keyboard.press('Tab');
    const keyboardFocus = await page.evaluate(() => {
      const active = document.activeElement;
      const rect = active?.getBoundingClientRect();
      const style = active ? getComputedStyle(active) : null;
      return {
        tag: active?.tagName || '',
        visible: !!rect && rect.width > 0 && rect.height > 0,
        focusIndicator: !!style && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2
      };
    });
    if (keyboardFocus.tag === 'BODY' || !keyboardFocus.visible || !keyboardFocus.focusIndicator) {
      throw new Error('Keyboard Tab did not reach a visible control with a clear focus indicator');
    }
    await page.locator('#quote-form').scrollIntoViewIfNeeded();
    const unlabeledControls = await page.locator('#quote-form input:not([type="hidden"]), #quote-form select, #quote-form textarea').evaluateAll((controls) => controls.filter((control) => !control.labels || control.labels.length === 0).map((control) => control.name || control.tagName));
    if (unlabeledControls.length) throw new Error('Quote form has controls without programmatic labels: ' + unlabeledControls.join(', '));
    console.log('PASS keyboard focus visibility and all quote-form controls have associated labels');

    const expansionPaths = [
      '/en/pool-services-uae.html','/en/pool-maintenance-uae.html','/en/pool-cleaning-uae.html',
      '/en/pool-repair-uae.html','/en/pool-leak-detection-uae.html','/en/pool-construction-uae.html',
      '/en/pool-water-treatment-uae.html','/guides/green-pool-water.html'
    ];
    for (const path of expansionPaths) {
      const response = await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
      if (!response || response.status() !== 200) throw new Error(path + ': SEO expansion page did not return HTTP 200');
      const info = await page.evaluate(() => ({
        lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title,
        description: document.querySelector('meta[name="description"]')?.content || '',
        canonical: document.querySelector('link[rel="canonical"]')?.href || '',
        h1: document.querySelectorAll('h1').length,
        call: !!document.querySelector('a[href^="tel:"]'),
        whatsapp: !!document.querySelector('a[href*="wa.me"]')
      }));
      const english = path.startsWith('/en/');
      if (english && (!info.lang.toLowerCase().startsWith('en') || info.dir !== 'ltr')) throw new Error(path + ': English/LTR declaration missing');
      if (!english && (!info.lang.toLowerCase().startsWith('ar') || info.dir !== 'rtl')) throw new Error(path + ': Arabic/RTL declaration missing');
      if (!info.title || info.title.length > 60 || !info.description || info.description.length > 160) throw new Error(path + ': title or description invalid');
      if (info.h1 !== 1 || info.canonical !== 'https://alrayanpools.ae' + path) throw new Error(path + ': H1/canonical mismatch');
      if (!info.call || !info.whatsapp) throw new Error(path + ': phone or WhatsApp contact link missing');
      if (path === '/en/pool-services-uae.html') {
        const visibleText = (await page.locator('main').innerText()).toLowerCase();
        for (const phrase of ['design and construction', 'pool pumps', 'filters', 'supplying and installing']) {
          if (!visibleText.includes(phrase)) throw new Error(path + ': missing visible English service coverage phrase: ' + phrase);
        }
        const assessmentPhrase = 'the proposal should clarify the work included, materials, tests and exclusions before approval.';
        if (visibleText.split(assessmentPhrase).length - 1 !== 1) throw new Error(path + ': duplicate or missing assessment-scope copy');
      }
      const links = await page.locator('a[href]').evaluateAll(nodes => nodes.filter(a => { try { return new URL(a.getAttribute('href'), window.location.href).origin === window.location.origin; } catch (_) { return false; } }).length);
      if (links < 8) throw new Error(path + ': fewer than 8 crawlable internal links');
    }
    console.log('PASS seven English UAE landing pages and Arabic green/cloudy-water guide');

    console.log('PASS all 91 service pages, all 91 emirate/service quote journeys, schema, full sitemap Axe and mobile-sized image sources');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
