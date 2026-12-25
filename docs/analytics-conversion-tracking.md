# Al Rayan Pools — Measurement and conversion contract

## Current implementation facts

- Production GA4 stream: `G-W6K9DE9Q6P`, stream ID `16525835382`, hostname observed in GA4: `alrayanpools.ae`.
- The website loads GA4 directly after analytics consent. Keep GA4 out of GTM unless the direct implementation is deliberately removed in a separately reviewed change.
- GTM is intended for marketing tags only and is currently blank in `assets/site-config.js`. Do not populate the supplied container reference until an authorized GTM account connection confirms the container, published version, workspace contents, and consent settings.
- The quote form has no server-side submission. It prepares a WhatsApp message and opens WhatsApp for the visitor to review and send.
- A WhatsApp handoff attempt is not proof that a message was sent, an inquiry was received, a lead was qualified, or a sale occurred.

## Event contract

| Event | Meaning | Google Ads treatment |
| --- | --- | --- |
| `click_call` | Visitor clicked a telephone link | Secondary observation only; not a confirmed call |
| `click_whatsapp` | Visitor clicked a WhatsApp link | Secondary observation only; not a confirmed inquiry |
| `quote_form_start` | Visitor focused the first form field | Analytics diagnostic only |
| `quote_form_validation_error` | Browser reported a form validation error | Analytics diagnostic only |
| `quote_request_submit_attempt` | A validated quote was submitted to the configured backend or prepared for WhatsApp | Diagnostic only; never a lead conversion |
| `quote_request_confirmed` | The HTTPS backend returned HTTP success, accepted=true, and a valid opaque request reference | Eligible as a primary lead event only after backend verification and owner-approved activation |
| `quote_whatsapp_handoff_attempt` | Valid form was used to prepare/open a WhatsApp handoff | Secondary observation only; never a lead conversion |
| `cta_click` | Visitor clicked a labelled CTA | Analytics diagnostic only |
| `service_inquiry` | Visitor selected/clicked a service inquiry control | Analytics diagnostic only |

The form events send only a fixed form identifier and fixed handoff metadata. Never attach name, phone, email, free-text details, WhatsApp message text, or other direct customer identifiers to GA4/GTM events or URL parameters.

## Confirmed lead lifecycle

Use a separately authorized CRM or restricted lead register to record:
1. Inquiry received — only after the business actually receives the call/message.
2. Contacted — staff successfully reached the person.
3. Qualified lead — staff confirmed service need, UAE emirate/area, and a genuine opportunity.
4. Customer — an actual paid/contracted customer, based on the business's records.

Only a business-confirmed lifecycle transition may create an offline conversion. Keep click/handoff events secondary. Do not create a browser-side `generate_lead` event for WhatsApp handoffs.

## Google Ads / Data Manager readiness

- The Windsor.ai connector exposes the Google Ads account `979-109-5854` (Al Rayan Pools) and GA4 property `569188149`. Google Tag Manager connector tools are exposed, but the container/workspace inventory cannot be resolved from the available tool surface because it does not expose a container/account listing operation.
- The connected Google Ads account currently reports currency `THB` and time zone `Asia/Bangkok`. This conflicts with the Egypt-based billing/account setup previously seen in the Google Ads UI. Treat this as a critical account-identity/billing configuration discrepancy; do not change currency or time zone. Confirm in the Google Ads UI before any spend.
- One campaign exists: `Campaign #1` (Performance Max), status `ENABLED`, primary status `LIMITED`, serving status `SERVING`, bidding `MAXIMIZE_CONVERSIONS`, and daily average budget `1,430.22 THB`. The latest read confirms United Arab Emirates targeting with positive and negative matching both `PRESENCE`; no language criterion rows were returned. Campaign start date is 2026-12-25, so the 30-day zero-activity report largely predates its configured start.
- The account-level conversion goal `PHONE_CALL_LEAD` / `CALL_FROM_ADS` is biddable. The account reports auto-tagging enabled, conversion tracking managed by self, customer data terms accepted, and Enhanced Conversions for Leads enabled. These account flags do not prove that a valid CRM lead source, website tag, Data Manager connection, or end-to-end conversion delivery is implemented.
- The connector returned no conversion-action rows or search-term rows in the inspected 30-day window. This is not proof that no actions exist; the connector returns no rows for zero-activity resources. No conversion action, tag, campaign setting, or API upload was changed.
- For new offline conversion and Enhanced Conversions for Leads implementations, use Google's Data Manager API rather than starting a new legacy Google Ads API `UploadClickConversions` integration. Google announced that new adopters are blocked from the legacy upload route from 15 June 2026.
- Enhanced Conversions for Leads is not appropriate until Al Rayan has an authorized CRM/lead store, a real received-lead and qualification signal, a documented lawful basis and notice, suitable consent where required, secure access controls, retention/deletion rules, and a supported Data Manager API connection.
- If enabled later, send normalized/hashed first-party identifiers only for actual leads and confirmed lifecycle events, with the required consent and click/session identifiers. Hashing does not remove the need for a lawful basis or appropriate consent.
- Never send customer identifiers, raw phone/email, free-text notes, or WhatsApp message contents into GA4 event parameters.

## Required account-side steps before completion

1. Resolve the numeric GTM account/container IDs for the stated container `GTM-KVQP9MQ7` in Tag Manager and make the connected GTM account expose the container/workspace listing. Then inspect tags/triggers/variables and the live version before editing.
2. Authorize read access to the correct Google Ads account and confirm its customer ID, conversion customer, linked GA4 property, and current conversion actions/goals.
3. Confirm the business-approved lead stages, data controller/owner, privacy notice wording, consent requirements, data retention, and who may access the lead register.
4. Select/authorize the CRM or secure lead register. Do not create a new database or send personal data to an unapproved service.
5. Configure tags and conversion actions only after the above checks; keep phone-click and WhatsApp-handoff actions secondary. Publish GTM and activate campaigns only with explicit owner approval.

## Validation checklist

- Verify analytics consent denied by default; no GA4 event requests before analytics consent.
- Verify marketing tags do not load before marketing consent.
- Verify revoking consent blocks subsequent measurement.
- Verify one event per user action and no duplicate GA4 configuration.
- Verify form events contain no customer-entered values.
- Verify WhatsApp handoff does not create a lead conversion.
- Verify only confirmed offline lifecycle events reach Google Ads after the Data Manager connection is approved.


## Google Ads campaign readiness findings

### Existing campaign — read-only account inspection

