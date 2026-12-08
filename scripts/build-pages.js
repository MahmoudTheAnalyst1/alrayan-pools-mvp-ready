#!/usr/bin/env node
/* Node.js built-ins only. Validates the 7 static hubs and future 7x12 matrix.
 * Usage: node scripts/build-pages.js
 * Add reviewed unique local copy to data/service-content.json before generating service URLs.
 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=(p)=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const emirates=read('data/emirates.json');
const services=read('data/services.json');
for(const e of emirates){
 const p=path.join(root,e.slug,'index.html');
 if(!fs.existsSync(p)) throw new Error('Missing hub: '+e.slug);
 const html=fs.readFileSync(p,'utf8');
 if(!html.includes('<h1')||!html.includes(e.name)||!html.includes('noindex,follow')) throw new Error('Hub validation failed: '+e.slug);
}
const cp=path.join(root,'data/service-content.json');
const content=fs.existsSync(cp)?read('data/service-content.json'):{};
const missing=[];
for(const e of emirates) for(const s of services){
 const key=e.slug+'/'+s[0];
 if(!content[key]||!content[key].intro||!content[key].faq) missing.push(key);
}
console.log('Validated '+emirates.length+' emirate hub pages.');
console.log('Potential service/emirate matrix: '+(emirates.length*services.length)+' pages.');
console.log('Not generated because reviewed local copy is missing: '+missing.length+'.');
if(missing.length) console.log('Add unique local evidence and copy to data/service-content.json before publishing these URLs.');
