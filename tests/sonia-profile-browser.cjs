'use strict';
// Local UI verification intercepts native scheduler navigation. A supplied live
// origin is read-only: inspect native destinations without
// activating the links or attempting scheduler navigation. Neither mode establishes
// provider availability, an appointment request, or Google attribution.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const live=Boolean(process.env.SONIA_BASE_URL);
const dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../tmp/'+(live?'sonia-profile-live':'sonia-profile'));
fs.mkdirSync(out,{recursive:true});
async function verifyDirectScheduling(page,link,expected){
 assert.equal(await page.locator('dialog.mft-consultation-gate').count(),0);
 assert.equal(await link.getAttribute('href'),expected);
 if(!live){await link.click();await page.waitForURL(expected);}
}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://local');
 const redirect=fs.readFileSync(path.join(dist,'_redirects'),'utf8').split('\n').map(l=>l.split(/\s+/)).find(r=>r[0]===url.pathname);
 if(redirect){res.writeHead(+redirect[2],{Location:redirect[1]});return res.end();}
 let file=path.resolve(dist,'.'+url.pathname);if(!file.startsWith(dist+path.sep)&&file!==dist){res.writeHead(403);return res.end();}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=process.env.SONIA_BASE_URL || 'http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.CHROME_PATH||process.env.MFT_CHROMIUM||undefined}),cases=[];
 try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:1000}});
  const schedulerAttempts=[],blockedWrites=[];
  await context.route('**/*',route=>{
   const request=route.request(),u=new URL(request.url());
   if(u.hostname==='clientsecure.me'||u.hostname==='marriagefamilytherapy.clientsecure.me'){
    schedulerAttempts.push({method:request.method(),host:u.hostname,path:u.pathname});
    if(live)return route.abort();
    return route.fulfill({contentType:'text/html',body:'<h1>Intercepted scheduler navigation</h1>'});
   }
   if(live&&!['GET','HEAD'].includes(request.method())){blockedWrites.push({method:request.method(),host:u.hostname,path:u.pathname});return route.abort();}
   if(u.origin===base||u.hostname==='images.squarespace-cdn.com')return route.continue();
   return route.abort();
  });
  const page=await context.newPage();
  await page.goto(base+'/team/');await page.locator('a[href="/sonia-hassan-bio/"]').first().click();await page.waitForURL('**/sonia-hassan-bio/');
  await page.getByRole('heading',{name:'About Sonia',exact:true}).waitFor();await page.getByRole('heading',{name:'My Approach',exact:true}).waitFor();
  const approved=require('../content/sonia-profile.json');
  const visibleText=await page.locator('main').textContent();
  for(const section of approved.sections){await page.getByRole('heading',{name:section.heading,exact:true}).waitFor();for(const paragraph of section.paragraphs)assert.ok(visibleText.includes(paragraph),section.heading);}
  for(const specialty of approved.specialties)assert.ok(visibleText.includes(specialty),specialty);
  const geometry=await page.evaluate(async()=>{
   const img=document.querySelector('[data-clinician-hero] img');await img.decode();await document.fonts.ready;
   return {fit:getComputedStyle(img).objectFit,overflow:document.documentElement.scrollWidth>innerWidth+2,loaded:img.naturalWidth>0,treatment:document.querySelector('[data-clinician-hero]').dataset.heroTreatment};
  });assert.deepEqual(geometry,{fit:'contain',overflow:false,loaded:true,treatment:'green-blend'});
  await page.screenshot({path:path.join(out,'sonia-'+width+'.png'),fullPage:true});
  const heroLink=page.locator('[data-clinician-hero] a[data-mft-booking]'),heroDestination=await heroLink.getAttribute('href');
  assert.equal(new URL(heroDestination).hostname,'clientsecure.me');assert.equal(new URL(heroDestination).searchParams.get('clinicianId'),'2065412');
  await verifyDirectScheduling(page,heroLink,heroDestination);
  if(live)assert.equal(schedulerAttempts.length,0,'Live link inspection must not attempt scheduler navigation');
  else assert.equal(new URL(page.url()).searchParams.get('clinicianId'),'2065412');
  assert.equal(context.pages().length,1);
  for(const legacy of ['/new-page-47','/new-page-47/']){
   const response=await context.request.get(base+legacy,{maxRedirects:0});assert.equal(response.status(),301);assert.equal(new URL(response.headers().location,base).pathname,'/sonia-hassan-bio/');
   await page.goto(base+legacy);assert.equal(new URL(page.url()).pathname,'/sonia-hassan-bio/');
  }
  const hero=await page.locator('[data-clinician-hero]').evaluate(e=>({treatment:e.dataset.heroTreatment,heading:e.querySelector('h1').textContent}));assert.equal(hero.heading,'Sonia Hassan');
  // The reviewed candidate preserves Sonia in its header appointment action.
  // Until publication approval, production retains the established general consultation.
  if(width<760)await page.locator('.menu-button').click();
  const candidate=await page.locator('body[data-marketing-candidate]').count();
  const header=page.locator('header a[data-mft-booking]');
  if(candidate){
   assert.equal(await header.getAttribute('data-mft-booking-intent'),'appointment');
   assert.equal(await header.getAttribute('data-spwidget-clinician-id'),'2065412');
   const destination=await header.getAttribute('href');
   assert.equal(new URL(destination).hostname,'clientsecure.me');assert.equal(new URL(destination).searchParams.get('clinicianId'),'2065412');
   await verifyDirectScheduling(page,header,destination);
   if(!live)assert.equal(new URL(page.url()).searchParams.get('clinicianId'),'2065412');
  }else{
   assert.equal(await header.getAttribute('href'),'https://marriagefamilytherapy.clientsecure.me/request');
   await verifyDirectScheduling(page,header,'https://marriagefamilytherapy.clientsecure.me/request');
  }
  if(live){assert.equal(schedulerAttempts.length,0,'No live scheduler request may be attempted');assert.equal(blockedWrites.length,0,'Live verification must not attempt any write');assert.equal(new URL(page.url()).pathname,'/sonia-hassan-bio/');}
  else assert.equal(schedulerAttempts.length,2,'Both local native handoffs must remain covered');
  assert.equal(context.pages().length,1);
  cases.push({width,pass:true,geometry,legacyRedirects:2,soniaId:'2065412',schedulerAttempts:schedulerAttempts.length,blockedWrites:blockedWrites.length,scheduler:live?'direct-link inspection only; no scheduler attempt':'two intercepted native navigations; no provider submission'});await context.close();
 }
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({pass:true,cases,scope:live ? 'Read-only live public profile content and HTTP 301 verification; direct-link inspection, no scheduler navigation; all attempted writes and scheduler requests blocked.' : 'Local candidate with repository redirect rules emulated; both native handoffs exercised with external scheduler responses intercepted.'},null,2)+'\n');
 console.log(JSON.stringify({pass:true,cases}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