- Account: Al Rayan Pools, customer ID `979-109-5854`.
- Account currency: `THB`; account time zone: `Asia/Bangkok`. These were returned consistently by both `account_currency_code/account_time_zone` and `currency_code/time_zone`.
- Campaign: `Campaign #1`, ID `24674754913`, type `PERFORMANCE_MAX`, status `ENABLED`, primary status `LIMITED` (reasons returned: `BIDDING_STRATEGY_LEARNING`, `UNKNOWN`).
- Daily budget: `1,430.22` in the account currency (THB according to the account data), not EGP.
- Last 30 days: 0 impressions, 0 clicks, 0 cost, 0 conversions.
- Location: United Arab Emirates. The latest read independently confirms positive and negative location matching both `PRESENCE`; no further geo change is required based on that read.
- Language: no campaign language criterion rows were returned in the latest read. Verify the Languages panel in Google Ads UI; do not claim English + Arabic is currently configured.
- Primary biddable campaign goal: `PHONE_CALL_LEAD`. Account goal origin: `CALL_FROM_ADS`.
- Auto-tagging is enabled.
- Call reporting and call conversion reporting are both enabled at account level.
- The account reports Enhanced Conversions for Leads enabled and customer data terms accepted. This does not establish that a valid CRM or lead event source exists.

### Critical account and call-tracking constraints

Google states that a serving account's currency and time zone are permanent settings; changing either requires a new account, with campaign migration if appropriate. Do not try to change them in place. Resolve the account identity and payment profile discrepancy first: https://support.google.com/google-ads/answer/9842104

Google's current published list of countries supporting Google forwarding numbers does not include the United Arab Emirates. Therefore, do not assume the account's enabled call-reporting flags provide verified Google call conversions for UAE phone numbers. Confirm the feature's availability in the actual account UI before treating `CALL_FROM_ADS` as a genuine conversion. The official country list is at https://support.google.com/google-ads/answer/2454052

### Search campaign structure — prepared, not created

Do not expand the existing Performance Max campaign or create a new campaign until the account currency/time-zone issue and conversion goal are resolved. The recommended search architecture is one Search campaign with tightly themed ad groups, exact and phrase match only at launch, and Arabic/English ad assets separated by language. Do not enable broad match initially.

| Ad group | Arabic / English intent | Recommended landing page |
| --- | --- | --- |
| Pool maintenance | صيانة مسابح، شركة صيانة مسابح / pool maintenance UAE, pool maintenance company | English: `/en/pool-maintenance-uae.html`; Arabic: matching emirate service page `/cities/{emirate}/pool-maintenance.html` |
| Pool cleaning | تنظيف مسابح / pool cleaning UAE, swimming pool cleaning | English: `/en/pool-cleaning-uae.html`; Arabic: `/cities/{emirate}/pool-cleaning.html` |
| Pool repair & leaks | إصلاح المسابح، كشف تسربات المسابح / pool repair UAE, pool leak detection UAE | English: `/en/pool-repair-uae.html` and `/en/pool-leak-detection-uae.html`; Arabic: `/cities/{emirate}/pool-repair.html` and `/cities/{emirate}/leak-detection.html` |
| Construction & design | إنشاء مسابح، بناء مسابح، تصميم مسابح / pool construction UAE, pool design UAE | English: `/en/pool-construction-uae.html`; Arabic: `/cities/{emirate}/pool-construction.html` and `/cities/{emirate}/pool-design.html` |
| Water treatment | معالجة مياه المسابح، تعقيم مياه المسابح / pool water treatment UAE, pool water disinfection | English: `/en/pool-water-treatment-uae.html`; Arabic: `/cities/{emirate}/water-disinfection.html` |
| Pumps, filters & equipment | صيانة مضخات المسابح، صيانة فلاتر المسابح / pool pump repair, pool filter maintenance | Arabic: `/cities/{emirate}/pump-maintenance.html` and `/cities/{emirate}/filter-maintenance.html`; use a service-specific English page only if verified in the sitemap |

The `{emirate}` path must be replaced with the actual target emirate slug (Dubai, Abu Dhabi, Sharjah, Ajman, Ras Al Khaimah, Fujairah, Umm Al Quwain). Do not point Arabic UAE-wide traffic to a Dubai-only page unless the campaign/ad group is restricted to Dubai. If one nationwide Arabic campaign is preferred, create and QA UAE-wide Arabic service landing pages before launch.

### Initial high-intent keyword seeds

Use exact and phrase match variants only; validate search volume and CPC in Keyword Planner before setting bids. These are seed terms, not claimed search-volume winners.

- Maintenance: `[pool maintenance UAE]`, `"pool maintenance company UAE"`, `"swimming pool maintenance Dubai"`, `[صيانة مسابح الإمارات]`, `"شركة صيانة مسابح"`, `"صيانة مسابح دبي"`.
- Cleaning: `[pool cleaning UAE]`, `"swimming pool cleaning Dubai"`, `[تنظيف مسابح الإمارات]`, `"شركة تنظيف مسابح"`.
- Repair and leaks: `[pool repair UAE]`, `"pool leak detection UAE"`, `[إصلاح المسابح الإمارات]`, `"كشف تسربات المسابح"`.
- Construction and design: `[pool construction UAE]`, `"swimming pool contractor UAE"`, `[إنشاء مسابح الإمارات]`, `"تصميم مسابح"`, `"بناء مسابح"`.
- Water treatment: `[pool water treatment UAE]`, `"pool water disinfection"`, `[معالجة مياه المسابح]`, `"تعقيم مياه المسابح"`.
- Pumps and filters: `"pool pump repair UAE"`, `"pool filter maintenance UAE"`, `"صيانة مضخات المسابح"`, `"صيانة فلاتر المسابح"`.

### Initial negative keyword seeds

Apply as phrase/exact negatives after review of the real search terms report; do not block legitimate service or equipment intent.

- Jobs and employment: `jobs`, `careers`, `salary`, `vacancies`, `وظائف`, `توظيف`, `راتب`, `شواغر`.
- Education and DIY: `course`, `training`, `lessons`, `tutorial`, `how to`, `DIY`, `دورة`, `كورس`, `تدريب`, `تعليم`, `طريقة صنع`.
- Non-commercial browsing: `free`, `download`, `PDF`, `manual`, `wallpaper`, `صور للتلوين`, `تحميل`, `مجاني`.
- Unrelated swimming activities: `swimming lessons`, `swimming classes`, `pool party`, `public pool tickets`, `دروس سباحة`, `تعليم السباحة`, `تذاكر مسبح`.

Do not add broad negatives such as `equipment`, `pumps`, `filters`, `cheap`, or `used` without reviewing actual search intent; equipment supply and installation are real business services.

### Draft responsive search ad copy

Arabic headlines:
- صيانة مسابح في الإمارات
- تنظيف مسابح في الإمارات
- إصلاح وتجديد المسابح
- كشف تسربات المسابح
- تصميم وإنشاء المسابح
- معالجة وتعقيم المياه
- صيانة المضخات والفلاتر
- اطلب تقييماً فنياً

