"""Synthetic direct scheduling checks; all external requests are intercepted."""
import importlib.util
import json
import mimetypes
import re
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect
from measurement_privacy_fixture import CONSENT, is_google_url
from scheduling_confirmation_fixture import assert_direct_scheduling
from publication_browser_fixture import assert_marketing_review_state

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tmp/account-confirmation'
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'https://www.mft.care'
REQUEST = 'https://marriagefamilytherapy.clientsecure.me/request'
SIGN_IN = 'https://marriagefamilytherapy.clientsecure.me/sign-in'
ACK = 'mft.newClientAccountAcknowledgment.v1'
PRIMARY = 'main a[data-mft-booking="true"][data-mft-booking-intent="appointment"]'
HOME_NEW = '.mh-hero a[data-mft-booking-intent="appointment"]'
CSP = re.search(r'Content-Security-Policy: ([^\n]+)', (ROOT / 'dist/_headers').read_text())[1]
spec = importlib.util.spec_from_file_location('mft_scheduling_harness', ROOT / 'tests/scheduling-browser-harness.py')
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)
report = {'passed': False, 'checks': [], 'scope': 'Production-origin built candidate; synthetic measurement observer; browser DNS denied and all external requests intercepted. No Google hits, appointments, account creation or patient data.'}
active = None
interceptor = None


def guard(route):
    request = route.request
    url = urlsplit(request.url)
    if url.hostname == 'www.mft.care' and request.method in ['GET', 'HEAD']:
        if active and active.mode == 'blocked-booking' and url.path == '/assets/mft-booking.js':
            route.abort()
            return
        file = ROOT / 'dist' / url.path.lstrip('/')
        if url.path.endswith('/') or not file.suffix:
            file = file / 'index.html'
        if not file.is_file():
            route.fulfill(status=404, body='Not found')
            return
        route.fulfill(status=200, body=file.read_bytes(), headers={
            'Content-Type': mimetypes.guess_type(str(file))[0] or 'application/octet-stream',
            'Content-Security-Policy': CSP, 'Referrer-Policy': 'no-referrer'})
    elif url.hostname in ['marriagefamilytherapy.clientsecure.me', 'clientsecure.me'] and request.method == 'GET' and request.is_navigation_request():
        active.destinations.append(request.url)
        route.fulfill(status=200, content_type='text/html', body='<!doctype html><title>Intercepted scheduler</title><link rel="icon" href="data:,"><h1>Scheduling navigation intercepted</h1>')
    else:
        if active and is_google_url(request.url):
            active.google_loads.append(request.url)
        route.abort()
        if is_google_url(request.url):
            raise AssertionError('Focused UI tests must not load Google or request its collectors')


class Case:
    def __init__(self, browser, path='/new-page/', width=1440, consent=None, acknowledgment=None, storage=None, mode=None, signal=None, javascript=True):
        global active
        self.mode = mode
        self.events, self.errors, self.destinations, self.google_loads = [], [], [], []
        self.context = browser.new_context(viewport={'width': width, 'height': 844}, reduced_motion='reduce', java_script_enabled=javascript)
        self.context.on('page', self.observe)
        if consent is not None:
            self.context.add_init_script('if (window.top===window && location.origin===' + json.dumps(BASE) + ') localStorage.setItem(' + json.dumps(CONSENT) + ',' + json.dumps(consent) + ')')
        if acknowledgment is not None:
            self.context.add_init_script('if (window.top===window && location.origin===' + json.dumps(BASE) + ') localStorage.setItem(' + json.dumps(ACK) + ',' + json.dumps(acknowledgment) + ')')
        if storage:
            self.context.add_init_script('''(() => {
                const key = %s, get = Storage.prototype.getItem, set = Storage.prototype.setItem;
                Storage.prototype.getItem = function(k) { if(k===key) throw new DOMException('Synthetic blocked storage','SecurityError'); return get.call(this,k); };
                Storage.prototype.setItem = function(k,v) { if(k===key) throw new DOMException('Synthetic blocked storage','QuotaExceededError'); return set.call(this,k,v); };
            })()''' % json.dumps(ACK))
        if mode == 'missing-dialog':
            self.context.add_init_script('HTMLDialogElement.prototype.showModal=undefined')
        if mode == 'throwing-dialog':
            self.context.add_init_script("HTMLDialogElement.prototype.showModal=function(){throw new Error('Synthetic unsupported dialog')}")
        if signal:
            value = 'true' if signal == 'globalPrivacyControl' else "'1'"
            self.context.add_init_script('Object.defineProperty(Navigator.prototype,' + json.dumps(signal) + ',{get:()=>'+value+'})')
        active = self
        self.page = self.context.new_page()
        self.visit(path, javascript=javascript)

    def observe(self, page):
        def console(message):
            if message.text.startswith('MFT_TEST_MEASURE '):
                self.events.append(json.loads(message.text[len('MFT_TEST_MEASURE '):]))
        page.on('console', console)
        page.on('pageerror', lambda error: self.errors.append(str(error)))

    def visit(self, path, javascript=True):
        self.page.goto(BASE + path, wait_until='domcontentloaded')
        if javascript:
            self.page.evaluate('''mode => {
                window.MFTSchedulingMeasurement = {track(names, placement) {
                    console.info('MFT_TEST_MEASURE '+JSON.stringify({names,placement}));
                    if(mode==='throwing-measurement') throw new Error('Synthetic optional measurement failure');
                    if(mode==='stalled-measurement') return new Promise(()=>{});
                }};
                if(mode==='missing-measurement') delete window.MFTSchedulingMeasurement;
            }''', self.mode)

    def value(self, key):
        return self.page.evaluate("key => {try{return localStorage.getItem(key)}catch{return 'storage-blocked'}}", key)

    def gate(self):
        return self.page.locator('dialog.mft-consultation-gate')

    def names(self):
        return [name for event in self.events for name in event['names']]

    def close(self):
        assert not self.errors, self.errors
        interceptor.assert_ok()
        self.context.close()


def checked(name):
    interceptor.assert_ok()
    assert not active.errors, active.errors
    report['checks'].append({'name': name, 'pass': True})


def no_handoff(case):
    assert not case.destinations
    assert 'simplepractice_exit' not in case.names()


def finish(case, selector=PRIMARY, expected=REQUEST, keyboard=False):
    page = case.page
    link = page.locator(selector).first
    assert link.get_attribute('href') == expected
    assert_direct_scheduling(case.page)
    link.scroll_into_view_if_needed()
    page.wait_for_load_state('load')
    page.wait_for_load_state('networkidle')
    started = time.monotonic()
    if keyboard:
        link.focus(); page.keyboard.press('Enter')
    else:
        link.click()
    page.wait_for_url(expected)
    assert time.monotonic() - started < 1.5, 'Native navigation was delayed'
    expect(page.get_by_role('heading', name='Scheduling navigation intercepted')).to_be_visible()
    assert case.destinations == [expected]


try:
    analytics = json.loads((ROOT / 'dist/reports/analytics-integration.json').read_text())
    marketing = json.loads((ROOT / 'dist/reports/marketing-review.json').read_text())
    approved_marketing = json.loads((ROOT / 'content/marketing-improvements-review.json').read_text())
    publication = json.loads((ROOT / 'dist/reports/publication.json').read_text())
    assert analytics['enabled'] is False and analytics['finalVerified'] is True
    assert analytics['googlePages'] == []
    assert publication['context'] == 'production' and publication['indexingEnabled'] is True
    approval = assert_marketing_review_state(marketing, publication, approved_marketing)
    for slug in marketing['routes']:
        html = (ROOT / 'dist' / slug / 'index.html').read_text()
        assert ('data-marketing-candidate=' in html) is approval['candidateRendered'], 'Rendered marketing copy disagrees with its publication gate: '+slug
    normalize = lambda route: '/' if route == '/' else route.rstrip('/')+'/'
    public_routes = {normalize(urlsplit(url).path) for url in publication['expectedSitemapUrls']}
    controllers = set(analytics['controllerPages'])
    assert analytics['controllerEnabled'] is True and controllers
    assert controllers <= public_routes, 'Measurement escaped the published sitemap'
    assert {'/', '/new-page/'} <= controllers, 'Native scheduling measurement test routes are absent'
    for inventory in ['controllerPages', 'opsHandoffPages', 'injected', 'finalPages']:
        assert len(analytics[inventory]) == len(set(analytics[inventory])), 'Duplicate measurement route'
        assert set(analytics[inventory]) == controllers, 'First-party inventories disagree: '+inventory
    draft_routes = {'/'+item['slug'].strip('/')+'/' for item in publication['generatedRoutes'] if item['status'] == 'draft'}
    assert draft_routes.isdisjoint(public_routes), 'Draft pages entered the public sitemap'
    program = '/couples-family-care-program/'
    assert program in public_routes, 'Program page is absent from the production-policy sitemap'
    assert {program, '/check-my-coverage/', '/marriage-reset-assessment/', '/marriagereset/'}.isdisjoint(controllers), 'Sensitive pages received measurement'
    program_html = (ROOT / 'dist/couples-family-care-program/index.html').read_text()
    assert 'data-program-waitlist' in program_html
    assert not re.search(r'data-mft-measurement-controller=|mft-analytics\.js|mft-google-measurement\.js|data-mft-handoff-endpoint=', program_html), 'Program contact form must not receive analytics'
    report['buildBaseline'] = {'firstPartyControllerPages': len(controllers), 'googlePages': 0, 'sitemapUrls': len(public_routes), 'draftRoutes': len(draft_routes), 'marketingApprovalCurrent': approval['publicationApproved'], 'marketingCandidateRendered': approval['candidateRendered'], 'programMeasurementExcluded': True}
    with sync_playwright() as playwright:
        browser = harness.launch_isolated_chromium(playwright)
        interceptor = harness.install_browser_interceptor(browser, guard)
        report['isolation'] = 'Collector DNS preflight failed with ERR_NAME_NOT_RESOLVED before browser-target request interception'

        for width in [320, 390, 1440]:
            for selector, path in [(PRIMARY, '/new-page/'), (HOME_NEW, '/')]:
                case = Case(browser, path=path, width=width)
                page = case.page
                link = page.locator(selector).first
                expect(page.locator('#mft-analytics-consent')).to_be_visible()
                assert case.value(ACK) is None
                link.focus()
                expect(link).to_be_focused()
                no_handoff(case)
                finish(case, selector, keyboard=width == 320)
                assert case.names().count('simplepractice_exit') == 1
                if selector == HOME_NEW:
                    assert case.names().count('appointment_request_click') == 1
                    assert case.names().count('consultation_click') == 0
                checked(f'First-time {selector} at {width}px navigates directly with the optional notice unset')
                case.close()

        for consent in [None, 'denied', 'granted']:
            for acknowledgment in [None, 'acknowledged']:
                case = Case(browser, consent=consent, acknowledgment=acknowledgment)
                assert case.value(ACK) == acknowledgment
                # A background tab leaves the originating document available to
                # verify that no functional preference or consent was written.
                link = case.page.locator(PRIMARY).first
                assert_direct_scheduling(case.page)
                link.scroll_into_view_if_needed()
                case.page.wait_for_load_state('networkidle')
                with case.context.expect_page() as popup:
                    link.click(modifiers=['Control'])
                popup.value.wait_for_url(REQUEST)
                assert case.value(ACK) == acknowledgment
                assert case.value(CONSENT) == consent
                assert case.names().count('simplepractice_exit') == 1
                assert case.destinations == [REQUEST]
                checked(f'Direct modified-click keeps old preference {acknowledgment} and consent {consent} unchanged')
                case.close()

        case = Case(browser, path='/scheduling-details/', width=390)
        expect(case.page.locator('#account-setup')).to_contain_text('Create an account only for yourself')
        expect(case.page.locator('#account-setup')).to_contain_text('each person completes their own account and consent steps')
        expect(case.page.locator('#account-setup')).to_contain_text('Children and legal representatives')
        expect(case.page.locator('#account-setup')).to_contain_text('Formal account setup and clinical consent')
        expect(case.page.locator('#consultation-call')).to_contain_text('does not replace the initial 26-minute or 53-minute couples consultation')
        expect(case.page.locator('#consultation-call')).to_contain_text('hidden number')
        expect(case.page.locator('#account-setup input, #consultation-call input')).to_have_count(0)
        no_handoff(case)
        checked('Both explanations are informational on getting-started, with no extra form')
        case.close()

        for slug, clinician in [('kody-evans-bio','1701440'),('emily-johnsrud-bio','2027366'),('sonia-hassan-bio','2065412'),('autumn-alexander','2183370')]:
            case = Case(browser, path='/'+slug+'/')
            selector = 'main a[data-spwidget-clinician-id="'+clinician+'"]'
            href = case.page.locator(selector).first.get_attribute('href')
            assert parse_qs(urlsplit(href).query)['clinicianId'] == [clinician]
            finish(case, selector, href, keyboard=True)
            assert case.names().count('simplepractice_exit') == 1
            checked('Native clinician destination preserved: ' + slug)
            case.close()

        case = Case(browser)
        finish(case, 'a[data-mft-existing-client="true"]', SIGN_IN)
        assert not case.names()
        checked('Existing client sign-in stays separate and nonconverting')
        case.close()

        for mode in ['blocked-booking', 'missing-dialog', 'throwing-dialog', 'missing-measurement', 'throwing-measurement', 'stalled-measurement']:
            case = Case(browser, mode=mode)
            finish(case)
            checked('Direct native scheduling survives ' + mode)
            case.close()
        case = Case(browser, storage=True)
        finish(case)
        checked('Direct native scheduling survives inaccessible legacy storage')
        case.close()
        case = Case(browser, javascript=False)
        finish(case)
        assert not case.names()
        checked('Static native scheduling works without JavaScript')
        case.close()
        for signal in ['globalPrivacyControl', 'doNotTrack']:
            case = Case(browser, consent='granted', signal=signal)
            finish(case)
            checked(signal + ' does not prevent native scheduling')
            case.close()

        browser.close()
        interceptor.assert_ok()
    report['passed'] = True
except Exception as error:
    report['error'] = str(error)
    if active:
        report['failure'] = {'events': active.events, 'destinations': active.destinations, 'pageErrors': active.errors}
        try:
            active.page.screenshot(path=str(OUT / 'failure.png'))
        except Exception:
            pass
    raise
finally:
    report['checkedAtUtc'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    if interceptor:
        report['interceptorErrors'] = interceptor.errors
        report['interceptedRequests'] = interceptor.request_count
    (OUT / 'result.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))

