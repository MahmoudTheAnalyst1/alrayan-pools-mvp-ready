/* Al Rayan Pools — shared interactions and privacy-aware measurement */
(() => {
  'use strict';

  const CONFIG = window.AL_RAYAN_CONFIG || {};
  const CONSENT_KEY = 'alrayan_tracking_consent_v1';
  const isConfigured = (value, pattern) => typeof value === 'string' && pattern.test(value);

  const getConsent = () => {
    try { return localStorage.getItem(CONSENT_KEY); } catch (_) { return null; }
  };

  const pushEvent = (name, parameters = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: name, ...parameters });
  };

  const loadScript = (src, id) => {
    if (document.getElementById(id)) return;
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    script.id = id;
    document.head.appendChild(script);
  };

  const loadMeasurement = () => {
    if (window.__alRayanMeasurementLoaded) return;
    window.__alRayanMeasurementLoaded = true;

    if (isConfigured(CONFIG.gtmId, /^GTM-[A-Z0-9]+$/)) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CONFIG.gtmId), 'alrayan-gtm');
    } else if (isConfigured(CONFIG.ga4MeasurementId, /^G-[A-Z0-9]+$/)) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', CONFIG.ga4MeasurementId, { anonymize_ip: true });
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.ga4MeasurementId), 'alrayan-ga4');
    }

    if (isConfigured(CONFIG.clarityProjectId, /^[a-z0-9]{5,20}$/i)) {
      (function(c,l,a,r,i,t,y){ c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments);};
        t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, 'clarity', 'script', CONFIG.clarityProjectId);
    }

    if (isConfigured(CONFIG.metaPixelId, /^\d{5,20}$/)) {
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
        n.callMethod.apply(n,arguments):n.queue.push(arguments);};if(!f._fbq)f._fbq=n;
        n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
        t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s);
      }(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CONFIG.metaPixelId);
      window.fbq('track', 'PageView');
    }
  };

  const track = (name, parameters = {}) => {
    if (getConsent() !== 'accepted') return;
    pushEvent(name, parameters);
    if (typeof window.gtag === 'function') window.gtag('event', name, parameters);
    if (typeof window.fbq === 'function' && name === 'generate_lead') window.fbq('track', 'Lead');
  };

  const showConsentBanner = () => {
    if (getConsent()) {
      if (getConsent() === 'accepted') loadMeasurement();
      return;
    }
    const banner = document.createElement('aside');
    banner.className = 'consent-banner';
    banner.setAttribute('aria-label', 'إعدادات الخصوصية');
    banner.innerHTML = '<div><strong>اختيارات الخصوصية</strong><p>قد يستخدم الموقع أدوات قياس اختيارية لفهم الأداء وتحسين التجربة. لن تُحمّل أدوات التحليل أو التسويق قبل اختيارك. يمكنك الموافقة أو الرفض.</p><a href="privacy.html">راجع سياسة الخصوصية</a></div><div class="consent-actions"><button type="button" class="btn btn-primary" data-consent="accepted">أوافق على القياس</button><button type="button" class="btn btn-outline consent-reject" data-consent="rejected">رفض القياس</button></div>';
    document.body.appendChild(banner);
    banner.querySelectorAll('[data-consent]').forEach((button) => {
      button.addEventListener('click', () => {
        try { localStorage.setItem(CONSENT_KEY, button.dataset.consent); } catch (_) {}
        banner.remove();
        if (button.dataset.consent === 'accepted') loadMeasurement();
      });
    });
  };


  const EMIRATE_NAMES = {
    'dubai':'دبي','abu-dhabi':'أبوظبي','sharjah':'الشارقة','ajman':'عجمان',
    'ras-al-khaimah':'رأس الخيمة','fujairah':'الفجيرة','umm-al-quwain':'أم القيوين'
  };
  const getPageEmirate = () => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    const slug = segments.find((segment) => Object.prototype.hasOwnProperty.call(EMIRATE_NAMES, segment));
    return slug ? EMIRATE_NAMES[slug] : '';
  };

  const configureContactLinks = () => {
    const phone = (CONFIG.phoneNumber || '').replace(/[^0-9+]/g, '');
    const wa = (CONFIG.whatsappNumber || '').replace(/[^0-9]/g, '');
    if (phone && phone.length >= 7) {
      document.querySelectorAll('[data-phone-link], a[href^="tel:"]').forEach((link) => {
        link.href = 'tel:' + phone;
        if (link.textContent.includes('YOUR_') || link.textContent.includes('PLACEHOLDER')) link.textContent = '056 802 0563';
        link.setAttribute('aria-label', 'اتصل بالريان على 056 802 0563');
      });
    }
    if (wa && wa.length >= 8) {
      document.querySelectorAll('[data-wa-link], a[href*="wa.me"]').forEach((link) => {
        link.href = 'https://wa.me/' + wa;
        if (link.textContent.includes('YOUR_') || link.textContent.includes('PLACEHOLDER')) link.textContent = '056 802 0563';
        link.setAttribute('aria-label', 'تواصل مع الريان عبر واتساب على 056 802 0563');
      });
    }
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
    const serviceNames = {
      'pool-construction':'إنشاء المسابح','pool-design':'تصميم المسابح','pool-building':'بناء المسابح',
      'pool-maintenance':'صيانة المسابح','pool-cleaning':'تنظيف المسابح','pool-repair':'إصلاح المسابح',
      'leak-detection':'كشف تسربات المسابح','filter-maintenance':'صيانة فلاتر المسابح',
      'pump-maintenance':'صيانة مضخات المسابح','water-disinfection':'تعقيم مياه المسابح',
      'equipment-supply':'توريد معدات المسابح','equipment-installation':'تركيب معدات المسابح',
      'pool-renovation':'تجديد المسابح'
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
      'pool-renovation':'images/client-library/projects/pool-renovation-before-after.webp'
    };
    const emirateNames = {'dubai':'دبي','abu-dhabi':'أبوظبي','sharjah':'الشارقة','ajman':'عجمان','ras-al-khaimah':'رأس الخيمة','fujairah':'الفجيرة','umm-al-quwain':'أم القيوين'};
    const parts = path.split('/').filter(Boolean);
    const cityIndex = parts.indexOf('cities');
    const city = cityIndex >= 0 ? parts[cityIndex + 1] : '';
    const service = parts.length ? parts[parts.length - 1].replace(/\.html$/, '') : '';
    if (city && emirateNames[city] && serviceLabels[service]) {
      document.querySelectorAll('a[href*="#contact"],a[href*="#quote"]').forEach((link) => {
        if (/تقييم|استشارة|عرض سعر|مراجعة/.test(link.textContent)) link.textContent = serviceLabels[service];
      });
      const image = document.querySelector('.service-page-image img');
      if (image && serviceImages[service]) {
        image.src = serviceImages[service];
        image.alt = 'صورة توضيحية لأعمال ' + serviceNames[service] + ' في ' + emirateNames[city];
        image.width = 551; image.height = 230;
      }
      if (service === 'pool-renovation') {
        const figure = document.querySelector('.service-page-image');
        if (figure && !figure.querySelector('[data-renovation-detail]')) {
          const detail = document.createElement('img');
          detail.src = 'images/client-library/maintenance/pool_tile_repair.webp';
          detail.alt = 'تفاصيل إصلاح بلاط وحواف المسبح ضمن أعمال التجديد في ' + emirateNames[city];
          detail.width = 551; detail.height = 230; detail.loading = 'lazy';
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
          existingHeroImage.src = cityImages[city];
          existingHeroImage.alt = 'مسبح بتصميم يعكس طبيعة العقارات في ' + emirateNames[city] + ' — صورة تعريفية';
          existingHeroImage.width = 551; existingHeroImage.height = 230;
        } else if (!hero.querySelector('[data-emirate-hero]')) {
        const figure = document.createElement('figure');
        figure.className = 'emirate-hero-image';
        figure.dataset.emirateHero = 'true';
        figure.innerHTML = '<img src="' + cityImages[city] + '" width="551" height="230" loading="eager" alt="مسبح بتصميم يعكس طبيعة العقارات في ' + emirateNames[city] + ' — صورة تعريفية"><figcaption>صورة تعريفية من مكتبة الصور</figcaption>';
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
    applyPageContent();
    showConsentBanner();

    document.querySelectorAll('.nav-toggle').forEach((toggle) => {
      const header = toggle.closest('.header') || toggle.parentElement;
      const nav = header && header.querySelector('.nav');
      if (!nav) return;
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
      });
      nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }));
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
    });

    document.addEventListener('click', (event) => {
      const target = event.target.closest && event.target.closest('a, button');
      if (!target) return;
      if (target.matches('a[data-phone-link], a[href^="tel:"]')) track('phone_click', { link_url: target.href });
      if (target.matches('a[data-wa-link], a[href*="wa.me"]')) track('whatsapp_click', { link_url: target.href });
      if (target.matches('[data-cta]')) track('cta_click', { cta_name: target.dataset.cta || 'unspecified', link_url: target.tagName === 'A' ? target.href : undefined });
      if (target.matches('[data-service-inquiry]')) track('service_inquiry', { service: target.dataset.service || 'unspecified' });
    });

    const form = document.querySelector('.quote-form');
    if (!form) return;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const status = form.querySelector('.form-status');
      const rawWa = (CONFIG.whatsappNumber || '').replace(/[^0-9]/g, '');
      if (!rawWa || rawWa.includes('PLACEHOLDER')) {
        if (status) status.textContent = 'لم يُعتمد رقم واتساب الشركة بعد. يلزم إدخال الرقم الدولي الصحيح في ملف إعدادات الموقع قبل استقبال الطلبات.';
        return;
      }
      const details = {
        city: String(data.get('city') || getPageEmirate()),
        area: String(data.get('area') || ''),
        service: String(data.get('service') || ''),
        form_id: form.id || 'quote-form'
      };
      track('form_submit', details);
      track('generate_lead', details);
      const message = [
        'طلب تقييم لخدمة مسبح من موقع الريان',
        'الاسم: ' + (data.get('name') || ''),
        'الهاتف: ' + (data.get('phone') || ''),
        'الإمارة: ' + details.city,
        'المنطقة: ' + (details.area || 'غير محددة'),
        'الخدمة: ' + details.service,
        'التفاصيل: ' + (data.get('details') || 'غير محدد')
      ].join('\n');
      const url = 'https://wa.me/' + rawWa + '?text=' + encodeURIComponent(message);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) window.location.href = url;
      if (status) status.textContent = 'جهزنا رسالة طلبك. راجع البيانات في واتساب، ثم أرسلها إلى فريق الريان لإتمام الاستفسار.';
    });
  });
})();