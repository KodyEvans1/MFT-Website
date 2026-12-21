'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {config}=require('../src/booking-build'),core=require('../src/booking-core');
const dist=path.resolve(__dirname,'../dist');
const read=slug=>fs.readFileSync(path.join(dist,slug,'index.html'),'utf8');
const main=h=>h.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0];
const links=h=>[...h.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(m=>({attr:m[1],label:m[2].replace(/<[^>]+>/g,'').trim(),href:m[1].match(/\bhref="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&')}));
function directPair(h,person=null){
 const a=links(h);
 const first=a.filter(x=>x.label==='New clients: request an appointment');
 const returning=a.filter(x=>x.label==='Returning clients: schedule an appointment');
 assert.equal(first.length,1);assert.equal(returning.length,1);
 assert.equal(first[0].href,core.destination(config,person));
 assert.equal(returning[0].href,'https://marriagefamilytherapy.clientsecure.me/sign-in');
 assert.ok(!returning[0].attr.includes('data-mft-booking='));
 assert.doesNotMatch(first[0].href,/serviceId|locationId|gclid|utm_/);
}
test('homepage hero offers exactly two direct scheduling choices',()=>{
 const h=read('').match(/<section class="home-hero[\s\S]*?<\/section>/)[0];
 directPair(h);
 assert.match(h,/Meet the team/);
 assert.doesNotMatch(h,/Schedule a 30-minute couples consultation|Schedule a free 10-minute consultation/);
});
test('start page contains appointment options; previously published details remain accessible',()=>{
 const h=main(read('how-to-start-therapy'));
 directPair(h);
 assert.equal((h.match(/data-care-option=/g)||[]).length,5);
 assert.doesNotMatch(h,/Three practical steps to schedule|journey-jump|start-step-grid/);
 assert.match(h,/href="\/scheduling-details\/#account-setup"/);
 const details=main(read('scheduling-details'));
 for(const id of ['individual-journey','couples-journey','consultation-call','account-setup','existing-clients','start-steps','start-questions'])assert.match(details,new RegExp('id="'+id+'"'));
 assert.match(details,/Create an account only for yourself/);
 assert.match(details,/one-time diagnostic evaluation/);
 assert.match(read('resources'),/href="\/scheduling-details\//);
});
test('all five bios use the same prose-led layout and keep specific booking destinations',()=>{
 assert.equal(config.clinicians.length,5);
 for(const c of config.clinicians){
  const h=main(read(c.slug));
  assert.match(h,new RegExp('data-standardized-clinician="'+c.slug+'"'));
  directPair(h.match(/<section class="hero mft-clinician-hero"[\s\S]*?<\/section>/)[0],c);
  directPair(h.match(/<section class="section mft-profile-next">[\s\S]*?<\/section>/)[0],c);
  const prose=h.slice(h.indexOf('<div class="section mft-profile-copy">'),h.indexOf('<section class="section mft-education"'));
  assert.match(prose,/<h2>Specialties<\/h2>/);
  assert.doesNotMatch(prose,/<a\b|experience-sidebar|data-linked-topic/);
  assert.match(h,/class="section mft-education"/);
 }
});
test('Gary is removed from generated public pages, scheduler registry and sitemap; the old URL redirects',()=>{
 assert.ok(!fs.existsSync(path.join(dist,'gary-ashley','index.html')));
 assert.ok(!config.clinicians.some(c=>c.slug==='gary-ashley'));
 assert.match(fs.readFileSync(path.join(dist,'_redirects'),'utf8'),/^\/gary-ashley\/ \/team\/ 301$/m);
 const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 for(const f of walk(dist).filter(f=>f.endsWith('.html')||f.endsWith('sitemap.xml')))assert.doesNotMatch(fs.readFileSync(f,'utf8'),/Gary Ashley|gary-ashley|2154633/,f);
});
test('shared appointment-option cards are informational and offer one direct pair',()=>{
 for(const [slug,marker] of [['new-page','id="starting-options"'],['marriage-and-couples-therapy-counseling','id="starting-options"'],['online-therapy-tri-cities-wa','id="optional-consultations"'],['team','aria-labelledby="start-options-title"']]){
  const h=read(slug),section=[...h.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)].find(m=>m[0].slice(0,m[0].indexOf('>')).includes(marker))[0];
  directPair(section);assert.equal(links(section).filter(a=>a.attr.includes('data-mft-booking="true"')).length,1);
 }
});
test('roster grid uses wrapping and centered incomplete rows independent of clinician count',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../src/assets/portraits.css'),'utf8');
 assert.match(css,/\.people-grid,\.mh-team-grid,\.mft-clinician-grid/);
 assert.match(css,/display:flex;flex-wrap:wrap;justify-content:center/);
 assert.doesNotMatch(css,/\[data-clinician-count="6"\]/);
 for(const slug of ['','team'])assert.match(read(slug),/data-clinician-count="5"/);
});