Arabic descriptions:
- خدمات صيانة وتنظيف وإصلاح المسابح في الإمارات. أرسل تفاصيل مسبحك لطلب تقييم فني.
- نراجع حالة المسبح والمضخة والفلتر وجودة المياه، ونوضح نطاق العمل قبل التنفيذ.

English headlines:
- Pool Maintenance UAE
- Pool Cleaning & Repair
- Pool Leak Detection
- Pool Construction & Design
- Pool Water Treatment
- Pumps & Filter Maintenance
- Request a Pool Assessment

English descriptions:
- Pool maintenance, cleaning, repair and water treatment across the UAE. Request an assessment.
- Share your emirate, pool details and service needs. Scope is reviewed before work is confirmed.

All copy is intentionally limited to verified services and does not promise prices, guarantees, response times, certifications, or project history.

### Bidding and measurement guardrail

Do not use Maximize Conversions as the launch strategy until at least one primary conversion is verified as a genuine business outcome. Website phone clicks and WhatsApp handoff attempts remain secondary observations. A Google Ads call conversion can be used only if actual UAE call measurement is available and tested; otherwise use a manual/CRM-confirmed offline lifecycle with Data Manager API. For a brand-new offline conversion or Enhanced Conversions for Leads integration, use Data Manager API: https://developers.google.com/data-manager/api/devguides/events/google-ads/offline


## 25 December 2026 — final QA and account re-check

### Verified GitHub validation

- PR #40 remains open and in Draft state; its base is `content/premium-arabic-copy`.
- Workflow run `51787128632` completed successfully. The production-validation workflow also completed successfully for the tested PR commit.
- Site QA passed the JSON-LD checks, Arabic/English landing and quote journeys, full sitemap Axe audit (108 pages, zero violations), internal-link crawl (zero broken responses), consent checks, quote-handoff regression, responsive image verification at mobile/tablet/desktop widths, mobile homepage Lighthouse, desktop homepage Lighthouse, mobile service-page Lighthouse, and evidence uploads.
- This verifies the tested PR commit, not a production deployment. No merge or deploy occurred.

### Fresh Google Ads account re-check

- The connected account still resolves to Al Rayan Pools. Its API-reported currency is `THB` and time zone is `Asia/Bangkok`.
- Auto-tagging is enabled; call reporting and call-conversion reporting are enabled; conversion tracking is managed by this account; customer data terms are accepted; Enhanced Conversions for Leads is opted in.
- The account-level and campaign-level biddable conversion goal remains `PHONE_CALL_LEAD / CALL_FROM_ADS`.
- The only returned positive location criterion is United Arab Emirates (`AE`); no separate country exclusion criterion was returned. The campaign's positive location matching remains `PRESENCE_OR_INTEREST`, and its negative matching remains `PRESENCE`.
- The language criterion returned is English only (`languageConstants/1000`); Arabic targeting is not present in the returned criteria.
- The campaign remains enabled with primary status `LIMITED`. Its returned primary-status reasons are `BIDDING_STRATEGY_LEARNING` and `UNKNOWN`; bidding-system status is `LEARNING_NEW`. Google documents that Learning is temporary after certain configuration changes, and that Limited can result from inventory, bid limits, budget constraints, or the bidding strategy itself. The connector does not expose enough detail to identify which underlying Limited factor applies here; do not claim the precise root cause without inspecting the in-account status explanation.
- The last 30 days still show zero impressions, clicks, cost, and conversions. The connector returned no search-term rows. This means there is no serving/search-term evidence from which to infer wasted search traffic or keyword-level performance.
- The account's campaign-level goal is a phone call from an ad, but Google's published Google forwarding number country list does not include the UAE. Therefore, the enabled call-reporting flags do not establish that this goal can record actual UAE calls. Do not use it as a primary optimization signal until actual UAE call measurement is demonstrated.
- Resource-level ad group, ad, asset-group and conversion-action detail was not returned by the zero-activity connector reads. This is an evidence limitation, not proof that those resources do not exist. Inspect them in the Google Ads UI before asserting asset completeness or policy approval.

### Practical campaign decision

- Keep the existing Performance Max campaign untouched pending owner approval. Its current call goal is not validated for UAE measurement, and there is no verified CRM/offline lead event source. This makes conversion-led automated bidding a poor basis for a controlled lead-generation launch today.
- The prepared Search campaign remains the preferred first controlled test because it can separate high-intent pool-service searches, language-specific ad copy and landing pages, and location controls. Start with a narrow set of the highest-intent services rather than activating all eight service categories at once if the approved test budget is limited.
- The Search campaign's proposed location setting is UAE presence-only. UAE country targeting includes the seven emirates; separate emirate targets are only needed if the owner wants different budgets, ads, or landing pages by emirate. Add Arabic and English language targeting together only when both language ad/keyword sets are ready; otherwise split language campaigns to avoid mismatched creative.
- Keyword phrases in this document are research seeds only. The connected Google Ads read surface did not provide Keyword Planner search volumes, forecasts or CPC estimates, and the existing campaign has no search-term history. Do not present these seeds as measured demand or set bids from them. Use Keyword Planner for volumes/forecasting before the owner approves launch.
- No campaign setting, budget, bidding strategy, keyword, negative keyword, ad, conversion action, GTM tag, or account billing setting was changed during this re-check.


### UAE search-language research — commercial terminology (25 December 2026)

A current UAE SERP review found service providers repeatedly using the following terms in their service titles and service descriptions. This is qualitative evidence of local market vocabulary, not Google Keyword Planner volume, CPC, or demand forecasting.

- English maintenance/cleaning: `swimming pool maintenance`, `pool maintenance company`, `pool cleaning`, `villa pool maintenance`, `pool water balancing`, `pool chemical balancing`, `pool filter cleaning`.
- English repair/equipment: `pool pump repair`, `pool filter maintenance`, `pool leak detection`, `pool leak repair`, `pool renovation`, `pool equipment maintenance`.
- English construction/treatment: `swimming pool construction`, `pool contractor`, `pool design`, `pool water treatment`, `pool water disinfection`, `green pool cleaning` / `green pool recovery`.
- Arabic maintenance/cleaning: `صيانة مسابح`, `شركة صيانة مسابح`, `صيانة مسابح الفلل`, `تنظيف مسابح`, `تنظيف مسابح الفلل`, `موازنة مياه المسبح`.
- Arabic repair/equipment: `إصلاح مضخة المسبح`, `صيانة مضخات المسابح`, `صيانة فلاتر المسابح`, `كشف تسرب المسبح`, `إصلاح تسربات المسابح`, `تجديد المسابح`.
- Arabic construction/treatment: `إنشاء مسابح`, `بناء مسابح`, `مقاول مسابح`, `تصميم مسابح`, `معالجة مياه المسابح`, `تعقيم مياه المسابح`, `تنظيف المسابح الخضراء`.

