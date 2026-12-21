'use strict';
// Final composition: shared, direct scheduler paths and consistent clinician bios.
// Clinical service selection remains in SimplePractice.
const scheduling = require('./scheduling-actions');
const core = require('./booking-core');
const {config, decorateHtml} = require('./booking-build');
const presentation = require('./ui/clinician-presentation');
const bios = require('../content/clinician-bio-copy.json');
const sonia = require('../content/sonia-profile.json');
const autumn = require('../content/autumn-profile.json');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const section = ({heading, paragraphs}) => `<section class="experience-prose"><h2>${esc(heading)}</h2>${paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}</section>`;
const references = {
  [sonia.slug]: {
    summary: 'Sonia supports teens, adults, elder adults, and couples who want to better understand their experiences, strengthen resilience, and find sustainable ways forward.',
    sections: sonia.sections.map(s=>s.heading==='My Approach'?{...s,paragraphs:[...s.paragraphs,'In practice, this may mean taking time to notice what happens when stress builds, exploring what you need in difficult moments, and finding small, realistic ways to apply what you learn between sessions.']}:s),
    specialties: sonia.specialties
  },
  [autumn.slug]: {
    summary: autumn.summary,
    sections: [
      {heading:'About Autumn',paragraphs:[autumn.summary,'Whether you are looking for support for yourself or a child, therapy can provide space to make sense of difficult experiences, understand emotional responses, and explore practical ways of coping.']},
      {heading:'My approach', paragraphs:autumn.sections[0].paragraphs},
      {heading:'Working with children, teens, and families',paragraphs:['Children ages 6+, teens, young adults, and adults; experience supporting families.',...autumn.therapyFor.filter(s=>['Parenting and family stress','Behavioral challenges','Emotional regulation'].includes(s.heading)).map(s=>s.text)]},
      {heading:'Working with adults',paragraphs:autumn.therapyFor.filter(s=>['Trauma-related concerns','Identity and cultural concerns'].includes(s.heading)).map(s=>s.text)},
      {heading:'Care philosophy',paragraphs:[autumn.approaches.map(s=>s.text).join(' ')]}
    ],
    specialties:autumn.focusAreas
  }
};
function profile(html, slug) {
  const p = bios[slug] || references[slug];
  if (!p) return html;
  const hero = html.match(/<section class="hero mft-clinician-hero"[\s\S]*?<\/section>/)?.[0];
  if (!hero) throw Error('Missing clinician hero: '+slug);
  const education = html.match(/<section class="section mft-education"[\s\S]*?<\/section>/)?.[0] || '';
  const person = config.clinicians.find(c=>c.slug===slug);
  if (!person) throw Error('Missing clinician booking destination: '+slug);
  const action = placement => scheduling.newButton(person.key).replace('<a ', '<a '+(['emily','autumn'].includes(person.key)?'data-acquisition-appointment="'+placement+'" ':person.key==='sonia'?'data-marketing-appointment="'+placement+'" ':''));
  const actions = action('primary')+scheduling.existingButton();
  const nextActions = action('repeated')+scheduling.existingButton();
  const format = ['emily','autumn'].includes(person.key)?'<p class="acquisition-format" data-acquisition-format>In-person care in Woodinville and telehealth for clients physically in Washington. Confirm the appropriate format and appointment options in SimplePractice.</p>':'';
  const payment = ['emily','autumn','sonia'].includes(person.key)?'<p>Insurance benefits may apply to individual care. Confirm coverage for your clinician, service, plan, and benefits.</p>':'';
  const support = person.key==='autumn'?'<p><a href="'+esc(autumn.booking.contactUrl)+'">Contact the practice about appointments with Autumn</a></p>':'';
  const cleanHero = hero.replace(/<div class="hero-copy">[\s\S]*?<\/section>/, `<div class="hero-copy">${presentation.identity(slug,'h1')}<p class="hero-summary">${esc(p.summary)}</p>${format}<div class="actions">${actions}</div></div></section>`);
  const specialties = `<section class="experience-prose"><h2>Specialties</h2><ul class="mft-profile-specialties">${p.specialties.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul></section>`;
  const note = slug===autumn.slug?'<p>'+esc(autumn.urgentNote)+'</p>':'';
  const body = `<main id="main" data-standardized-clinician="${slug}"${['emily','autumn'].includes(person.key)?' data-acquisition-route="'+slug+'"':''}>${cleanHero}<div class="section mft-profile-copy">${p.sections.map(section).join('')}${specialties}${note}</div>${education}<section class="section mft-profile-next"><h2>Ready to get started?</h2>${payment}<div class="actions">${nextActions}</div><p>An appointment request is not a confirmed appointment.</p>${support}<p><a href="/how-to-start-therapy/">Appointment options</a> · <a href="/check-my-coverage/">Insurance benefits</a></p></section></main>`;
  return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,body);
}
const linkRE = /<a\b([^>]*?)>([\s\S]*?)<\/a>/gi;
function linkType(attrs,body) {
  const href = attrs.match(/\bhref="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&');
  if (!href) return '';
  if (href === scheduling.PORTAL || /data-mft-existing-client="true"/.test(attrs)) return 'returning';
  return core.isAppointment(href,body.replace(/<[^>]*>/g,' '),attrs.match(/data-mft-booking-intent="([^"]+)"/)?.[1]) ? 'new' : '';
}
// Only collapse scheduling choices within an action group. Do not merge separate
// clinician cards with different scheduler identities, or remove unrelated links.
function simplifyGroups(html) {
  return html.replace(/<div\b([^>]*class="[^"]*\b(?:actions|journey-actions|mft-guide-scheduling|mft-schedule-shortcuts-actions)\b[^"]*"[^>]*)>([\s\S]*?)<\/div>/gi,(whole,attrs,body)=>{
    const links=[...body.matchAll(linkRE)].map(m=>({whole:m[0],attrs:m[1],body:m[2],type:linkType(m[1],m[2])})).filter(m=>m.type);
    const fresh=links.filter(m=>m.type==='new'), returning=links.filter(m=>m.type==='returning');
    if (links.length<3 || !fresh.length) return whole;
    const keys=new Set(fresh.map(m=>m.attrs.match(/data-mft-clinician="([^"]+)"/)?.[1]||''));
    if(keys.size>1) return whole;
    const primary=fresh[0];
    let replacement=primary.whole.replace(/>[\s\S]*?<\/a>$/, '>New clients: request an appointment</a>').replace(/\sdata-mft-couples-consultation="true"/,'');
    replacement=replacement.replace(/data-mft-booking-intent="consultation"/,'data-mft-booking-intent="appointment"');
    let rest=body;
    for(const m of links) rest=rest.replace(m.whole,'');
    return `<div${attrs}>${replacement}${returning.length?returning[0].whole:scheduling.existingButton()}${rest}</div>`;
  });
}
function apply(html, slug) {
  html=profile(html,slug);
  // The header and footer should identify the same two scheduling paths.
  const normalizeChrome = region => region.replace(linkRE,(whole,attrs,body)=>{
    const type=linkType(attrs,body);
    if(!type) return whole;
    const action=type==='returning'?'Returning clients: schedule an appointment':'New clients: request an appointment';
    return '<a'+attrs.replace(/\sdata-mft-couples-consultation="true"/,'').replace(/data-mft-booking-intent="consultation"/,'data-mft-booking-intent="appointment"')+'>'+action+'</a>';
  });
  html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,normalizeChrome);
  html=html.replace(/<div class="mft-footer-scheduling">[\s\S]*?<\/div><p>[\s\S]*?<\/p><\/div>/,normalizeChrome);
  // Avoid three header-level choices (the navigation CTA plus two shortcuts).
  // Retain the two shortcuts on standard pages and the new-client navigation
  // CTA + returning-client portal on acquisition pages.
  if(html.includes('class="mft-schedule-shortcuts"')) html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,header=>header.replace(/<a\b[^>]*class="nav-action[^"]*"[^>]*>[\s\S]*?<\/a>/,''));
  else if(!html.includes('class="marketing-returning"')) html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,header=>header.includes('data-mft-existing-client=')?header:header.replace(/(<a\b[^>]*class="nav-action[^"]*"[^>]*>[\s\S]*?<\/a>)/,'$1'+scheduling.existingButton()));

  if (bios[slug] || references[slug]) html=decorateHtml(html, "/"+slug+"/").html;
  if(slug==='scheduling-details') {
    html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,main=>main.replace(linkRE,(whole,attrs,body)=>linkType(attrs,body)?'':whole).replace('<div class="start-intro">','<div class="start-intro"><div class="mft-guide-scheduling">'+scheduling.newButton()+scheduling.existingButton()+'</div>'));
  }
  html=simplifyGroups(html);
  return html;
}
module.exports={apply,profile,simplifyGroups};
