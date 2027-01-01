"""Actual website controller; intercepted Ops receipt and native scheduling.

Every browser DNS lookup is denied. Any Google request fails. An in-memory
receiver models idempotent receipt; production database proof is separate.
"""
import importlib.util
import json
import mimetypes
import re
import time
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
from ops_handoff_fixture import ENDPOINT, is_handoff_request, validate_handoff, accept_handoff
from measurement_privacy_fixture import (
    CONSENT, CONTROLLER, is_google_url, request_summary,
    assert_advertising_unavailable, assert_no_google_cookies, assert_no_google_dom,
    assert_no_raw_identifier_storage,
)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tmp/ops-handoff'
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'https://www.mft.care'
REQUEST = 'https://marriagefamilytherapy.clientsecure.me/request'
SIGN_IN = 'https://marriagefamilytherapy.clientsecure.me/sign-in'
SOURCE = 'mft.analytics.source.v1'
PRIMARY = 'main a[data-mft-booking="true"][data-mft-booking-intent="appointment"]'
HOME_REQUEST = '.mh-hero a[data-mft-booking-intent="appointment"]'
PAID = '?utm_source=google&utm_medium=cpc&utm_campaign_id=24530528782&utm_adgroup_id=202031516078&utm_creative_id=701234567890&gclid=secret-click&utm_term=private-canary&email=private-canary%40example.invalid'
CSP = re.search(r'Content-Security-Policy: ([^\n]+)', (ROOT / 'dist/_headers').read_text())[1]
spec = importlib.util.spec_from_file_location('mft_scheduling_harness', ROOT / 'tests/scheduling-browser-harness.py')
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)
report = {'passed': False, 'checks': [], 'googleRequests': [], 'scope': 'Built production-origin candidate; real website controller and trusted UI actions; all Ops and SimplePractice traffic intercepted with DNS denied, any Google request fails. Synthetic Ops receipt is not production receipt or SimplePractice verification.'}
active = None
interceptor = None


def guard(route):
    req = route.request
    url = urlsplit(req.url)
    if is_google_url(req.url):
        report['googleRequests'].append(request_summary(req))
        route.abort()
        raise AssertionError('Neither Google loader nor collector may be requested')
    elif is_handoff_request(req):
        payload = validate_handoff(req)
        active.deliveries.append(payload)
        if active.mode == 'unavailable':
            route.abort()
            return
        active.records.setdefault(payload['eventId'], payload)
        if active.mode == 'lost-response' and len(active.deliveries) == 1:
            route.abort()  # Modeled receipt succeeded, but the client lost its response.
            return
        accept_handoff(route)
    elif url.hostname == 'www.mft.care' and req.method in ['GET', 'HEAD']:
        if active and active.mode == 'missing-controller' and url.path == '/assets/mft-analytics.js':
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
    elif url.hostname in ['marriagefamilytherapy.clientsecure.me', 'clientsecure.me'] and req.method == 'GET' and req.is_navigation_request():
        active.destinations.append(req.url)
        route.fulfill(status=200, content_type='text/html', body='<!doctype html><title>Intercepted scheduler</title><link rel="icon" href="data:,"><h1>Intercepted scheduler</h1>')
    else:
        route.abort()


class Case:
    def __init__(self, browser, path='/new-page/', consent='granted', mode=None, signal=None, viewport=None):
        global active
        self.mode = mode
        self.deliveries, self.records, self.destinations, self.errors = [], {}, [], []
        storage = {'cookies': [], 'origins': [{'origin': BASE, 'localStorage': [
            {'name': CONSENT, 'value': consent}
        ] if consent is not None else []}]}
        self.context = browser.new_context(viewport=viewport or {'width': 1440, 'height': 1000}, reduced_motion='reduce', storage_state=storage)
        if signal:
            value = 'true' if signal == 'globalPrivacyControl' else '"1"'
            self.context.add_init_script('Object.defineProperty(Navigator.prototype,' + json.dumps(signal) + ',{get:()=>'+value+'})')
        self.context.on('page', lambda p: p.on('pageerror', lambda error: self.errors.append(str(error))))
        active = self
        self.page = self.context.new_page()
        self.page.goto(BASE + path, wait_until='domcontentloaded')
        assert self.page.locator(CONTROLLER).get_attribute('data-mft-handoff-endpoint') == ENDPOINT
        assert self.page.locator(CONTROLLER).get_attribute('data-mft-google-mode') == 'disabled'
        assert_no_google_dom(self.page)
        if mode != 'missing-controller':
            assert_advertising_unavailable(self.page)
            assert_no_raw_identifier_storage(self.page)
        assert_no_google_cookies(self.context)

    def open(self, selector=PRIMARY):
        # Select/focus only, never activate until go(). This exercises passive
        # inspection and avoids any synthetic booking acknowledgment.
        self.link = self.page.locator(selector).first
        expect(self.page.locator('dialog.mft-consultation-gate')).to_have_count(0)
        self.link.focus()
        return self.link

    def go(self, expected=REQUEST):
        assert self.link.get_attribute('href') == expected
        settle_before_native_navigation(self.page, self.link)
        started = time.monotonic()
        self.link.click()
        self.page.wait_for_url(expected)
        assert time.monotonic() - started < 1.5, 'Measurement delayed native scheduling'

    def wait(self, deliveries=1):
        deadline = time.monotonic() + 8
        while len(self.deliveries) < deliveries and time.monotonic() < deadline:
            self.page.wait_for_timeout(50)
            interceptor.assert_ok()
        assert len(self.deliveries) == deliveries, {'expected': deliveries, 'received': len(self.deliveries)}

    def zero(self):
        self.page.wait_for_timeout(150)
        assert not self.deliveries and not self.records

    def close(self):
        interceptor.assert_ok()
        assert not self.errors, self.errors
        assert not report['googleRequests']
        self.context.close()


def checked(name):
    interceptor.assert_ok()
    assert not active.errors, active.errors
    assert not report['googleRequests']
    report['checks'].append({'name': name, 'pass': True})


def settle_before_native_navigation(page, link):
    # Scrolling a native link into view can start lazy portrait requests. Let
    # the isolated interceptor finish those aborts before destroying the source
    # document, rather than racing its request decisions against navigation.
    # This only settles page resources; it neither alters the trusted activation
    # sequence nor permits any interceptor error or external request.
    link.scroll_into_view_if_needed()
    page.wait_for_load_state('load', timeout=5000)
    page.wait_for_load_state('networkidle', timeout=5000)
    interceptor.assert_ok()