Searches should be segmented by actual service and language, then by emirate only where the destination page and budget support it. Do not use competitor claims about price, guarantees, licenses, years, emergency response, or service availability in Al Rayan copy. Avoid adding contract/AMC, 24-hour/emergency, or same-day promises unless the business confirms those offerings. Add these phrases as exact/phrase candidates only after reviewing Keyword Planner and the actual search terms report.

Qualitative market references:
- https://maintained.ae/ar/services/متخصصو-المسابح/ — Arabic maintenance, pump, leak and villa-pool language.
- https://www.inaya.ae/swimming-pool-maintenance/ — English UAE pool maintenance language.
- https://www.pesco.ae/swimming-pool-cleaning/ — cleaning, maintenance and equipment vocabulary.
- https://www.babalfiza.ae/services/swimming-pool-maintenance/ — cleaning, water testing, pump/filter and commercial/residential wording.


### Fresh GA4 event verification — last 30 days

- GA4 property `569188149` returned 12 event names, all on hostname `alrayanpools.ae`: `page_view` (43), `session_start` (24), `first_visit` (14), `user_engagement` (11), `click` (10), `scroll` (10), `cta_click` (9), `click_call` (8), `whatsapp_click` (6), `click_whatsapp` (4), `phone_click` (2), and `quote_whatsapp_handoff_attempt` (1).
- A date-broken-down read shows legacy names `phone_click` and `whatsapp_click` only on 16–17 December; they were not returned from 18–25 December. The current event names `click_call` and `click_whatsapp` continue after that transition. Do not infer ongoing duplicate listeners from the 30-day aggregate alone.
- The generic GA4 `click` event is also present and may include outbound-link measurement; it is not itself a confirmed call or WhatsApp inquiry.
- A separate event-level key-event read returned zero GA4 key events for every event name in the inspected 30-day window. The WhatsApp handoff event remains an observation, not a key event or a confirmed inquiry.
- `quote_form_start` and `quote_form_validation_error` were not returned in this window; this means no such event was recorded in the queried range, not that the code path is broken. Validate those only with a controlled consented test.


### Search ad assets prepared — sitelinks, callouts and structured snippets

#### English sitelinks

| Sitelink | Final URL | Description line 1 | Description line 2 |
| --- | --- | --- | --- |
| Pool Maintenance | `/en/pool-maintenance-uae.html` | Pool maintenance services | Request a pool assessment |
| Pool Cleaning | `/en/pool-cleaning-uae.html` | Pool cleaning across the UAE | Share your service needs |
| Pool Repair | `/en/pool-repair-uae.html` | Pool repair and renovation | Discuss the work required |
| Leak Detection | `/en/pool-leak-detection-uae.html` | Pool leak detection services | Discuss unexplained water loss |
| Pool Construction | `/en/pool-construction-uae.html` | Pool design and construction | Discuss your pool project |
| Water Treatment | `/en/pool-water-treatment-uae.html` | Pool water treatment | Water disinfection services |

These paths are relative to `https://alrayanpools.ae`. Confirm each final URL returns HTTP 200 before attaching the asset. Arabic sitelinks should use the matching emirate-specific Arabic service URL; do not link UAE-wide Arabic ads to Dubai-only pages.

#### English callouts

- Serving all 7 UAE Emirates
- Pool Maintenance
- Pool Cleaning & Repair
- Leak Detection
- Pool Water Treatment
- Pump & Filter Services
- Equipment Supply & Installation
- Pool Design & Construction

#### Arabic callouts

- خدمة في الإمارات السبع
- صيانة وتنظيف المسابح
- إصلاح وتجديد المسابح
- كشف تسربات المسابح
- معالجة مياه المسابح
- المضخات والفلاتر
- توريد وتركيب المعدات
- تصميم وإنشاء المسابح

#### Structured snippets

- Header: Services
- Values: Pool maintenance; Pool cleaning; Pool repair; Leak detection; Pool construction; Pool design; Water treatment; Pumps and filters; Equipment supply and installation.

Arabic equivalent:
- Header: الخدمات
- Values: صيانة المسابح؛ تنظيف المسابح؛ إصلاح المسابح؛ كشف التسربات؛ إنشاء المسابح؛ تصميم المسابح؛ معالجة المياه؛ المضخات والفلاتر؛ توريد وتركيب المعدات.

#### Expanded English RSA draft — general pool services

Headlines:
- Pool Maintenance UAE
- Pool Cleaning & Repair
- Villa Pool Maintenance
- Pool Water Treatment
- Pool Pump & Filter Care
- Pool Leak Detection
- Pool Service Across UAE
- Request a Pool Assessment
- Keep Your Pool Water Clear
- Pool Cleaning for Villas
- Pool Maintenance & Repair
- Swimming Pool Services UAE
- Pool Equipment Installation
- Pool Renovation & Repairs
- Al Rayan Pools UAE

Descriptions:
- Pool maintenance, cleaning and repair across all seven UAE emirates. Request an assessment.
- From water treatment to pumps, filters and leak detection. Tell us what your pool needs.
- Share your emirate and service requirements. Our team will review the scope with you.
- Pool design, construction, renovation and equipment installation across the UAE.

#### Expanded Arabic RSA draft — general pool services

Headlines:
- صيانة مسابح في الإمارات
- تنظيف المسابح
- إصلاح وتجديد المسابح
- كشف تسربات المسابح
- إنشاء وتصميم المسابح
- معالجة وتعقيم المياه
- صيانة المضخات والفلاتر
- خدمات مسابح للفلل
- توريد وتركيب المعدات
- اطلب تقييمًا للمسبح
- صيانة وتنظيف المسابح
- خدمات المسابح في 7 إمارات

Descriptions:
- خدمات صيانة وتنظيف وإصلاح المسابح في الإمارات السبع. تواصل معنا لطلب تقييم للمسبح.
- من معالجة المياه إلى صيانة المضخات والفلاتر وكشف التسربات، شاركنا احتياجك.
- نصمم وننشئ ونجدد المسابح ونورد ونركب المعدات وفق نطاق العمل المتفق عليه.
- أرسل الإمارة ونوع الخدمة وتفاصيل المسبح ليتولى فريقنا مراجعة طلبك.

All copy is limited to verified services and UAE coverage. No prices, discounts, response-time promises, guarantees, certifications, testimonials or unverified business claims are used. Before creating ads, validate platform character limits and preview each asset in Arabic and English.


