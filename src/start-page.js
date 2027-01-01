'use strict';
// October 2 Plaud visual audit: apply the named first-page redesign without
// changing clinical policies, the shared footer, or other page-family layouts.
const SCHEDULE = 'https://marriagefamilytherapy.clientsecure.me/';
const BENEFITS = 'mailto:support@mft.care?subject=Benefits%20verification';
const QUESTION = 'mailto:support@mft.care?subject=Website%20question';
const MR_ACCESS = 'https://ops.mft.care/';
const scheduling = require('./scheduling-actions');
const {costs,renderStartingCosts} = require('./appointment-costs');
const shortConsultation=costs.services.shortConsultation;

function schedulingDetailsMain() {
  return `<main id="main" class="start-guide" data-scheduling-journey="20261025" data-plaud-review="2026-10-02">
  <section class="start-hero" aria-labelledby="start-heading">
    <div class="start-intro">
      <p class="kicker">Marriage.Family.Therapy</p>
      <h1 id="start-heading">Your path into care.</h1>
      <p class="start-lead">Know what to schedule, what each appointment is for, and what happens next. Individual care and couples care have different starting paths.</p>
      <nav class="journey-jump" aria-label="Choose your care journey"><a href="#individual-journey">Individual care</a><a href="#couples-journey">Couples care</a><a href="#starting-costs">Appointment options</a><a href="#consultation-call">Your 10-minute introduction</a><a href="#account-setup">Account and consent</a><a href="#existing-clients">Existing clients</a></nav>
      <a class="start-text-link" href="#start-steps">How to request an appointment <span aria-hidden="true">&darr;</span></a>
    </div>
    <aside class="start-options" id="appointment-options" aria-labelledby="start-options-heading">
      <p class="kicker">Choose where to begin</p><h2 id="start-options-heading">A conversation, or your first appointment.</h2>
      <a class="start-button start-button-gold" href="${SCHEDULE}">Free 10-minute phone or virtual consultation <span aria-hidden="true">&rarr;</span></a>
      <a class="start-button start-button-outline" href="${SCHEDULE}">Request an appointment <span aria-hidden="true">&rarr;</span></a>
      <div class="mft-guide-scheduling">${scheduling.couplesButton()}${scheduling.existingButton()}</div>
      <p class="start-helper">Consultation and new-appointment buttons open SimplePractice scheduling. Existing-client buttons open the Client Portal sign-in. Choose the appointment type there; a request is not a confirmed appointment. For couples, choose either the ${shortConsultation.durationMinutes}-minute consultation in a ${shortConsultation.bookingBlockMinutes}-minute booking block or the 53-minute initial consultation. Separate partner evaluations follow before ongoing sessions.</p>
      <div class="start-benefits" data-benefits-inquiry><h3>Have a benefits question first?</h3><a class="start-button start-button-outline" href="${BENEFITS}">Start a benefits inquiry <span aria-hidden="true">&nearr;</span></a><p class="start-helper">This opens an email to support@mft.care, not an instant benefits result. Ask how to begin; support will provide a secure next step for any required information. Do not include insurance numbers or clinical details in ordinary email.</p><a href="/check-my-coverage/">See how the benefits inquiry works</a></div>
    </aside>
  </section>
  ${renderStartingCosts({context:'all',idPrefix:'starting-costs'})}
    <details class="mft-consultation-choice"><summary>Which consultation length should I choose?</summary><p><strong>10 minutes:</strong> You have a few questions about the process, outcomes, cost, or schedule, or you would like to meet the clinician first.</p><p><strong>26 minutes:</strong> You are unsure what to ask and would like the clinician to guide you through disclosures and questions you may not know to ask. This conversation uses a 30-minute booking block.</p><p><strong>53 minutes:</strong> You know you need support and want time to slow down, be heard, and listen. This can be especially valuable for couples and families. The appointment uses a one-hour block.</p></details>
  <section class="start-section" id="individual-journey" aria-labelledby="individual-journey-heading">
    <div class="start-section-heading"><p class="kicker">For individual clients</p><h2 id="individual-journey-heading">You can begin directly with your evaluation.</h2><p>Neither consultation is required for individual care. Choose an optional conversation first, or go straight to the diagnostic evaluation (90791).</p></div>
    <ol class="start-step-grid journey-grid">
      <li><span class="journey-stage">Optional</span><h3>Talk before you begin</h3><p>A free 10-minute phone or virtual consultation offers a brief introduction. An optional ${shortConsultation.durationMinutes}-minute individual consultation, scheduled in a ${shortConsultation.bookingBlockMinutes}-minute booking block, gives you more time to discuss fit, questions, and the care process. Choose either, both, or neither.</p></li>
      <li><span class="journey-stage">First clinical appointment</span><h3>Diagnostic evaluation (90791)</h3><p>Insurance benefits may apply to the initial individual evaluation. Your clinician gathers information about your concerns, relevant history, needs, and goals. The evaluation helps clarify what is happening and provides the foundation for your treatment plan. Confirm benefits for your clinician and service.</p></li>
      <li><span class="journey-stage">Your ongoing care</span><h3>A measurable treatment plan</h3><p>Together, identify clear goals, an evidence-based approach suited to your needs, and how progress will be measured. Revisit the plan as you work, so appointments remain purposeful and responsive to your goals.</p></li>
    </ol>
    <div class="journey-actions"><a class="start-button start-button-green" href="${SCHEDULE}">Request a diagnostic evaluation <span aria-hidden="true">&rarr;</span></a><a class="start-button start-button-outline" href="${SCHEDULE}">Request a ${shortConsultation.durationMinutes}-minute individual consultation <span aria-hidden="true">&rarr;</span></a></div>
  </section>
  <section class="start-section journey-couples" id="couples-journey" aria-labelledby="couples-journey-heading">
    <div class="start-section-heading"><p class="kicker">For couples</p><h2 id="couples-journey-heading">Start together. Understand each person. Return together.</h2><p>All couples begin with an initial couples consultation: choose a ${shortConsultation.durationMinutes}-minute conversation in a ${shortConsultation.bookingBlockMinutes}-minute booking block or a 53-minute conversation in a one-hour block. Either option meets this first step. An optional free 10-minute phone or virtual introduction may come first, but does not replace the initial couples consultation.</p></div>
    <ol class="start-step-grid journey-grid">
      <li><span class="journey-stage">01 &middot; Required first step</span><h3>Initial couples consultation</h3><p>Meet with your couples therapist for ${shortConsultation.durationMinutes} or 53 minutes to discuss what brings you in, begin aligning goals, and agree on the rhythm and frequency of care. This private-pay introductory appointment is separate from ongoing couples sessions and does not enroll you in the reduced-cost program.</p></li>
      <li><span class="journey-stage">02 &middot; Each partner separately</span><h3>One diagnostic evaluation per partner</h3><p>Each partner has a separate, one-time diagnostic evaluation with the couples therapist. These appointments gather each person&rsquo;s history, concerns, and perspective to help build a treatment plan that reflects both partners&rsquo; goals.</p></li>
      <li><span class="journey-stage">03 &middot; Back together</span><h3>53-minute couples sessions</h3><p>After the initial consultation and both partner evaluations are completed, return together for ongoing 53-minute couples sessions. Work from a shared, measurable treatment plan, using an evidence-based approach suited to your presenting concerns and reviewing progress along the way.</p></li>
    </ol>
    <p class="mft-scheduling-warning"><strong>Ongoing couples sessions follow the initial consultation and a separate evaluation for each partner.</strong> Choose either the 26-minute or 53-minute initial consultation to begin. A 10-minute introduction is optional. Existing individual clients follow this same couples pathway.</p>
    <aside class="journey-note" aria-labelledby="couples-role-heading"><h3 id="couples-role-heading">A couples therapist, not your ongoing individual therapist.</h3><p>The separate diagnostic evaluations are part of the couples assessment. They do not establish ongoing individual therapy with your couples therapist. If you also need individual therapy, that care is with a separate individual therapist.</p><p>Discuss privacy, records, and how information from the individual evaluations is handled with your couples therapist before those appointments. The practice&rsquo;s disclosure and consent process governs those arrangements.</p></aside>
    <div class="journey-actions"><a class="start-button start-button-green" href="${SCHEDULE}">Request an initial couples consultation <span aria-hidden="true">&rarr;</span></a><p>Choose ${shortConsultation.durationMinutes} minutes in a ${shortConsultation.bookingBlockMinutes}-minute booking block or 53 minutes in a one-hour block. Both options satisfy the initial consultation step; the separate partner evaluations still follow.</p></div>
    <p class="start-helper">Couples consultations and couples sessions are private pay. Confirm any applicable coverage for diagnostic evaluations separately; this pathway does not establish insurance eligibility.</p>
  </section>
  <section class="start-section" id="consultation-call" aria-labelledby="consultation-call-heading">
    <div class="start-section-heading"><p class="kicker">Available to all clients</p><h2 id="consultation-call-heading">What to expect from your 10-minute consultation.</h2><p>This optional, free introduction is available to individual clients and couples. It is not a diagnostic evaluation or a therapy session. The calendar may reserve 15 minutes, but the consultation lasts 10 minutes. For couples, it does not replace the initial 26-minute or 53-minute couples consultation.</p></div>
    <div class="journey-call-grid">
      <article><h3>Usually a phone call</h3><p>These consultations are usually by phone. Occasionally, one is arranged through telehealth and you can join virtually using the access instructions provided for your appointment.</p></article>
      <article><h3>Phone is the immediate fallback</h3><p>If the technology does not work immediately, the consultation will be a phone call instead. Keep your phone available and make sure your contact number in SimplePractice is current.</p></article>
      <article><h3>Expect a practice or hidden number</h3><p>The call may display Marriage.Family.Therapy, or it may arrive from a hidden, private, or unknown number. Be ready to answer at your scheduled time.</p></article>
    </div>
    <p class="start-helper">The phone fallback described here applies to the 10-minute consultation. Confirm the format and any interruption plan for clinical appointments with your clinician.</p>
  </section>
  <section class="start-section" id="account-setup" aria-labelledby="account-setup-heading">
    <div class="start-section-heading"><h2 id="account-setup-heading">Your account and consent in SimplePractice.</h2><p>Create an account only for yourself. Use your own name and contact information, and complete only your own consent forms. Formal account setup and clinical consent take place through our secure clinical process in SimplePractice, not on this website.</p></div>
    <div class="journey-call-grid">
      <article><h3>Couples care</h3><p>You may start a request if you will participate; each person completes their own account and consent steps.</p></article>
      <article><h3>Children and legal representatives</h3><p>In Washington, adolescents ages 13–17 may request outpatient behavioral health care without parental consent. If you are requesting care for a child or someone you legally represent, contact M.F.T. to confirm the appropriate consent and account setup. Do not create an account as that person.</p></article>
      <article><h3>Privacy and help with signing up</h3><p>If you feel pressured or unsafe, or need help with privacy, contact our office before using the portal. <a href="tel:+14256590654">Call (425) 659-0654</a> or <a href="/therapy-contact-woodinville/">contact M.F.T.</a>.</p></article>
    </div>
    <p class="start-helper">This information is for your reference. Scheduling buttons open SimplePractice directly; no acknowledgment is required on this website.</p>
  </section>
  ${scheduling.existingSection()}
  <section class="start-section" id="start-steps" aria-labelledby="start-steps-heading">
    <div class="start-section-heading"><p class="kicker">Requesting your appointment</p><h2 id="start-steps-heading">Three practical steps to schedule.</h2></div>
    <ol class="start-step-grid">
      <li><span class="start-number" aria-hidden="true">01</span><h3>Clarify what you are looking for</h3><p>Choose individual or couples care using the paths above. You do not have to choose a therapy approach before contacting us.</p><a class="start-button start-button-green" href="/services/">Explore services <span aria-hidden="true">&rarr;</span></a></li>
      <li><span class="start-number" aria-hidden="true">02</span><h3>Review clinician information</h3><p>Read the profiles and compare who each clinician works with, their focus areas, and their approach.</p><a class="start-button start-button-green" href="/team/">Meet the team <span aria-hidden="true">&rarr;</span></a></li>
      <li><span class="start-number" aria-hidden="true">03</span><h3>Schedule</h3><p>In SimplePractice, choose the clinician, appointment type, and available time. Follow the confirmation and preparation instructions you receive. If the right appointment type is not listed, ask support before choosing a different service.</p><a class="start-button start-button-green" href="${SCHEDULE}">Schedule in SimplePractice <span aria-hidden="true">&rarr;</span></a></li>
    </ol>
  </section>
  <section class="start-section start-faq-section" id="start-questions" aria-labelledby="start-faq-heading">
    <div class="start-section-heading"><p class="kicker">Common questions</p><h2 id="start-faq-heading">A few practical answers.</h2><p>Need help finding the right place to go? Start here.</p></div>
    <div class="start-faq">
      <details><summary>Where do I request a consultation or appointment?</summary><p>The consultation and appointment buttons open our SimplePractice scheduling options in the same tab. Choose the appointment type and clinician there. Appointment requests are not confirmations. If the correct appointment type is not available, contact support rather than selecting a different service.</p></details>
      <details><summary>How do I ask about insurance benefits?</summary><p>Use Start a benefits inquiry to open an email to support@mft.care. This begins an inquiry; it does not instantly verify benefits. Support will provide the secure next step for information needed to review your clinician, service and plan. Leave insurance numbers, dates of birth and clinical details out of ordinary email. A consultation or diagnostic evaluation does not guarantee insurance coverage or payment.</p></details>
      <details><summary>Where do existing clients sign in?</summary><p>Use the <a href="${SCHEDULE}">existing client portal</a> for SimplePractice. The staff Operations link in the footer is separate from ordinary appointment scheduling.</p></details>
      <details><summary>Where can I find Marriage.Reset?</summary><p>Choose <a href="/marriagereset/">Marriage.Reset</a> in the top navigation. That page includes a separate sign-in link for Marriage.Reset clients.</p></details>
    </div>
    <div class="start-support"><div><h3>Have a different question?</h3><p>Contact the support team about the practice or how to get started.</p></div><a class="start-button start-button-green" href="${QUESTION}">Ask support a question <span aria-hidden="true">&nearr;</span></a></div>
  </section>
</main>`;
}

