"""Exercise the actual waitlist form using local files and synthetic API responses.

Every browser request is intercepted, DNS is denied, and no production lead,
email, analytics event, or appointment is created.
"""
import importlib.util
import json
import mimetypes
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
BASE = 'https://www.mft.care'
ENDPOINT = 'https://ops.mft.care/api/couples-family-care/waitlist'
PAGE = BASE + '/couples-family-care-program/'
OUT = ROOT / 'tmp/couples-family-care'
spec = importlib.util.spec_from_file_location('mft_browser_harness', ROOT / 'tests/scheduling-browser-harness.py')
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    csp = re.search(r'Content-Security-Policy: ([^\n]+)', (DIST / '_headers').read_text())[1]
    state = {'mode': 'failure', 'posts': [], 'other_writes': [], 'errors': [], 'external': []}
    proxy_keys = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']
    saved_proxy = {k: os.environ.pop(k) for k in proxy_keys if k in os.environ}
    try:
        with sync_playwright() as playwright:
            browser = harness.launch_isolated_chromium(playwright)
            context = browser.new_context(viewport={'width': 1280, 'height': 900}, service_workers='block')
            context.add_cookies([{'name': 'test_session', 'value': 'must-not-be-sent', 'url': 'https://ops.mft.care'}])

            def intercept(route):
                request = route.request
                url = urlsplit(request.url)
                if request.url == ENDPOINT:
                    cors = {'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type'}
                    if request.method == 'OPTIONS':
                        route.fulfill(status=204, headers=cors)
                        return
                    assert request.method == 'POST'
                    assert 'cookie' not in request.headers
                    assert 'referer' not in request.headers
                    payload = request.post_data_json
                    assert set(payload) == {'name', 'email', 'phone', 'acknowledged', 'requestId', 'website'}
                    assert payload['acknowledged'] is True
                    assert payload['name'] == 'Website Test'
                    assert payload['email'] == 'waitlist-test@example.invalid'
                    assert payload['website'] == ''
                    state['posts'].append(payload)
                    if state['mode'] == 'network':
                        route.abort('failed')
                    elif state['mode'] == 'failure':
                        route.fulfill(status=503, content_type='application/json', headers=cors, body='{"received":true}')
                    elif state['mode'] == 'unconfirmed':
                        route.fulfill(status=200, content_type='application/json', headers=cors, body='{"ok":true}')
                    else:
                        route.fulfill(status=201, content_type='application/json', headers=cors, body='{"received":true}')
                    return
                if request.method != 'GET':
                    state['other_writes'].append({'method': request.method, 'host': url.hostname, 'path': url.path})
                    route.abort()
                    return
                if url.hostname == 'www.mft.care':
                    file = DIST / url.path.lstrip('/')
                    if url.path.endswith('/'):
                        file = file / 'index.html'
                    if file.is_file() and file.resolve().is_relative_to(DIST.resolve()):
                        headers = {'Content-Security-Policy': csp} if file.suffix == '.html' else {}
                        route.fulfill(status=200, content_type=mimetypes.guess_type(file.name)[0] or 'application/octet-stream', headers=headers, body=file.read_bytes())
                        return
                state['external'].append({'host': url.hostname, 'path': url.path})
                route.abort()

            context.route('**/*', intercept)
            page = context.new_page()
            page.on('pageerror', lambda error: state['errors'].append(str(error)))
            page.goto(PAGE, wait_until='networkidle')
            form = page.locator('[data-program-waitlist]')
            button = form.locator('button[type=submit]')
            expect(button).to_be_enabled()
            button.click()
            assert not state['posts']
            page.locator('#program-name').fill(' Website Test ')
            page.locator('#program-email').fill('not-an-email')
            page.locator('#program-phone').fill('555')
            button.click()
            assert not state['posts']
            page.locator('#program-email').fill('waitlist-test@example.invalid')
            button.click()
            assert not state['posts']
            page.locator('#program-phone').fill('(425) 555-0100')
            button.click()
            assert not state['posts']
            form.locator('[name=acknowledged]').check()
            page.screenshot(path=str(OUT / 'program-desktop.png'), full_page=True)

            status = page.locator('[data-program-status]')
            for mode in ['failure', 'unconfirmed', 'network']:
                state['mode'] = mode
                button.click()
                expect(status).to_contain_text('We could not confirm')
                expect(form).to_be_visible()
                expect(page.locator('#program-email')).to_have_value('waitlist-test@example.invalid')
                expect(button).to_be_enabled()
            assert len(state['posts']) == 3
            assert len({r['requestId'] for r in state['posts']}) == 1
            state['mode'] = 'success'
            button.click()
            expect(form).to_be_hidden()
            expect(status).to_contain_text('request has been received')
            expect(status).to_contain_text('does not reserve an appointment or guarantee a placement')
            assert len(state['posts']) == 4
            assert len({r['requestId'] for r in state['posts']}) == 1
            assert page.evaluate('localStorage.length + sessionStorage.length') == 0
            page.reload(wait_until='networkidle')
            page.set_viewport_size({'width': 375, 'height': 812})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(OUT / 'program-mobile.png'), full_page=True)
            expect(page.locator('#program-name')).to_have_value('')
            assert not state['other_writes']
            assert not state['errors']
            assert not any(re.search(r'google|analytics|doubleclick', r['host'] or '') for r in state['external'])
            context.close()
            browser.close()
    finally:
        os.environ.update(saved_proxy)
    report = {'passed': True, 'scope': 'Local generated pages, all API responses mocked; DNS denied. No production submissions or email delivery verified.',
              'checks': ['required fields and acknowledgment', 'invalid email and phone', 'non-2xx fails even with received:true', '2xx without receipt fails', 'network failure preserves entries', 'retry idempotency key preserved', 'explicit received response clears form', 'no cookies or referrer sent', 'no contact storage or analytics request', 'mobile layout fits viewport'],
              'mockedPostCount': len(state['posts']), 'unexpectedWrites': state['other_writes'], 'pageErrors': state['errors']}
    (OUT / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
