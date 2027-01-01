const fs = require('fs');
const path = require('path');
const { indexingEnabled, validatePublication } = require('./seo-safety');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const CORE = JSON.parse(fs.readFileSync(path.join(ROOT,'content','seo-core-routes.json'),'utf8'));
const htmlFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const file = path.join(dir,entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.name.endsWith('.html')) htmlFiles.push(file);
  }
}
walk(DIST);

const errors=[];
const warnings=[];
const titles=new Map();
const descriptions=new Map();
const canonicals=new Map();
const count=(h,re)=>(h.match(re)||[]).length;
for (const file of htmlFiles) {
  const h=fs.readFileSync(file,'utf8');
  const is404=path.basename(file)==='404.html';
  const normalized=file.split(path.sep).join('/');
  const isAssessmentForm=normalized.endsWith('/marriage-reset-assessment/index.html');
  const isAssessmentThanks=normalized.endsWith('/marriage-reset-assessment/thanks/index.html');
  if (count(h,/<h1[ >]/g)!==1) errors.push(`${file}: expected one H1`);
  if (count(h,/<title>/g)!==1) errors.push(`${file}: expected one title`);
  if (!is404 && count(h,/name="description"/g)!==1) errors.push(`${file}: expected one description`);
  if (!is404 && count(h,/rel="canonical"/g)!==1) errors.push(`${file}: expected one canonical`);
  if (!is404 && count(h,/type="application\/ld\+json"/g)!==1) errors.push(`${file}: expected one JSON-LD block`);
  if (is404 && !/noindex/.test(h)) errors.push(`${file}: 404 must be noindex`);
  if (isAssessmentThanks && !/noindex/.test(h)) errors.push(`${file}: assessment confirmation must be noindex`);
  const title=(h.match(/<title>(.*?)<\/title>/)||[])[1];
  const desc=(h.match(/name="description" content="(.*?)"/)||[])[1];
  const isNoindex=/name="robots" content="[^"]*noindex/.test(h);
  if (count(h,/name="robots"/g)!==1) errors.push(`${file}: expected one robots tag`);
  if (!indexingEnabled() && !isNoindex) errors.push(`${file}: preview page must be noindex`);
  const canonical=(h.match(/rel="canonical" href="(.*?)"/)||[])[1];
  if (!is404) {
    if (titles.has(title)) {
      const prior=titles.get(title);
      const msg=`${file}: duplicate title with ${prior.file}`;
      if (isNoindex || prior.noindex) warnings.push(msg); else errors.push(msg);
    } else titles.set(title,{file,noindex:isNoindex});
    if (descriptions.has(desc)) {
      const prior=descriptions.get(desc);
      const msg=`${file}: duplicate description with ${prior.file}`;
      if (isNoindex || prior.noindex) warnings.push(msg); else errors.push(msg);
    } else descriptions.set(desc,{file,noindex:isNoindex});
    if (canonicals.has(canonical)) errors.push(`${file}: duplicate canonical with ${canonicals.get(canonical)}`); else canonicals.set(canonical,file);
    const plainTitle=(title||'').replace(/&amp;/g,'&');
    const plainDesc=(desc||'').replace(/&amp;/g,'&');
    if (plainTitle.length>70) errors.push(`${file}: title too long (${plainTitle.length})`);
    if (plainDesc.length>180) errors.push(`${file}: description too long (${plainDesc.length})`);
  }
  for (const match of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt="[^"]*"/.test(match[0])) errors.push(`${file}: image missing alt`);
  for (const match of h.matchAll(/href="(\/[^\"]*)"/g)) {
    const href=match[1].split(/[?#]/)[0];
    if (!href || href.startsWith('/assets/')) continue;
    let target;
    if (href==='/') target=path.join(DIST,'index.html');
    else target=path.join(DIST,href,'index.html');
    if (!fs.existsSync(target)) errors.push(`${file}: broken internal link ${href}`);
  }
  const json=(h.match(/<script type="application\/ld\+json">(.*?)<\/script>/)||[])[1];
  if (json) try { JSON.parse(json); } catch (e) { errors.push(`${file}: invalid JSON-LD ${e.message}`); }
  if (/Maritain|free virtual free virtual|2024 retreat|kody-evans\.clientsecure/.test(h)) errors.push(`${file}: known stale or incorrect text`);
  const forms=count(h,/<form\b/gi);
  const isProgramWaitlist = normalized.endsWith('/couples-family-care-program/index.html');
  if (forms && !isProgramWaitlist) errors.push(`${file}: public forms are not part of the care-team invitation model`);
  if (isProgramWaitlist) {
    const expectedNames = ['acknowledged', 'email', 'name', 'phone', 'website'];
    const actualNames = [...h.matchAll(/<input\b[^>]*\bname="([^"]+)"/gi)].map(x => x[1]).sort();
    if (forms !== 1 || !/<form\b[^>]*data-program-waitlist[^>]*action="https:\/\/ops\.mft\.care\/api\/couples-family-care\/waitlist"[^>]*method="post"/.test(h) || JSON.stringify(actualNames) !== JSON.stringify(expectedNames) || /<textarea\b|data-netlify=/i.test(h)) errors.push(`${file}: program form must remain a contact-only Ops waitlist request`);
    if (/data-mft-analytics|mft-google-measurement\.js|googletagmanager\.com\/gtag/i.test(h)) errors.push(`${file}: waitlist form must not carry analytics`);
  }
  if (isAssessmentForm || isAssessmentThanks) {
    if (!h.includes('data-marriage-reset=')) errors.push(`${file}: missing invitation-only explanation`);
    if (/<input\b|<textarea\b|data-netlify="true"|name="partner-email"/i.test(h)) errors.push(`${file}: obsolete public partner-data collection`);
  }
}

const sitemap=fs.readFileSync(path.join(DIST,'sitemap.xml'),'utf8');
const sitemapUrls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
if (new Set(sitemapUrls).size!==sitemapUrls.length) errors.push('sitemap: duplicate URLs');
const inventory=fs.readFileSync(path.join(DIST,'page-inventory.csv'),'utf8').trim().split('\n');
if (inventory.length<2) errors.push('inventory: missing page rows');
for (const required of ['robots.txt','_headers','_redirects','llms.txt','404.html','page-inventory.csv']) if (!fs.existsSync(path.join(DIST,required))) errors.push(`missing ${required}`);

const expansionPath=path.join(DIST,'reports','seo-expansion.json');
if (fs.existsSync(expansionPath)) {
  const expansion=JSON.parse(fs.readFileSync(expansionPath,'utf8'));
  const reg=JSON.parse(fs.readFileSync(path.join(ROOT,'content','seo-registry.json'),'utf8'));
  const geo=JSON.parse(fs.readFileSync(path.join(ROOT,'content','wa-geography.json'),'utf8'));
  const entities=[
    ...(reg.modalities||[]),...(reg.concerns||[]),...(reg.relationshipTopics||[]),...(reg.populations||[]),...(reg.decisionGuides||[]),
    ...(geo.counties||[]),...(geo.incorporatedPlaces||[]),...(geo.censusDesignatedPlaces||[]),...require('../content/wa-regions.json').regions
  ];
  errors.push(...validatePublication(DIST,entities,CORE.slugs));
  for (const flag of expansion.approvedSimilarityFlags||[]) errors.push(`similarity guard: ${flag.a} and ${flag.b} = ${flag.similarity}`);
  for (const flag of expansion.similarityFlagsSample||[]) warnings.push(`draft similarity flag: ${flag.a} / ${flag.b} = ${flag.similarity}`);
  if ((expansion.similarityFlagCount||0)>(expansion.similarityFlagsSample||[]).length) warnings.push(`draft similarity flags total: ${expansion.similarityFlagCount}; showing first ${(expansion.similarityFlagsSample||[]).length}`);
} else errors.push('Missing SEO expansion report');
errors.push(...require('./geography-check').validateGeography(DIST));
errors.push(...require('./editorial-check').validateEditorial(DIST));
const result={htmlFiles:htmlFiles.length,contentPages:htmlFiles.length-1,uniqueTitles:titles.size,uniqueDescriptions:descriptions.size,uniqueCanonicals:canonicals.size,sitemapUrls:sitemapUrls.length,warningCount:warnings.length,warnings:warnings.slice(0,120),errors};
fs.mkdirSync(path.join(DIST,'reports'),{recursive:true});
fs.writeFileSync(path.join(DIST,'reports','validation.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
if(errors.length) process.exit(1);

require('../scripts/validate-marriage-reset');
