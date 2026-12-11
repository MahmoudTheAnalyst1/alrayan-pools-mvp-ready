'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function createHarness() {
  const scripts = [];
  const window = {
    AL_RAYAN_CONFIG: {
      gtmId: '',
      ga4MeasurementId: 'G-TEST123',
      clarityProjectId: '',
      metaPixelId: ''
    },
    location: { href: 'https://example.test/', pathname: '/' },
    matchMedia: () => ({ matches: false }),
    dataLayer: []
  };
  const document = {
    title: 'Test page',
    head: {
      appendChild(script) { scripts.push(script); }
    },
    createElement(tag) {
      return {
        tagName: tag,
        id: '',
        async: false,
        src: '',
        removed: false,
        remove() { this.removed = true; }
      };
    },
    addEventListener() {}
  };
  const localStorage = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; }
  };

  const instrumented = source.replace(
    /\}\)\(\);\s*$/,
    'window.__testApi = { persistConsent, loadMeasurement, track };})();'
  );
  assert.notEqual(instrumented, source, 'test hooks must be injected into the actual source');
  vm.runInNewContext(instrumented, { window, document, localStorage, console, Date });

  const api = window.__testApi;
  const fireLoad = (script) => script.onload();
  const countCommands = (command, name) => window.dataLayer.filter((item) =>
    item && item[0] === command && (name === undefined || item[1] === name)
  ).length;

  return { api, scripts, window, fireLoad, countCommands };
}

test('Accept → Accept while loading initializes once and sends one page_view', () => {
  const h = createHarness();
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  assert.equal(h.scripts.length, 1);

  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  assert.equal(h.scripts.length, 1);

  h.fireLoad(h.scripts[0]);
  h.fireLoad(h.scripts[0]);

  assert.equal(h.countCommands('config'), 1);
  assert.equal(h.countCommands('event', 'page_view'), 1);
});

test('Accept → Reject while loading prevents initialization and manual events', () => {
  const h = createHarness();
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  const oldScript = h.scripts[0];

  h.api.persistConsent('rejected');
  oldScript.onload();
  h.api.track('phone_click');

  assert.equal(oldScript.removed, true);
  assert.equal(h.countCommands('config'), 0);
  assert.equal(h.countCommands('event'), 0);
});

test('Accept → Reject → Accept ignores the old callback and initializes the new request once', () => {
  const h = createHarness();
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  const oldScript = h.scripts[0];

  h.api.persistConsent('rejected');
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  const currentScript = h.scripts[1];

  oldScript.onload();
  currentScript.onload();

  assert.equal(h.scripts.length, 2);
  assert.equal(h.countCommands('config'), 1);
  assert.equal(h.countCommands('event', 'page_view'), 1);
});

test('Repeated Accept after a previous load failure retries successfully', () => {
  const h = createHarness();
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  h.scripts[0].onerror();

  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  assert.equal(h.scripts.length, 2);

  h.scripts[1].onload();
  assert.equal(h.countCommands('config'), 1);
  assert.equal(h.countCommands('event', 'page_view'), 1);
});

test('Initialization and page_view remain exactly once; no manual event after rejection', () => {
  const h = createHarness();
  h.api.persistConsent('accepted');
  h.api.loadMeasurement();
  h.scripts[0].onload();
  h.api.loadMeasurement();
  h.api.track('phone_click');

  assert.equal(h.countCommands('config'), 1);
  assert.equal(h.countCommands('event', 'page_view'), 1);

  h.api.persistConsent('rejected');
  const eventsBefore = h.countCommands('event');
  h.api.track('whatsapp_click');
  assert.equal(h.countCommands('event'), eventsBefore);
});
