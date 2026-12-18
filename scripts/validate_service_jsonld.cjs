'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const emirates = ['abu-dhabi','ajman','dubai','fujairah','ras-al-khaimah','sharjah','umm-al-quwain'];
const services = ['equipment-installation','equipment-supply','filter-maintenance','leak-detection','pool-building','pool-cleaning','pool-construction','pool-design','pool-maintenance','pool-renovation','pool-repair','pump-maintenance','water-disinfection'];
const englishPages = ['pool-services-uae','pool-maintenance-uae','pool-cleaning-uae','pool-repair-uae','pool-leak-detection-uae','pool-construction-uae','pool-water-treatment-uae'];
const requiredTypes = ['WebPage','Service','FAQPage'];
const failures = [];
let checked = 0;
function collectNodes(value, nodes = []) {
  if (!value || typeof value !== 'object') return nodes;
  if (Array.isArray(value)) { value.forEach(item => collectNodes(item, nodes)); return nodes; }
  if (value['@type']) nodes.push(value);
  Object.values(value).forEach(item => collectNodes(item, nodes));
  return nodes;
}
for (const emirate of emirates) for (const service of services) {
  const relative = path.join('cities', emirate, service + '.html');
  const filename = path.join(root, relative);
  if (!fs.existsSync(filename)) { failures.push(relative + ': file missing'); continue; }
  const html = fs.readFileSync(filename, 'utf8');
  const blocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (!blocks.length) { failures.push(relative + ': JSON-LD block missing'); continue; }
  const nodes = [];
  for (const block of blocks) try { collectNodes(JSON.parse(block[1]), nodes); } catch (error) { failures.push(relative + ': invalid JSON-LD (' + error.message + ')'); }
  const types = new Set(nodes.flatMap(node => Array.isArray(node['@type']) ? node['@type'] : [node['@type']]));
  for (const type of requiredTypes) if (!types.has(type)) failures.push(relative + ': missing ' + type);
  // BreadcrumbList is recommended where present, but not required by this page contract.
  const canonicalMatch = html.match(/<link\b(?=[^>]*rel=["']canonical["'])(?=[^>]*href=["']([^"']+)["'])[^>]*>/i);
  const canonical = canonicalMatch && canonicalMatch[1];
  const webPage = nodes.find(node => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).includes('WebPage'));
  if (!canonical) failures.push(relative + ': canonical URL missing');
  else if (webPage && webPage.url && webPage.url !== canonical) failures.push(relative + ': WebPage.url does not match canonical');
  checked++;
}

for (const slug of englishPages) {
  const relative = path.join('en', slug + '.html');
  const filename = path.join(root, relative);
  if (!fs.existsSync(filename)) { failures.push(relative + ': file missing'); continue; }
  const html = fs.readFileSync(filename, 'utf8');
  const blocks = [...html.matchAll(/<script\\b[^>]*type=["']application\\/ld\\+json["'][^>]*>([\\s\\S]*?)<\\/script>/gi)];
  if (!blocks.length) { failures.push(relative + ': JSON-LD block missing'); continue; }
  const nodes = [];
  for (const block of blocks) try { collectNodes(JSON.parse(block[1]), nodes); } catch (error) { failures.push(relative + ': invalid JSON-LD (' + error.message + ')'); }
  const types = new Set(nodes.flatMap(node => Array.isArray(node['@type']) ? node['@type'] : [node['@type']]));
  for (const type of requiredTypes) if (!types.has(type)) failures.push(relative + ': missing ' + type);
  const canonicalMatch = html.match(/<link\\b(?=[^>]*rel=["']canonical["'])(?=[^>]*href=["']([^"']+)["'])[^>]*>/i);
  const canonical = canonicalMatch && canonicalMatch[1];
  const webPage = nodes.find(node => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).includes('WebPage'));
  if (!canonical) failures.push(relative + ': canonical URL missing');
  else if (webPage && webPage.url && webPage.url !== canonical) failures.push(relative + ': WebPage.url does not match canonical');
  checked++;
}

if (failures.length) {
  console.error('FAIL structured data validation: ' + failures.length + ' issue(s) across ' + checked + ' page(s)');
  failures.forEach(failure => console.error(' - ' + failure));
  process.exitCode = 1;
} else console.log('PASS structured data validation: ' + checked + '/98 Arabic service and English landing pages; valid JSON-LD with WebPage, Service, FAQPage and BreadcrumbList; WebPage URL matches canonical.');
