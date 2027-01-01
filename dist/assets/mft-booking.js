/* Native SimplePractice scheduling links without a website acknowledgment gate. */
(function () {
  'use strict';
  const core = window.MFTBookingCore, config = window.MFT_BOOKING_CONFIG;
  if (!core || !config || window.__MFT_BOOKING__) return; // Static links already work without this enhancement.
  window.__MFT_BOOKING__ = true;
  const routeClinician = core.clinicianForPath(config, location.pathname);
  document.querySelectorAll('a[href]').forEach(a => {
    if (a.hasAttribute('data-mft-booking-fallback') || a.dataset.mftExistingClient === 'true') return;
    if (!core.isAppointment(a.href, a.textContent, a.dataset.mftBookingIntent)) return;
    const explicit = config.clinicians.find(c => c.key === a.getAttribute('data-mft-clinician'));
    const clinician = explicit || (a.closest('header, footer') ? null : routeClinician);
    a.removeAttribute('data-spwidget-clinician-id'); a.removeAttribute('data-spwidget-scope-global');
    a.removeAttribute('data-spwidget-autobind'); a.removeAttribute('target');
    a.href = core.destination(config, clinician);
    a.setAttribute('rel', 'noopener noreferrer');
    Object.entries(core.attributes(config, clinician)).forEach(([k,v]) => a.setAttribute(k,v));
    const consultationContext=(a.closest('[data-ui="card"],.option-card')?.textContent||'')+' '+(a.textContent||'');
    if (a.dataset.mftBookingIntent!=='appointment'&&/free\s*(?:10[- ]minute\s*)?(?:phone\s*)?consultation|10[- ]minute|meet-and-greet|phone introduction/i.test(consultationContext)) a.dataset.mftTenMinuteConsultation='true';
  });
  function placement(a){return a.closest('header')?'header':a.closest('footer')?'footer':'body';}
  function genericHandoff(a,url=a.href){
    // This local boolean is the only booking detail offered to the conditional
    // Google bridge. A clinician consultation can share the generic event name.
    return url==='https://marriagefamilytherapy.clientsecure.me/request'&&
      !a.hasAttribute('data-mft-clinician')&&!a.hasAttribute('data-spwidget-clinician-id');
  }
  function measure(names,a,googleGenericHandoff=false){
    // Measurement is optional and cannot cancel, replace, or delay navigation.
    try{window.MFTSchedulingMeasurement?.track(names,placement(a),undefined,{googleGenericHandoff});}catch{}
  }
  // Repeated activations during one visible visit share a native handoff. A
  // demonstrated hidden-to-visible return permits a new deliberate activation;
  // a background new tab, focus alone or elapsed time does not reset the set.
  // This state never leaves the page or prevents the anchor's default action.
  let completedNativeLinks=new WeakSet();
  let nativeDocumentHidden=false;
  function newNativeVisit(){completedNativeLinks=new WeakSet();nativeDocumentHidden=false;}
  window.addEventListener('pageshow',e=>{if(e.persisted)newNativeVisit();});
  document.addEventListener('visibilitychange',e=>{
    if(e.isTrusted!==true)return;
    if(document.visibilityState==='hidden')nativeDocumentHidden=true;
    else if(document.visibilityState==='visible'&&nativeDocumentHidden)newNativeVisit();
  });
  function handoff(e,a,names,googleGenericHandoff=genericHandoff(a),deduplicateNative=false){
    if(e.defaultPrevented||e.isTrusted!==true||e.button>1)return;
    if(deduplicateNative){
      if(completedNativeLinks.has(a))return;
      completedNativeLinks.add(a);
    }
    measure(names,a,googleGenericHandoff);
  }
  function bookingLink(e){
    const a=e.target.closest&&e.target.closest('a[data-mft-booking="true"]');
    return a&&a.dataset.mftExistingClient!=='true'&&core.isAppointment(a.href,a.textContent,a.dataset.mftBookingIntent)?a:null;
  }
  function diagnostic(a){
    const consultation=a.dataset.mftBookingIntent==='consultation'||(a.dataset.mftBookingIntent!=='appointment'&&(a.dataset.mftTenMinuteConsultation==='true'||a.dataset.mftCouplesConsultation==='true'||/\bconsultation\b/i.test(a.textContent)));
    return consultation?'consultation_click':a.hasAttribute('data-spwidget-clinician-id')?'clinician_schedule_click':'appointment_request_click';
  }
  function normalBookingClick(e){
    const a=bookingLink(e);
    if(a)handoff(e,a,[diagnostic(a),'simplepractice_exit'],genericHandoff(a),true);
  }
  document.addEventListener('click',normalBookingClick);
  document.addEventListener('auxclick',e=>{if(e.button===1)normalBookingClick(e);});
})();
