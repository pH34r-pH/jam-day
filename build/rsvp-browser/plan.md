---
artifact: implementation-plan
revision: 1
acceptance: candidate-review
---

# Browser RSVP implementation plan

This plan owns the technical choices for the two RSVP browser scripts. Behavior and acceptance live in the feature specification; requirements are referenced by ID. `docs/rsvp-api.md`, `site/AGENTS.md` and `README.md` stay the authority for the RSVP contract, the privacy boundary and the closed-event state.

## Implementation targets and direct path

**Component and consumers.** `site/app.js` (the guest client) and `site/admin/admin.js` (the organizer view) implement RB-FR-001 through RB-FR-007 as two small browser scripts with no dependencies. The guest client imports `calendarUrls` from `site/calendar.js`; the organizer view stands alone. Their consumers are the retained RSVP form in `site/index.html` (currently not loaded) and `site/admin/index.html`.

**Current and target implementation.** The implementation is plain JavaScript (ES modules for the client, a classic script for the organizer view) using `fetch`, `FormData` and `Intl.DateTimeFormat`. This is the accepted implementation decision; no port is planned.

**Reuse.** The calendar helper builds the links, the platform builds the request and the form data, and the browser's sign-in session is the organizer's only credential.

**Direct path and state.** The client reads the form, checks it, disables the button, sends one request, validates the answer and only then writes the confirmation. The organizer view clears the page, sends one request, handles the two sign-in statuses before reading any body, validates the whole list and then renders. Neither script stores anything.

**Layer dispositions.**

| Layer | Disposition | Duty |
| --- | --- | --- |
| Guest form validation and submission | Retain | RB-FR-001, RB-FR-002. |
| Guest confirmation and failure | Retain | RB-FR-003, RB-FR-004. |
| Organizer request and sign-in handling | Retain | RB-FR-005. |
| Organizer validation and rendering | Retain | RB-FR-006, RB-FR-007. |
| Production handler, storage, private location, sign-in and page layout | Preserve as an external boundary | Owned by Fleet and `site/`. |

**Objective and preserved acceptance.** Preserve every requirement. A bad form must never be sent, an unconfirmed answer must never reveal the location or the links, and attendee data must never appear without a valid list and a signed-in host; any doubt fails closed.

**Unresolved decisions and local discretion.** Local discretion covers helper names and the order of independent checks, which only changes which of several simultaneous defects is reported. Four observations are left to the owner and are recorded rather than changed. First, the API host is written into both scripts as a constant, so a change of host needs a change in each. Second, the headcount is read with `Number`, so text such as `"1e1"` or `" 4 "` is accepted as 10 or 4. Third, after a confirmed RSVP the button stays disabled and the form is hidden with no way to send another from the same page load. Fourth, three checks of the organizer response are subsumed by the type errors that the catch clause already turns into the same message: the array check, the name type check and the location type check of the guest client.

## Public interface

Other code relies on these names and formats.

- **Page contract.** The element identifiers the scripts look up: `#rsvp-form`, `#form-status`, `#confirmation`, `#private-location`, `#google-calendar` and `#ics-calendar` for the guest client and `#admin-status`, `#table-wrap`, `#rsvp-rows`, `#total` and `#count` for the organizer view.
- **API calls.** `POST /api/rsvp` and `GET /api/organizer/rsvps` as in `docs/rsvp-api.md`.
- **Messages.** The on-page texts quoted in the feature specification, which the organizer and tests see.
- **Change gate.** The `quality` workflow runs `scripts/test_rsvp_browser_spec.mjs`, which holds the specification cases, and the `documentation-artifact` workflow checks the specification layout and onboarding record.

## Prior-art decisions

Validating before sending, ignoring repeat submissions while one is in flight and refusing to show attendee data until a whole answer validates are the usual ways to keep a small form and a private list safe. No code is copied. The dual-purpose confirmation that carries the location is this project's own contract.