## Lead tracking implementation status — 25 December 2026

- The website still has no authorized server-side lead endpoint or CRM integration. The quote form currently prepares a WhatsApp message; it does not store or deliver the form payload to Al Rayan's server.
- Added `quote_request_submit_attempt` as a separate, privacy-safe diagnostic event immediately before the WhatsApp handoff. It records only the fixed form ID and fixed handoff status.
- `quote_whatsapp_handoff_attempt` remains a separate event and is never treated as a confirmed lead. No browser-side `quote_request_confirmed` event is emitted. Do not configure a Google Ads primary conversion from either attempt event.
- Added client-side telephone validation (7–15 digits after removing formatting) with Arabic/English custom validation text. Server-side validation remains unavailable until an approved endpoint exists.
- Removed destination URLs from telephone, WhatsApp and CTA analytics payloads. This prevents query-string or message data from being forwarded as event parameters. Only fixed link types and authored CTA labels remain.
- The current last-30-day GA4 read (hostname `alrayanpools.ae`) returned: `page_view` 43; `click_call` 8; `click_whatsapp` 4; `quote_whatsapp_handoff_attempt` 1; legacy `phone_click` 2; legacy `whatsapp_click` 6; and zero key-event counts for every returned event. These are event counts, not unique people or confirmed leads.
- The current GA4 connector read does not establish the exact dates of the legacy events; use a date-broken-down GA4 report before removing or renaming them in the property.
- The latest live read independently confirms UAE positive location matching `PRESENCE`. No language criteria were returned, so the previously approved English + Arabic language targeting was re-applied; the API action returned success, but independent connector read-back still returned no rows. Verify in Google Ads UI.

## Backend contract required to enable confirmed leads

Do not enable `quote_request_confirmed` until the owner authorizes an HTTPS endpoint or CRM and its operator. The receiving service must:

1. Accept the quote payload over HTTPS and validate all required fields server-side; validate the phone number and UAE service area according to the business's approved rules.
2. Enforce rate limiting, spam protection, access controls, retention/deletion rules, and server-side idempotency. A client-side lock alone is not duplicate protection.
3. Persist the request and return a successful HTTP response only after durable acceptance, with a non-identifying opaque `request_id`.
4. Return an explicit machine-readable acceptance response (for example `{ accepted: true, request_id: "opaque-id" }`). The browser must not infer acceptance from a redirect, WhatsApp opening, or HTTP 200 without the expected response contract.
5. Keep customer data out of GA4, GTM, URLs, logs exposed to third parties, and advertising parameters. Any offline Ads upload requires a separately approved lawful basis, notice, consent assessment, and secure CRM lifecycle process.

Until that dependency exists, the safe live state is WhatsApp handoff only, with attempt events secondary and no confirmed-lead conversion.

- A valid WhatsApp handoff now leaves the submit control disabled for the remainder of the page view, preventing a second accidental submit from the same form view. This is a client-side duplicate guard only; true cross-session idempotency requires the receiving backend.
- Date-broken-down GA4 data confirms legacy `whatsapp_click` (4 events) and `phone_click` (2 events) occurred only on 16–17 December 2026; neither appeared 18–25 December. Current standardized `click_whatsapp` and `click_call` events continued later. No event returned a non-zero key-event count.

- Added an optional backend adapter controlled by `leadSubmissionEndpoint`, blank by default. It sends form details only to an owner-configured HTTPS or same-origin endpoint, uses an idempotency key, and emits `quote_request_confirmed` only when the server returns HTTP success, `accepted: true`, and an opaque 8–80 character request reference. Failed or malformed responses show an Arabic/English failure state and never emit a confirmed event. This adapter is dormant until the approved endpoint is configured and the server implements the documented contract.


## Live Performance Max asset-link review — 25 December 2026

- Campaign-level asset inspection returned six enabled sitelinks and one enabled call asset. The account-level asset list returned the same UAE call asset only.
- The six sitelink labels are Arabic, but five final URLs point to English `/en/` service pages. The remaining Arabic construction sitelink points to the Abu Dhabi-only construction page. This is a verified language/geo landing-page mismatch for a campaign targeting both Arabic and English across the UAE.
- The call asset uses the approved business phone `056 802 0563` with country code `AE`. This confirms the asset is present, not that call duration or genuine-call conversion measurement works in the UAE.
- The repository contains Arabic service pages for each of the seven emirates for cleaning, construction, maintenance, leak detection, repair, pump maintenance, water disinfection and equipment supply. Any replacement sitelinks must map to the relevant emirate/service page; do not send all UAE traffic to the Abu Dhabi page or send Arabic-labeled assets to English pages.
- The connector did not return asset-group IDs or asset-group creative contents (headlines, descriptions, images, videos), so their completeness, language consistency and policy status remain unverified. No live asset link was edited.

### Prepared Arabic sitelink destination map

Use the matching emirate slug in `/cities/{emirate}/` only when the campaign's geography/asset grouping is aligned to that emirate:
- Pool cleaning: `pool-cleaning.html`
- Pool construction/design: `pool-construction.html`
- Pool maintenance: `pool-maintenance.html`
- Leak detection: `leak-detection.html`
- Pool repair: `pool-repair.html`
- Pump maintenance: `pump-maintenance.html`
- Water disinfection: `water-disinfection.html`
- Equipment supply: `equipment-supply.html`

Keep English assets mapped to the English UAE service pages. Changes to live assets require separate approval because they can trigger ad review and affect serving.


## English quote journey — 25 December 2026

- Added `en/request-assessment.html` as a noindex utility page with an English LTR quote form matching the Arabic form fields (name, phone, emirate, optional area, service, details), required-field validation, and the shared privacy-safe tracking/backend adapter.
- Updated all seven English UAE service/landing pages to route assessment CTAs to the English form rather than redirecting visitors to the Arabic homepage contact form.
- The WhatsApp handoff message and success/fallback feedback now follow the page language. The English path remains WhatsApp-only until the same owner-approved backend endpoint is configured.
- Kept the English assessment utility page out of the XML sitemap because it is a conversion form, not a search landing page. No live deployment occurred.


## GA4 key-event and Google Ads conversion activation — pending external setup

