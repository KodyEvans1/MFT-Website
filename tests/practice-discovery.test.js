'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pageUrl } = require('../src/site-urls');
const { enrichPracticeGraph, renderPracticeGuide } = require('../src/practice-discovery');
const clinicians = [
  {name: 'Current Clinician', slug: 'current-clinician', credential: 'LMFT', index: true},
  {name: 'Former Clinician', slug: 'former-clinician', credential: 'LMFT', index: true, status: 'former'},
  {name: 'Unpublished Clinician', slug: 'unpublished-clinician', index: false}
];
const organizationId = pageUrl() + '#organization';
function base(page) { return [
  {'@type':'Organization','@id': organizationId, address: {'@type': 'PostalAddress', addressLocality: 'Woodinville'}},
  {'@type':'WebPage','@id': pageUrl(page.slug) + '#webpage'}
]; }
test('team graph links only current public clinicians to one practice identity', () => {
  const page = {type: 'team', slug: 'team'};
  const graph = enrichPracticeGraph(base(page), page, clinicians);
  const org = graph[0]; const people = graph.filter(n => n['@type'] === 'Person');
  assert.equal(org.areaServed.name, 'Washington');
  assert.equal(org.location.address.addressLocality, 'Woodinville');
  assert.equal(people.length, 1);
  assert.equal(people[0].name, 'Current Clinician');
  assert.equal(people[0].worksFor['@id'], organizationId);
  assert.equal(org.member[0]['@id'], people[0]['@id']);
  assert.equal(graph.find(n => n['@type'] === 'ItemList').itemListElement[0].item['@id'], people[0]['@id']);
  assert.equal(graph[1].mainEntity['@id'], pageUrl('team') + '#clinicians');
});
test('one statewide service is linked to the same practice, no draft retreat service', () => {
  const page = {type: 'online', slug: 'online-therapy-washington', name: 'Online Therapy in Washington'};
  const graph = enrichPracticeGraph(base(page), page, clinicians);
  assert.equal(graph.find(n => n['@type'] === 'Service').provider['@id'], organizationId);
  const draft = {type: 'service', slug: 'new-page-2', name: 'Couples Retreat'};
  assert.equal(enrichPracticeGraph(base(draft), draft, clinicians).some(n => n['@type'] === 'Service'), false);
});
test('production guide contains canonical official links and avoids promising availability or coverage', () => {
  const guide = renderPracticeGuide(clinicians, true);
  assert.ok(guide.includes(pageUrl('current-clinician')));
  assert.ok(!guide.includes('Former Clinician'));
  assert.ok(!guide.includes('Unpublished Clinician'));
  assert.ok(guide.includes('not a confirmed booking'));
  assert.ok(guide.includes('vary by clinician, service and plan'));
  assert.ok(guide.includes('private pay'));
  assert.ok(guide.includes(pageUrl('how-to-start-therapy')));
  assert.ok(guide.includes(pageUrl('online-therapy-washington')));
});
test('preview guide stays minimal', () => {
  const guide = renderPracticeGuide(clinicians, false);
  assert.ok(!guide.includes('Current Clinician'));
  assert.ok(!guide.includes('## Services'));
});
