'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/assets/couples-family-care.js'), 'utf8');
const {ENDPOINT, CONFIRMATION} = require('../src/couples-family-care');

function fixture(receive = async () => ({status: 201, json: async () => ({received: true})})) {
  const events = {}, posts = [], timeouts = [], attributes = {};
  const input = value => ({value, validityMessage: '', listeners: {}, setCustomValidity(text) {this.validityMessage = text;}, addEventListener(name, fn) {this.listeners[name] = fn;}});
  const elements = {name: input(' Website Test '), email: input('waitlist-test@example.invalid '), phone: input(' (425) 555-0100 '), acknowledged: {checked: true}, website: input('')};
  const button = {disabled: true, textContent: ''};
  const status = {textContent: '', dataset: {}, focus() {this.focused = true;}};
  const help = {hidden: true};
  const form = {elements, hidden: false, valid: true, resetCount: 0,
    querySelector: () => button,
    addEventListener(name, fn) {events[name] = fn;},
    reportValidity() {return this.valid && !!elements.name.value && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(elements.email.value) && !elements.phone.validityMessage && elements.acknowledged.checked;},
    reset() {this.resetCount++;for (const key of ['name', 'email', 'phone', 'website']) elements[key].value = '';elements.acknowledged.checked = false;},
    setAttribute(name, value) {attributes[name] = value;}, removeAttribute(name) {delete attributes[name];}
  };
  const document = {querySelector(selector) {return {'[data-program-waitlist]': form, '[data-program-status]': status, '[data-program-error-help]': help}[selector];}};
  let generated = 0;
  vm.runInNewContext(source, {document, AbortController,
    crypto: {randomUUID: () => {generated++;return 'c0832c54-512e-4735-ae40-d24add920c71';}},
    setTimeout: fn => {timeouts.push(fn);return timeouts.length;}, clearTimeout: () => {},
    fetch: (url, options) => {posts.push({url, options, body: JSON.parse(options.body)});return receive(url, options);}
  });
  return {form, elements, button, status, help, posts, attributes, timeouts, generated: () => generated,
    submit: () => events.submit({preventDefault() {}})};
}

test('waitlist validates before sending and sends only the agreed contact payload', async () => {
  const f = fixture();
  assert.equal(f.button.disabled, false);
  f.form.valid = false;
  await f.submit();assert.equal(f.posts.length, 0);
  f.form.valid = true;f.elements.phone.value = '555';
  await f.submit();assert.equal(f.posts.length, 0);
  assert.match(f.elements.phone.validityMessage, /seven digits/);
  f.elements.phone.value = '(425) 555-0100';f.elements.phone.listeners.input();
  f.elements.acknowledged.checked = false;
  await f.submit();assert.equal(f.posts.length, 0);
  f.elements.acknowledged.checked = true;
  await f.submit();
  const {url, options, body} = f.posts[0];
  assert.equal(url, ENDPOINT);
  assert.deepEqual(Object.keys(body).sort(), ['acknowledged', 'email', 'name', 'phone', 'requestId', 'website']);
  assert.equal(body.name, 'Website Test');assert.equal(body.email, 'waitlist-test@example.invalid');
  assert.equal(body.acknowledged, true);assert.equal(body.website, '');
  assert.equal(options.credentials, 'omit');assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.redirect, 'error');assert.equal(options.cache, 'no-store');
  assert.equal(f.form.hidden, true);assert.equal(f.form.resetCount, 1);
  assert.equal(f.status.textContent, CONFIRMATION);assert.equal(f.status.focused, true);
});

test('an error, malformed result, or unconfirmed response preserves the form and enables retry', async () => {
  for (const receive of [
    async () => {throw new Error('Network failure');},
    async () => ({status: 503, json: async () => ({received: true})}),
    async () => ({status: 200, json: async () => ({ok: true})}),
    async () => ({status: 201, json: async () => null}),
    async () => ({status: 201, json: async () => {throw new Error('Not JSON');}})
  ]) {
    const f = fixture(receive);await f.submit();
    assert.equal(f.form.hidden, false);assert.equal(f.form.resetCount, 0);
    assert.equal(f.elements.email.value, 'waitlist-test@example.invalid');
    assert.equal(f.button.disabled, false);assert.equal(f.help.hidden, false);
    assert.match(f.status.textContent, /could not confirm/);
    assert.equal(f.status.dataset.state, 'error');
    assert.equal(f.attributes['aria-busy'], undefined);
  }
});

test('receipt is explicit and the idempotency key survives a failed connection and retry', async () => {
  let count = 0;
  const f = fixture(async () => {count++;if (count === 1) throw new Error('Response lost');return {status: 202, json: async () => ({received: true})};});
  await f.submit();await f.submit();
  assert.equal(f.posts.length, 2);
  assert.equal(f.posts[0].body.requestId, f.posts[1].body.requestId);
  assert.equal(f.generated(), 1);
  assert.equal(f.form.hidden, true);assert.equal(f.status.textContent, CONFIRMATION);
});

test('double submit cannot create concurrent requests and timeout remains retryable', async () => {
  let resolve;
  const f = fixture(() => new Promise(done => {resolve = done;}));
  const pending = f.submit();
  assert.equal(f.button.disabled, true);assert.equal(f.attributes['aria-busy'], 'true');
  await f.submit();assert.equal(f.posts.length, 1);
  resolve({status: 200, json: async () => ({received: true})});
  await pending;assert.equal(f.form.hidden, true);

  const timed = fixture((url, options) => new Promise((done, reject) => options.signal.addEventListener('abort', () => reject(new Error('Timed out')))));
  const request = timed.submit();timed.timeouts[0]();await request;
  assert.equal(timed.posts[0].options.signal.aborted, true);
  assert.equal(timed.form.hidden, false);assert.equal(timed.button.disabled, false);
  assert.match(timed.status.textContent, /could not confirm/);
});

test('pages without the program form make no request', () => {
  vm.runInNewContext(source, {document: {querySelector: () => null}, fetch: () => assert.fail('Unexpected network request')});
});