1. Do not mark any click or WhatsApp handoff event as a key event. Keep `click_call`, `click_whatsapp`, `quote_request_submit_attempt`, `quote_whatsapp_handoff_attempt`, `quote_form_start` and `quote_form_validation_error` as observation/diagnostic events only.
2. After an owner-approved backend is live and an actual accepted request has been verified end to end, open GA4 Admin → Data display → Events and mark `quote_request_confirmed` as a key event. Confirm that the event payload contains only fixed non-identifying metadata such as `form_id` and `submission_status`; do not send the opaque server request reference to GA4.
3. For Google Ads, use the verified business-confirmed backend/CRM lifecycle as the conversion source. For offline CRM outcomes, complete the approved Data Manager API integration with the required click/session identifiers, consent, privacy notice and secure access controls. Do not import the WhatsApp handoff or submit-attempt event as a primary conversion.
4. The current campaign still uses the account-backed `PHONE_CALL_LEAD / CALL_FROM_ADS` primary goal. If actual UAE call measurement is not verified, the account owner must review Goals → Conversions in Google Ads and approve moving that call goal to secondary/not used for bidding before enabling a verified quote-request conversion as primary. No conversion goal or action was changed in this PR.

These account-side steps remain pending because there is no authorized lead backend/CRM and no verified received-lead event in production.

- Added a Playwright regression for the English quote journey: LTR declaration, invalid-phone rejection, English WhatsApp message content, duplicate handoff prevention, privacy-safe analytics payloads, and zero confirmed-lead events on the WhatsApp-only path. The test stubs `window.open`; it does not send a real WhatsApp message.

- The dormant backend adapter now includes consent-aware click attribution: `gclid`, `gbraid` and `wbraid` are captured in session storage only after marketing consent, cleared when marketing consent is denied/withdrawn, and sent only to the owner-configured backend payload (never to GA4 event parameters). Stored identifiers expire after 90 days. The adapter remains inactive while `leadSubmissionEndpoint` is blank.

- When analytics consent is granted but marketing consent is denied/withdrawn, the site removes `gclid`, `gbraid` and `wbraid` from the address bar before GA4 is configured, preventing those advertising identifiers from being included in the automatic GA4 page URL. If consent has not yet been chosen, no analytics or marketing tag loads; the URL remains available for a later explicit marketing choice on that page.


---

## Final execution re-check — 25 December 2026 (supersedes earlier preliminary readbacks)

### Live Google Ads read-back

- Account 979-109-5854 reports currency THB and time zone Asia/Bangkok.
- Campaign 24674754913, Campaign #1: ENABLED, primary status LIMITED, serving status SERVING, bidding MAXIMIZE_CONVERSIONS.
- Primary-status reasons are BIDDING_STRATEGY_LEARNING and UNKNOWN. The connector does not explain UNKNOWN. The 30-day read still returns zero impressions, clicks, spend and conversions. Check Billing and Policy Manager and the campaign's in-product status explanation; do not guess the cause of zero delivery.
- Daily average budget is 1,430.22 THB; budget resource ENABLED. No budget edit was made.
- Positive and negative geographic matching both read PRESENCE. The positive country criterion is United Arab Emirates (geo target constant 2784). UAE presence targeting is independently confirmed.
- No language criterion rows were returned. Do not claim English + Arabic is currently set. Verify the Languages panel in Google Ads UI; absence of criteria may mean all languages.
- The ad-schedule read returned no usable day/time values. Schedule is unverified; confirm in UI.
- Account conversion goal remains biddable: PHONE_CALL_LEAD / CALL_FROM_ADS. No conversion-action rows were returned, so action-level status, attribution window, counting method and primary/secondary status remain unverified.
- Six enabled campaign sitelinks are Arabic-labeled. Five point to English pages; one points to an Abu Dhabi-only Arabic construction page. The enabled call asset uses 056 802 0563 (AE).
- Account-level asset listing returned only the call asset. Asset-group IDs and creative contents were not returned; headlines, long headlines, descriptions, images, videos, business name/logo linkage, asset strength and policy status remain unverified.
- No live asset, language, geo, budget, bidding, status, conversion goal or conversion action was changed.

### Corrective action prepared for PMax

Keep UAE positive location matching at PRESENCE. Confirm language settings in UI. Replace Arabic sitelinks only with destinations matching the visitor's emirate, or first create UAE-wide Arabic service landing pages. Do not use one emirate-specific destination in a UAE-wide campaign. Keep English assets on their corresponding English UAE service pages. Inspect asset groups and Billing/Policy Manager in UI; the connector's empty asset-group/action reads are an access/evidence limitation, not proof that those resources do not exist.

### Search campaign build specification — prepared, not created

**Recommended direction:** a tightly controlled Search structure is preferable for high-intent service queries because it provides direct control over service keywords, language-specific ads, exact/phrase match and negatives. Keep PMax as a separate channel only after asset groups and conversion measurement are verified. Do not use Maximize Conversions until a genuine quote lead or verified UAE call conversion is recording.

**English campaign:** Search | UAE | EN | High Intent. Target UAE using PRESENCE; English language; Google Search only initially; Search Partners and Display Network off; exact and phrase match only.

**Arabic campaigns:** existing Arabic service landing pages are emirate-specific. Use emirate-targeted Arabic campaigns (Search | {Emirate} | AR | High Intent) so each campaign points to the matching emirate's pages. The seven slugs are dubai, abu-dhabi, sharjah, ajman, ras-al-khaimah, fujairah and umm-al-quwain. A single nationwide Arabic campaign would send some visitors to an irrelevant emirate page; a nationwide Arabic campaign requires UAE-wide Arabic service pages first.

Ad groups in each applicable campaign:
1. Pool Maintenance / صيانة المسابح
2. Pool Cleaning / تنظيف المسابح
3. Pool Construction & Design / إنشاء وتصميم المسابح
4. Pool Repair & Leak Detection / إصلاح المسابح وكشف التسربات
5. Pool Water Treatment / معالجة مياه المسابح
6. Pumps & Filters only where the matching emirate page is verified for that service.

**English exact keywords**
- Maintenance: [pool maintenance UAE], [swimming pool maintenance UAE], [pool maintenance company UAE]
- Cleaning: [pool cleaning UAE], [swimming pool cleaning UAE]
- Construction/design: [pool construction UAE], [swimming pool construction UAE], [pool design UAE]
- Repair/leaks: [pool repair UAE], [pool leak detection UAE], [swimming pool repair UAE]
- Water treatment: [pool water treatment UAE], [pool water disinfection UAE]

**English phrase keywords**
- Maintenance: "pool maintenance UAE", "swimming pool maintenance", "pool maintenance company"
- Cleaning: "pool cleaning UAE", "swimming pool cleaning", "pool cleaning company"
- Construction/design: "pool construction UAE", "swimming pool contractor UAE", "pool design company"
- Repair/leaks: "pool repair UAE", "pool leak detection", "swimming pool repair"
- Water treatment: "pool water treatment UAE", "pool water disinfection", "pool water treatment company"

