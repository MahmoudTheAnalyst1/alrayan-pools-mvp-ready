/* Al Rayan Pools - shared site interactions */
(() => {
  'use strict';

  const track = (eventName, details = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...details });
  };

  document.addEventListener('DOMContentLoaded', () => {
    // Responsive navigation: works on the home page, Dubai pages, and 404 page.
    document.querySelectorAll('.nav-toggle').forEach((toggle) => {
      const header = toggle.closest('.header') || toggle.parentElement;
      const nav = (header && header.querySelector('.nav')) || document.querySelector('.nav');
      if (!nav) return;

      toggle.addEventListener('click', () => {
        const isOpen = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
      });

      nav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          nav.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
    });

    // Automatic copyright year.
    document.querySelectorAll('[data-year]').forEach((element) => {
      element.textContent = String(new Date().getFullYear());
    });

    // Track phone and WhatsApp clicks. A GTM container can consume these events.
    document.querySelectorAll('a[data-phone-link], a[href^="tel:"]').forEach((link) => {
      link.addEventListener('click', () => {
        track('phone_click', { link_url: link.href });
      });
    });

    document.querySelectorAll('a[data-wa-link], a[href*="wa.me"]').forEach((link) => {
      link.addEventListener('click', () => {
        track('whatsapp_click', { link_url: link.href });
      });
    });

    // The quote form exists on the home page only. Other pages safely skip this block.
    const form = document.querySelector('.quote-form');
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const formData = new FormData(form);
      const status = form.querySelector('.form-status');
      const rawNumber = 'YOUR_WHATSAPP_NUMBER';
      const whatsappNumber = rawNumber.replace(/[^0-9]/g, '');

      if (!whatsappNumber || rawNumber === 'YOUR_WHATSAPP_NUMBER') {
        if (status) {
          status.textContent = 'يرجى استبدال YOUR_WHATSAPP_NUMBER برقم واتساب الشركة بصيغة دولية قبل استقبال الطلبات.';
        }
        return;
      }

      const message = [
        `طلب عرض سعر - ${document.title}`,
        `الاسم: ${formData.get('name') || ''}`,
        `الهاتف: ${formData.get('phone') || ''}`,
        `الإمارة: ${formData.get('city') || ''}`,
        `الخدمة: ${formData.get('service') || ''}`,
        `التفاصيل: ${formData.get('details') || 'غير محدد'}`
      ].join('\n');

      track('generate_lead', {
        lead_source: 'website_form',
        city: formData.get('city') || '',
        service: formData.get('service') || ''
      });

      const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      if (status) status.textContent = 'تم تجهيز طلبك. أكمل إرسال الرسالة من نافذة واتساب.';
    });
  });
})();
