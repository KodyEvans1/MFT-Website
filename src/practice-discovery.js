'use strict';

const { SITE, pageUrl } = require('./site-urls');
const organizationId = SITE + '/#organization';
const serviceSlugs = new Set([
  'new-page', 'marriage-and-couples-therapy-counseling', 'childrentherapy',
  'teen-counseling', 'family-therapy-group-counseling', 'new-page-1',
  'online-therapy-washington'
]);
const state = () => ({ '@type': 'State', name: 'Washington', containedInPlace: { '@type': 'Country', name: 'United States' } });

function currentClinicians(clinicians) {
  return clinicians.filter(c => c.index === true && (!c.status || c.status === 'current'));
}

function personNode(c) {
  return { '@type': 'Person', '@id': pageUrl(c.slug) + '#person', name: c.name,
    jobTitle: c.credential, url: pageUrl(c.slug), ...(c.image ? { image: c.image } : {}),
    worksFor: { '@id': organizationId } };
}

// Use the same public clinician data that produces the existing pages. Never
// infer availability, insurance participation, prices, ratings or specialties.
function enrichPracticeGraph(graph, page, clinicians) {
  const org = graph.find(n => n['@id'] === organizationId);
  if (org) {
    org.alternateName = 'M.F.T.';
    org.areaServed = state();
    org.location = { '@type': 'Place', '@id': SITE + '/#woodinville-office',
      name: 'Marriage.Family.Therapy Woodinville office', address: org.address };
  }
  if (page.type === 'home' || page.type === 'team') {
    const people = currentClinicians(clinicians).map(personNode);
    if (org) org.member = people.map(p => ({ '@id': p['@id'] }));
    graph.push(...people);
    if (page.type === 'team') {
      const listId = pageUrl(page.slug) + '#clinicians';
      graph.push({ '@type': 'ItemList', '@id': listId, name: 'Current clinical team',
        itemListElement: people.map((person, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@id': person['@id'] } })) });
      const webPage = graph.find(n => n['@type'] === 'WebPage');
      if (webPage) webPage.mainEntity = { '@id': listId };
    }
  }
  if (serviceSlugs.has(page.slug)) {
    const id = pageUrl(page.slug) + '#service';
    graph.push({ '@type': 'Service', '@id': id, name: page.name, url: pageUrl(page.slug),
      provider: { '@id': organizationId }, areaServed: state() });
    const webPage = graph.find(n => n['@type'] === 'WebPage');
    if (webPage) webPage.mainEntity = { '@id': id };
  }
  return graph;
}

function renderPracticeGuide(clinicians, indexing) {
  const intro = '# Marriage.Family.Therapy\n\nOfficial website: ' + pageUrl() +
    '\n\nMarriage.Family.Therapy provides in-person therapy from one physical office in Woodinville, Washington, and secure telehealth for eligible clients physically located in Washington State. Appointment and insurance workflows use approved secure services. This website is not an emergency service.\n';
  if (!indexing) return intro;
  const link = (title, slug) => '- [' + title + '](' + pageUrl(slug) + ')';
  return [
    intro.trimEnd(), '',
    '## Practice and access',
    '- Woodinville office: 19151 NE 144th Ave, Suite L, Woodinville, WA 98072, USA.',
    '- Practice contact: (425) 659-0654; support@mft.care.',
    '- Use the live secure appointment system for current availability; an appointment request is not a confirmed booking.',
    link('Office and contact', 'therapy-contact-woodinville'),
    link('New-client appointment options', 'how-to-start-therapy'),
    link('Insurance benefits and verification', 'check-my-coverage'),
    '',
    '## Services',
    link('Adult individual therapy', 'new-page'),
    link('Marriage and couples therapy', 'marriage-and-couples-therapy-counseling'),
    link('Child therapy', 'childrentherapy'),
    link('Teen counseling', 'teen-counseling'),
    link('Family therapy', 'family-therapy-group-counseling'),
    link('Premarital counseling', 'new-page-1'),
    link('Online therapy across Washington', 'online-therapy-washington'),
    link('Marriage.Reset. relationship program', 'marriagereset'),
    '',
    '## Current clinicians',
    link('Current team and individual profiles', 'team'),
    ...currentClinicians(clinicians).map(c => link(c.name + ' — ' + c.credential, c.slug)),
    '',
    '## Educational resources',
    link('Therapy resources and guides', 'resources'),
    link('Therapy approaches', 'therapy-approaches'),
    '',
    'Individual clients can start directly with a diagnostic evaluation (90791), or choose an optional introductory consultation. Couples begin with a required couples consultation, then one separate diagnostic evaluation per partner before joint sessions. Insurance benefits vary by clinician, service and plan; couples consultations and joint couples sessions are private pay. Verify current appointment options and coverage using the official website.',
    ''
  ].join('\n');
}

module.exports = { enrichPracticeGraph, renderPracticeGuide };
