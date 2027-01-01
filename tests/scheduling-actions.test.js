'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const actions=require('../src/scheduling-actions'),core=require('../src/booking-core');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const read=slug=>fs.readFileSync(path.join(dist,slug,'index.html'),'utf8');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const pages=()=>walk(dist).filter(f=>f.endsWith('.html')&&!f.endsWith('/assets/mft-ga4-frame.html'));
const plain=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
test('Care pages have the common two-action scheduling bar and footer',()=>{
 for(const f of pages()){
  const h=fs.readFileSync(f,'utf8');
  if(f===path.join(dist,'couples-family-care-program/index.html')){assert.match(h,/Join the Program Waitlist/);assert.doesNotMatch(h,/class="mft-schedule-shortcuts"/);continue;}
  assert.match(h,/data-scheduling-actions="20261029"/,f);
  const footer=h.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];assert.ok(footer,f);
  const labels=['New clients: request an appointment','Returning clients: schedule an appointment'];
  for(const label of labels)assert.equal(footer.split(label).length-1,1,f);
  const bar=h.match(/<aside class="mft-schedule-shortcuts"[\s\S]*?<\/aside>/)?.[0];
  if(f!==path.join(dist,'index.html')){assert.ok(bar,f);for(const label of labels)assert.equal(bar.split(label).length-1,1,f);}
 }
});
test('Existing-client links cannot be rewritten into new-client scheduling or consultation gates',()=>{
 assert.equal(core.isAppointment(actions.PORTAL,'Existing clients: schedule an appointment'),false);
 for(const f of pages())for(const m of fs.readFileSync(f,'utf8').matchAll(/<a\b[^>]*data-mft-existing-client="true"[^>]*>/g)){
  assert.match(m[0],/href="https:\/\/marriagefamilytherapy\.clientsecure\.me\/sign-in"/);
  assert.doesNotMatch(m[0],/data-mft-booking=|data-mft-ten-minute|data-spwidget-|target=/);
 }
});
test('Homepage opening includes two distinct choices and an optional team link',()=>{
 const h=read('').match(/<section class="home-hero[\s\S]*?<\/section>/)[0];
 for(const phrase of ['New clients: request an appointment','Returning clients: schedule an appointment','Meet the team'])assert.ok(h.includes(phrase),phrase);
 assert.doesNotMatch(h,/Schedule a free 10-minute consultation|Schedule a 30-minute couples consultation/);
 assert.equal((read('').match(/class="mft-schedule-shortcuts"/g)||[]).length,0);
});
test('Shared buttons and qualifiers are idempotent',()=>{
 for(const slug of ['','team','how-to-start-therapy','sonia-hassan-bio'])assert.equal(actions.apply(read(slug)),read(slug));
});
test('Couples readiness is explicit, works without JavaScript, and does not assert chart verification',()=>{
 const h=read('scheduling-details'),text=plain(h);
 for(const phrase of ['Ongoing couples sessions follow the initial consultation','26-minute or 53-minute initial consultation','Existing individual clients follow this same couples pathway','separate partner evaluations still follow','Consultation completed, but one or both partner evaluations still needed','not a check of your clinical record'])assert.ok(text.includes(phrase),phrase);
 assert.match(h,/<details class="mft-couples-readiness"><summary>We have completed the consultation and both partner evaluations<\/summary>/);
 assert.match(h,/id="existing-clients"/);assert.match(h,/id="returning-couples"/);
});
test('Added scheduling choices collect no answers or tracking and preserve the existing portal',()=>{
 const source=fs.readFileSync(path.join(root,'src/scheduling-actions.js'),'utf8');
 assert.doesNotMatch(source,/<(?:form|input|textarea|script)\b|localStorage|fetch\(|gtag\(|user_id/);
 assert.match(read(''),/href="https:\/\/marriagefamilytherapy\.clientsecure\.me\/sign-in"/);
 const sensitive=read('marriage-reset-assessment');assert.doesNotMatch(sensitive,/data-mft-measurement-id=/);
});