function startMain() {
  return `<main id="main" class="start-guide" data-scheduling-journey="20261025" data-plaud-review="2026-10-02" data-simplified-start>
    <section class="section start-section" id="appointment-options" aria-labelledby="start-heading">
      <h1 id="start-heading">Appointment options</h1>
      <p>Choose whether you are new to our practice or returning for care. You can select the appropriate appointment in SimplePractice.</p>
      <div class="mft-guide-scheduling" id="existing-clients">${scheduling.newButton()}${scheduling.existingButton()}</div>
    </section>
    ${renderStartingCosts({context:'all',idPrefix:'starting-costs'})}
    <details class="mft-consultation-choice"><summary>Which consultation length should I choose?</summary><p><strong>10 minutes:</strong> You have a few questions about the process, outcomes, cost, or schedule, or you would like to meet the clinician first.</p><p><strong>26 minutes:</strong> You are unsure what to ask and would like the clinician to guide you through disclosures and questions you may not know to ask. This conversation uses a 30-minute booking block.</p><p><strong>53 minutes:</strong> You know you need support and want time to slow down, be heard, and listen. This can be especially valuable for couples and families. The appointment uses a one-hour block.</p></details>
    <section class="section start-section mft-start-reference" aria-label="Additional scheduling information">
      <p>For couples, choose a 26-minute or 53-minute initial consultation, then complete one evaluation for each partner before ongoing joint sessions. An appointment request is not a confirmed booking.</p>
      <details><summary>More about scheduling, accounts and consent</summary><p><a id="individual-journey" href="/scheduling-details/#individual-journey">Individual care</a> · <a id="couples-journey" href="/scheduling-details/#couples-journey">Couples care</a> · <a id="returning-couples" href="/scheduling-details/#existing-clients">Returning couples</a></p>
      <p><a id="consultation-call" href="/scheduling-details/#consultation-call">Consultation information</a> · <a id="account-setup" href="/scheduling-details/#account-setup">Account and consent</a> · <a id="start-steps" href="/scheduling-details/#start-steps">Scheduling help</a> · <a id="start-questions" href="/scheduling-details/#start-questions">Common questions</a></p></details>
    </section>
  </main>`;
}

