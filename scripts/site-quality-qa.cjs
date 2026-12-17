const { chromium } = require('playwright');
const axe = require('axe-core');

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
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

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    for (const [slug, label] of services) {
      await page.goto(baseUrl + '/cities/dubai/' + slug + '.html', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.readyState === 'interactive' || document.readyState === 'complete');
      const waHref = await page.locator('a[data-wa-link], a[href*="wa.me"]').first().evaluate((a) => a.href);
      const waText = new URL(waHref).searchParams.get('text') || '';
      if (!waText.includes(label) || !waText.includes('دبي')) throw new Error(slug + ': WhatsApp link is missing service/emirate context');

      const cta = page.locator('a[href*="service=' + slug + '"]:visible').first();
      if (!(await cta.count())) throw new Error(slug + ': no quote CTA points to the prefilled homepage form');
      await cta.click();
      await page.waitForURL((url) => url.pathname === '/' && url.searchParams.get('city') === 'dubai' && url.searchParams.get('service') === slug);
      const cityValue = await page.locator('select[name="city"]').inputValue();
      const serviceValue = await page.locator('select[name="service"]').inputValue();
      if (cityValue !== 'دبي') throw new Error(slug + ': emirate was not prefilled (' + cityValue + ')');
      if (serviceValue !== label) throw new Error(slug + ': service was not prefilled (' + serviceValue + ')');

      await page.evaluate(() => {
        window.__handoffCalls = [];
        window.open = (url) => { window.__handoffCalls.push(url); return { opener: window }; };
      });
      await page.locator('input[name="name"]').fill('اختبار آلي');
      await page.locator('input[name="phone"]').fill('+971500000000');
      await page.locator('textarea[name="details"]').fill('Automated QA only. No message will be sent.');
      await page.locator('form.quote-form').evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
      await page.waitForFunction(() => window.__handoffCalls && window.__handoffCalls.length === 1);
      const message = await page.evaluate(() => new URL(window.__handoffCalls[0]).searchParams.get('text'));
      if (!message.includes('الإمارة: دبي') || !message.includes('الخدمة: ' + label) || !message.includes('الهاتف: +971500000000')) {
        throw new Error(slug + ': generated WhatsApp message is missing form details');
      }
      const handoffCount = await page.evaluate(() => window.__handoffCalls.length);
      if (handoffCount !== 1) throw new Error(slug + ': duplicate WhatsApp handoff detected');
      console.log('PASS quote flow ' + slug);
    }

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

    for (const path of ['/', '/cities/dubai/pool-maintenance.html', '/cities/dubai/pool-renovation.html', '/cities/abu-dhabi/pool-building.html']) {
      await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (overflow) throw new Error(path + ': horizontal overflow at 390px');
      await page.addScriptTag({ content: axe.source });
      const result = await page.evaluate(async () => axe.run(document));
      const severe = result.violations.filter((item) => item.impact === 'critical' || item.impact === 'serious');
      console.log('AXE ' + path + ': ' + result.violations.length + ' violation(s), ' + severe.length + ' serious/critical');
      if (severe.length) throw new Error(path + ': serious/critical accessibility violations: ' + severe.map((x) => x.id).join(', '));
    }

    await page.goto(baseUrl + '/cities/dubai/pool-maintenance.html', { waitUntil: 'domcontentloaded' });
    const imagePriority = await page.locator('.service-page-image img').first().evaluate((img) => ({ loading: img.loading, fetchPriority: img.fetchPriority || img.getAttribute('fetchpriority') }));
    if (imagePriority.loading !== 'eager' || imagePriority.fetchPriority !== 'high') throw new Error('Service hero image is not prioritized for loading');
    console.log('PASS mobile quote flow, WhatsApp context, renovation schema, responsive overflow, Axe and hero image priority');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
