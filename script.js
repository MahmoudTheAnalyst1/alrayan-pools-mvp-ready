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
    banner.setAttribute('aria-label', 'اختيارات الخصوصية');
    banner.innerHTML = '<div><strong>اختيارات الخصوصية</strong><p>نستخدم أدوات قياس اختيارية لفهم أداء الموقع وتحسينه. لن يتم تحميل أدوات التحليل أو التسويق قبل اختيارك. يمكنك قبولها أو رفضها.</p><a href="privacy.html">اقرأ سياسة الخصوصية</a></div><div class="consent-actions"><button type="button" class="btn btn-primary" data-consent="accepted">موافقة</button><button type="button" class="btn btn-outline consent-reject" data-consent="rejected">رفض</button></div>';
    document.body.appendChild(banner);
    banner.querySelectorAll('[data-consent]').forEach((button) => {
      button.addEventListener('click', () => {
        try { localStorage.setItem(CONSENT_KEY, button.dataset.consent); } catch (_) {}
        banner.remove();
        if (button.dataset.consent === 'accepted') loadMeasurement();
      });
    });
  };


  const loadOptimizedHero = async () => {
    const hero = document.querySelector('[data-hero-parts]');
    if (!hero) return;

    const files = [
      'hero-01.txt', 'hero-02.txt', 'hero-03.txt', 'hero-04.txt',
      'hero-05a.txt', 'hero-05b.txt', 'hero-06a.txt', 'hero-06b.txt',
      'hero-07a.txt', 'hero-07b.txt'
    ];

    try {
      const pieces = await Promise.all(files.map(async (file) => {
        const url = new URL('images/hero/optimized-parts/' + file, document.baseURI);
        const response = await fetch(url.href, { cache: 'force-cache' });
        if (!response.ok) throw new Error('Hero segment unavailable: ' + file);
        return (await response.text()).trim();
      }));

      const encoded = pieces.join('');
      if (!encoded.startsWith('AAAAIGZ0eXBhdmlm')) {
        throw new Error('Hero AVIF header is invalid');
      }

      hero.src = 'data:image/avif;base64,' + encoded;
      hero.dataset.heroLoaded = 'true';
    } catch (error) {
      // Keep the existing optimized WebP fallback visible if an AVIF segment fails.
      console.warn('Al Rayan hero AVIF assembly failed; using fallback image.', error);
    }
  };

  const configureContactLinks = () => {
    const phone = (CONFIG.phoneNumber || '').replace(/[^0-9+]/g, '');
    const wa = (CONFIG.whatsappNumber || '').replace(/[^0-9]/g, '');
    if (phone && !phone.includes('PLACEHOLDER') && phone.length >= 7) {
      document.querySelectorAll('[data-phone-link]').forEach((link) => {
        link.href = 'tel:' + phone;
        if (link.textContent.includes('PHONE_PLACEHOLDER')) link.textContent = link.textContent.replace('PHONE_PLACEHOLDER', phone);
      });
    }
    if (wa && !wa.includes('PLACEHOLDER') && wa.length >= 8) {
      document.querySelectorAll('[data-wa-link]').forEach((link) => { link.href = 'https://wa.me/' + wa; });
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
    configureContactLinks();
    loadOptimizedHero();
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
      const rawWa = (CONFIG.whatsappNumber || 'YOUR_WHATSAPP_NUMBER').replace(/[^0-9]/g, '');
      if (!rawWa || rawWa === 'YOURWHATSAPPNUMBER' || rawWa.includes('PLACEHOLDER')) {
        if (status) status.textContent = 'لم يتم إعداد رقم واتساب الشركة بعد. أضف الرقم الدولي في assets/site-config.js.';
        return;
      }
      const details = {
        city: String(data.get('city') || ''),
        service: String(data.get('service') || ''),
        form_id: form.id || 'quote-form'
      };
      track('form_submit', details);
      track('generate_lead', details);
      const message = [
        'طلب خدمة من موقع الريان',
        'الاسم: ' + (data.get('name') || ''),
        'الهاتف: ' + (data.get('phone') || ''),
        'الإمارة: ' + details.city,
        'الخدمة: ' + details.service,
        'التفاصيل: ' + (data.get('details') || 'غير محدد')
      ].join('\n');
      const url = 'https://wa.me/' + rawWa + '?text=' + encodeURIComponent(message);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) window.location.href = url;
      if (status) status.textContent = 'تم تجهيز الرسالة. راجع تفاصيلها في واتساب ثم أرسلها لإتمام الطلب.';
    });
  });
})();