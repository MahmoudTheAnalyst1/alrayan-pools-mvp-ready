from playwright.sync_api import sync_playwright

BASE_URL = "http://127.0.0.1:8765/index.html"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.route("https://www.googletagmanager.com/**", lambda route: route.abort())
    page.goto(BASE_URL, wait_until="domcontentloaded")
    page.locator(".consent-banner").wait_for(state="visible")
    assert page.locator("#alrayan-ga4").count() == 0
    assert page.locator('[data-open-consent-settings]').is_visible()

    # Reject first: optional measurement must remain unloaded.
    page.locator('[data-consent="rejected"]').click()
    rejected = page.evaluate("""() => ({
      choice: localStorage.getItem('alrayan_tracking_consent_v1'),
      ga4Tag: !!document.getElementById('alrayan-ga4'),
      settingsButton: !!document.querySelector('[data-open-consent-settings]')
    })""")
    assert rejected == {"choice": "rejected", "ga4Tag": False, "settingsButton": True}, rejected

    # Reopen settings, accept: load GA4, then send an explicit Consent Mode grant.
    page.locator('[data-open-consent-settings]').click()
    page.locator(".consent-banner").wait_for(state="visible")
    page.locator('[data-consent="accepted"]').click()
    page.wait_for_function("!!document.getElementById('alrayan-ga4') && typeof window.gtag === 'function'")
    accepted = page.evaluate("""() => {
      const updates = (window.dataLayer || []).map(x => Array.from(x || [])).filter(x => x[0] === 'consent' && x[1] === 'update');
      return {choice: localStorage.getItem('alrayan_tracking_consent_v1'), updates};
    }""")
    assert accepted["choice"] == "accepted", accepted
    assert accepted["updates"][-1][2]["analytics_storage"] == "granted", accepted

    # Reopen and revoke: loaded tags must receive a denied update.
    page.locator('[data-open-consent-settings]').click()
    page.locator(".consent-banner").wait_for(state="visible")
    page.locator('[data-consent="rejected"]').click()
    revoked = page.evaluate("""() => {
      const updates = (window.dataLayer || []).map(x => Array.from(x || [])).filter(x => x[0] === 'consent' && x[1] === 'update');
      const button = document.querySelector('[data-open-consent-settings]').getBoundingClientRect();
      return {choice: localStorage.getItem('alrayan_tracking_consent_v1'), updates, buttonVisible: button.width > 0 && button.height > 0 && button.top < innerHeight && button.left < innerWidth};
    }""")
    assert revoked["choice"] == "rejected", revoked
    assert revoked["updates"][-1][2]["analytics_storage"] == "denied", revoked
    assert revoked["buttonVisible"], revoked
    print("PASS consent reject / reopen / accept / revoke in mobile Chromium:", revoked)
    context.close()
    browser.close()
