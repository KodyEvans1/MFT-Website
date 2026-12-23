'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { enhanceContact } = require('../scripts/prepare-local-discovery');

const contact = () => fs.readFileSync(path.join(__dirname, '..', 'dist', 'therapy-contact-woodinville', 'index.html'),'utf8');
test('Woodinville contact page has a single linked local office with accurate public business identity', () => {
  const html = contact();
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const offices = graph.filter(x => x['@type'] === 'LocalBusiness');
  assert.equal(offices.length, 1);
  const office = offices[0];
  const org = graph.find(x => x['@id'] === 'https://www.mft.care/#organization');
  assert.equal(office.address.addressLocality, 'Woodinville');
  assert.equal(office.address.addressRegion, 'WA');
  assert.equal(office.address.postalCode, '98072');
  assert.equal(office.telephone, '+1-425-659-0654');
  assert.deepEqual(office.address, org.address);
  assert.equal(office.parentOrganization['@id'], org['@id']);
  assert.equal(org.location['@id'], office['@id']);
  assert.equal(office.url, 'https://www.mft.care/therapy-contact-woodinville/');
  assert.equal(office.hasMap, 'https://maps.app.goo.gl/SyW9QMpUgunaTFp19');
  assert.deepEqual(office.openingHoursSpecification.map(({dayOfWeek, opens, closes})=>[dayOfWeek, opens, closes]), [
    ['Monday','09:00','19:00'], [['Tuesday','Wednesday'],'08:00','19:00'],
    [['Thursday','Friday'],'08:00','18:00'], ['Saturday','09:00','14:00']
  ]);
  assert.ok(!Object.hasOwn(office, 'aggregateRating'), 'do not self-publish Google ratings');
});
test('contact booking label supports direct evaluation and preserves booking URL; repeat build is idempotent', () => {
  const html = contact();
  assert.match(html, /<a\b[^>]*href="https:\/\/marriagefamilytherapy\.clientsecure\.me\/request"[^>]*><b>New clients: request an appointment<\/b><span>Choose a therapist and an initial evaluation or consultation, as appropriate\.<\/span><\/a>/);
  assert.doesNotMatch(html, /<b>Schedule a free consultation<\/b>/);
  assert.equal(enhanceContact(html), html);
  assert.throws(() => enhanceContact('<html></html>'), /incorrect canonical/);
});
