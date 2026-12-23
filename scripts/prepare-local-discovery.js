'use strict';
// Narrow local-discovery enhancement: contact page only, after booking
// decoration and before the existing validators. Do not alter reviewed
// marketing pages, appointment URLs, tracking, clinician profiles or visible hours.
const fs = require('node:fs');
const path = require('node:path');
const CONTACT = 'https://www.mft.care/therapy-contact-woodinville/';
const OLD = '<b>Schedule a free consultation</b><span>Choose a therapist and reserve a brief introduction.</span>';
const NEW = '<b>New clients: request an appointment</b><span>Choose a therapist and an initial evaluation or consultation, as appropriate.</span>';
const LOCATION = 'https://www.mft.care/#woodinville-office';

function enhanceContact(html) {
  if (!html.includes('<link rel="canonical" href="' + CONTACT + '">')) throw Error('Local discovery: incorrect canonical page');
  const oldCount = html.split(OLD).length - 1;
  const newCount = html.split(NEW).length - 1;
  if (oldCount + newCount !== 1) throw Error('Local discovery: expected exactly one contact booking label');
  html = html.replace(OLD, NEW);
  const schemaPattern = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  let graphs = 0;
  html = html.replace(schemaPattern, (tag, json) => {
    const schema = JSON.parse(json);
    if (!Array.isArray(schema['@graph'])) return tag;
    const org = schema['@graph'].find(n => n['@id'] === 'https://www.mft.care/#organization');
    if (!org || !org.address || !org.telephone) return tag;
    graphs++;
    const existing = schema['@graph'].find(n => n['@id'] === LOCATION);
    if (existing && existing['@type'] !== 'LocalBusiness') throw Error('Local discovery: conflicting office identity');
    const office = {
      '@type': 'LocalBusiness',
      '@id': LOCATION,
      name: org.name,
      url: CONTACT,
      telephone: org.telephone,
      address: org.address,
      parentOrganization: {'@id': org['@id']},
      hasMap: 'https://maps.app.goo.gl/SyW9QMpUgunaTFp19',
      // Owner confirmed these regular published office hours on Dec 23, 2026.
      // Sunday is closed; holiday hours remain separately managed on Google.
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Monday', opens: '09:00', closes: '19:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Tuesday','Wednesday'], opens: '08:00', closes: '19:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Thursday','Friday'], opens: '08:00', closes: '18:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '09:00', closes: '14:00' }
      ]
    };
    if (existing) Object.assign(existing, office);
    else schema['@graph'].push(office);
    org.location = {'@id': LOCATION};
    return '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>';
  });
  if (graphs !== 1) throw Error('Local discovery: expected one practice graph');
  return html;
}

if (require.main === module) {
  const file = path.join(__dirname, '..', 'dist', 'therapy-contact-woodinville', 'index.html');
  fs.writeFileSync(file, enhanceContact(fs.readFileSync(file, 'utf8')));
}
module.exports = { enhanceContact };
