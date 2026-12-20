# Al Rayan Pools — UAE SEO & Google Ads Readiness
**Audit date:** 20 December 2026  
**Production baseline:** `content/premium-arabic-copy` at `f422164fe45e741d8bebe59d417be1db2c7848aa`  
**Working branch:** `seo/uae-search-coverage-ads-readiness-2026-12-20`

## Scope and guardrails

- Market: United Arab Emirates, all seven emirates.
- Languages: Arabic and English.
- Services: design; construction/building; maintenance; cleaning; renovation/repair; leak detection; pump/filter maintenance; water treatment/disinfection; equipment supply/installation.
- Verified phone: `056 802 0563`; WhatsApp: `https://wa.me/971568020563`.
- No invented branches, addresses, reviews, projects, certifications, guarantees, prices, timelines or stock.
- No paid keyword research, paid tools, Ads spend, GTM publication, Google account setting changes, production merge or deployment.

## 1. Production and deployment baseline

- The production branch resolves to commit `f422164fe45e741d8bebe59d417be1db2c7848aa`.
- PR #38 was merged into that commit.
- The production commit's GitHub Actions package/validation workflow and visual-review screenshot workflow both completed successfully.
- The live homepage was retrievable and rendered by the web inspection. The live sitemap and robots.txt were not independently retrievable through that browser fetch, so their content was verified from the production repository source instead.
- Current production sitemap: 108 unique URLs; 100 had `lastmod=2026-12-18`, 8 had `lastmod=2026-12-19` before this branch. The current branch updates lastmod to 2026-12-20 for the homepage, the English general services page, the privacy policy, and the 11 Dubai pages changed by PR #38.

## 2. Search Console baseline

Connected property: `sc-domain:alrayanpools.ae` (siteOwner). Reporting period: **2025-08-20 through 2026-12-17** (latest three days excluded for data lag).

### Country performance

| Searcher country | Clicks | Impressions | CTR | Average position |
|---|---:|---:|---:|---:|
| United Arab Emirates | 4 | 14 | 28.57% | 10.0 |
| Egypt | 0 | 4 | 0% | 4.0 |

Country describes where the searcher was located, not the country mentioned in the query. The visible query list includes terms mentioning Madinaty and the New Administrative Capital in Egypt; those are not UAE service-area keywords even if a searcher was in the UAE.

### Visible queries and landing pages

Only seven query rows were returned across the 16-month window, all with zero clicks:
- English: `pool refurbishment` — Dubai pool-renovation page, 1 impression, position 16.
- Arabic: `إنشاء حمام السباحة في مدينتي` — Dubai construction page, 1 impression, position 15.
- Arabic: `إنشاء حمام سباحة العاصمة الإدارية` — Dubai construction page, 1 impression, position 23.
- Arabic: `تغيير معدات حمام السباحة` — Dubai renovation page, 1 impression, position 8.
- Arabic: `شركة إنشاء حمامات سباحة مدينتي` — Dubai construction page, 2 impressions, position 23.
- Arabic: `صيانة حمامات السباحة مدينتي` — Sharjah maintenance page, 1 impression, position 2.
- Arabic: `مستلزمات حمامات السباحة تشطيب` — Dubai renovation page, 1 impression, position 12.

The query/page report is privacy-thresholded and does not expose every query behind the country/page totals. Do not infer that the seven rows explain all 14 UAE impressions or the four homepage clicks.

For the latest three months (2026-09-17 to 2026-12-17), the country and date dimensions each returned 18 impressions and 4 clicks; the date rows were 16 and 17 December (8 and 10 impressions respectively). The page dimension returned 25 impressions and 4 clicks across eight URLs: homepage (9 impressions / 4 clicks), Ajman building (1), Ajman design (1), Dubai construction (8), Dubai maintenance (1), Dubai renovation (3), Fujairah equipment installation (1), and Sharjah maintenance (1). The seven visible query/page rows remained the same as the 16-month list and all had zero clicks. Dimension-specific totals are not perfectly reconcilable, so do not add them together or infer a query for a page where GSC has not exposed one. Query reporting remains very sparse; it does not establish broad visibility for UAE pool-service searches.

