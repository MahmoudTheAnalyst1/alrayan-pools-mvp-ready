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
          const heroSrcset = await page.locator(item.image).first().getAttribute('srcset');
          const mobileSource = await page.locator('picture.lux-hero-picture source[media*="max-width"]').getAttribute('srcset');
          const mobilePreload = await page.locator('link[rel="preload"][as="image"][media*="max-width"]').getAttribute('href');
          const desktopPreload = await page.locator('link[rel="preload"][as="image"][media*="min-width"]').getAttribute('imagesrcset');
          if (mobileSource !== 'images/client-library/hero/night-pool.webp') throw new Error('Mobile hero source is not the optimized 1x image');
          if (mobilePreload !== 'images/client-library/hero/night-pool.webp') throw new Error('Mobile hero preload does not match its source');
          if (!desktopPreload || desktopPreload !== heroSrcset) throw new Error('Desktop preload srcset differs from the hero image srcset');
          if (viewport.name === 'mobile' && !state.src.endsWith('/night-pool.webp')) throw new Error('Mobile selected the 2x hero image instead of the 1x candidate');
        }
        console.log('PASS ' + viewport.name + ' ' + item.path + ' ' + JSON.stringify(state));
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });