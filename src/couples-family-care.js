'use strict';
// Owner-approved January 2027 launch. Pricing and enrollment decisions stay with
// the clinical manager; the public site submits contact-only waitlist requests.
const fs = require('node:fs');
const path = require('node:path');
const SLUG = 'couples-family-care-program';
const ROUTE = '/' + SLUG + '/';
const ENDPOINT = 'https://ops.mft.care/api/couples-family-care/waitlist';
const NAME = 'Couples and Family Care Program';
const CTA = 'Join the Program Waitlist';
const ACKNOWLEDGMENT = 'I understand that I am requesting a place on the waitlist. Submitting this form does not guarantee program acceptance or reserve an appointment. M.F.T. may contact me using the information I provide.';
const CONFIRMATION = 'Thank you. Your program waitlist request has been received. Our support team will contact you about next steps and availability. This request does not reserve an appointment or guarantee a placement.';

function main() {
  return `<main id="main" class="mft-care-program">
    <section class="section mft-care-program-intro" aria-labelledby="program-heading">
      <p class="kicker">Reduced-cost couples and family therapy</p>
      <h1 id="program-heading">${NAME}</h1>
      <p>Our program offers a limited number of reduced-cost placements for couples and families, with 53-minute sessions once a week for a maximum six-month enrollment. Clients may graduate sooner as their care progresses.</p>
      <p>New and existing M.F.T. clients are welcome to request a place on the waitlist. Placement depends on availability and review by our team. Joining the waitlist does not guarantee acceptance or reserve an appointment.</p>
      <a class="button dark" href="#program-waitlist">${CTA}</a>
    </section>
    <section class="section mft-care-program-request" id="program-waitlist" aria-labelledby="program-waitlist-heading">
      <h2 id="program-waitlist-heading">${CTA}</h2>
      <form class="access-form" data-program-waitlist action="${ENDPOINT}" method="post" aria-describedby="program-contact-note" autocomplete="on">
        <p class="form-note" id="program-contact-note">Please provide contact information only. Do not include private clinical details.</p>
        <div class="form-field"><label for="program-name">Name</label><input id="program-name" name="name" type="text" autocomplete="name" maxlength="120" required></div>
        <div class="form-field"><label for="program-email">Email address</label><input id="program-email" name="email" type="email" autocomplete="email" maxlength="254" required></div>
        <div class="form-field"><label for="program-phone">Phone number</label><input id="program-phone" name="phone" type="tel" autocomplete="tel" maxlength="40" required></div>
        <div class="honeypot" aria-hidden="true"><label for="program-website">Leave this field empty</label><input id="program-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
        <label class="form-check"><input name="acknowledged" type="checkbox" value="true" required><span>${ACKNOWLEDGMENT}</span></label>
        <button class="form-submit" type="submit" disabled>${CTA}</button>
        <noscript><p>Please enable JavaScript to send your waitlist request, or contact <a href="mailto:Support@mft.care">Support@mft.care</a> with your name, email address, and phone number.</p></noscript>
      </form>
      <div class="mft-program-status" data-program-status role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></div>
      <p class="mft-program-help" data-program-error-help hidden>If you need help, contact <a href="mailto:Support@mft.care">Support@mft.care</a>. Please include contact information only.</p>
    </section>
  </main>`;
}

function invitation() {
  return `<aside class="mft-program-invitation" aria-label="Reduced-cost couples and family therapy"><h2>${NAME}</h2><p>Reduced-cost couples and family therapy.</p><a class="button dark" href="${ROUTE}">${CTA}</a></aside>`;
}

function apply(html, slug) {
  slug = String(slug || '').replace(/^\/+|\/+$/g, '');
  if (slug === SLUG) {
    html = html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/, main());
    // A program request does not open appointment booking. Retain ordinary site
    // navigation while making the page's prominent actions the actual waitlist.
    html = html.replace(/<aside class="(?:mft-schedule-shortcuts|marketing-returning)"[\s\S]*?<\/aside>/g, '');
    html = html.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, header => header.replace(/<a\b[^>]*class="nav-action[^\"]*"[^>]*>[\s\S]*?<\/a>/, `<a class="nav-action" href="#program-waitlist">${CTA}</a>`));
    html = html.replace(/<div class="mft-footer-scheduling">[\s\S]*?<\/p><\/div>/, `<div class="mft-footer-scheduling"><h2>${NAME}</h2><p><a href="#program-waitlist">${CTA}</a></p></div>`);
    if (!html.includes('/assets/couples-family-care.js')) html = html.replace('</body>', '<script src="/assets/couples-family-care.js" defer></script></body>');
  } else if (['family-therapy-group-counseling', 'services'].includes(slug) && !html.includes('class="mft-program-invitation"')) {
    html = html.replace('</main>', invitation() + '</main>');
  }
  return html;
}

function prepare(dist) {
  const source = path.join(__dirname, 'assets');
  fs.copyFileSync(path.join(source, 'couples-family-care.js'), path.join(dist, 'assets/couples-family-care.js'));
  fs.appendFileSync(path.join(dist, 'assets/styles.css'), fs.readFileSync(path.join(source, 'couples-family-care.css'), 'utf8'));
}

function allowConnection(headers) {
  const directive = headers.match(/connect-src ([^;]+);/);
  if (!directive) throw new Error('Program waitlist requires the shared connect-src policy');
  if (directive[1].trim().split(/\s+/).includes(ENDPOINT)) return headers;
  return headers.replace(directive[0], `connect-src ${directive[1]} ${ENDPOINT};`);
}

module.exports = {SLUG, ROUTE, ENDPOINT, NAME, CTA, ACKNOWLEDGMENT, CONFIRMATION, main, invitation, apply, prepare, allowConnection};