**Arabic exact keywords**
- Maintenance: [صيانة المسابح], [شركة صيانة مسابح], [صيانة مسابح الإمارات]
- Cleaning: [تنظيف المسابح], [شركة تنظيف مسابح], [تنظيف مسابح الإمارات]
- Construction/design: [بناء مسابح], [إنشاء مسابح], [تصميم مسابح], [شركة إنشاء مسابح]
- Repair/leaks: [إصلاح المسابح], [كشف تسربات المسابح]
- Water treatment: [معالجة مياه المسابح], [تعقيم مياه المسابح]

**Arabic phrase keywords**
- Maintenance: "صيانة المسابح", "شركة صيانة مسابح"
- Cleaning: "تنظيف المسابح", "شركة تنظيف مسابح"
- Construction/design: "بناء مسابح", "إنشاء مسابح", "تصميم مسابح"
- Repair/leaks: "إصلاح المسابح", "كشف تسربات المسابح"
- Water treatment: "معالجة مياه المسابح", "تعقيم مياه المسابح"

These are high-intent seeds, not search-volume/CPC forecasts. Validate UAE demand and CPC in Keyword Planner before bidding. Add emirate modifiers only in the matching emirate campaign.

**Negative keyword starter list** (phrase/exact; refine against real search terms):
- Employment: jobs, job, careers, salary, vacancy, وظائف, توظيف, راتب, شواغر.
- Learning/DIY: course, training, lessons, tutorial, how to, DIY, دورة, كورس, تدريب, تعليم السباحة, طريقة صنع.
- Free/reference: free, download, PDF, manual, wallpaper, مجاني, تحميل.
- Unrelated swimming activity: swimming lessons, swimming classes, pool party, public pool tickets, دروس سباحة, تذاكر مسبح.
Do not broadly exclude equipment, pumps, filters, cheap, used or parts without search-term evidence; equipment supply/installation is a real service.

**English RSA headlines** (Google limit 30 characters each): Pool Maintenance UAE; Swimming Pool Cleaning; Pool Construction UAE; Pool Design & Renovation; Pool Repair Services; Pool Leak Detection; Pool Water Treatment; Pool Disinfection; Pumps & Filter Maintenance; Pool Equipment Installation; Serving All 7 Emirates; Al Rayan Pools UAE; Request a Pool Assessment; Tell Us About Your Pool; Contact Al Rayan Pools.

**English RSA descriptions** (Google limit 90 characters each):
- Pool maintenance, cleaning and repair across the UAE. Request a service assessment.
- Pool design and construction, leak detection and water treatment for UAE properties.
- Share your emirate, pool details and service need. Our team will review the request.
- Pumps, filters and pool equipment supply and installation. Contact Al Rayan Pools.

**Arabic RSA headlines** (validate Arabic character counts in Google Ads UI): صيانة المسابح في الإمارات؛ تنظيف المسابح؛ بناء وإنشاء المسابح؛ تصميم المسابح؛ إصلاح وتجديد المسابح؛ كشف تسربات المسابح؛ معالجة مياه المسابح؛ تعقيم مياه المسابح؛ صيانة المضخات والفلاتر؛ توريد وتركيب المعدات؛ خدمات في الإمارات السبع؛ الريان للمسابح؛ اطلب تقييماً للمسبح؛ اشرح لنا احتياج المسبح؛ تواصل مع فريق الريان.

**Arabic RSA descriptions:**
- صيانة وتنظيف وإصلاح المسابح في الإمارات. أرسل تفاصيل المسبح لطلب تقييم فني.
- تصميم وإنشاء المسابح وكشف التسربات ومعالجة المياه وفق احتياج العقار.
- شاركنا الإمارة ونوع الخدمة وتفاصيل المسبح، وسيراجع فريقنا طلبك.
- توريد وتركيب معدات المسابح وصيانة المضخات والفلاتر ومعالجة المياه.

No price, warranty, response-time, offer, certification or guarantee claim is included.

**English sitelinks:** Pool Maintenance → /en/pool-maintenance-uae.html; Pool Cleaning → /en/pool-cleaning-uae.html; Pool Construction → /en/pool-construction-uae.html; Pool Repair → /en/pool-repair-uae.html; Leak Detection → /en/pool-leak-detection-uae.html; Water Treatment → /en/pool-water-treatment-uae.html.

**Arabic sitelinks:** use the matching service page under /cities/{emirate}/ for the selected emirate campaign. Do not use one emirate's page in another emirate campaign. Nationwide Arabic traffic requires UAE-wide Arabic service pages first.

**Callouts:** Arabic: تغطية الإمارات السبع؛ صيانة وتنظيف المسابح؛ تصميم وإنشاء المسابح؛ إصلاح وكشف التسربات؛ معالجة المياه؛ فريق تنفيذ خاص. English: All 7 Emirates; Pool Maintenance; Cleaning & Repair; Design & Construction; Leak Detection; Water Treatment; In-house Team.

**Structured snippets:** Services / الخدمات. Values: Pool maintenance / صيانة المسابح; Cleaning / التنظيف; Construction / الإنشاء; Repair / الإصلاح; Leak detection / كشف التسربات; Water treatment / معالجة المياه; Pumps & filters / المضخات والفلاتر; Equipment installation / تركيب المعدات.

**Geo and bidding:** UAE PRESENCE; English language for English campaign, Arabic for Arabic campaigns; Search only initially; no invented schedule/hours. Use Maximize Clicks with a CPC ceiling only after Keyword Planner and currency verification. Do not use Maximize Conversions until genuine leads are measured. Review search terms twice weekly during launch.

**Budget proposal only:** if 1,430.22 THB/day is confirmed as the intended total average daily budget and redistribution is approved, 80% Search = approximately 1,144.18 THB/day and 20% PMax = approximately 286.04 THB/day. Combined average daily budget remains 1,430.22 THB/day; this is not a hard daily spend cap. No new spend or budget edit is authorized or performed. Do not apply THB amounts until the account billing/currency discrepancy is resolved.

### Final lead-adapter hardening

- leadSubmissionEndpoint remains blank by default.
- Backend endpoint must use HTTPS and match the website's exact origin or the exact HTTPS origin explicitly set in leadSubmissionAllowedOrigin. Arbitrary HTTPS origins and endpoint URL credentials are rejected.
- Cross-origin requests use CORS, credentials omitted, redirects rejected, no referrer and no-store caching. The backend must allow only the website origin and enforce server-side validation, rate limiting, spam protection, access control, retention and idempotency.
- Failed retries reuse the same idempotency key while form data remains unchanged.
- quote_request_confirmed fires only after HTTP success, accepted=true and a valid opaque server request ID. The reference is displayed to the visitor but is not sent to GA4. The GA4 event contains only fixed form metadata and accepted status.
- Failed responses show a retryable error state. Accepted responses reset the form, re-enable controls and release the in-flight guard.
- Customer-entered fields are sent only to the configured backend, never to GA4. Click IDs are sent to the backend only after marketing consent.