### Index inspection of all 108 sitemap URLs

| Google status | URLs |
|---|---:|
| Submitted and indexed | 70 |
| Discovered — currently not indexed | 31 |
| URL is unknown to Google | 7 |
| Crawled — currently not indexed | 0 |
| **Total** | **108** |

For all indexed URLs returned with canonical data, Google-selected canonical matched the declared canonical; robots were allowed and page fetch was successful. For the 38 non-indexed URLs, Google returned no last-crawl time, no page-fetch verdict and no Google canonical. Therefore the verified reason is **not yet crawled / not yet known**, not a proven content, duplicate, canonical or robots defect. Do not mass-request indexing or alter canonical/robots on this evidence.

### Exact non-indexed URLs

**Discovered — currently not indexed (31):**
- `cities/sharjah/pool-design.html`
- `cities/ras-al-khaimah/pool-design.html`
- `cities/fujairah/pool-design.html`
- `cities/abu-dhabi/pool-building.html`
- `cities/sharjah/pool-building.html`
- `cities/ras-al-khaimah/pool-building.html`
- `cities/fujairah/pool-building.html`
- `cities/umm-al-quwain/pool-building.html`
- `cities/ras-al-khaimah/pool-cleaning.html`
- `cities/fujairah/pool-cleaning.html`
- `cities/umm-al-quwain/pool-cleaning.html`
- `cities/ajman/pool-repair.html`
- `cities/abu-dhabi/leak-detection.html`
- `cities/ras-al-khaimah/leak-detection.html`
- `cities/fujairah/leak-detection.html`
- `cities/abu-dhabi/filter-maintenance.html`
- `cities/ajman/filter-maintenance.html`
- `cities/ras-al-khaimah/filter-maintenance.html`
- `cities/fujairah/filter-maintenance.html`
- `cities/umm-al-quwain/filter-maintenance.html`
- `cities/sharjah/pump-maintenance.html`
- `cities/ras-al-khaimah/pump-maintenance.html`
- `cities/fujairah/pump-maintenance.html`
- `cities/dubai/water-disinfection.html`
- `cities/fujairah/equipment-supply.html`
- `cities/ras-al-khaimah/equipment-installation.html`
- `cities/abu-dhabi/pool-renovation.html`
- `cities/ras-al-khaimah/pool-renovation.html`
- `cities/fujairah/pool-renovation.html`
- `cities/umm-al-quwain/pool-renovation.html`
- `en/pool-services-uae.html`

**Unknown to Google (7):**
- `cities/abu-dhabi/pool-design.html`
- `cities/umm-al-quwain/pool-design.html`
- `cities/umm-al-quwain/leak-detection.html`
- `cities/sharjah/filter-maintenance.html`
- `cities/ajman/pump-maintenance.html`
- `cities/umm-al-quwain/pump-maintenance.html`
- `cities/umm-al-quwain/equipment-supply.html`

## 3. Site crawl and technical baseline

A fresh same-origin crawl completed **50/50 pages** and stopped at the account's page cap. It discovered 147 additional URLs it could not crawl in that run. The 50 fetched pages returned HTTP 200; the audit issue list contained only the crawl-page-limit warning. This is not a full 108-page crawl and does not prove every URL's live response.

Static/CI checks on the production build previously verified:
- 108 sitemap pages, unique titles and descriptions, one H1 each.
- Canonical URLs match sitemap URLs; public pages are index/follow.
- JSON-LD parses; visible FAQ content matches FAQ schema.
- Seven emirate hubs each link to all 13 existing Arabic service pages (91 hub-to-service links).
- No missing image alt attributes, no pages below 300 main-content words, and no broken local links in the source checks.
- No hreflang was added: exact reciprocal language equivalents do not exist for all Arabic emirate-specific pages and English UAE-wide pages.

