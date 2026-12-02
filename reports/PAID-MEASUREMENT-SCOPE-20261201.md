# Public-route Google measurement scope: decision packet

Prepared December 1, 2026, America/Los_Angeles. **Draft for assessment; no route, event, disclosure, or production activation is approved by this document.**

## Decision required

The operational goal is to identify which Google campaigns produce a qualifying outbound scheduling handoff. A handoff means that a visitor intentionally continues to the external SimplePractice scheduler. It is not an appointment request submitted, an accepted booking, attendance, a new client, or revenue.

The existing checked-in candidate covers only `/` and `/about/`. Neither route is approved today. Enabling only that candidate would not cover the eleven additional public review-candidate routes below. Merely adding route strings would also leave clinician-specific buttons excluded by the event bridge.

The practice's implementation/deployment authorization is already established. The missing input is a documented determination about this precise event-and-context disclosure under the Google product rules and the practice's applicable obligations. It is not another general request to deploy.

### Ready-to-send assessment request

Please assess whether Marriage.Family.Therapy may send the following proposed measurement to Google, and return a route-by-route decision with exact conditions:

- A consented `simplepractice_exit` event representing an intentional new-client departure to SimplePractice, associated with the actual public source page and Google click/browser/session identifiers, ordinary connection/IP/browser information, automatic GA4 visit/session/engagement activity, and the additional Google request classes listed below.
- The evaluated pages must include the public review-candidate routes in this packet, their actual titles, and the distinction between a generic scheduler link and a named-clinician selection. Do not treat a generic event name or GA4 title override as removing the care or clinician context visible elsewhere in the request.
- Intended recipient classes: the practice's GA4 property/web stream and linked Google Ads account, using the configured public website measurement ID **G-BTK39BBNRE**. Exact administrative account, stream, customer and conversion-action identifiers and current controls are documented privately and must be verified against the eventual decision.
- No patient names, contact details, clinical answers, diagnoses, client/appointment/payment IDs, acceptance or attendance data, payments/refunds, Ops receipt identifiers, or SimplePractice destination parameters are included. These exclusions minimize data; they do not certify that the remaining care-seeking event plus identifiers is non-sensitive or non-PHI.
- Collection would require a separate optional Google-measurement choice. Scheduling remains usable after refusal or withdrawal. Google Signals, advertising personalization, remarketing, enhanced conversions, user-provided-data collection, optional Enhanced Measurement, and cross-domain link decoration remain off. The ordinary native Google tag nevertheless has automatic and supplemental requests.
- The current proposal uses a fixed 30-minute usable site-controlled consent/source window. Applicable GA4 retention, reset behavior and account readback are documented privately and must be verified against the exact decision before activation. Existing third-party cookies and Google's server retention are not controlled by the local deadline. An Ads attribution window is not a deletion schedule.

Please state **permitted, permitted with specific changes, not permitted, or unresolved** for each proposed route/interaction. Name the evaluated version, the approved recipient-visible fields and automatic requests, required consent and retention conditions, and any prohibited provider/clinician/care association. If GA4's sensitive-information rule excludes the flow, obtain Google product-policy clarification or identify a different supported measurement design for a separate review. Do not approve an incompatible product use merely because a visitor clicked a consent button.

No message has been sent to a reviewer or Google by this implementation.

## Public-route review inventory

These public pages are review candidates or explicit exclusions, not an approved allowlist. Campaign/account assignments are documented privately. Public HTTP observations at **December 1, 10:45 p.m. Pacific** independently confirmed all eleven paths return 200 and none installs the conditional Google sender. Source production commit: `956f06878651e58ccc6118012388b069e5f6fe78`.

| Path on https://www.mft.care | Actual public document title | Interaction/context boundary |
| --- | --- | --- |
| `/new-page/` | Individual Therapy in Woodinville, WA \| M.F.T. | General scheduler handoff; individual-care page context |
| `/marriage-and-couples-therapy-counseling/` | Marriage & Couples Therapy \| M.F.T. | General consultation handoff; couples-care page context |
| `/online-therapy-tri-cities-wa/` | Online Individual Therapy for Adults in the Tri-Cities \| M.F.T. | General handoff plus separate named-clinician choices |
| `/gary-ashley/` | Gary Ashley \| Marriage.Family.Therapy | Named-clinician handoff; current Google bridge excludes it |
| `/sonia-hassan-bio/` | Sonia Hassan \| Marriage.Family.Therapy | Named-clinician handoff; current Google bridge excludes it |
| `/emily-johnsrud-bio/` | Emily Johnsrud \| Marriage.Family.Therapy | Named-clinician handoff; current Google bridge excludes it |
| `/autumn-alexander/` | Autumn Alexander \| Marriage.Family.Therapy | Named-clinician handoff; current Google bridge excludes it |
| `/online-therapy-washington/` | Online Therapy in Washington State \| M.F.T. | Statewide therapy-care context; not currently allowlisted |
| `/team/` | Therapists in Woodinville & Washington \| M.F.T. Team | Clinician-discovery and selection context; not currently allowlisted |
| `/check-my-coverage/` | Verify Insurance for Therapy \| Marriage.Family.Therapy | Keep excluded: insurance/coverage workflow; no controller installed |
| `/how-to-start-therapy/` | How to Start Therapy \| Marriage.Family.Therapy | Care-start context; fragment currently also blocks Google runtime |

`/check-my-coverage/` remains explicitly excluded. Its current public HTML has no input form, but that fact alone does not approve an insurance workflow. Ops, SimplePractice, account/sign-in, intake, assessment, invitation, payment, and appointment pages remain outside Google scope. Existing-client sign-in never qualifies as an acquisition handoff. Later navigation from any reviewed page must not automatically authorize another page.

### Canonical URLs, parameters, and fragments

- A fresh HTTP request to `/new-page` returned a **301** redirect to `/new-page/`. The recorded final path/title agrees with its canonical URL. Only that no-slash variant was tested; other redirects are not inferred.
- No Google ad was clicked, and no fabricated advertising identifier was sent to the live site during this review.
- The current conditional parser accepts only valid native `gclid`, `gbraid`, or `wbraid` values plus a tightly bounded set of campaign parameters (`utm_source=google`, `utm_medium=cpc`, allowlisted numeric campaign ID, numeric ad-group/creative IDs, enumerated network/device). Unknown, duplicate, free-text, contact, or linker parameters cause Google collection to remain off. Permitted campaign metadata is not copied wholesale into custom Google dimensions.
- The proposed GA4 `page_location` contains the actual reviewed canonical route plus necessary genuine click IDs; the fragment and other query data are omitted from that application field. This does not control every vendor endpoint's reading of the browser context.
- **Current code rejects any fragment**, including the static public navigation fragment `#individual-journey`. A review must explicitly decide whether and how that static fragment can be admitted, while preserving anchor navigation. This packet does not loosen that check.
- HTTP and application referrers must both be absent from Google requests. Referrer suppression is a separate test from the custom event payload.

## Recipient-visible field inventory

This summarizes the existing two-route **intercepted conditional-runtime evidence**, not a new network observation on the eleven additional paths. The detailed versioned inventory and limitations are in `content/google-measurement-flow.json` and `reports/GOOGLE-MEASUREMENT-REVIEW-20261125.md`. Before expanded scope can run, the actual installed vendor version and every newly admitted route/title/interaction need equivalent interception tests.

| Channel | Data that must be assessed | Boundary / important limitation |
| --- | --- | --- |
| Initial `www.googletagmanager.com/gtag/js` loader | Measurement ID and ordinary network/request metadata | Not loaded before a current separate choice or on an excluded document. A tag download itself is a disclosure. |
| GA4 `/g/collect` on observed Google collectors | `simplepractice_exit`; native client/session/click identifiers; consent/protocol/browser fields; actual reviewed route plus genuine click context; fixed GA4 title; empty configured referrer | Configuration `page_view` and Enhanced Measurement are disabled. Core `first_visit`, `session_start`, `user_engagement` and markers can still occur. |
| Linked `www.google.com/measurement/conversion` | Event/advertising context and actual document title (`tiba`), alongside ordinary request metadata | The generic GA4 title override does not replace this actual title. Named clinician and service titles in the table are material to the decision. |
| `stats.g.doubleclick.net/g/collect` | Native identifier and consent/privacy ping; potentially accessible existing Google-domain cookies | A request without an event name still discloses information. No claim of 30-minute third-party-cookie deletion. |
| `www.googletagmanager.com/a` | Sampled tag/container and timing/processing diagnostics | Exact observed variants are inventoried. A permitted hostname is not permission for future arbitrary telemetry. |
| `www.googletagmanager.com/td` and diagnostic `gtag/js?is_td=1` | Actual host/path in `dl`, diagnostic page ID, tag/context fields and endpoint-attempt counts | This path can expose the clinician/service route even when the GA4 field is generic. Prior tests used an inert local response for the diagnostic script; actual supplemental server response/downstream behavior is not established by that fixture. |

