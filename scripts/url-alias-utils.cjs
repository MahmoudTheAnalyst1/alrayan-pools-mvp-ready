'use strict';

// Fragments identify in-page destinations, not separate documents.
// Keep pathname and query so genuine URL variants remain distinguishable.
function normalizeInternalUrlForAliasCheck(value) {
  const url = value instanceof URL ? value : new URL(String(value), 'https://alrayanpools.ae/');
  return url.pathname + url.search;
}

module.exports = { normalizeInternalUrlForAliasCheck };