### Verified content/UX gaps fixed on this branch

1. The English general services landing page had a repeated assessment-scope sentence. It is now a single coherent paragraph.
2. The English general page's metadata and service copy under-described design, equipment supply and installation. The page now explicitly describes design planning and supply/installation of pumps, filters and related equipment, with the scope confirmed after reviewing the pool system. No stock, guarantee or delivery promise was added.
3. The homepage menu label `مشاريع مميزة` / `المشاريع` pointed to a visual-reference section, not verified completed projects. It is now labelled `نماذج بصرية`, while existing disclaimers that the photos are illustrative remain.
4. Corrected 14 sitemap lastmod values to 2026-12-20: the 11 Dubai pages changed by PR #38, the homepage, the English general services page, and the privacy policy. Other URL dates are unchanged.
5. The privacy policy previously required analytics consent before GTM, while the revised code reserves GTM for marketing tags only. The policy now accurately describes independent GA4/analytics and GTM/marketing consent.
6. Added CI checks for English service coverage, repeated assessment copy, privacy-policy consent wording, and marketing-only GTM loading.

## 4. Search-intent map and existing landing pages

No paid keyword volume, KD or CPC data was available (OpenSEO balance: 0). These are intent clusters based on the actual service offering and observed Search Console queries, not volume estimates. For Arabic, use the matching city-specific page for the emirate in the query. The service slug is the same across the seven emirates.

| Service intent | Arabic query examples | English query examples | Arabic landing page | English landing page | Intent / priority |
|---|---|---|---|---|---|
| Pool maintenance | صيانة مسابح؛ شركة صيانة مسابح؛ صيانة حمامات السباحة | pool maintenance; swimming pool maintenance company | `/cities/{emirate}/pool-maintenance.html` | `/en/pool-maintenance-uae.html` | Transactional; high |
| Pool cleaning | تنظيف مسابح؛ تنظيف حمامات السباحة | pool cleaning; swimming pool cleaning service | `/cities/{emirate}/pool-cleaning.html` | `/en/pool-cleaning-uae.html` | Transactional; high |
| Pool construction | إنشاء مسابح؛ شركة إنشاء مسابح | swimming pool construction; pool contractor | `/cities/{emirate}/pool-construction.html` | `/en/pool-construction-uae.html` | Quote/project; high |
| Pool building | بناء مسابح؛ بناء حمامات السباحة | pool building; build a swimming pool | `/cities/{emirate}/pool-building.html` | `/en/pool-construction-uae.html` (shared English intent) | Quote/project; high |
| Pool design | تصميم مسابح؛ تصميم حمامات السباحة | pool design; swimming pool design | `/cities/{emirate}/pool-design.html` | `/en/pool-services-uae.html` (no dedicated English design page) | Research/comparison to quote; medium-high |
| Renovation | تجديد مسابح؛ ترميم حمامات السباحة | pool renovation; pool refurbishment | `/cities/{emirate}/pool-renovation.html` | `/en/pool-services-uae.html` (no dedicated English renovation page) | Quote/project; high |
| Repair | إصلاح مسابح؛ إصلاح حمامات السباحة | pool repair; swimming pool repair | `/cities/{emirate}/pool-repair.html` | `/en/pool-repair-uae.html` | Transactional; high |
| Leak detection | كشف تسربات المسابح؛ فحص تسرب المسبح | pool leak detection; swimming pool leak repair | `/cities/{emirate}/leak-detection.html` | `/en/pool-leak-detection-uae.html` | Urgent service; high |
| Pump maintenance | صيانة مضخات المسابح؛ إصلاح مضخة المسبح | pool pump maintenance; pool pump repair | `/cities/{emirate}/pump-maintenance.html` | `/en/pool-maintenance-uae.html` (shared equipment-care intent) | Transactional; medium |
| Filter maintenance | صيانة فلاتر المسابح؛ تنظيف فلتر المسبح | pool filter maintenance; swimming pool filter service | `/cities/{emirate}/filter-maintenance.html` | `/en/pool-maintenance-uae.html` | Transactional; medium |
| Water treatment | معالجة مياه المسابح؛ تعقيم مياه المسابح | pool water treatment; pool water disinfection | `/cities/{emirate}/water-disinfection.html` | `/en/pool-water-treatment-uae.html` | Service/informational; medium-high |
| Equipment supply | توريد معدات المسابح؛ معدات حمامات السباحة | pool equipment supply; swimming pool equipment supplier | `/cities/{emirate}/equipment-supply.html` | `/en/pool-services-uae.html` (no dedicated English page) | Commercial; medium |
| Equipment installation | تركيب معدات المسابح؛ تركيب مضخات وفلاتر المسابح | pool equipment installation; pool pump installation | `/cities/{emirate}/equipment-installation.html` | `/en/pool-services-uae.html` (no dedicated English page) | Quote/service; medium |