function addJourneyLinks(html) {
  // Shared discovery, before booking decoration and protected-page fingerprints.
  let out=html.replace(/<nav\b[^>]*class="primary-nav"[^>]*>[\s\S]*?<\/nav>/,nav=>nav.includes('href="/how-to-start-therapy/"')?nav:nav.replace('<a href="/services/">','<a href="/how-to-start-therapy/">How to start</a><a href="/services/">'));
  out=out.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/,foot=>foot.includes('href="/how-to-start-therapy/"')?foot:foot.replace('<h2>Start here</h2><p>','<h2>Start here</h2><p><a href="/how-to-start-therapy/">How scheduling works</a><br>'));
  return scheduling.apply(out);
}

function applyPlaudEdits(html, route) {
  if (route === '/scheduling-details/') return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/, schedulingDetailsMain());
  if (route === '/how-to-start-therapy/') {
    if (!/<main\b[^>]*>[\s\S]*?<\/main>/.test(html)) throw new Error('Starting-care page is missing its main region');
    // Replace the complete old body: no breadcrumbs or repeated generic CTA survive.
    return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/, startMain());
  }
  if (route === '/') {
    // Keep the already-established homepage; remove only the redundant closing CTA.
    return html.replace(/<section class="section final-cta reveal">[\s\S]*?<\/section>/, '');
  }
  if (route === '/marriagereset/' && !html.includes('data-mr-client-access')) {
    const anchor = '<a class="button dark" href="/marriage-reset-assessment/">Start the free Marriage.Reset assessment</a>';
    if (!html.includes(anchor)) throw new Error('Marriage.Reset access placement changed; inspect before editing');
    return html.replace(anchor, anchor + `<div class="mr-client-access"><p>Already using Marriage.Reset?</p><a class="start-button start-button-outline" data-mr-client-access href="${MR_ACCESS}">Marriage.Reset client sign-in <span aria-hidden="true">&rarr;</span></a></div>`);
  }
  return html;
}
module.exports = { applyPlaudEdits, startMain, schedulingDetailsMain, addJourneyLinks, SCHEDULE, BENEFITS, QUESTION, MR_ACCESS };
