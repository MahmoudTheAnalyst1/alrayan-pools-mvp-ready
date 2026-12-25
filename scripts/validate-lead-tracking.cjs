'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const englishForm = fs.readFileSync(path.join(__dirname, '..', 'en', 'request-assessment.html'), 'utf8');
const docs = fs.readFileSync(path.join(__dirname, '..', 'docs', 'analytics-conversion-tracking.md'), 'utf8');
const config = fs.readFileSync(path.join(__dirname, '..', 'assets', 'site-config.js'), 'utf8');
const sitemap = fs.readFileSync(path.join(__dirname, '..', 'sitemap.xml'), 'utf8');
const has = (value, label) => assert.ok(value, label);
for (const event of ['quote_form_start','quote_form_validation_error','quote_request_submit_attempt','quote_whatsapp_handoff_attempt','click_call','click_whatsapp']) {
  has(script.includes("'" + event + "'"), 'Missing event: ' + event);
}
assert.match(script, /response\.ok && result\.accepted === true && \/\^\[A-Za-z0-9_\-\]\{8,80\}\$\//, 'Confirmed lead must require a successful response, explicit acceptance, and opaque request ID');
assert.match(script, /track\('quote_request_confirmed', \{[\s\S]*?request_ref: requestId,[\s\S]*?submission_status: 'accepted'/, 'Confirmed lead payload must use only a non-identifying request reference');
assert.match(script, /if \(!activeIdempotencyKey\)/, 'Backend retries must reuse the same idempotency key until form data changes');
assert.match(script, /'Idempotency-Key': activeIdempotencyKey/, 'Backend request must send idempotency key');
assert.match(script, /if \(!hasConsent\('marketing'\)\)/, 'Ad click identifiers must be gated by marketing consent');
assert.match(script, /requestPayload\.ad_click_identifiers = adClickIdentifiers/, 'Click identifiers must be sent only to the backend adapter, not analytics');
assert.match(script, /sessionStorage\.removeItem\(ATTRIBUTION_SESSION_SLOT\)/, 'Marketing consent withdrawal must clear stored ad click identifiers');
assert.match(script, /backendFields\.forEach\(\(field\) => \{ field\.disabled = true; \}\)/, 'Form fields must be locked while backend acceptance is pending');
assert.match(script, /if \(handoffInProgress\) return;/, 'Duplicate in-flight form submit guard missing');
assert.match(script, /digits\.length >= 7 && digits\.length <= 15/, 'Phone validation range missing');
assert.ok(script.includes("const valid = /^\\+?[0-9\\s().-]+$/.test(rawPhone)"), 'Phone validation must allow an optional leading plus only');
assert.match(script, /يرجى إدخال رقم هاتف صحيح/, 'Arabic phone validation missing');
assert.match(script, /Enter a valid phone number/, 'English phone validation missing');
assert.match(script, /track\('quote_request_submit_attempt', \{[\s\S]*?submission_status: leadEndpoint \? 'backend_submit' : 'whatsapp_handoff'/, 'Submit attempt must use fixed channel metadata only');
assert.match(config, /leadSubmissionEndpoint: ''/, 'Backend integration must remain disabled until an endpoint is approved');
assert.match(script, /track\('quote_whatsapp_handoff_attempt', \{[\s\S]*?form_id: formId,[\s\S]*?submission_status: 'whatsapp_handoff'/, 'Handoff event fixed metadata missing');
assert.doesNotMatch(script, /link_url: target\.href/, 'Click tracking must not forward destination URLs');
assert.doesNotMatch(script, /track\([^\n]*data\.get\(/, 'Customer form values must not be sent to analytics');
for (const field of ['name="name"','name="phone"','name="city"','name="service"']) has(html.includes(field), 'Required quote field missing: ' + field);
assert.match(englishForm, /<html lang="en" dir="ltr">/, 'English quote page must use English LTR');
assert.match(englishForm, /<form class="quote-form" id="quote-form">/, 'English quote form missing');
assert.match(englishForm, /<meta name="robots" content="noindex,follow">/, 'Utility quote form should not be indexed');
assert.equal(sitemap.includes('/en/request-assessment.html'), false, 'Noindex quote utility page must stay out of sitemap');
for (const field of ['name="name"','name="phone"','name="city"','name="service"']) has(englishForm.includes(field), 'Required English quote field missing: ' + field);
assert.match(script, /Pool service assessment request from Al Rayan Pools website/, 'English WhatsApp message must be localized');
assert.match(script, /Your request details are ready in a new WhatsApp tab/, 'English WhatsApp handoff feedback missing');
for (const page of ['pool-cleaning-uae.html','pool-construction-uae.html','pool-leak-detection-uae.html','pool-maintenance-uae.html','pool-repair-uae.html','pool-services-uae.html','pool-water-treatment-uae.html']) {
  const content = fs.readFileSync(path.join(__dirname, '..', 'en', page), 'utf8');
  assert.ok(content.includes('/en/request-assessment.html'), 'English CTA missing dedicated quote page: ' + page);
  assert.equal(content.includes('/#contact'), false, 'English CTA must not redirect to Arabic form: ' + page);
}
assert.match(docs, /A WhatsApp handoff attempt is not proof/i, 'Documentation must distinguish WhatsApp from confirmed lead');
assert.match(docs, /Backend contract required to enable confirmed leads/, 'Missing backend acceptance contract');
console.log('PASS: privacy-safe lead tracking source contract, phone validation, duplicate guard, and confirmed-lead acceptance gate.');
