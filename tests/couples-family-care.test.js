'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const program = require('../src/couples-family-care');
const dist = path.resolve(__dirname, '../dist');
const read = slug => fs.readFileSync(path.join(dist, slug, 'index.html'), 'utf8');

test('program is a separate waitlist with two public paragraphs and no private enrollment policies', () => {
  const html = read(program.SLUG);
  const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0];
  const intro = main.match(/<section[^>]*mft-care-program-intro[\s\S]*?<\/section>/)[0];
  assert.equal((intro.match(/<p>/g) || []).length, 2);
  assert.match(intro, /53-minute sessions once a week for a maximum six-month enrollment/);
  assert.match(intro, /New and existing M\.F\.T\. clients/);
  assert.doesNotMatch(main, /\$\d|cancell?ation|no.show fee|late fee|Marriage\.Reset|supervision|safety assessment|clinician discretion|before enrollment|clientsecure\.me/i);
  assert.ok(html.includes('rel="canonical" href="https://www.mft.care' + program.ROUTE + '"'));
  assert.equal((main.match(/<form\b/g) || []).length, 1);
  assert.match(main, /data-program-waitlist/);
  assert.ok(main.includes(program.ACKNOWLEDGMENT));
  assert.doesNotMatch(html, /data-mft-analytics|mft-google-measurement\.js|googletagmanager\.com\/gtag/);
  assert.doesNotMatch(main, /<textarea\b|data-netlify=/);
  const inputs = [...main.matchAll(/<input\b[^>]*\bname="([^"]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(inputs, ['acknowledged', 'email', 'name', 'phone', 'website']);
});

test('program has discovery links and the consultation helper is collapsed', () => {
  for (const slug of ['how-to-start-therapy', 'marriage-and-couples-therapy-counseling', 'family-therapy-group-counseling', 'services']) {
    assert.ok(read(slug).includes('href="' + program.ROUTE + '"'), slug);
  }
  const guide = read('how-to-start-therapy');
  assert.match(guide, /<details class="mft-consultation-choice"><summary>Which consultation length should I choose\?/);
  assert.doesNotMatch(guide, /<details[^>]*class="mft-consultation-choice"[^>]*\bopen/);
  const costs = require('../content/appointment-starting-costs.json').services;
  assert.equal(costs.couplesHourConsultation.feeUsd, 155);
  assert.equal(costs.reducedCostCouplesFamily.feeUsd, 155);
  assert.equal(costs.shortConsultation.feeUsd, 75);
});

test('rendered sources do not require the short option instead of either initial consultation', () => {
  const walk = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  for (const file of walk(dist).filter(f => f.endsWith('.html'))) {
    const text = fs.readFileSync(file, 'utf8').replace(/<[^>]*>/g, ' ');
    assert.doesNotMatch(text, /required short (?:couples )?consultation|short required consultation|required 30-minute couples consultation|Choose the 30-minute couples consultation|All couples start with a paid short consultation|does not automatically replace this required preparation/i, file);
  }
});

test('waitlist API is permitted by CSP while contact requests do not use tracking or browser storage', () => {
  const headers = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
  assert.ok(headers.match(/connect-src [^;]+;/)[0].includes(program.ENDPOINT));
  const js = fs.readFileSync(path.join(__dirname, '../src/assets/couples-family-care.js'), 'utf8');
  assert.match(js, /credentials: 'omit'/);
  assert.match(js, /referrerPolicy: 'no-referrer'/);
  assert.match(js, /result\.received !== true/);
  assert.doesNotMatch(js, /(?:localStorage|sessionStorage)\.|gtag\(|dataLayer|sendBeacon|console\./);
  assert.ok(js.includes(program.CONFIRMATION));
});

test('functional waitlist permission precedes restricted CSP snapshots without allowing the whole Ops origin', () => {
  const csp = require('../src/google-measurement-csp');
  const base = "/*\n  Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self' https://ops.mft.care;\n";
  const allowed = program.allowConnection(base);
  assert.equal(program.allowConnection(allowed), allowed);
  const sources = allowed.match(/connect-src ([^;]+);/)[1].trim().split(/\s+/);
  assert.deepEqual(sources, ["'self'", program.ENDPOINT]);
  const {headers, restrictedPolicy} = csp.permitGoogle(allowed);
  assert.ok(restrictedPolicy.includes(program.ENDPOINT));
  assert.equal(csp.removeGooglePermission(headers).includes(program.ENDPOINT), true);
  assert.doesNotMatch(restrictedPolicy, /googletagmanager|google-analytics|doubleclick/);
  assert.throws(() => program.allowConnection('/*\n  Referrer-Policy: no-referrer\n'), /connect-src/);
});
