'use strict';
// Public appointment guidance. Keep owner-supplied fees in the internal source record only.
// No service IDs, clinical records, scheduler
// preselection, availability claims or measurement behavior belong in this view.
const costs=require('../content/appointment-starting-costs.json');
const contexts=new Set(['individual','couples','all']);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function renderStartingCosts({context='all',idPrefix='starting-costs'}={}){
 if(!contexts.has(context))throw Error('Unknown starting-cost context');
 if(typeof idPrefix!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(idPrefix))throw Error('Invalid starting-cost section ID');
 const s=costs.services;
 const shortRole=context==='individual'?'Optional for individual care; you may request the evaluation directly.':context==='couples'?
  'Couples may choose this or the 53-minute initial consultation, before each partner has a separate evaluation and before ongoing joint sessions.':
  'Optional for individual care. Couples may choose this or the 53-minute initial consultation before each partner\'s separate evaluation and ongoing joint sessions.';
 const cards=[
  {key:'complimentary-introduction',title:'Complimentary '+s.introduction.durationMinutes+'-minute introduction',detail:'Phone or virtual.',text:'An optional, brief conversation about fit and the care process. It is not a diagnostic evaluation or therapy session.'},
  {key:'short-consultation',title:s.shortConsultation.durationMinutes+'-minute consultation',detail:'Scheduled in a '+s.shortConsultation.bookingBlockMinutes+'-minute booking block.',text:shortRole+' This is a consultation, not a therapy session or diagnostic evaluation.'}
 ];
 if(context!=='couples'){
  const evaluation={key:'individual-evaluation',title:'Initial individual evaluation',detail:'Your first clinical appointment (90791).',text:'Neither optional consultation is required. Insurance benefits may apply. Coverage depends on the clinician, service, plan and benefits; verify benefits before care.'};
  if(context==='individual')cards.unshift(evaluation);else cards.push(evaluation);
 }else cards.unshift(cards.pop());
 if(context!=='individual'){
  cards.push({key:'couples-hour-consultation',title:'53-minute initial couples consultation',detail:'Scheduled in a one-hour appointment block. Private pay.',text:'Choose this or the 26-minute consultation for your first couples appointment. Separate partner evaluations still follow. This introductory appointment does not enroll you in the reduced-cost program.'});
  cards.push({key:'reduced-cost-program',title:'Couples and Family Care Program',detail:'Reduced-cost couples and family therapy.',text:'New and existing clients may request a place on the waitlist. This is separate from booking an introductory consultation.',program:true});
 }
 const heading=context==='individual'?'Ways to begin individual care.':context==='couples'?'Choose your first couples appointment.':'Choose an appointment.';
 const intro=context==='individual'?'Begin with your evaluation, or choose an optional conversation first.':context==='couples'?'Either the 26-minute or 53-minute consultation meets the initial couples consultation step.':'Match the appointment to the step you intend to take.';
 const articles=cards.map(card=>`<article class="mft-starting-cost-card${card.program?' mft-starting-cost-program':''}" data-care-option="${card.key}" aria-labelledby="${idPrefix}-${card.key}"><h3 id="${idPrefix}-${card.key}">${esc(card.title)}</h3><p class="mft-starting-cost-detail">${esc(card.detail)}</p><p>${esc(card.text)}</p>${card.program?'<a href="/couples-family-care-program/">Join the Program Waitlist</a>':''}</article>`).join('');
 const partnerNote=context==='individual'?'':" Couples consultations and couples sessions are private pay. Ask about coverage for separate partner evaluations.";
 return `<section class="section mft-starting-costs" id="${idPrefix}" data-starting-costs="${context}" aria-labelledby="${idPrefix}-title"><div class="section-heading"><p class="kicker">Appointment options</p><h2 id="${idPrefix}-title">${heading}</h2><p>${intro}</p></div><div class="mft-starting-cost-grid">${articles}</div><p class="mft-starting-cost-note">${esc(partnerNote)} An appointment request is not a confirmed booking. <a href="/check-my-coverage/">Ask about insurance benefits</a>.</p></section>`;
}

module.exports={costs,renderStartingCosts};
