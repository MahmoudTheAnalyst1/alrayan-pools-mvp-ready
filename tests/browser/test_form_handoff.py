import time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

BASE_URL = "http://127.0.0.1:8765/index.html"

def fill_quote_form(page):
    page.locator('input[name="name"]').fill("Browser QA")
    page.locator('input[name="phone"]').fill("0500000000")
    page.locator('select[name="city"]').select_option(label="دبي")
    page.locator('select[name="service"]').select_option(label="صيانة المسابح")
    page.locator('textarea[name="details"]').fill("Automated browser regression test")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.add_init_script("localStorage.setItem('alrayan_tracking_consent_v1', 'accepted'); window.__openCalls=[]; window.open=(url,target,features)=>{const w={opener:window};window.__openCalls.push({url,target,features,w});return w;};")
    page.route("https://www.googletagmanager.com/**", lambda route: route.abort())
    page.goto(BASE_URL, wait_until="domcontentloaded")
    page.locator('a[data-phone-link]').first.evaluate("(el)=>{el.addEventListener('click',e=>e.preventDefault(),{once:true});el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));}")
    page.locator('a[data-wa-link]').first.evaluate("(el)=>{el.addEventListener('click',e=>e.preventDefault(),{once:true});el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));}")
    fill_quote_form(page)
    page.locator('form.quote-form button[type="submit"]').click()
    page.locator('form.quote-form').evaluate("(form)=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))")
    page.wait_for_timeout(150)
    evidence = page.evaluate("""() => ({
      opens: window.__openCalls.length,
      target: window.__openCalls[0]?.target,
      url: window.__openCalls[0]?.url,
      features: window.__openCalls[0]?.features ?? null,
      openerCleared: window.__openCalls[0]?.w?.opener === null,
      buttonDisabled: document.querySelector('form.quote-form button[type=submit]').disabled,
      events: (window.dataLayer || []).filter(x => x && x.event).map(x => x.event)
    })""")
    assert evidence["opens"] == 1, evidence
    assert evidence["target"] == "_blank" and evidence["features"] is None, evidence
    assert evidence["openerCleared"], evidence
    message = parse_qs(urlparse(evidence["url"]).query)["text"][0]
    assert "\\n" not in message and "\n" in message, message
    assert evidence["buttonDisabled"], evidence
    assert evidence["events"].count("phone_click") == 1, evidence
    assert evidence["events"].count("whatsapp_click") == 1, evidence
    assert evidence["events"].count("form_submit") == 1, evidence
    assert evidence["events"].count("generate_lead") == 1, evidence
    print("PASS allowed popup + duplicate-submit guard:", evidence)
    context.close()

    # When the browser blocks popups, the handler must attempt one same-tab handoff.
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.add_init_script("localStorage.setItem('alrayan_tracking_consent_v1', 'accepted'); window.__popupArgs=null; window.open=(url,target,features)=>{window.__popupArgs={url,target,features};return null;};")
    requests = []
    def intercept_whatsapp(route):
        requests.append(route.request.url)
        route.abort()
    page.route("**/*", lambda route: intercept_whatsapp(route) if "wa.me/" in route.request.url or "api.whatsapp.com/" in route.request.url else route.continue_())
    page.route("https://www.googletagmanager.com/**", lambda route: route.abort())
    page.goto(BASE_URL, wait_until="domcontentloaded")
    fill_quote_form(page)
    page.locator('form.quote-form button[type="submit"]').evaluate('(el)=>el.click()')
    deadline = time.time() + 5
    while not requests and time.time() < deadline:
        page.wait_for_timeout(100)
    assert len(requests) == 1, {"navigation_attempts": requests, "page_url": page.url}
    print("PASS popup-blocked fallback attempted exactly one WhatsApp navigation:", requests[0])
    context.close()
    browser.close()

# Regression coverage includes phone/WhatsApp click tracking and the blocked-popup fallback.
