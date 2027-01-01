'use strict';
const fs = require('node:fs'), path = require('node:path');
const {decorateHtml, config} = require('../src/booking-build');
const {indexingEnabled} = require('../src/seo-safety');
const root = path.resolve(__dirname,'..'), dist = path.join(root,'dist');
function walk(d) { return fs.readdirSync(d,{withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(d,e.name)) : [path.join(d,e.name)]); }
const measurementEnabled = false;
for (const [from,to] of [['src/booking-core.js','assets/mft-booking-core.js'],['src/assets/mft-booking.js','assets/mft-booking.js']]) fs.copyFileSync(path.join(root,from), path.join(dist,to));
fs.writeFileSync(path.join(dist,'assets/mft-booking-config.js'), 'window.MFT_BOOKING_CONFIG=' + JSON.stringify({...config,measurementEnabled}).replace(/</g,'\\u003c') + ';\n');
// Remove the superseded one-page query-string forwarding. There is one tracking owner.
const script = path.join(dist,'assets/site.js');
let js = fs.readFileSync(script,'utf8');
const legacy = /;\(\(\)=>\{const q=new URLSearchParams\(location\.search\);const gclid=q\.get\('gclid'\);[\s\S]*?a\.href=u\.toString\(\)\}\)\}\)\(\);/g;
const matches = js.match(legacy) || [];
if (matches.length > 1) throw new Error('Unexpected duplicate legacy attribution scripts; inspect before changing');
if (matches.length) fs.writeFileSync(script,js.replace(legacy,''));
const report = {version:1, measurementEnabled, pages:[], clinicians:config.clinicians.map(c=>({key:c.key,id:c.id,slug:c.slug}))};
require('../src/marketing-improvements').prepare(dist);
for (const file of walk(dist).filter(f=>f.endsWith('.html'))) {
  const relative = path.relative(dist,file).split(path.sep).join('/');
  if (relative === '404.html') {
    fs.writeFileSync(file,require('../src/scheduling-actions').apply(fs.readFileSync(file,'utf8')));
    continue;
  }
  const route = '/' + relative.replace(/index\.html$/,'');
  const mrPrepared = require('../src/marriage-reset').prepare(fs.readFileSync(file,'utf8'),route.replace(/^\/+|\/+$/g,''));
  const cleanHero = require('../src/hero-media').apply(mrPrepared,route.replace(/^\/+|\/+$/g,''));
  const r = decorateHtml(require('../src/start-page').addJourneyLinks(cleanHero),route);
  fs.writeFileSync(file,r.html);
  report.pages.push({route,buttons:r.buttons,widget:r.widget});
}
let headers = fs.readFileSync(path.join(dist,'_headers'),'utf8');
headers = headers.replace(/Referrer-Policy: [^\n]+/g,'Referrer-Policy: no-referrer')
  .replace("script-src 'self';", "script-src 'self' https://widget-cdn.simplepractice.com;")
  .replace("frame-src 'none';", "frame-src https://clientsecure.me https://marriagefamilytherapy.clientsecure.me https://spwidget-marriagefamilytherapy.clientsecure.me;")
  .replace("connect-src 'self';", "connect-src 'self' https://clientsecure.me https://marriagefamilytherapy.clientsecure.me;");
// Install the functional form destination before analytics snapshots the strict
// CSP for excluded pages. The waitlist never grants the Ops analytics origin.
headers = require('../src/couples-family-care').allowConnection(headers);
fs.writeFileSync(path.join(dist,'_headers'),headers);
fs.mkdirSync(path.join(dist,'reports'),{recursive:true});
fs.writeFileSync(path.join(dist,'reports/booking-integration.json'), JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({bookingCorePages:report.pages.length, measurementEnabled, clinicianMappings:config.clinicians.length}));

fs.appendFileSync(path.join(dist,'assets/styles.css'),fs.readFileSync(path.join(root,'src/assets/marriage-reset.css'),'utf8'));

// Assign a fresh CSS address before protected core pages are fingerprinted.
require('./prepare-stylesheet-version').apply(root);
