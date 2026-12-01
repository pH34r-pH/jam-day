---
schema_version: 1
document_id: jam-day/overview
role: overview
revision: 1
target_status: mature-complete-product
approval_status: proposed
artifact_acceptance: unspecified
delivery_status: designed-only
delivery_evidence: []
qualifiers: [living-spec-paradigm]
---

# Jam Day

Jam Day is the public source for Jam Day III, October 3, 2026 in Snohomish, Washington: the event page, the RSVP client and API contract, calendar helpers, tests and unprivileged CI. It must never contain the event street address, RSVP records or production configuration. Its contribution map, contracts and privacy boundary live in `README.md`, `AGENTS.md` and `docs/`.

This living specification is onboarded one area at a time and contains no private event detail. The [calendar links helper](features/calendar-links/index.md) is the first specified area. Every other area, including the page, the RSVP client and API contract and the admin view, is explicitly unspecified here until it is onboarded; its authority remains its existing documentation and tests.
