const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(process.cwd(), 'cities', 'dubai');
const files = ['index.html','pool-design.html','pool-construction.html','pool-building.html','pool-maintenance.html','pool-cleaning.html','pool-renovation.html','leak-detection.html','water-disinfection.html','equipment-supply.html','pool-repair.html','filter-maintenance.html','pump-maintenance.html','equipment-installation.html'];
// Validates the working branch content independently from the pinned PR17 browser-test snapshot.\nconst errors=[];
for(const file of files){
 const html=fs.readFileSync(path.join(dir,file),'utf8');
 const title=html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]||'';
 const desc=html.match(/<meta\b(?=[^>]*name=["']description["'])[^>]*content=["']([^"']*)["']/i)?.[1]||html.match(/<meta\b(?=[^>]*content=["']([^"']*)["'])[^>]*name=["']description["']/i)?.[1]||'';
 const robots=html.match(/<meta\b(?=[^>]*name=["']robots["'])[^>]*>/i)?.[0]||'';
 const canonical=html.match(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/i)?.[0]||'';
 if(!title)errors.push(file+': missing title');
 if(!desc)errors.push(file+': missing meta description');
 if(!robots)errors.push(file+': missing robots metadata');
 if(!canonical)errors.push(file+': missing canonical');
 if(!html.includes('draft_noindex_until_local_review'))errors.push(file+': missing page review status');
 const json=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
 if(!json){errors.push(file+': missing JSON-LD');continue;}
 let data;try{data=JSON.parse(json[1]);}catch(e){errors.push(file+': invalid JSON-LD '+e.message);continue;}
 const graph=Array.isArray(data['@graph'])?data['@graph']:[data];
 const faq=graph.find(x=>x['@type']==='FAQPage');
 if(!faq||!Array.isArray(faq.mainEntity)){errors.push(file+': missing FAQPage mainEntity');continue;}
 const visible=[...html.matchAll(/<details\b[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/gi)].map(m=>[m[1].replace(/<[^>]+>/g,'').trim(),m[2].replace(/<[^>]+>/g,'').trim()]);
 const schema=faq.mainEntity.map(q=>[q.name,q.acceptedAnswer?.text]);
 if(JSON.stringify(visible)!==JSON.stringify(schema))errors.push(file+': FAQ schema differs from visible FAQ ('+visible.length+' vs '+schema.length+')');
 if(!/href="index\.html#contact"/.test(html))errors.push(file+': no normalized contact CTA');
 if(/href="\.\/#(?:quote|about|work|areas)"/.test(html))errors.push(file+': stale homepage fragment remains');
}
console.log(JSON.stringify({pages:files.length,errors},null,2));
if(errors.length)process.exitCode=1;