try:
    with sync_playwright() as playwright:
        browser = harness.launch_isolated_chromium(playwright)
        interceptor = harness.install_browser_interceptor(browser, guard)

        # Use the real consent UI and pointer clicks, without seeded consent or
        # forced clicks. The former tall notice blocked the mobile hero button.
        for choice, width, height in [('dismiss', 390, 950), ('deny', 390, 950), ('grant', 390, 950), ('dismiss', 320, 568), ('dismiss', 844, 390), ('dismiss', 320, 320)]:
            case = Case(browser, path='/', consent=None, viewport={'width': width, 'height': height})
            notice = case.page.get_by_role('dialog', name='Analytics privacy choice')
            expect(notice).to_be_visible()
            for name in ['Close analytics notice', 'Decline', 'Allow analytics']:
                expect(notice.get_by_role('button', name=name, exact=True)).to_be_in_viewport(ratio=1)
            if choice == 'dismiss':
                case.page.screenshot(path=str(OUT / f'consent-{width}x{height}.png'))
            disclosure = notice.get_by_role('region', name='How optional analytics work')
            disclosure.focus()
            expect(disclosure).to_be_focused()
            if disclosure.evaluate('(el)=>el.scrollHeight>el.clientHeight'):
                case.page.keyboard.press('End')
                deadline = time.monotonic() + 2
                while disclosure.evaluate('(el)=>el.scrollTop') == 0 and time.monotonic() < deadline:
                    case.page.wait_for_timeout(50)
                assert disclosure.evaluate('(el)=>el.scrollTop') > 0, 'Disclosure must scroll with the keyboard'
            # At the mobile sizes that regressed, scheduling remains clickable
            # with the notice open. Shorter/zoomed layouts offer visible Close,
            # Decline and Allow controls before continuing to the page.
            if height >= 568:
                case.page.locator(HOME_REQUEST).focus()
                expect(case.page.locator('dialog.mft-consultation-gate')).to_have_count(0)
                case.zero()
            if choice == 'dismiss' and (width, height) == (390, 950):
                menu = case.page.get_by_role('button', name='Menu', exact=True)
                menu.click()
                expect(notice).to_be_hidden()
                expect(case.page.locator('header a[href="/how-to-start-therapy/"]')).to_be_visible()
                case.zero()
                menu.click()
                expect(notice).to_be_visible()
                assert case.page.evaluate('window.MFTAnalyticsConsent.status()') == 'unset'
                checked('Mobile navigation temporarily suspends and restores the notice without consent changes')
            notice.locator('[data-choice="' + choice + '"]').click()
            expect(notice).to_have_count(0)
            expected_consent = {'dismiss': 'unset', 'deny': 'denied', 'grant': 'granted'}[choice]
            assert case.page.evaluate('window.MFTAnalyticsConsent.status()') == expected_consent
            assert case.page.evaluate('key=>localStorage.getItem(key)', CONSENT) == (None if choice == 'dismiss' else expected_consent)
            case.zero()
            settings = case.page.get_by_role('button', name='Analytics choices', exact=True)
            settings.click()
            expect(notice).to_be_visible()
            notice.get_by_role('button', name='Close analytics notice').press('Enter')
            expect(settings).to_be_focused()
            assert case.page.evaluate('window.MFTAnalyticsConsent.status()') == expected_consent
            assert case.page.evaluate('key=>localStorage.getItem(key)', CONSENT) == (None if choice == 'dismiss' else expected_consent)
            case.zero()
            case.open(HOME_REQUEST)
            case.zero()
            case.go()
            if choice == 'grant':
                case.wait()
                assert len(case.records) == 1
            else:
                case.zero()
            assert case.destinations == [REQUEST]
            checked(f'Visible {choice} choice at {width}x{height}: accessible notice, pointer scheduling, zero on passive focus, ' + ('one consented handoff' if choice == 'grant' else 'no collection'))
            case.close()

        case = Case(browser, '/new-page/' + PAID)
        original_source = case.page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', SOURCE)
        link = case.open()
        case.zero()
        expect(link).to_be_focused()
        # A site listener cancelling before the booking listener must not count.
        link.evaluate("(el)=>el.addEventListener('click',event=>event.preventDefault(),{once:true})")
        link.click()
        case.zero()
        assert not case.destinations
        checked('Passive focus and prevented activation produce zero first-party handoffs')
        case.go()
        case.wait()
        first = case.deliveries[0]
        assert len(case.records) == 1 and case.destinations == [REQUEST]
        assert first['source'] == 'google' and first['medium'] == 'cpc' and first['campaignId'] == '24530528782'
        assert first['placement'] == 'body'
        checked('Native direct appointment activation produces one minimized paid-source handoff with Google disabled')
        case.page.goto(BASE + '/new-page/', wait_until='domcontentloaded')
        case.page.locator('header a[href="/team/"]').click()
        case.page.wait_for_url(BASE + '/team/')
        saved = case.page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', SOURCE)
        assert saved['campaignId'] == '24530528782' and saved['expiresAt'] == original_source['expiresAt']
        new_page_code = case.page.locator('script[data-mft-page-key]').get_attribute('data-mft-page-key')
        assert case.page.evaluate("localStorage.getItem('mft.newClientAccountAcknowledgment.v1')") is None
        # Use the footer to verify placement and retained paid source.
        link = case.page.locator('footer a[data-mft-booking="true"]:not([data-mft-couples-consultation]):not([data-mft-ten-minute-consultation])').first
        settle_before_native_navigation(case.page, link)
        link.click()
        case.page.wait_for_url(REQUEST)
        case.wait(2)
        assert len(case.records) == 2 and case.deliveries[1]['eventId'] != first['eventId']
        assert case.deliveries[1]['campaignId'] == '24530528782' and case.deliveries[1]['pageCode'] == new_page_code
        assert case.deliveries[1]['placement'] == 'footer'
        checked('Direct scheduling measures a new eligible activation and preserves paid source across internal navigation')
        case.close()

        case = Case(browser)
        # Exercise a direct activation, then start a fresh document visit.
        case.open()
        case.go()
        case.wait()
        case.page.goto(BASE + '/new-page/', wait_until='domcontentloaded')
        link = case.page.locator(PRIMARY).first
        assert case.page.evaluate("localStorage.getItem('mft.newClientAccountAcknowledgment.v1')") is None
        settle_before_native_navigation(case.page, link)
        for activation in [{'modifiers': ['Control']}, {'button': 'middle'}]:
            with case.context.expect_page() as popup:
                link.click(**activation)
            popup.value.wait_for_url(REQUEST)
            expect(case.page.locator('dialog.mft-consultation-gate[open]')).to_have_count(0)
            case.wait(2)
        # The third activation must still navigate; deduplication only affects
        # measurement and must never disable or intercept the native anchor.
        link.click()
        case.page.wait_for_url(REQUEST)
        case.page.wait_for_timeout(200)
        case.wait(2)
        assert len(case.records) == 2 and case.destinations == [REQUEST] * 4
        checked('Repeated trusted Control-click, middle-click and ordinary activation of one native link record one new handoff while all three navigations work')
        case.close()

        case = Case(browser, path='/')
        case.open(HOME_REQUEST)
        case.zero()
        case.go()
        case.wait()
        assert len(case.records) == 1
        checked('One trusted homepage appointment request produces one minimized receipt')
        case.close()

        case = Case(browser)
        link = case.open()
        # Hold only navigation after the real document listener, to exercise
        # a same-visit double-click without destroying the origin document.
        case.page.evaluate("selector => window.addEventListener('click',event=>{if(event.target.closest(selector))event.preventDefault();})", PRIMARY)
        link.dblclick()
        case.wait()
        assert len(case.records) == 1 and not case.destinations
        checked('Two trusted native activations in the same visit produce one first-party handoff')
        case.close()

        case = Case(browser, '/new-page/' + PAID, mode='lost-response')
        go = case.open()
        settle_before_native_navigation(case.page, go)
        with case.context.expect_page() as popup:
            go.click(modifiers=['Control'])
        popup.value.wait_for_url(REQUEST)
        case.wait(2)
        assert case.deliveries[0] == case.deliveries[1] and len(case.records) == 1
        assert case.destinations == [REQUEST]
        checked('A lost first-party response retries the identical ID, UTC timestamp and source; synthetic idempotent receipt stores one record')
        case.close()

        case = Case(browser, '/new-page/' + PAID, mode='lost-response')
        case.page.evaluate('''() => {
          const original=window.setTimeout;
          window.__heldRetry=null;
          window.setTimeout=(fn,delay,...args)=>{
            if(delay===250){window.__heldRetry=()=>fn(...args);return -1;}
            return original(fn,delay,...args);
          };
        }''')
        go = case.open()
        settle_before_native_navigation(case.page, go)
        with case.context.expect_page() as popup:
            go.click(modifiers=['Control'])
        popup.value.wait_for_url(REQUEST)
        case.wait()
        case.page.wait_for_function('typeof window.__heldRetry==="function"')
        other = case.context.new_page()
        other.goto(BASE + '/team/', wait_until='domcontentloaded')
        other.get_by_role('button', name='Analytics choices', exact=True).click()
        other.locator('[data-choice="deny"]').click()
        case.page.wait_for_function('window.MFTAnalyticsConsent.status()==="denied"')
        assert case.page.evaluate('key=>sessionStorage.getItem(key)', SOURCE) is None
        case.page.evaluate('window.__heldRetry()')
        case.page.wait_for_timeout(350)
        assert len(case.deliveries) == 1 and len(case.records) == 1
        assert case.deliveries[0]['consentVersion'] == 'mft.analytics.consent.v4'
        checked('Cross-tab withdrawal clears source and cancels a pending retry without retracting the already received handoff')
        case.close()

        case = Case(browser)
        case.page.locator('a[data-mft-existing-client="true"]').first.click()
        case.page.wait_for_url(SIGN_IN)
        case.zero()
        assert case.destinations == [SIGN_IN]
        checked('Existing-client sign-in remains separate and produces no first-party handoff')
        case.close()

        for consent, signal in [(None, None), ('denied', None), ('granted', 'globalPrivacyControl'), ('granted', 'doNotTrack')]:
            case = Case(browser, consent=consent, signal=signal)
            case.open()
            case.go()
            case.zero()
            assert case.destinations == [REQUEST]
            checked('Native scheduling works without first-party collection: ' + str(signal or consent or 'unset consent'))
            case.close()

        for mode in ['unavailable', 'missing-controller']:
            case = Case(browser, mode=mode)
            case.open()
            case.go()
            assert case.destinations == [REQUEST] and not case.records
            if mode == 'unavailable':
                case.wait()
            else:
                case.zero()
            checked('Native scheduling is independent of ' + mode)
            case.close()

        case = Case(browser)
        case.page.evaluate("() => { window.MFTSchedulingMeasurement.track=()=>{throw new Error('Synthetic optional measurement failure')}; }")
        case.open()
        case.go()
        case.zero()
        assert case.destinations == [REQUEST]
        checked('A measurement runtime exception cannot delay or stop native scheduling')
        case.close()

        case = Case(browser, '/kody-evans-bio/')
        selector = '.mft-schedule-shortcuts a[data-mft-booking="true"][data-spwidget-clinician-id="1701440"]'
        expected = case.page.locator(selector).get_attribute('href')
        assert 'new clients: request an appointment' in case.page.locator(selector).inner_text().lower()
        case.open(selector)
        case.zero()
        case.go(expected)
        case.wait()
        assert len(case.records) == 1 and case.destinations == [expected]
        checked('New-client action keeps its exact native destination and one first-party handoff')
        case.close()

        for slug, clinician in [('emily-johnsrud-bio', '2027366'), ('sonia-hassan-bio', '2065412'), ('autumn-alexander', '2183370')]:
            case = Case(browser, '/' + slug + '/')
            selector = 'main a[data-spwidget-clinician-id="' + clinician + '"]'
            expected = case.page.locator(selector).first.get_attribute('href')
            assert parse_qs(urlsplit(expected).query)['clinicianId'] == [clinician]
            case.open(selector)
            case.go(expected)
            case.wait()
            assert case.destinations == [expected] and clinician not in json.dumps(case.deliveries)
            checked('Native clinician destination preserved without identity in first-party envelope: ' + slug)
            case.close()

        case = Case(browser, '/new-page/' + PAID)
        saved = case.page.evaluate('key => JSON.parse(sessionStorage.getItem(key))', SOURCE)
        case.page.goto(BASE + '/new-page/', wait_until='domcontentloaded')
        assert case.page.evaluate('key => JSON.parse(sessionStorage.getItem(key)).expiresAt', SOURCE) == saved['expiresAt']
        case.page.evaluate('(expiry) => {Date.now=()=>expiry}', saved['expiresAt'])
        case.open()
        case.go()
        case.wait()
        assert case.deliveries[0]['source'] == 'direct' and case.deliveries[0]['medium'] == 'none' and 'campaignId' not in case.deliveries[0]
        checked('First-party collection enforces the original 30-minute source deadline even when the expiry timer is throttled')
        case.close()

        case = Case(browser, '/new-page/' + PAID)
        case.page.locator('.mft-analytics-settings').click()
        case.page.locator('[data-choice="deny"]').click()
        assert case.page.evaluate('key=>sessionStorage.getItem(key)', SOURCE) is None
        case.open()
        case.go()
        case.zero()
        checked('Consent withdrawal clears source state and prevents first-party handoffs while scheduling stays usable')
        case.close()

        browser.close()
        interceptor.assert_ok()
    report['passed'] = True
except Exception as error:
    report['error'] = str(error)
    if active:
        report['failure'] = {'deliveries': active.deliveries, 'destinations': active.destinations, 'pageErrors': active.errors}
        try:
            active.page.screenshot(path=str(OUT / 'failure.png'))
        except Exception:
            pass
    raise
finally:
    if interceptor:
        report['interceptorErrors'] = interceptor.errors
        report['interceptedRequests'] = interceptor.request_count
    (OUT / 'result.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
