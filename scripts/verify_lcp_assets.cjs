const { chromium } = require('playwright');

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];
const pages = [
  { path: '/', image: '.lux-hero-image', expectedSrc: 'night-pool', staticPriority: true },
  { path: '/cities/dubai/pool-maintenance.html', image: '.service-page-image img', expectedSrc: 'filtration_equipment', dynamicPriority: true },
  { path: '/cities/abu-dhabi/pool-building.html', image: '.service-page-image img', expectedSrc: 'pool_construction', dynamicPriority: true },
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of viewports) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.name === 'mobile' ? 2 : 1 });
      for (const item of pages) {
        await page.goto(baseUrl + item.path, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction((selector) => { const image = document.querySelector(selector); return image && image.complete && image.naturalWidth > 0; }, item.image, { timeout: 10000 });
        const state = await page.locator(item.image).first().evaluate((img) => ({
          src: img.currentSrc || img.src,
          loading: img.loading,
          fetchPriority: img.fetchPriority || img.getAttribute('fetchpriority'),
          complete: img.complete,
          naturalWidth: img.naturalWidth,
        }));
        if (!state.src.includes(item.expectedSrc)) throw new Error(item.path + ': wrong LCP image ' + state.src);
        if (state.loading !== 'eager') throw new Error(item.path + ': expected eager loading, got ' + state.loading);
        if (state.fetchPriority !== 'high') throw new Error(item.path + ': expected high fetch priority, got ' + state.fetchPriority);
        if (!state.complete || state.naturalWidth < 1) throw new Error(item.path + ': image did not load successfully');
        if (item.staticPriority) {
          const preload = await page.locator('link[rel="preload"][as="image"]').first().evaluate((link) => ({ srcset: link.getAttribute('imagesrcset'), sizes: link.getAttribute('imagesizes') }));
          const heroSrcset = await page.locator(item.image).first().getAttribute('srcset');
          if (!preload.srcset || !preload.srcset.includes('night-pool.webp') || !preload.srcset.includes('night-pool@2x.webp')) throw new Error('Homepage image preload is missing a responsive candidate');
          if (preload.srcset !== heroSrcset) throw new Error('Homepage preload srcset differs from the hero image srcset');
        }
        console.log('PASS ' + viewport.name + ' ' + item.path + ' ' + JSON.stringify(state));
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });