# Couples and Family Care Program website implementation

Prepared January 1, 2027 for the owner's January 2 website rollout. This is a local implementation and verification record, not a production delivery claim.

## Implemented

- Public route: `/couples-family-care-program/`.
- Exact program name: **Couples and Family Care Program**.
- Subtitle: **Reduced-cost couples and family therapy**.
- Two brief public program paragraphs describe weekly 53-minute care, a maximum six-month enrollment with earlier graduation possible, and requests from new or existing clients subject to availability and team review.
- The page publishes no session fee, cancellation rules, module pricing, supervision funding details, safety script, or detailed enrollment workflow. Program prices remain in the internal appointment source record.
- The form collects name, email, phone, and the approved acknowledgment. A hidden honeypot is not a client question. The successful response confirms receipt, not placement or an appointment.
- Program links are present in the appointment options, couples, family, and services pages. Program actions lead to the waitlist rather than a self-scheduling calendar.
- Either a 26-minute or a 53-minute initial couples consultation satisfies the starting consultation step. Each partner's separate assessment still precedes ongoing couples work. The optional 10-minute introduction does not replace that step.
- The how-to-start page includes a collapsed consultation-length helper. Introductory appointment booking is explicitly separate from program enrollment.
- The internal initial-hour and program prices are $155.00. The short consultation stays $75, and the 10-minute introduction stays complimentary. No unrelated clinician rates changed.

## Ops integration contract

The root implementation agent confirmed the contract while developing the Ops route.

```http
POST https://ops.mft.care/api/couples-family-care/waitlist
Content-Type: application/json
```

```json
{
  "name": "Website Test",
  "email": "waitlist-test@example.invalid",
  "phone": "(425) 555-0100",
  "acknowledged": true,
  "requestId": "c0832c54-512e-4735-ae40-d24add920c71",
  "website": ""
}
```

The displayed payload is synthetic documentation only. It was not submitted to production.

The browser requires a `200`, `201`, or `202` response with JSON `{"received":true}`. An error status, missing receipt, malformed JSON, network error, or twenty-second timeout leaves the entered data visible and enables retry. Retry uses the same in-memory UUID to support server idempotency. Concurrent double submission is prevented. Successful receipt clears and hides the form.

Requests omit credentials, cookies, referrer, analytics identifiers, and URL parameters. Contact data is not saved in localStorage or sessionStorage. The exact Ops endpoint is allowed by CSP, and the program route is excluded from analytics even before its form is composed into the build. Only `https://www.mft.care` and `https://mft.care` need production CORS access. Local/preview functional tests use mocked receipts rather than production intake.

## Verification

- Site generation completed, including 829 pages and the new program route.
- HTML/publication validation and booking validation reported no errors.
- `npm test`: **478 tests passed; 0 failed**.
- The executed form JavaScript lifecycle tests covered required/invalid input handling, acknowledgment, exact payload, explicit receipt, HTTP errors, malformed JSON, network failure, timeout, retry identity, duplicate-submit protection, and successful clearing.
- Generated content was checked for obsolete mandatory-short-only couples consultation wording.
- The isolated browser harness is at `tests/couples-family-care-browser.py`. It intercepts all requests and denies browser DNS to avoid production submissions. It could not run in this environment: `/usr/bin/chromium` points to a missing binary, and the official Playwright browser download was denied by the environment's network policy. Browser rendering and end-to-end email delivery have not been verified here.
- `git diff --check` reports one blank-line-at-EOF warning in regenerated `dist/assets/mft-analytics.js`. It comes from the unchanged existing source asset; no unrelated analytics behavior was edited for this task.

## Release status and remaining integration checks

The original December marketing review entries remain intact and tied to the revision actually reviewed. `content/marketing-improvements-review.json` adds a factual record of the owner's current program and consultation instructions, the pending source revision, and pending January 2 publication. No new human clinical review or publication attestation is claimed. The production approval gate therefore remains closed for the changed revision; the root release owner must handle the actual release attestation before publishing the candidate.

Before the planned release, verify the Ops route's deployed CORS response, durable request storage, Support@mft.care notification, and CM new-request indicator together. Complete the browser harness in an environment with Chromium. Any end-to-end production request should use a deliberately authorized test and be reconciled with Ops so it does not become a real waitlist placement.

Source and generated `dist` are included as required by the repository README. Full regeneration updates shared stylesheet cache versions across the site. Some previously checked-in `dist` assets and generated pages lagged their existing source; this rebuild also synchronizes those artifacts, including the existing scheduling-details route. That generated churn is distinct from new program source changes and should be visible in release review.

No push, merge, or deployment was performed.

## PR 43 CI follow-up

After the root agent uploaded the tested candidate as draft PR 43, GitHub's broader publication and browser workflows exposed two integration failures beyond the ordinary unit suite. The follow-up fixes preserve the existing approval and measurement gates:

1. **Functional form permission and attribution permission are checked separately.** The publication rehearsal had treated any `ops.mft.care` CSP entry as enabled attribution. It now distinguishes the exact waitlist API path, which is functional, from the unrestricted Ops origin, which remains gated by the consent-controlled attribution setting. The program page is explicitly checked for absence from all measurement inventories and for absence of analytics scripts.
2. **Dependent acquisition copy respects the marketing review gate.** A pending marketing revision correctly omits its service-page candidate in production. The acquisition pass now leaves those existing service pages intact instead of requiring a CTA that the gate intentionally omitted. Enabled candidates still fail if required markup is missing. No review attestation was created.
3. **The functional CSP entry is installed before restricted-policy snapshots.** This preserves the exact waitlist destination even in the synthetic reviewed-Google test while keeping the program's excluded-page Google restriction intact.
4. **Browser checks follow the actual approval state.** The tests retain the native scheduling and privacy checks while checking pending service fallback explicitly. The review-only browser harness still checks the complete candidate appointment cards. Obsolete mandatory-short-only assertions and fixed sitemap counts were replaced with the corrected consultation choice and exact route-set relationships.

Follow-up verification:

| Check | Result |
| --- | --- |
| `npm run check` | 480 tests passed; site and booking validation passed |
| Preview defaults | Passed; no sitemap or measurement injection |
| Preview with accidentally enabled flags | Passed; no sitemap or measurement injection |
| Production policy rehearsal | Passed; 64 sitemap routes, 60 consent-controlled Ops routes, zero Google routes |
| Production with misconfigured Google flag | Passed; Google remains blocked |
| Production with Ops disabled and Google blocked | Passed; no measurement controller routes |
| Synthetic reviewed-Google fixture with Ops disabled | Passed; only the two fixture-approved Google routes, no Ops attribution, waitlist still functional under its restricted CSP |
| Updated Python browser files | Compilation passed; no local browser execution claimed |

The existing account-confirmation GitHub Actions job now runs `tests/couples-family-care-browser.py` using the Chromium installed by its Playwright setup. Every test request is intercepted with browser DNS denied; responses are synthetic. It uploads the form's desktop/mobile screenshots and test report under `tmp/couples-family-care/`. These CI browser results must be observed after the follow-up commit is uploaded; they were not available when this note was written.

The pending revision was refreshed to match the corrected source. Original approval entries and the owner's instruction record remain unchanged, and January 2 remains the requested website release date. The production-policy build now renders the gated fallback successfully rather than treating a withheld candidate as malformed content.

The deterministic rebuild changes the shared stylesheet query across all HTML pages because this repository's versioning function hashes every JavaScript and CSS input under `src` and `scripts`. The stylesheet bytes are unchanged. Apart from those cache addresses, the follow-up's generated changes are the marketing review report, publication fingerprints, stylesheet version report, and release provenance.
