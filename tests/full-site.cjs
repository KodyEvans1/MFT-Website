'use strict';
// Real repository inputs, isolated build directories. Never publishes a deployment.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const program = require('../src/couples-family-care');
const root = path.resolve(__dirname, '..');
const results = [];
for (const [name, flag, context, googleFlag, opsFlag, syntheticReview = false] of [
  ['preview-default', 'false', 'deploy-preview', 'false', 'false'],
  ['preview-accidental-enable', 'true', 'deploy-preview', 'true', 'true'],
  ['production-policy-rehearsal', 'true', 'production', 'false', 'true'],
  ['production-google-flag-misconfigured', 'true', 'production', 'true', 'true'],
  ['production-without-ops-blocked-google', 'true', 'production', 'true', 'false'],
  ['production-google-only-synthetic-review', 'true', 'production', 'true', 'false', true]
]) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mft-full-site-'));
  try {
    for (const dir of ['src', 'scripts', 'content', 'reports'])
      fs.cpSync(path.join(root, dir), path.join(work, dir), { recursive: true });
    // Write a synthetic decision only inside the disposable rehearsal directory.
    // This never changes the checked-in policy or approves production collection.
    if (syntheticReview) {
      const hash = relative => createHash('sha256').update(fs.readFileSync(path.join(work, relative))).digest('hex');
      fs.writeFileSync(path.join(work, 'content/google-measurement-policy.json'), JSON.stringify({
        version:2, status:'approved-reviewed-scope', approvedRoutes:['/', '/about/'], approvedEvents:['simplepractice_exit'],
        reason:'Synthetic isolated build fixture only, never production approval.',
        review:{decision:'permitted', decisionReference:'tests/synthetic-review-only-do-not-publish',
          flowSha256:hash('content/google-measurement-flow.json'), runtimeSha256:hash('src/assets/mft-google-measurement.js'),
          networkEvidenceSha256:createHash('sha256').update('Synthetic build evidence only').digest('hex')}
      }, null, 2)+'\n');
    }
    const env = { ...process.env, SITE_INDEXING_ENABLED: flag, CONTEXT: context,
      GA4_BASIC_MEASUREMENT_ENABLED:googleFlag, OPS_HANDOFF_COLLECTION_ENABLED:opsFlag };
    delete env.NETLIFY_PREVIEW_SERVER;
    const build = spawnSync(process.execPath, ['scripts/build-site.js'], {
      cwd: work, env, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 120000
    });
    if (build.error || build.status !== 0) throw new Error(`${name} failed: ${build.error?.message || ''}\n${build.stderr}\n${build.stdout}`);
    const read = name => JSON.parse(fs.readFileSync(path.join(work, 'dist/reports', name), 'utf8'));
    const publication = read('publication.json'), validation = read('validation.json'), expansion = read('seo-expansion.json'), analytics = read('analytics-integration.json');
    assert.deepEqual(validation.errors, []);
    const googleActive = syntheticReview && context === 'production' && googleFlag === 'true';
    const opsActive = context === 'production' && opsFlag === 'true';
    assert.equal(analytics.enabled, googleActive);
    assert.deepEqual(analytics.allowedRoutes, syntheticReview ? ['/', '/about/'] : []);
    assert.deepEqual(analytics.allowedEvents, syntheticReview ? ['simplepractice_exit'] : []);
    assert.deepEqual(analytics.googlePages, googleActive ? ['/', '/about/'] : []);
    assert.equal(analytics.measurement.consentControlledGa4.policy.status, syntheticReview ? 'approved-reviewed-scope' : 'blocked-sensitive-context');
    const headers = fs.readFileSync(path.join(work, 'dist/_headers'), 'utf8');
    assert.equal(/googletagmanager|google-analytics|googleadservices|doubleclick/.test(headers), googleActive);
    const connectSources = headers.match(/connect-src ([^;]+);/)[1].trim().split(/\s+/);
    // Functional waitlist delivery is independent of consent-controlled traffic
    // attribution. Only the exact form path is available when Ops tracking is off.
    assert.deepEqual(connectSources.filter(source => /^https:\/\/ops\.mft\.care(?:\/|$)/.test(source)).sort(),
      [program.ENDPOINT, ...(opsActive ? ['https://ops.mft.care'] : [])].sort());
    const programHtml = fs.readFileSync(path.join(work, 'dist', program.SLUG, 'index.html'), 'utf8');
    assert.ok(programHtml.includes('action="' + program.ENDPOINT + '"'));
    assert.doesNotMatch(programHtml, /data-mft-measurement-controller=|data-mft-handoff-endpoint=|data-mft-google-approved-review=|src="[^\"]*\/mft-(?:analytics|google-measurement)\.js/);
    for (const routes of [analytics.injected, analytics.controllerPages, analytics.opsHandoffPages, analytics.googlePages]) assert.ok(!routes.includes(program.ROUTE));
    if (googleActive) {
      const restricted = programHtml.match(/<meta data-mft-google-denied="true"[^>]*content="([^"]+)"/)[1];
      assert.ok(restricted.match(/connect-src ([^;]+);/)[1].trim().split(/\s+/).includes(program.ENDPOINT));
      assert.doesNotMatch(restricted, /googletagmanager|google-analytics|googleadservices|doubleclick/);
    }
    assert.equal(publication.indexingEnabled, context === 'production');
    assert.equal(new Set(publication.preservedRoutes.map(x => x.slug)).size, publication.preservedRoutes.length);
    if (context !== 'production') {
      assert.equal(publication.expectedSitemapUrls.length, 0);
      assert.equal(analytics.injected.length, 0);
      assert.equal(analytics.opsHandoffPages.length, 0);
    } else {
      assert.ok(publication.expectedSitemapUrls.length > 0);
      assert.equal(analytics.injected.length > 0, opsActive || googleActive);
      assert.equal(analytics.controllerEnabled, opsActive || googleActive);
      assert.deepEqual(analytics.opsHandoffPages, opsActive ? analytics.controllerPages : []);
      if (!opsActive) assert.deepEqual(analytics.controllerPages, analytics.googlePages);
      assert.equal(analytics.measurement.consentControlledGa4.requestedByEnvironment, googleFlag === 'true');
      assert.equal(analytics.injected.includes('/marriage-reset-assessment/'), false);
      const normalize = p => p === '/' ? '/' : (p.endsWith('/') ? p : p + '/');
      const approvedPaths = new Set(publication.expectedSitemapUrls.map(url => normalize(new URL(url).pathname)));
      for (const route of analytics.injected) assert.ok(approvedPaths.has(normalize(route)), 'first-party route must be sitemap-approved: ' + route);
      for (const route of analytics.controllerPages) {
        const relative = route === '/' ? 'index.html' : route.slice(1)+'index.html';
        const html = fs.readFileSync(path.join(work, 'dist', relative), 'utf8');
        assert.equal(html.includes('data-mft-handoff-endpoint='), opsActive, relative);
      }
      if (!opsActive) {
        const walk = dir => fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => entry.isDirectory()
          ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
        for (const file of walk(path.join(work, 'dist')).filter(file => file.endsWith('.html')))
          assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /data-mft-handoff-endpoint=/, file);
      }
    }
    results.push({ name, status: 'pass', environment: 'isolated CI build only',
      htmlFiles: validation.htmlFiles, sitemapUrls: validation.sitemapUrls,
      firstPartyControllerPages:analytics.controllerPages.length, opsHandoffPages:analytics.opsHandoffPages.length, googlePages:analytics.googlePages.length,
      policyFixture:syntheticReview ? 'synthetic review only; not production permission' : 'unchanged checked-in blocked policy',
      generatedPages: expansion.generatedPages, approvedExpansionPages: expansion.approved,
      preservedCorePages: expansion.preservedCorePages, warningCount: validation.warningCount });
    console.log(JSON.stringify(results.at(-1)));
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
}
fs.mkdirSync(path.join(root, 'dist/reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/reports/publication-rehearsal.json'), JSON.stringify({ results }, null, 2) + '\n');