The browser's initial CSP and later restrictive stop CSP block newly initiated Google requests after enforcement. They cannot retract earlier disclosures or guarantee that already-running vendor code and in-flight requests disappeared. The detailed flow records those timing limits and the existing Chromium-only evidence boundary.

## Work that can be completed without this external decision

The independent-build repair removes two engineering obstacles while retaining the production block:

1. The Google build flag no longer requires the Ops collection flag. The shared controller may support a reviewed Google runtime with no Ops endpoint, no Ops collection permission in the initial CSP, and no Ops-specific consent offer. When Ops is off, injection and final validation admit controllers only on the exact reviewed Google routes. Current production continues with Ops on and Google off.
2. When an isolated reviewed Google build is tested, strict Google exclusions are installed before SEO records protected core-page hashes; the final validator still checks all generated pages. This avoids treating a required security header/meta insertion as an unauthorized content mutation. Validation is not weakened.

Neither change expands candidate routes, authorizes a clinician event, changes policy status, sets the Google production flag, creates a conversion, or proves Google receipt. The original two-route Google sender and its event/data-flow contract are unchanged.

## Finish sequence after the exact determination

1. Record the returned route/interaction/field decision and conditions without broadening it. If none of the care-seeking events is permitted, keep Google collection off and use aggregate Ads reports plus internal verified appointment reporting.
2. Implement only the permitted route, title, interaction, parameter/fragment and retention boundaries. Update the flow contract, runtime, hashes and tests together. A provider-specific button cannot become eligible merely by removing the word clinician from the event label.
3. Verify the intended GA4/Ads accounts, conversion counting/goals and admin controls against the privately documented readback. Resolve retention/reset requirements and obtain the owner's concrete approval before any irreversible retention reduction. Avoid duplicate primary handoff actions.
4. Run actual-library intercepted request tests for every included route and all refusal, withdrawal, GPC/DNT, expiry, changed query/title, automatic activity, excluded navigation and existing-client cases. Inspect both query/body fields and transport metadata. Test Ops-off and Ops-on independently; preserve one handoff per actual Continue and native navigation even if measurement fails.
5. Bind the real review record to the tested flow/runtime/network evidence and deploy only that approved scope. Verify the deployed source and tags before claiming collection is active.
6. Separately establish intended GA4 event receipt, key-event receipt, existing Ads action receipt and a naturally occurring ad-attributed handoff. Do not click a paid ad or create synthetic production leads to manufacture attribution. A scheduling handoff still does not prove an appointment.

## Evidence and limits

- `PAID-MEASUREMENT-SCOPE-20261201.json`: public HTTP statuses, canonical URLs, titles, HTML hashes, production source and disabled measurement state.
- Main/source baseline: `956f06878651e58ccc6118012388b069e5f6fe78`; no repository `AGENTS.md` is present. README requires generated `dist` refresh and the usual build/validation process.
- Existing actual-library network evidence: `reports/GOOGLE-MEASUREMENT-VERIFICATION-20261125.json`; historical, controlled interception, not live receipt.
- Existing route policy remains `blocked-sensitive-context`, with empty approved route/event lists and no review reference.
- This public packet contains website routes, titles, source behavior and generic review requirements. Private administrative account identifiers, account readback, campaign assignments and retention settings are held separately. It contains no client records, PHI, click identifiers or individual outcome data.
