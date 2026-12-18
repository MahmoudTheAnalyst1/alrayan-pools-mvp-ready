'use strict';

function normalizeInternalUrlForAliasCheck(value) {
  const url = value instanceof URL ? value : new URL(String(value), 'https://alrayanpools.ae/');
  const pathname = url.pathname.replace(/\\/g, '/').replace(/\\/{2,}/g, '/');
  return pathname + url.search;
}

module.exports = { normalizeInternalUrlForAliasCheck };