The Arabic location placeholder means one of: Dubai, Abu Dhabi, Sharjah, Ajman, Ras Al Khaimah, Fujairah or Umm Al Quwain. Do not target Egyptian city terms (e.g. Madinaty / New Administrative Capital) for this UAE business.

## 5. Competitor observations (qualitative, live web sample)

A small live search sample shows competitors commonly make the service scope and proof visible:
- Al Wasel presents separate maintenance, construction, renovation, leak inspection and equipment-care sections, with annual-care options and visible reviews/claims: https://alwaselpools.com/
- KABCO describes maintenance scope, AMC services, water balancing, equipment and filter work: https://www.kabcogroup.com/swimming-pool-maintenance/
- Compass lists pumps, filtration, water testing and disinfection equipment, with supply/installation details: https://www.compass-me.com/equipment/
- Aden Tech groups design/construction, renovation, maintenance/cleaning and pump/filtration systems: https://www.adencont.com/
- BAB ALFIZA publishes separate equipment/filtration information and location coverage: https://www.babalfiza.ae/services/pool-equipment-filtration

These are content examples, not verified ranking positions, market share or proof that their claims apply to Al Rayan. Al Rayan should only add verified reviews, projects, certificates or service commitments if the owner supplies evidence.

## 6. GA4, consent and lead measurement

GA4 property `569188149`, web stream `16525835382`, measurement ID `G-W6K9DE9Q6P`. The stream default URI is `https://alrayanpools.ae`. Enhanced measurement: scroll, outbound clicks, site search, video, file downloads and page changes enabled; form interactions disabled.

For 2026-09-17 through 2026-12-17:
- GA4 source/medium: 7 sessions from `chatgpt.com / ai-assistant`, 1 from `google / organic`.
- Country: Egypt 4 sessions, UAE 3, UK 1.
- Key events: zero rows / no recorded key events.
- Configured key events are `close_convert_lead`, `qualify_lead`, and `purchase`; these do not prove a current completed quote/lead workflow.
- Site config has direct GA4 configured and `gtmId` empty. No Google Ads account or GTM account was connected through the available account connector.
- The form prepares a WhatsApp message and opens WhatsApp; it does not prove the visitor sent the message or the company received it.

Event rules:
- `click_call`, `click_whatsapp`, `cta_click`, and `quote_whatsapp_handoff_attempt` are secondary interactions only.
- Never map a WhatsApp handoff or phone/WhatsApp click to `generate_lead`, Meta Lead or a Primary Ads conversion.
- Do not create a CRM, customer database or website backend just to support SEO or direct phone/WhatsApp inquiries; none is required for the current business workflow.
- A future primary `qualified_lead` signal is optional and must only represent an inquiry that the owner has independently confirmed as received and qualified. If lead-optimized Ads are later desired, confirmation can be handled manually and an offline conversion may be imported where practical; it does not require a CRM.
- Keep `click_call`, `click_whatsapp`, `cta_click` and WhatsApp handoff attempts as secondary interactions. The website cannot verify that a call connected, a WhatsApp message was sent, or a customer became qualified.

