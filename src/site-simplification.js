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
  if (!p) {if(config.clinicians.some(c=>c.slug===slug)) throw Error('Missing standardized clinician bio copy: '+slug);return html;}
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
  const body = `<main id="main" data-standardized-clinician="${slug}"${['emily','autumn'].includes(person.key)?' data-acquisition-route="'+slug+'"':''}>${cleanHero}<div class="section mft-profile-copy">${p.sections.map(section).join('')}${specialties}${note}</div>${education}<section class="section mft-profile-next"><h2>Ready to get started?</h2>${payment}<div class="actions">${nextActions}</div><p>An appointment request is not a confirmed appointment. The service, format, and time are not preselected. If the appropriate appointment is unavailable, contact the practice.</p>${support}<p><a href="/how-to-start-therapy/">Appointment options</a> · <a href="/check-my-coverage/">Insurance benefits</a></p></section></main>`;
  return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,body);
}
const linkRE = /<a\b([^>]*?)>([\s\S]*?)<\/a>/gi;
function linkType(attrs,body) {
  const href = attrs.match(/\bhref="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&');
  if (!href) return '';
  if (href === scheduling.PORTAL || /data-mft-existing-client="true"/.test(attrs) || (['https://marriagefamilytherapy.clientsecure.me','https://marriagefamilytherapy.clientsecure.me/'].includes(href)&&/existing client portal|client portal sign.in/i.test(body))) return 'returning';
  return core.isAppointment(href,body.replace(/<[^>]*>/g,' '),attrs.match(/data-mft-booking-intent="([^"]+)"/)?.[1]) ? 'new' : '';
}
// Canonical actions keep any per-clinician and placement identity, but service
// selection belongs in SimplePractice rather than the marketing page.
const NEW='New clients: request an appointment', RETURNING='Returning clients: schedule an appointment';
function primary(anchor, clinician='') {
  if(!anchor) return scheduling.newButton(clinician);
  let attrs=anchor.match(/^<a\b([^>]*)>/i)[1];
  attrs=attrs.replace(/\sdata-mft-(?:couples-consultation|free-consultation)(?:="[^"]*")?/gi,'')
    .replace(/\sdata-mft-booking-intent="[^"]*"/,'')
    .replace(/\sclass="[^"]*"/,'').replace(/\sdata-ui="[^"]*"/,'');
  if(clinician&&!/data-mft-clinician=/.test(attrs)) attrs+=' data-mft-clinician="'+clinician+'"';
  return '<a class="mft-schedule-button" data-ui="button" data-mft-booking-intent="appointment"'+attrs+'>'+NEW+'</a>';
}
function pairs(region, clinician=''){
  const links=[...region.matchAll(linkRE)].map(m=>({whole:m[0],attrs:m[1],body:m[2],type:linkType(m[1],m[2])})).filter(m=>m.type);
  const fresh=links.filter(m=>m.type==='new');
  if(!fresh.length)return region;
  const keys=new Set(fresh.map(m=>m.attrs.match(/data-mft-clinician="([^"]+)"/)?.[1]||clinician));
  if(keys.size>1)return region;
  const selected=fresh[0];
  let replaced=false;
  return region.replace(linkRE,(whole,attrs,body)=>{
    if(!linkType(attrs,body))return whole;
    if(whole===selected.whole&&!replaced){replaced=true;return primary(whole,clinician)+scheduling.existingButton();}
    return '';
  });
}
// Match actual balanced containers rather than stopping at the first nested div.
function regions(html, tag, predicate, change) {
  const rx=new RegExp('<(/?)'+tag+'\\b[^>]*>','gi'), stack=[], ranges=[];
  for(const m of html.matchAll(rx)){
    if(!m[1])stack.push({start:m.index,open:m[0]});
    else {
      const r=stack.pop();if(!r)continue;
      if(predicate(r.open))ranges.push({...r,end:m.index+m[0].length});
    }
  }
  // Outermost matching regions are enough; nested groups must not be transformed twice.
  const outer=ranges.filter(r=>!ranges.some(x=>x.start<r.start&&x.end>r.end)).sort((a,b)=>b.start-a.start);
  for(const r of outer)html=html.slice(0,r.start)+change(html.slice(r.start,r.end))+html.slice(r.end);
  return html;
}
function simplifyGroups(html,clinician='') {
  return regions(html,'div',open=>/class="[^"]*\b(?:actions|journey-actions|mft-guide-scheduling|mft-schedule-shortcuts-actions|mft-shared-scheduling)\b[^"]*"/.test(open),r=>pairs(r,clinician));
}
function simplifyOptions(html,clinician=''){
  return regions(html,'section',open=>/id="(?:starting-options|optional-consultations)"|aria-labelledby="start-options-title"/.test(open),section=>{
    if(section.includes('data-shared-scheduling'))return section;
    let found=false;
    const content=section.replace(linkRE,(whole,attrs,body)=>{
      if(!linkType(attrs,body))return whole;
      found=true;
      // Previously entire informational cards were links to the same schedule.
      if(/data-ui="card"/.test(attrs))return '<article data-ui="card">'+body.replace(/<span class="mft-card-action">[\s\S]*?<\/span>/,'')+'</article>';
      return '';
    });
    return found?content.replace('</section>','<div class="mft-shared-scheduling" data-shared-scheduling>'+scheduling.newButton(clinician)+scheduling.existingButton()+'</div></section>'):section;
  });
}
function apply(html, slug) {
  const person=config.clinicians.find(c=>c.slug===slug);
  const key=person?.key||'';
  html=profile(html,slug);
  if(slug==='scheduling-details'&&html.includes('class="start-intro"')) {
    html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,main=>main.replace(linkRE,(whole,attrs,body)=>linkType(attrs,body)?(/class="(?:start-button|mft-schedule-button)/.test(attrs)?'':body):whole).replace(/<div class="mft-guide-scheduling">\s*<\/div>/g,'').replace('</h1>','</h1><div class="mft-guide-scheduling">'+scheduling.newButton()+scheduling.existingButton()+'</div>'));
  }
  html=simplifyOptions(html,key);
  html=simplifyGroups(html,key);
  html=regions(html,'section',open=>/class="[^"]*\bmarketing-repeat\b[^"]*"/.test(open),section=>{
    return section.replace(linkRE,(whole,attrs,body)=>linkType(attrs,body)==='new'&&/data-marketing-appointment="repeated"/.test(attrs)?'<div class="mft-shared-scheduling">'+primary(whole,key)+scheduling.existingButton()+'</div>':whole);
  });
  // Use one uncluttered scheduling bar, separate from navigation. On the home
  // page the scheduling choices already appear directly in its hero.
  let navPrimary;
  html=html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/,header=>header.replace(linkRE,(whole,attrs,body)=>{
    if(linkType(attrs,body)==='new'){navPrimary ||= whole;return '';}
    if(linkType(attrs,body)==='returning')return '';
    return whole;
  }));
  let oldBar;
  html=html.replace(/<aside class="(?:mft-schedule-shortcuts|marketing-returning)"[\s\S]*?<\/aside>/g,bar=>{
    oldBar ||= [...bar.matchAll(linkRE)].find(m=>linkType(m[1],m[2])==='new')?.[0];
    return '';
  });
  if(slug!=='')html=html.replace('</header>','</header><aside class="mft-schedule-shortcuts" data-scheduling-actions="20261029" aria-label="Appointment scheduling"><div class="mft-schedule-shortcuts-inner"><div class="mft-schedule-shortcuts-actions">'+primary(navPrimary||oldBar,key)+scheduling.existingButton()+'</div></div></aside>');
  // Footer has a single visible scheduling pair; keep all non-scheduling links.
  html=html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/,footer=>{
    const prior=[...footer.matchAll(linkRE)].find(m=>linkType(m[1],m[2])==='new')?.[0];
    footer=regions(footer,'div',open=>/class="mft-footer-scheduling"/.test(open),()=> '');
    footer=footer.replace(linkRE,(whole,attrs,body)=>linkType(attrs,body)||(/href="\/how-to-start-therapy\/"/.test(attrs)&&/How scheduling works/.test(body))?'':whole).replace(/(?:<br\s*\/?>\s*){2,}/g,'<br>').replace(/<p>\s*<br\s*\/?>/g,'<p>').replace(/<br\s*\/?>\s*<\/p>/g,'</p>');
    return footer.replace(/(<footer\b[^>]*>)/,'$1<div class="mft-footer-scheduling"><h2>Schedule an appointment</h2><div class="mft-schedule-shortcuts-actions">'+primary(prior,key)+scheduling.existingButton()+'</div><p><a href="/how-to-start-therapy/">Appointment options</a></p></div>');
  });
  // The main profile flow is now intentionally informational without lead-in
  // consultation links. Preserve the existing native, clinician-specific path.
  // Discard only aria-describedby references to sections that no longer exist.
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  html=html.replace(/\saria-describedby="([^"]+)"/g,(_,value)=>{
    const remaining=value.split(/\s+/).filter(id=>ids.has(id));
    return remaining.length?' aria-describedby="'+remaining.join(' ')+'"':'';
  });
  return decorateHtml(html,slug?'/'+slug+'/':'/').html;
}
module.exports={apply,profile,simplifyGroups,simplifyOptions};