The added Playwright backend stub rejects the first request and accepts the retry. It verifies identical idempotency keys, accepted-only confirmation, no WhatsApp handoff, no PII or CRM reference in analytics, and restored form controls after failure and success. No real lead or WhatsApp message is created.

### GA4 and GTM latest status

- GA4 30-day read returned event rows including page_view, click, click_call, click_whatsapp, legacy phone_click, legacy whatsapp_click, cta_click and quote_whatsapp_handoff_attempt. All returned key-event counts are zero. Some event names appear in separate rows due to the connector's key-event flag representation; do not sum duplicate rows blindly. quote_request_confirmed is absent from production because the backend is not configured and PR #40 is not deployed.
- GTM is not installed by site config (gtmId is blank). The Tag Manager connector is available but has no connected account; numeric account/container IDs, workspaces, tags, triggers, variables and published version cannot be read. The public container ID GTM-KVQP9MQ7 alone does not authenticate the connector.
- Direct GA4 remains installed after analytics consent. Do not add duplicate GA4 through GTM.


### Asset-level read-back and GA4 event reconciliation — 25 December 2026

The six sitelinks were also read at asset level (not only from their campaign links). All six show policy review status REVIEWED and approval status APPROVED; the language/destination mismatch is therefore a relevance/localization issue, not a disapproval:

| Current Arabic label | Current description issue | Current final URL |
|---|---|---|
| تنظيف المسابح | Arabic copy | /en/pool-cleaning-uae.html |
| بناء وتصميم المسابح | Contains the unverified superlative “بأعلى جودة”; destination is Abu Dhabi-only | /cities/abu-dhabi/pool-construction.html |
| صيانة المسابح | Arabic copy | /en/pool-maintenance-uae.html |
| إنشاء المسابح | Arabic copy | /en/pool-construction-uae.html |
| كشف تسربات المسابح | Arabic copy | /en/pool-leak-detection-uae.html |
| إصلاح المسابح | Arabic copy | /en/pool-repair-uae.html |

The call asset is 056 802 0563 (AE), inherits the account-level call conversion action (resource ID 179), and does not set a separate call conversion action. Google's current published forwarding-number country list does not include the United Arab Emirates; account-level call-reporting being enabled does not establish that UAE call conversions can be measured. Do not rely on PHONE_CALL_LEAD / CALL_FROM_ADS as a genuine conversion until the account UI demonstrates an eligible measurement route.

A clean GA4 event read (without the key-event breakdown that produced duplicate rows) returned 30-day counts: page_view 43; click_call 8; click_whatsapp 4; quote_whatsapp_handoff_attempt 1; legacy phone_click 2; legacy whatsapp_click 6; cta_click 9; click 10; first_visit 14; session_start 24; scroll 10; user_engagement 11. Key-event counts were zero. Date breakdown places legacy phone_click and whatsapp_click on 16–17 December only; standardized click_call/click_whatsapp events continue later. The read was cached for approximately 50 minutes. These are event counts, not unique people or leads.


### PMax delivery context — latest resource read

- Campaign start date is 2026-12-25 and there is no end date. The 30-day zero-impression/click/cost/conversion report therefore spans a period before the campaign's configured start; it does not establish that the campaign has failed to serve since launch.
- Current status is ENABLED and serving status SERVING. Primary status is LIMITED with BIDDING_STRATEGY_LEARNING and UNKNOWN reasons. The new start date is consistent with a new-strategy learning period; Google says Learning can remain for up to seven days after a major structural change. The UNKNOWN reason remains unexplained and must be read in the account UI.
- PMax network settings return Google Search=true, Search Partners=true and Content Network=true. These are channel/network settings; do not mistake them for a Search campaign configuration.
- No campaign-level negative keyword criteria were returned. This is not a full account-wide brand-safety/exclusion audit.
- All six sitelink assets and the call asset show policy review REVIEWED / APPROVED. The call asset inherits account-level call conversion action resource 179.

## Live Keyword Planner sample — UAE

Read directly from the connected Google Ads Keyword Planner using UAE location criterion `2784`, Google Search network, English language criterion `1000` and Arabic language criterion `1019`. Values below are reported by Keyword Planner, not estimates invented by this implementation. Search volume is average monthly searches; bid values are account-currency units derived from micros and therefore **THB** in the connected account.

| Exact seed | Language | Avg. monthly searches | Competition | Competition index | Top-of-page bid low–high |
| --- | --- | ---: | --- | ---: | ---: |
| `pool maintenance UAE` | English | 10 | Medium | 46 | Not returned |
| `pool cleaning UAE` | English | 10 | Not returned | Not returned | Not returned |
| `pool construction UAE` | English | Not returned | Not returned | Not returned | Not returned |
| `pool leak detection UAE` | English | Not returned | Not returned | Not returned | Not returned |
| `صيانة المسابح` | Arabic | 40 | Medium | 47 | 77.85–293.43 THB |
| `تنظيف المسابح` | Arabic | 40 | High | 73 | 153.35–411.64 THB |
| `بناء مسابح` | Arabic | 10 | Medium | 50 | Not returned |
| `كشف تسربات المسابح` | Arabic | 10 | Not returned | Not returned | Not returned |

Keyword Planner did not return enough bid data to set a defensible CPC ceiling for most English seeds or for Arabic construction/leak terms. The two Arabic bid ranges are indicative auction estimates, not recommended bids or guarantees. **No CPC cap or campaign budget was applied.** The account still reports THB and Asia/Bangkok despite the unresolved payment/account-identity discrepancy; resolve that discrepancy and confirm the owner's approved total budget before creating a Search campaign or allocating budget.

## Execution boundary and live PMax assets

The existing campaign's six enabled sitelinks were re-read from the live account. They currently use Arabic labels while five destinations are English pages, and the construction sitelink points to the Abu Dhabi-only page `/cities/abu-dhabi/pool-construction.html`. The UAE-wide English destinations are documented in the campaign draft above. Do not replace or pause these live links without owner approval. The existing UAE call asset is `056 802 0563`; its presence does not establish a measured, completed phone call.

The recommended Search architecture remains one UAE-wide English campaign plus seven emirate-specific Arabic campaigns, each with service-themed ad groups and matching emirate landing pages. This architecture is **prepared only**. Campaign creation requires a non-zero daily budget on each campaign; creating the eight campaigns without a confirmed allocation would either duplicate the current 1,430.22 THB/day budget or create an unapproved spend commitment. Therefore no Search campaign, ad group, keyword, RSA, or new extension has been created in the live account. Draft copy and keyword seeds remain in this document. Google Ads assets created through the available connector may serve once approved, so new assets were not created as supposedly inert drafts.

