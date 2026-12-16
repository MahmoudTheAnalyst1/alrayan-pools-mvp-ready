# Dubai HTML refresh — QA status

Status date: 2026-12-17  
Branch: `content/dubai-html-refresh-pr17-qa-2026-12-17`  
PR #17 browser target: `340dfffc1ffac1f57deca1c8b9e69def9d017ebe`

## Content scope completed

Updated the 14 Dubai HTML pages:

- `cities/dubai/index.html`
- `pool-design.html`
- `pool-construction.html`
- `pool-building.html`
- `pool-maintenance.html`
- `pool-cleaning.html`
- `pool-renovation.html`
- `leak-detection.html`
- `water-disinfection.html`
- `equipment-supply.html`
- `pool-repair.html`
- `filter-maintenance.html`
- `pump-maintenance.html`
- `equipment-installation.html`

The service-page paths above are all under `cities/dubai/`.

## Static checks performed against the current branch

- All 14 pages contain a title and meta description.
- All 14 pages retain `draft_noindex_until_local_review`.
- Visible FAQ entries and FAQPage JSON-LD were compared page by page: question and answer pairs match on all 14 pages.
- Local homepage fragment links were checked against the homepage IDs; no broken fragments were found in the checked pages.
- Each page retains a contact CTA to the existing homepage `#contact` section.
- No stale `./#quote`, `./#about`, `./#work`, or `./#areas` links remain in the 14 Dubai pages.
- `robots`, canonical elements, and the page review status were compared with the base branch and were unchanged on all 14 pages.

## Browser QA status for PR #17

Playwright test coverage has been added in `.github/scripts/test-dubai-pr17.cjs` and a GitHub Actions workflow has been added in `.github/workflows/dubai-content-pr17-playwright.yml`.

The workflow pins the site under test to PR #17 commit `340dfffc1ffac1f57deca1c8b9e69def9d017ebe`, serves it locally inside the runner, and is designed to test all 14 pages at desktop and mobile viewports. It also intercepts `window.open` during the form test so no WhatsApp message is sent.

**Not yet verified:** the first Actions run (`49921366852`) stopped at the content validator before browser installation and Playwright execution because the checked-out content snapshot still contained stale fragments. Those fragments were corrected in later commits, but no successful rerun has completed. Consequently, no Playwright screenshots or test artifacts have been generated yet. Do not treat browser QA as passed.

## Business-owner confirmation still required

Before approving final copy, the company should confirm:

- Which of the listed services are currently offered and the exact scope of each.
- Whether installation, repair, renovation, leak inspection, and chemical treatment are offered directly or through another provider.
- Which equipment brands/models, parts, and supply options can actually be quoted.
- Any warranty terms, stock, prices, lead times, appointment windows, or service-area limits before adding such claims.
- The correct technical safety procedure and any product-specific restrictions for water treatment.

No new claims about named Dubai districts, completed projects, guarantees, stock, prices, or response times were added by this refresh.

## Deployment and indexing safeguards

No change was made to `master`, GitHub Pages, sitemap, robots directives, canonical URLs, GA4 event names, DNS, or production deployment. PR #17 and the content PR must remain unmerged until the owner approves them and browser QA is completed.
