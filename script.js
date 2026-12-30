/* Al Rayan Pools — shared interactions and privacy-aware measurement */
(() => {
  'use strict';

  const CONFIG = window.AL_RAYAN_CONFIG || {};

  const ensureFavicon = () => {
    if (document.querySelector('link[rel~="icon"]')) return;
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.type = 'image/svg+xml';
    icon.href = '/assets/favicon.svg';
    document.head.appendChild(icon);
  };
  ensureFavicon();
  // Independent opt-in state; missing or invalid storage always means denied.
  const CONSENT_KEY = 'alrayan_consent_v2';
  const LEGACY_CONSENT_KEY = 'alrayan_tracking_consent_v1';
  const CONSENT_DEFAULT = Object.freeze({ analytics: 'denied', marketing: 'denied' });
  const isConfigured = (value, pattern) => typeof value === 'string' && pattern.test(value);
  const setResponsiveImage = (image, src, alt, priority = false) => {
    if (!image || !src) return;
    image.src = src;
    const isMobileViewport = window.matchMedia ? window.matchMedia('(max-width: 768px)').matches : window.innerWidth <= 768;
    image.srcset = src.endsWith('.webp') ? (isMobileViewport ? src + ' 1x' : src + ' 1x, ' + src.replace('.webp', '@2x.webp') + ' 2x') : '';
    image.alt = alt || image.alt || '';
    image.width = 551;
    image.height = 230;
    image.loading = priority ? 'eager' : 'lazy';
    image.fetchPriority = priority ? 'high' : 'auto';
    image.decoding = 'async';
    image.style.aspectRatio = '551 / 230';
    image.style.objectFit = 'cover';
  };

  const readConsent = () => {
    try {
      const raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return { ...CONSENT_DEFAULT, configured: false };
      const parsed = JSON.parse(raw);
      return {
        analytics: parsed.analytics === 'granted' ? 'granted' : 'denied',
        marketing: parsed.marketing === 'granted' ? 'granted' : 'denied',
        configured: true
      };
    } catch (_) {
      return { ...CONSENT_DEFAULT, configured: false };
    }
  };
  const hasConsent = (category) => readConsent()[category] === 'granted';
  const ATTRIBUTION_SESSION_SLOT = 'alrayan_ads_click_ids_v1';
  const readAdClickIds = () => {
    if (!hasConsent('marketing')) return {};
    try {
      const saved = JSON.parse(sessionStorage.getItem(ATTRIBUTION_SESSION_SLOT) || 'null');
      if (!saved || !Number.isFinite(saved.capturedAt) || Date.now() - saved.capturedAt > 90 * 24 * 60 * 60 * 1000) return {};
      const result = {};
      for (const key of ['gclid', 'gbraid', 'wbraid']) {
        const value = saved.identifiers && saved.identifiers[key];
        if (typeof value === 'string' && /^[A-Za-z0-9._~-]{5,500}$/.test(value)) result[key] = value;
      }
      return result;
    } catch (_) { return {}; }
  };
  const stripAdClickIdsFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      let changed = false;
      for (const key of ['gclid', 'gbraid', 'wbraid']) {
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          changed = true;
        }
      }
      if (changed) window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch (_) {}
  };
  const captureAdClickIds = () => {
    try {
      if (!hasConsent('marketing')) {
        sessionStorage.removeItem(ATTRIBUTION_SESSION_SLOT);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const identifiers = {};
      for (const key of ['gclid', 'gbraid', 'wbraid']) {
        const value = params.get(key);
        if (value && /^[A-Za-z0-9._~-]{5,500}$/.test(value)) identifiers[key] = value;
      }
      if (Object.keys(identifiers).length) {
        sessionStorage.setItem(ATTRIBUTION_SESSION_SLOT, JSON.stringify({ capturedAt: Date.now(), identifiers }));
      }
    } catch (_) {}
  };
  const pushEvent = (name, parameters = {}) => {
    if (!hasConsent('analytics')) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: name, ...parameters });
  };
  const loadScript = (src, id) => {
    if (document.getElementById(id)) return;
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    script.id = id;
    script.dataset.alRayanOptional = 'true';
    document.head.appendChild(script);
  };
  const loadGoogleTag = (measurementId) => {
    if (!isConfigured(measurementId, /^(?:G-[A-Z0-9]+|AW-[0-9]+)$/)) return;
    if (document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId), 'alrayan-google-tag');
  };
  const updateGoogleConsent = () => {
    if (typeof window.gtag !== 'function') return;
    window.gtag('consent', 'update', {
      analytics_storage: hasConsent('analytics') ? 'granted' : 'denied',
      ad_storage: hasConsent('marketing') ? 'granted' : 'denied',
      ad_user_data: hasConsent('marketing') ? 'granted' : 'denied',
      ad_personalization: hasConsent('marketing') ? 'granted' : 'denied'
    });
  };

  const loadAnalytics = () => {
    if (!hasConsent('analytics')) return;
    if (isConfigured(CONFIG.ga4MeasurementId, /^G-[A-Z0-9]+$/)) {
      window['ga-disable-' + CONFIG.ga4MeasurementId] = false;
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
      // Set Consent Mode defaults once, then update each category independently.
      if (!window.__alRayanConsentDefaultsSet) {
        window.gtag('consent', 'default', {
          analytics_storage: 'denied', ad_storage: 'denied',
          ad_user_data: 'denied', ad_personalization: 'denied'
        });
        window.__alRayanConsentDefaultsSet = true;
      }
      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: hasConsent('marketing') ? 'granted' : 'denied',
        ad_user_data: hasConsent('marketing') ? 'granted' : 'denied',
        ad_personalization: hasConsent('marketing') ? 'granted' : 'denied'
      });
      if (!window.__alRayanGa4Configured) {
        window.gtag('js', new Date());
        window.gtag('config', CONFIG.ga4MeasurementId, { anonymize_ip: true });
        window.__alRayanGa4Configured = true;
      }
      loadGoogleTag(CONFIG.ga4MeasurementId);
      updateGoogleConsent();
    }
  };

  const loadMarketing = () => {
    if (!hasConsent('marketing')) return;
    // Establish Consent Mode even when marketing consent is granted without analytics consent.
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
    if (!window.__alRayanConsentDefaultsSet) {
      window.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied'
      });
      window.__alRayanConsentDefaultsSet = true;
    }
    window.gtag('consent', 'update', {
      analytics_storage: hasConsent('analytics') ? 'granted' : 'denied',
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted'
    });
    if (isConfigured(CONFIG.googleAdsConversionId, /^AW-[0-9]+$/) &&
        isConfigured(CONFIG.googleAdsConversionLabel, /^[A-Za-z0-9_-]+$/)) {
      if (!window.__alRayanAdsConversionConfigured) {
        window.gtag('config', CONFIG.googleAdsConversionId);
        window.__alRayanAdsConversionConfigured = true;
      }
      loadGoogleTag(CONFIG.googleAdsConversionId);
    }
    // GTM is reserved for marketing tags only; direct GA4 remains owned by loadAnalytics().
    // Do not place GA4 or other analytics tags in this container.
    if (isConfigured(CONFIG.gtmId, /^GTM-[A-Z0-9]+$/) && !document.getElementById('alrayan-gtm')) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CONFIG.gtmId), 'alrayan-gtm');
    }
    if (isConfigured(CONFIG.clarityProjectId, /^[a-z0-9]{5,20}$/i)) {
      if (typeof window.clarity === 'function') {
        window.clarity('consent', true);
      } else if (!document.getElementById('alrayan-clarity')) {
        const clarityScript = document.createElement('script');
        clarityScript.id = 'alrayan-clarity';
        clarityScript.async = true;
        clarityScript.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(CONFIG.clarityProjectId);
        clarityScript.dataset.alRayanOptional = 'true';
        document.head.appendChild(clarityScript);
      }
    }
    if (isConfigured(CONFIG.metaPixelId, /^\d{5,20}$/)) {
      if (typeof window.fbq !== 'function') {
        !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments);};if(!f._fbq)f._fbq=n;
          n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;t.id='alrayan-meta-pixel';t.dataset.alRayanOptional='true';
          s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s);
        }(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      }
      window.fbq('consent', 'grant');
      if (!window.__alRayanMetaInitialized) {
        window.fbq('init', CONFIG.metaPixelId);
        window.fbq('track', 'PageView');
        window.__alRayanMetaInitialized = true;
      }
    }
  };

  const revokeAnalytics = () => {
    if (isConfigured(CONFIG.ga4MeasurementId, /^G-[A-Z0-9]+$/)) {
      window['ga-disable-' + CONFIG.ga4MeasurementId] = true;
    }
    updateGoogleConsent();
    // Keep the shared Google tag loader in place; consent updates and GA disable flags stop collection.
  };
  const revokeMarketing = () => {
    if (typeof window.fbq === 'function') {
      try { window.fbq('consent', 'revoke'); } catch (_) {}
    }
    if (typeof window.clarity === 'function') {
      try { window.clarity('consent', false); } catch (_) {}
    }
    ['alrayan-gtm'].forEach((id) => {
      const script = document.getElementById(id);
      if (script) script.remove();
    });
    document.querySelectorAll('script[data-al-rayan-optional="true"]').forEach((script) => {
      if (!/googletagmanager\.com\/gtag\/js/.test(script.src)) script.remove();
    });
    // Previously executed third-party code cannot be unloaded from a browser tab.
  };
  const applyConsent = () => {
    const consent = readConsent();
    if (consent.configured && consent.marketing !== 'granted') stripAdClickIdsFromUrl();
    if (hasConsent('analytics')) loadAnalytics();
    else revokeAnalytics();
    if (hasConsent('marketing')) loadMarketing();
    else revokeMarketing();
    updateGoogleConsent();
    captureAdClickIds();
  };
  const saveConsent = (analytics, marketing) => {
    const next = {
      analytics: analytics ? 'granted' : 'denied',
      marketing: marketing ? 'granted' : 'denied',
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(next));
      localStorage.removeItem(LEGACY_CONSENT_KEY);
    } catch (_) {}
    applyConsent();
    const banner = document.querySelector('.consent-banner');
    if (banner) {
      const restore = banner.dataset.reopened === "true";
      banner.remove();
      if (restore) document.querySelector('[data-open-consent-settings]')?.focus({ preventScroll: true });
    }
  };
  // One native interaction can emit at most one Google Ads contact conversion.
  // The WeakSet deduplicates the same trusted event without suppressing a later real interaction.
  const reportedContactEvents = new WeakSet();
  const reportGoogleAdsContactConversion = (event) => {
    if (!event || !event.isTrusted || reportedContactEvents.has(event)) return;
    if (!hasConsent('marketing')) return;
    if (!isConfigured(CONFIG.googleAdsConversionId, /^AW-[0-9]+$/) ||
        !isConfigured(CONFIG.googleAdsConversionLabel, /^[A-Za-z0-9_-]+$/)) return;
    if (typeof window.gtag !== 'function') return;
    reportedContactEvents.add(event);
    window.gtag('event', 'conversion', {
      send_to: CONFIG.googleAdsConversionId + '/' + CONFIG.googleAdsConversionLabel,
      transport_type: 'beacon'
    });
  };

  const track = (name, parameters = {}) => {
    if (hasConsent('analytics')) {
      pushEvent(name, parameters);
      if (typeof window.gtag === 'function') window.gtag('event', name, parameters);
    }
    // Only a confirmed lead event may be sent to an opted-in marketing pixel.
    // WhatsApp handoff attempts are not completed leads and are never mapped to Lead.
    if (hasConsent('marketing') && name === 'generate_lead' && typeof window.fbq === 'function') {
      window.fbq('track', 'Lead');
    }
  };

  const englishPage = /^en(?:-|$)/i.test(document.documentElement.lang);
  const privacyCopy = englishPage ? {
    settings: 'Privacy settings', label: 'Change analytics and marketing preferences',
    heading: 'Privacy choices', detail: 'Optional tools are off by default. You can change this anytime.',
    policy: 'Privacy policy', analytics: 'Analytics', marketing: 'Marketing and ads',
    save: 'Save choices', accept: 'Accept all', reject: 'Reject all'
  } : {
    settings: 'إعدادات الخصوصية', label: 'تغيير موافقتي على التحليلات والتسويق',
    heading: 'اختيارات الخصوصية', detail: 'الأدوات الاختيارية متوقفة تلقائيًا. يمكنك تغيير اختيارك في أي وقت.',
    policy: 'سياسة الخصوصية', analytics: 'التحليلات', marketing: 'التسويق والإعلانات',
    save: 'حفظ اختياراتي', accept: 'قبول الكل', reject: 'رفض الكل'
  };

  const installConsentSettingsTrigger = () => {
    const footer = document.querySelector('.footer .copyright')
      || document.querySelector('.lux-footer-bottom')
      || document.querySelector('footer');
    if (!footer || footer.querySelector('[data-open-consent-settings]')) return;
    const target = footer.classList.contains('lux-footer-bottom')
      ? (footer.querySelector('span:last-child') || footer)
      : footer;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'consent-settings-trigger';
    trigger.dataset.openConsentSettings = 'true';
    trigger.textContent = privacyCopy.settings;
    trigger.setAttribute('aria-label', privacyCopy.label);
    trigger.addEventListener('click', () => showConsentBanner(true));
    const wrapper = document.createElement('span');
    wrapper.className = 'privacy-settings-wrap';
    wrapper.append(document.createTextNode(' · '), trigger);
    target.appendChild(wrapper);
  };

  const showConsentBanner = (force = false) => {
    const current = readConsent();
    if (!force && current.configured) return;
    if (document.querySelector('.consent-banner')) return;
    const banner = document.createElement('aside');
    banner.className = 'consent-banner';
    const copy = privacyCopy;
    banner.setAttribute('aria-label', copy.settings);
    banner.innerHTML = `
      <div class="consent-copy">
        <div class="consent-title"><strong>${copy.heading}</strong><a href="/privacy.html">${copy.policy}</a></div>
        <p>${copy.detail}</p>
      </div>
      <div class="consent-options">
        <label><input type="checkbox" name="analytics"> ${copy.analytics}</label>
        <label><input type="checkbox" name="marketing"> ${copy.marketing}</label>
      </div>
      <div class="consent-actions">
        <button type="button" class="btn consent-all" data-consent-accept-all>${copy.accept}</button>
        <button type="button" class="btn consent-all" data-consent-reject-all>${copy.reject}</button>
        <button type="button" class="btn" data-consent-save>${copy.save}</button>
      </div>`;
    document.body.appendChild(banner);
    const analytics = banner.querySelector('input[name="analytics"]');
    const marketing = banner.querySelector('input[name="marketing"]');
    if (force) {
      banner.dataset.reopened = "true";
      analytics.focus({ preventScroll: true });
    }
    analytics.checked = current.analytics === 'granted';
    marketing.checked = current.marketing === 'granted';
    banner.querySelector('[data-consent-accept-all]').addEventListener('click', () => saveConsent(true, true));
    banner.querySelector('[data-consent-save]').addEventListener('click', () => saveConsent(analytics.checked, marketing.checked));
    banner.querySelector('[data-consent-reject-all]').addEventListener('click', () => saveConsent(false, false));
  };
  const EMIRATE_NAMES = {
    'dubai':'دبي','abu-dhabi':'أبوظبي','sharjah':'الشارقة','ajman':'عجمان',
    'ras-al-khaimah':'رأس الخيمة','fujairah':'الفجيرة','umm-al-quwain':'أم القيوين'
  };
  const SERVICE_NAMES = {
    'pool-construction':'إنشاء المسابح','pool-design':'تصميم المسابح','pool-building':'بناء المسابح',
    'pool-maintenance':'صيانة المسابح','pool-cleaning':'تنظيف المسابح','pool-repair':'إصلاح المسابح',
    'leak-detection':'كشف تسربات المسابح','filter-maintenance':'صيانة فلاتر المسابح',
    'pump-maintenance':'صيانة مضخات المسابح','water-disinfection':'تعقيم مياه المسابح',
    'equipment-supply':'توريد معدات المسابح','equipment-installation':'تركيب معدات المسابح',
    'pool-renovation':'تجديد المسابح'
  };
  const getPageEmirate = () => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    const slug = segments.find((segment) => Object.prototype.hasOwnProperty.call(EMIRATE_NAMES, segment));
    return slug ? EMIRATE_NAMES[slug] : '';
  };
  const getPageService = () => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    const slug = segments.length ? segments[segments.length - 1].replace(/\.html$/, '') : '';
    return SERVICE_NAMES[slug] || '';
  };

  const configureContactLinks = () => {
    const phone = (CONFIG.phoneNumber || '').replace(/[^0-9+]/g, '');
    const wa = (CONFIG.whatsappNumber || '').replace(/[^0-9]/g, '');
    const query = new URLSearchParams(window.location.search);
    const emirate = getPageEmirate() || EMIRATE_NAMES[query.get('city')] || '';
    const service = getPageService() || SERVICE_NAMES[query.get('service')] || '';
    if (phone && phone.length >= 7) {
      document.querySelectorAll('[data-phone-link], a[href^="tel:"]').forEach((link) => {
        link.href = 'tel:' + phone;
        if (link.textContent.includes('YOUR_') || link.textContent.includes('PLACEHOLDER')) link.textContent = '056 802 0563';
        const visibleLabel = link.querySelector('span')?.textContent.trim() || link.textContent.trim();
        link.setAttribute('aria-label', visibleLabel ? visibleLabel + ' - 056 802 0563' : 'اتصل بالريان على 056 802 0563');
      });
    }
    if (wa && wa.length >= 8) {
      document.querySelectorAll('[data-wa-link], a[href*="wa.me"]').forEach((link) => {
        const url = new URL('https://wa.me/' + wa);
        // Preserve the authored message, never forward unrelated query parameters.
        const message = new URL(link.href, document.baseURI).searchParams.get('text');
        if (message && (englishPage || !emirate)) url.searchParams.set('text', message);
        else if (englishPage) url.searchParams.set('text', 'Hello Al Rayan Pools, I would like to ask about pool services.');
        else if (service && emirate) url.searchParams.set('text', 'مرحبًا، أود الاستفسار عن خدمة ' + service + ' في ' + emirate + '.');
        else if (emirate) url.searchParams.set('text', 'مرحبًا، أود الاستفسار عن خدمات المسابح في ' + emirate + '.');
        link.href = url.toString();
        if (link.textContent.includes('YOUR_') || link.textContent.includes('PLACEHOLDER')) link.textContent = '056 802 0563';
        const visibleLabel = link.querySelector('span')?.textContent.trim() || link.textContent.trim();
        link.setAttribute('aria-label', visibleLabel ? visibleLabel + ' - 056 802 0563' : (englishPage ? 'WhatsApp Al Rayan Pools' : 'تواصل مع الريان عبر واتساب على 056 802 0563'));
      });
    }
  };

  const wrapFloatingContactActions = () => {
    const links = Array.from(document.querySelectorAll('a.float-call, a.float-wa'));
    if (!links.length || links[0].closest('[data-floating-contact-region]')) return;
    const region = document.createElement('div');
    region.className = 'floating-contact-region';
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', 'خيارات التواصل السريع');
    region.setAttribute('data-floating-contact-region', 'true');
    links[0].parentNode.insertBefore(region, links[0]);
    links.forEach((link) => region.appendChild(link));
  };

  const applyPageContent = () => {
    const path = window.location.pathname;
    const serviceLabels = {
      'pool-construction':'ناقش إنشاء مسبحك ومواصفات تنفيذه',
      'pool-design':'ابدأ بتخطيط مسبح ينسجم مع عقارك',
      'pool-building':'اطلب مراجعة مراحل بناء المسبح',
      'pool-maintenance':'رتّب فحصاً فنياً لنظام المسبح',
      'pool-cleaning':'اطلب خطة عناية وتنظيف للمسبح',
      'pool-repair':'حدّد مواضع التلف وخيارات الإصلاح',
      'leak-detection':'اطلب فحصاً لتحديد مصدر فقد المياه',
      'filter-maintenance':'راجع كفاءة الترشيح وجودة المياه',
      'pump-maintenance':'اطلب فحص المضخة ودورة التدوير',
      'water-disinfection':'راجع مؤشرات المياه وخيارات المعالجة',
      'equipment-supply':'حدّد المعدات المناسبة لمواصفات الحوض',
      'equipment-installation':'اطلب تنسيق تركيب معدات المسبح',
      'pool-renovation':'استكشف حلول تجديد الحوض والتشطيبات'
    };
    const serviceImageAlts = {
      'pool-construction':'فريق عمل في موقع إنشاء حوض سباحة خرساني',
      'pool-design':'مسبح فيلا فاخر عند الغروب تحيط به أشجار النخيل',
      'pool-building':'فريق عمل في موقع إنشاء حوض سباحة خرساني',
      'pool-maintenance':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'pool-cleaning':'فني ينظف سطح المسبح بشبكة التنظيف',
      'pool-repair':'فني يعالج بلاط وتشطيب حافة المسبح',
      'leak-detection':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'filter-maintenance':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'pump-maintenance':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'water-disinfection':'فني يفحص جودة مياه المسبح بأدوات القياس',
      'equipment-supply':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'equipment-installation':'نظام ترشيح ومضخات وصمامات لتدوير مياه المسبح',
      'pool-renovation':'فني يعالج بلاط وتشطيب حافة المسبح'
    };
    const serviceImages = {
      'pool-construction':'images/client-library/services/pool_construction.webp',
      'pool-design':'images/client-library/hero/luxury-villa-pool.webp',
      'pool-building':'images/client-library/services/pool_construction.webp',
      'pool-maintenance':'images/client-library/services/filtration_equipment.webp',
      'pool-cleaning':'images/client-library/maintenance/pool_cleaning.webp',
      'pool-repair':'images/client-library/maintenance/pool_tile_repair.webp',
      'leak-detection':'images/client-library/services/filtration_equipment.webp',
      'filter-maintenance':'images/client-library/services/filtration_equipment.webp',
      'pump-maintenance':'images/client-library/services/filtration_equipment.webp',
      'water-disinfection':'images/client-library/maintenance/water_quality_testing.webp',
      'equipment-supply':'images/client-library/services/filtration_equipment.webp',
      'equipment-installation':'images/client-library/services/filtration_equipment.webp',
      'pool-renovation':'images/client-library/maintenance/pool_tile_repair.webp'
    };
    const emirateNames = {'dubai':'دبي','abu-dhabi':'أبوظبي','sharjah':'الشارقة','ajman':'عجمان','ras-al-khaimah':'رأس الخيمة','fujairah':'الفجيرة','umm-al-quwain':'أم القيوين'};
    const parts = path.split('/').filter(Boolean);
    const cityIndex = parts.indexOf('cities');
    const city = cityIndex >= 0 ? parts[cityIndex + 1] : '';
    const service = parts.length ? parts[parts.length - 1].replace(/\.html$/, '') : '';
    if (city && emirateNames[city] && serviceLabels[service]) {
      const quoteUrl = '/?city=' + encodeURIComponent(city) + '&service=' + encodeURIComponent(service) + '#contact';
      // Rewrite only explicit quote/assessment CTAs. Keep ordinary navigation,
      // breadcrumbs, in-page links and footer destinations exactly as authored.
      const quoteCtas = document.querySelectorAll(
        'a[data-cta]:not(nav a):not(footer a), .hero-actions a.btn-primary, .side-cta a.btn-primary, .content-section a.btn-primary'
      );
      quoteCtas.forEach((link) => {
        if (!link.matches('a[href*="#contact"], a[href*="#quote"]')) return;
        link.href = quoteUrl;
      });
      const image = document.querySelector('.service-page-image img');
      if (image && serviceImages[service]) {
        setResponsiveImage(image, serviceImages[service], serviceImageAlts[service], true);
      }
      if (service === 'pool-renovation') {
        const figure = document.querySelector('.service-page-image');
        if (figure && !figure.querySelector('[data-renovation-detail]')) {
          const detail = document.createElement('img');
          setResponsiveImage(detail, 'images/client-library/maintenance/pool_tile_repair.webp', 'فني يعالج بلاط وتشطيب حافة المسبح');
          detail.dataset.renovationDetail = 'true';
          figure.appendChild(detail);
        }
      }
    }
    const cityImages = {
      'dubai':'images/client-library/hero/luxury-villa-pool.webp',
      'abu-dhabi':'images/client-library/projects/resort-pool.webp',
      'sharjah':'images/client-library/gallery/waterfall-pool.webp',
      'ajman':'images/client-library/services/pool_construction.webp',
      'ras-al-khaimah':'images/client-library/hero/night-pool.webp',
      'fujairah':'images/client-library/gallery/underwater-lighting.webp',
      'umm-al-quwain':'images/client-library/gallery/waterfall-detail.webp'
    };
    if (city && emirateNames[city] && !serviceLabels[service]) {
      const hero = document.querySelector('.page-hero .container');
      if (hero) {
        const existingHeroImage = hero.querySelector('img') || document.querySelector('.service-page-image img');
        if (existingHeroImage) {
          setResponsiveImage(existingHeroImage, cityImages[city], 'مسبح بتصميم يعكس طبيعة العقارات في ' + emirateNames[city] + ' — صورة تعريفية', true);
        } else if (!hero.querySelector('[data-emirate-hero]')) {
        const figure = document.createElement('figure');
        figure.className = 'emirate-hero-image';
        figure.dataset.emirateHero = 'true';
        figure.innerHTML = '<img src="' + cityImages[city] + '" srcset="' + cityImages[city] + ' 1x, ' + cityImages[city].replace('.webp','@2x.webp') + ' 2x" width="551" height="230" fetchpriority="high" loading="eager" decoding="async" style="aspect-ratio:551/230;object-fit:cover" alt="مسبح بتصميم يعكس طبيعة العقارات في ' + emirateNames[city] + ' — صورة تعريفية"><figcaption>صورة تعريفية من مكتبة الصور</figcaption>';
        const breadcrumb = hero.querySelector('.breadcrumbs');
        if (breadcrumb) breadcrumb.insertAdjacentElement('afterend', figure);
        else hero.insertAdjacentElement('afterbegin', figure);
        }
      }
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      node.nodeValue = node.nodeValue.replace(/استشارة مجانية/g, 'استشارة فنية').replace(/مجانية/g, 'فنية').replace(/مجاني/g, 'مخصص').replace(/خلال دقائق/g, '');
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
    configureContactLinks();
    wrapFloatingContactActions();
    applyPageContent();
    const savedConsent = readConsent();
    if (savedConsent.configured) applyConsent();
    else {
      try { if (localStorage.getItem(LEGACY_CONSENT_KEY)) localStorage.removeItem(LEGACY_CONSENT_KEY); } catch (_) {}
      showConsentBanner();
    }
    installConsentSettingsTrigger();

    // Consistent fine-line SVG service and contact icons.
    const iconPaths = [
      '<path d="M3 20 12 4l9 16H3Z"/><path d="M8 15h8"/>',
      '<path d="M4 20V8l8-4 8 4v12"/><path d="M8 20v-7h8v7"/>',
      '<path d="M4 7h16M6 7v12h12V7M9 4h6M9 11h6M9 15h6"/>',
      '<path d="M4 14a8 8 0 0 0 16 0"/><path d="M6 14V8h12v6M9 8V5h6v3"/>',
      '<path d="m4 17 5-5 3 3 8-9"/><path d="M14 6h6v6"/>',
      '<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="8"/>'
    ];
    document.querySelectorAll('.lux-service-icon').forEach((el, index) => {
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + iconPaths[index % iconPaths.length] + '</svg>';
      el.setAttribute('aria-hidden', 'true');
    });
    document.querySelectorAll('.float-wa').forEach((el) => {
      const label = el.querySelector('span');
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L4 20l1.2-3.4A8.4 8.4 0 1 1 20 11.5Z"/><path d="M9 8.5c.5 2.5 2 4 4.5 5l1.2-1.2 2 1c-.3 1.4-1.2 2-2.6 1.8-3.8-.7-6.6-3.5-7.3-7.3C6.6 6.4 7.2 5.5 8.6 5.2l1 2L9 8.5Z"/></svg>' + (label ? '<span>' + label.textContent + '</span>' : '');
    });
    document.querySelectorAll('.float-call').forEach((el) => {
      const label = el.querySelector('span');
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h3l1.4 4-2 1.5a15 15 0 0 0 6.1 6.1l1.5-2 4 1.4v3c0 1.1-.9 2-2 2A15.5 15.5 0 0 1 4.5 5.5c0-1.1.9-2 2-2Z"/></svg>' + (label ? '<span>' + label.textContent + '</span>' : '');
    });

    // Subtle reveal on scroll, with a reduced-motion fallback.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
      document.querySelectorAll('main > section:not(.lux-hero), .lux-service-card, .lux-project-card, .lux-process-grid article, .lux-why-grid article').forEach((el) => {
        if (el.closest('.lux-hero')) return;
        el.classList.add('reveal-on-scroll');
        revealObserver.observe(el);
      });
    }

    // Accessible gallery lightbox.
    const galleryItems = document.querySelectorAll('.lux-gallery-item');
    if (galleryItems.length && !document.querySelector('.alrayan-lightbox')) {
      const dialog = document.createElement('dialog');
      dialog.className = 'alrayan-lightbox';
      dialog.innerHTML = '<button type="button" class="alrayan-lightbox-close" aria-label="إغلاق الصورة">×</button><figure><img alt=""><figcaption></figcaption></figure>';
      document.body.appendChild(dialog);
      const lightboxImage = dialog.querySelector('img');
      const lightboxCaption = dialog.querySelector('figcaption');
      const closeLightbox = () => dialog.close();
      dialog.querySelector('.alrayan-lightbox-close').addEventListener('click', closeLightbox);
      dialog.addEventListener('click', (event) => { if (event.target === dialog) closeLightbox(); });
      galleryItems.forEach((figure) => {
        const image = figure.querySelector('img');
        if (!image) return;
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'gallery-open';
        trigger.setAttribute('aria-label', 'عرض الصورة بحجم أكبر');
        trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5M10.8 7.8v6M7.8 10.8h6"/></svg>';
        figure.appendChild(trigger);
        trigger.addEventListener('click', () => {
          lightboxImage.src = image.currentSrc || image.src;
          lightboxImage.alt = image.alt;
          lightboxCaption.textContent = figure.querySelector('figcaption')?.textContent || image.alt;
          dialog.showModal();
        });
      });
    }

    document.querySelectorAll('.nav-toggle').forEach((toggle) => {
      const header = toggle.closest('.header') || toggle.parentElement;
      const nav = header && header.querySelector('.nav');
      if (!nav) return;
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        document.body.classList.toggle('menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
      });
      nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
        nav.classList.remove('open');
        document.body.classList.remove('menu-open');
        toggle.setAttribute('aria-expanded', 'false');
      }));
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open');
          document.body.classList.remove('menu-open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
    });

    if (!window.__alRayanGlobalClickHandlerInstalled) {
      window.__alRayanGlobalClickHandlerInstalled = true;
      document.addEventListener('click', (event) => {
        const target = event.target.closest && event.target.closest('a, button');
        if (!target) return;
        if (target.matches('a[data-phone-link], a[href^="tel:"]')) {
          track('click_call', { link_type: 'telephone' });
          reportGoogleAdsContactConversion(event);
        }
        if (target.matches('a[data-wa-link], a[href*="wa.me"]')) {
          track('click_whatsapp', { link_type: 'whatsapp' });
          reportGoogleAdsContactConversion(event);
        }
        if (target.matches('[data-cta]')) track('cta_click', { cta_name: target.dataset.cta || 'unspecified' });
        if (target.matches('[data-service-inquiry]')) track('service_inquiry', { service: target.dataset.service || 'unspecified' });
      });
    }

    const form = document.querySelector('.quote-form');
    if (!form) return;
    const query = new URLSearchParams(window.location.search);
    const cityName = EMIRATE_NAMES[query.get('city')] || '';
    const serviceName = SERVICE_NAMES[query.get('service')] || '';
    const citySelect = form.querySelector('[name="city"]');
    const serviceSelect = form.querySelector('[name="service"]');
    if (cityName && citySelect) citySelect.value = cityName;
    if (serviceName && serviceSelect) serviceSelect.value = serviceName;

    let handoffInProgress = false;
    let activeIdempotencyKey = '';
    let formStarted = false;
    let validationErrorTracked = false;
    const formId = form.id || 'quote-form';
    const phoneInput = form.querySelector('[name="phone"]');
    const validatePhone = () => {
      if (!phoneInput) return true;
      const rawPhone = phoneInput.value.trim();
      if (!rawPhone) { phoneInput.setCustomValidity(''); return false; }
      const digits = rawPhone.replace(/\D/g, '');
      const valid = /^\+?[0-9\s().-]+$/.test(rawPhone) && digits.length >= 7 && digits.length <= 15;
      const isEnglish = /^en(?:-|$)/i.test(document.documentElement.lang || '');
      phoneInput.setCustomValidity(valid ? '' : (isEnglish ? 'Enter a valid phone number, including country code if needed.' : 'يرجى إدخال رقم هاتف صحيح مع مفتاح الدولة عند الحاجة.'));
      return valid;
    };
    if (phoneInput) phoneInput.addEventListener('input', validatePhone);
    form.addEventListener('input', () => {
      if (!handoffInProgress) activeIdempotencyKey = '';
    });

    // Measure form engagement without collecting field values or customer identifiers.
    form.addEventListener('focusin', (event) => {
      if (!formStarted && event.target.matches('input, select, textarea')) {
        formStarted = true;
        track('quote_form_start', { form_id: formId });
      }
      validationErrorTracked = false;
    });
    form.addEventListener('invalid', () => {
      if (validationErrorTracked) return;
      validationErrorTracked = true;
      track('quote_form_validation_error', { form_id: formId });
    }, true);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (handoffInProgress) return;
      validatePhone();
      if (!form.reportValidity()) {
        if (!validationErrorTracked) {
          validationErrorTracked = true;
          track('quote_form_validation_error', { form_id: formId });
        }
        return;
      }
      const data = new FormData(form);
      const status = form.querySelector('.form-status');
      const isEnglish = /^en(?:-|$)/i.test(document.documentElement.lang || '');
      const rawWa = (CONFIG.whatsappNumber || '').replace(/[^0-9]/g, '');
      if (!rawWa || rawWa.includes('PLACEHOLDER')) {
        if (status) status.textContent = isEnglish
          ? 'The company WhatsApp number is not configured. Please use the phone contact option.'
          : 'لم يُعتمد رقم واتساب الشركة بعد. يرجى استخدام خيار الاتصال الهاتفي.';
        return;
      }
      const details = {
        city: String(data.get('city') || getPageEmirate()),
        area: String(data.get('area') || ''),
        service: String(data.get('service') || '')
      };
      const message = (isEnglish ? [
        'Pool service assessment request from Al Rayan Pools website',
        'Name: ' + (data.get('name') || ''),
        'Phone: ' + (data.get('phone') || ''),
        'Emirate: ' + details.city,
        'Area: ' + (details.area || 'Not specified'),
        'Service: ' + details.service,
        'Details: ' + (data.get('details') || 'Not specified')
      ] : [
        'طلب تقييم لخدمة مسبح من موقع الريان',
        'الاسم: ' + (data.get('name') || ''),
        'الهاتف: ' + (data.get('phone') || ''),
        'الإمارة: ' + details.city,
        'المنطقة: ' + (details.area || 'غير محددة'),
        'الخدمة: ' + details.service,
        'التفاصيل: ' + (data.get('details') || 'غير محدد')
      ]).join('\n');
      // Preserve Google Ads click attribution for a later, manually confirmed WhatsApp lead.
      // The click ID is included only when marketing consent allowed its capture.
      const adClickIdentifiers = readAdClickIds();
      const attributionReference = adClickIdentifiers.gclid || adClickIdentifiers.gbraid || adClickIdentifiers.wbraid || '';
      const whatsappMessage = attributionReference
        ? message + '\n' + (isEnglish ? 'Ad reference: ' : 'مرجع الإعلان: ') + attributionReference
        : message;
      const url = 'https://wa.me/' + rawWa + '?text=' + encodeURIComponent(whatsappMessage);

      handoffInProgress = true;
      const submitButtons = Array.from(form.querySelectorAll('button[type="submit"], input[type="submit"]'));
      submitButtons.forEach((button) => { button.disabled = true; });
      // This records an attempted quote journey, not delivery or a confirmed lead.
      // Do not send name, phone, area, free-text details, or the WhatsApp message to analytics.
      const leadEndpoint = String(CONFIG.leadSubmissionEndpoint || '').trim();
      track('quote_request_submit_attempt', {
        form_id: formId,
        submission_status: leadEndpoint ? 'backend_submit' : 'whatsapp_handoff'
      });

      // Optional, owner-configured HTTPS backend. Blank by default: WhatsApp remains the only active path.
      if (leadEndpoint) {
        let endpoint;
        try {
          endpoint = new URL(leadEndpoint, window.location.origin);
          const allowedOriginValue = String(CONFIG.leadSubmissionAllowedOrigin || '').trim();
          const allowedOrigin = new URL(allowedOriginValue || window.location.origin);
          if (endpoint.protocol !== 'https:' || allowedOrigin.protocol !== 'https:' || endpoint.origin !== allowedOrigin.origin || endpoint.username || endpoint.password) {
            throw new Error('insecure_or_unapproved_origin');
          }
        } catch (_) {
          if (status) status.textContent = /^en(?:-|$)/i.test(document.documentElement.lang || '')
            ? 'The request service is not configured securely. Please use the WhatsApp contact option.'
            : 'خدمة استقبال الطلبات غير مهيأة بشكل آمن. يرجى استخدام خيار التواصل عبر واتساب.';
          handoffInProgress = false;
          submitButtons.forEach((button) => { button.disabled = false; });
          return;
        }

        const requestPayload = {
          name: String(data.get('name') || ''),
          phone: String(data.get('phone') || ''),
          emirate: details.city,
          area: details.area,
          service: details.service,
          details: String(data.get('details') || ''),
          locale: document.documentElement.lang || 'und'
        };
        const adClickIdentifiers = readAdClickIds();
        if (Object.keys(adClickIdentifiers).length) requestPayload.ad_click_identifiers = adClickIdentifiers;
        if (!activeIdempotencyKey) {
          activeIdempotencyKey = window.crypto && typeof window.crypto.randomUUID === 'function'
            ? window.crypto.randomUUID()
            : 'quote-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        }
        const backendFields = Array.from(form.querySelectorAll('input, select, textarea'));
        backendFields.forEach((field) => { field.disabled = true; });
        fetch(endpoint.toString(), {
          method: 'POST',
          mode: endpoint.origin === window.location.origin ? 'same-origin' : 'cors',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': activeIdempotencyKey },
          body: JSON.stringify(requestPayload)
        }).then(async (response) => {
          const result = await response.json();
          const requestId = result && typeof result.request_id === 'string' ? result.request_id : '';
          const accepted = response.ok && result.accepted === true && /^[A-Za-z0-9_-]{8,80}$/.test(requestId);
          if (!accepted) throw new Error('request_not_accepted');
          // This is the only path allowed to emit a confirmed lead: durable server acceptance + opaque reference.
          track('quote_request_confirmed', {
            form_id: formId,
            submission_status: 'accepted'
          });
          // Only a durable backend acceptance may count as a form conversion.
          reportGoogleAdsContactConversion(event);
          const isEnglish = /^en(?:-|$)/i.test(document.documentElement.lang || '');
          if (status) status.textContent = isEnglish
            ? 'Your request was received successfully. Reference: ' + requestId
            : 'تم استلام طلبك بنجاح. رقم الطلب: ' + requestId;
          activeIdempotencyKey = '';
          form.reset();
          backendFields.forEach((field) => { field.disabled = false; });
          submitButtons.forEach((button) => { button.disabled = false; });
          handoffInProgress = false;
        }).catch(() => {
          const isEnglish = /^en(?:-|$)/i.test(document.documentElement.lang || '');
          if (status) status.textContent = isEnglish
            ? 'We could not confirm receipt of your request. Please retry or contact us through WhatsApp.'
            : 'لم نتمكن من تأكيد استلام طلبك. يرجى إعادة المحاولة أو التواصل معنا عبر واتساب.';
          handoffInProgress = false;
          backendFields.forEach((field) => { field.disabled = false; });
          submitButtons.forEach((button) => { button.disabled = false; });
        });
        return;
      }

      // A WhatsApp handoff is only an attempt; do not count it as a confirmed Ads conversion.
      track('quote_whatsapp_handoff_attempt', {
        form_id: formId,
        handoff_method: 'whatsapp',
        handoff_status: 'attempted',
        submission_status: 'whatsapp_handoff'
      });

      const opened = window.open(url, '_blank');
      if (opened) {
        try { opened.opener = null; } catch (_) {}
        if (status) status.textContent = isEnglish
          ? 'Your request details are ready in a new WhatsApp tab. Review them and send the message to Al Rayan Pools.'
          : 'جهزنا رسالة طلبك في نافذة واتساب جديدة. راجع البيانات ثم أرسلها إلى فريق الريان.';
      } else {
        if (status) status.textContent = isEnglish
          ? 'WhatsApp will open in this tab so you can complete sending your request.'
          : 'سيتم فتح واتساب في هذه الصفحة لإكمال إرسال طلبك.';
        window.location.assign(url);
      }
      // Keep the submit control disabled after handoff to prevent accidental repeat attempts.
      // A visitor can reload the page to start a new quote journey.
    });
  });
})();
