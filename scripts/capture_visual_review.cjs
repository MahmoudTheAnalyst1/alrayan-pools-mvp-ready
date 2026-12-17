const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const pages = [
  { name: 'home', url: base + '/' },
  { name: 'service', url: base + '/cities/dubai/pool-design.html' },
  { name: 'emirate', url: base + '/cities/dubai/' }
];
const widths = [360, 390, 768, 1024, 1440];
const out = path.join(process.cwd(), 'visual-review');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  const screenshots = [];
  for (const target of pages) {
    for (const width of widths) {
      const height = width <= 390 ? 844 : width <= 768 ? 1024 : 1000;
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width <= 390 ? 2 : 1 });
      page.on('pageerror', error => failures.push(target.name + ' @ ' + width + 'px JS: ' + error.message));
      page.on('console', message => { if (message.type() === 'error') failures.push(target.name + ' @ ' + width + 'px console: ' + message.text()); });
      await page.addInitScript(() => localStorage.setItem('alrayan_tracking_consent_v1', 'rejected'));
      await page.goto(target.url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.evaluate(async () => {
        // The site enables smooth scrolling globally. Disable it during the
        // visual sweep so IntersectionObserver reveal targets are actually
        // brought into view before the full-page screenshot is taken.
        document.documentElement.style.scrollBehavior = 'auto';
        document.body.style.scrollBehavior = 'auto';
        const images = [...document.images].filter(img => img.getAttribute('src'));
        images.forEach(img => { img.loading = 'eager'; });
        const revealTargets = [...document.querySelectorAll('.reveal-on-scroll')];
        for (const target of revealTargets) {
          const top = target.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo(0, Math.max(0, top));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          await new Promise(resolve => setTimeout(resolve, 90));
        }
        window.scrollTo(0, document.body.scrollHeight);
        await new Promise(resolve => setTimeout(resolve, 180));
        const unrevealed = revealTargets.filter(el => !el.classList.contains('is-visible'));
        if (unrevealed.length) {
          throw new Error('Reveal observer left ' + unrevealed.length + ' content blocks hidden');
        }
        window.scrollTo(0, 0);
        await new Promise(resolve => setTimeout(resolve, 120));
      });
      await page.waitForTimeout(900);
      const layout = await page.evaluate(() => {
        const imageFailures = [...document.images]
          .filter(img => img.getAttribute('src') && (!img.complete || img.naturalWidth === 0))
          .map(img => img.currentSrc || img.src);
        const hero = document.querySelector('.lux-hero-image');
        const heroPicture = document.querySelector('.lux-hero-picture');
        const heroStyle = hero ? getComputedStyle(hero) : null;
        const galleryCards = [...document.querySelectorAll('.lux-gallery-item')];
        const galleryFailures = galleryCards.flatMap((card, index) => {
          const img = card.querySelector('img');
          const picture = card.querySelector('picture');
          if (!img || !picture) return ['card ' + (index + 1) + ' missing picture or img'];
          const cardRect = card.getBoundingClientRect();
          const imageRect = img.getBoundingClientRect();
          const source = picture.querySelector('source');
          const sourcePath = source?.getAttribute('srcset')?.split(/[ ,]/)[0];
          const imagePath = new URL(img.getAttribute('src'), location.href).pathname;
          const issues = [];
          if (imageRect.width < cardRect.width - 2 || imageRect.height < cardRect.height - 2) {
            issues.push('card ' + (index + 1) + ' image does not fill card (' +
              Math.round(imageRect.width) + 'x' + Math.round(imageRect.height) + ' vs ' +
              Math.round(cardRect.width) + 'x' + Math.round(cardRect.height) + ')');
          }
          if (sourcePath && new URL(sourcePath, location.href).pathname !== imagePath) {
            issues.push('card ' + (index + 1) + ' mobile source does not match its own image');
          }
          return issues;
        });
        const heroIssues = [];
        if (!hero || !hero.complete || !hero.naturalWidth) heroIssues.push('hero image failed to load');
        if (hero && !hero.getAttribute('src').includes('hero-dubai-villa-pool-skyline.webp')) heroIssues.push('hero is not the approved daytime Dubai image');
        if (heroStyle && heroStyle.objectFit !== 'contain') heroIssues.push('hero composition is cropped (object-fit is not contain)');
        if (hero && heroPicture && Math.abs((hero.getBoundingClientRect().width / hero.getBoundingClientRect().height) -
            (hero.naturalWidth / hero.naturalHeight)) > 0.04) heroIssues.push('hero aspect ratio differs from source image');
        return {
          viewport: innerWidth,
          document: document.documentElement.scrollWidth,
          imageFailures,
          galleryFailures,
          galleryCardCount: galleryCards.length,
          heroIssues
        };
      });
      if (layout.document > layout.viewport + 1) {
        failures.push(target.name + ' @ ' + width + 'px horizontal overflow: ' + layout.document + 'px document / ' + layout.viewport + 'px viewport');
      }
      if (layout.imageFailures.length) {
        failures.push(target.name + ' @ ' + width + 'px failed images: ' + layout.imageFailures.join(', '));
      }
      if (target.name === 'home' && layout.galleryCardCount) {
        if (layout.galleryCardCount !== 8) failures.push('home @ ' + width + 'px expected 8 gallery cards, found ' + layout.galleryCardCount);
        if (layout.galleryFailures.length) failures.push('home @ ' + width + 'px gallery: ' + layout.galleryFailures.join('; '));
        if (layout.heroIssues.length) failures.push('home @ ' + width + 'px hero: ' + layout.heroIssues.join('; '));
      }
      if (width <= 390) {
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
      console.log(target.name + ': ' + width + 'px OK');
    }
  }
  await browser.close();
  console.log('Screenshots captured: ' + screenshots.length);
  if (failures.length) {
    console.error('VISUAL REVIEW FAILURES');
    failures.forEach(item => console.error(' - ' + item));
    process.exit(1);
  }
  console.log('VISUAL REVIEW PASS: no horizontal overflow, failed images, or JavaScript errors at tested widths.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