Consent implementation on this branch:
- GA4 direct tag loads only after analytics consent.
- GTM, Clarity and Meta Pixel load only after marketing consent.
- GTM must be reserved for marketing tags; do not add GA4/analytics tags to the GTM container while direct GA4 owns analytics.
- Consent withdrawal removes the relevant loader/updates consent; browser-executed scripts cannot be unloaded, so tags must honor Consent Mode and their own consent checks.

## 7. Proposed Google Ads launch structure (not configured)

SEO and direct phone/WhatsApp acquisition do not depend on a CRM or backend. If the owner later approves a click/traffic-focused Search campaign, its reported outcome must remain visits and interaction clicks—not qualified leads. A lead-optimized campaign should wait until there is a practical, verified way to confirm genuine inquiries; this can be a lightweight manual process and is not a requirement to build a CRM.

### Campaigns and geography
- Separate Arabic and English Search campaigns. Keep Display, Performance Max and broad-match expansion off in the initial controlled test.
- Target people physically present in the seven UAE emirates (presence setting), not people merely interested in the UAE from other countries.
- Arabic campaigns should use emirate-specific ad groups and the matching Arabic service page for the named emirate. Begin with maintenance, cleaning, construction, repair and leak detection; expand to the remaining services after query and lead-quality review.
- English campaign can initially use the existing UAE-wide English landing pages; split emirates only when location-level performance justifies it.
- Use phrase and exact match first. Add negatives for unrelated intents such as jobs/careers/salaries, swimming lessons/classes, pool tables/billiards, games/toys and unrelated aquarium/pond queries. Review search terms weekly before expanding.

### Ad group to landing-page mapping
- Maintenance / cleaning → local Arabic maintenance and cleaning pages; English maintenance and cleaning pages.
- Construction / building / design → local Arabic construction, building and design pages; English construction page and general English services page.
- Repair / renovation / leak detection → local Arabic repair, renovation and leak pages; English repair, leak and general services pages.
- Pumps / filters / equipment supply / installation → local Arabic pump, filter, equipment-supply and equipment-installation pages; English maintenance and general services pages until separate English pages are justified by measured demand.
- Water treatment / disinfection → local Arabic water-disinfection page; English water-treatment page.

### Measurement and launch gates
1. Connect the Google Ads account and confirm domain, billing and account access.
2. Keep phone/WhatsApp clicks and WhatsApp handoff attempts as secondary interaction events; never label them as confirmed leads.
3. Only if lead-optimized Ads are later requested, choose a simple owner-confirmed method for verifying genuine incoming inquiries. Manual confirmation is sufficient; no CRM or customer database is required.
4. If practical, test an optional offline qualified-inquiry import before using a primary lead conversion.
5. Confirm Consent Mode v2 and tag behavior in Tag Assistant; do not publish GTM until approved.
6. Verify the live Ads landing pages and AdsBot access; this audit did not run a Google Ads destination-policy review or AdsBot test.
7. Approve budgets, bids, locations, languages, final URLs, ads and negative keywords before any campaign is enabled.

## 8. Open issues and approval gates

- The 38 not-indexed URLs have not yet been crawled by Google; their reason cannot be determined beyond discovery/unknown status. Monitor after crawl; only edit content if a post-crawl issue is confirmed.
- The OpenSEO account had zero credits. No keyword volume, KD, CPC, rank tracker or paid competitor research was run.
- The existing OpenSEO project defaulted to US (2840). A separate UAE project was created with location 2784 and Arabic default language, and the same Search Console property and GA4 property were bound to it. No Google Analytics/Search Console account settings were changed.
- Google Ads and GTM account access remain unconnected.
- The website cannot verify whether a phone call connected, a WhatsApp message was actually sent/received, or an inquiry became a customer. This is a measurement limitation only—not a blocker to organic SEO or direct contact. No CRM or customer database is required.
- No GTM publish, Google account setting change, PR merge, production deploy or Ads spend was performed.
