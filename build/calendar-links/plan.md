---
artifact: implementation-plan
revision: 1
acceptance: candidate-review
---

# Calendar links implementation plan

This plan owns the technical choices for the calendar link helper. Behavior and acceptance live in the feature specification; requirements are referenced by ID. `README.md`, `AGENTS.md`, `docs/` and `site/AGENTS.md` stay the authority for the public event surface, the RSVP contract and the privacy boundary.

## Implementation targets and direct path

**Component and consumers.** `site/calendar.js` implements CL-FR-001 through CL-FR-008 as one dependency-free browser module (also loadable by Node). Its consumers are the retained RSVP client `site/app.js`, which builds the links after a successful RSVP and sets them on the confirmation controls, and the calendar tests. The current closed-event page does not load the client.

**Current and target implementation.** The implementation is plain JavaScript (ES modules) using `URL`, `URLSearchParams`, `TextEncoder`, `Date` and `encodeURIComponent`. This is the accepted implementation decision; no port is planned.

**Reuse.** The platform URL, date and encoding primitives; no calendar library is used.

**Direct path and state.** `calendarUrls` converts the start and end to compact UTC stamps, checks their order and the revision, builds the Google link from a query object and builds the file from a fixed list of lines, folding each by bytes and joining them with CRLF, then returns both as strings. The module keeps no state and the only exported record is frozen.

**Layer dispositions.**

| Layer | Disposition | Duty |
| --- | --- | --- |
| Event record | Retain | CL-FR-001. |
| Stamps and validation | Retain | CL-FR-002, CL-FR-003. |
| Google link and file | Retain | CL-FR-004, CL-FR-005. |
| Escaping and folding | Retain | CL-FR-006, CL-FR-007. |
| Inputs and defaults | Retain | CL-FR-008. |
| RSVP client, admin view, page content and the private location | Preserve as an external boundary | Owned by `site/` and the private Fleet handler. |

**Objective and preserved acceptance.** Preserve every requirement. A timestamp without an explicit offset, an unordered interval or a text value that could break the calendar file must never produce a link, and the helper must never hold the private location; any doubt fails closed.

**Unresolved decisions and local discretion.** Local discretion covers helper names and the order of independent validations, which only changes which of several simultaneous defects is reported. Four observations are left to the owner and are recorded rather than changed. First, the calendar file has no `X-WR-TIMEZONE` or `VTIMEZONE` and uses UTC stamps only, so a client shows the time in the viewer's zone. Second, folding counts bytes by code point, so a combining sequence can be split between lines. Third, the `timeZone` and `locale` fields of the event record are used by the tests and the page but not by this helper. Fourth, the Google link carries the details with the same plain text as the file, without the escaping, so a calendar that interprets it differently shows the characters as typed.

## Public interface

Other code relies on these names and formats.

- **Exports.** `jamDay` (frozen event record) and `calendarUrls(location, event = jamDay) -> { google, ics }`. Other names are private.
- **Event record.** The fields `uid`, `sequence`, `revisedAt`, `startsAt`, `endsAt`, `timeZone`, `locale`, `title` and `details`, of which the helper reads all but `timeZone` and `locale`.
- **Output formats.** The Google template link of CL-FR-004 and the data URL of CL-FR-005.
- **Error types and messages.** The `RangeError` and `TypeError` conditions and the messages quoted in the feature specification.
- **Change gate.** The `quality` workflow runs `scripts/test_calendar.mjs` and `scripts/test_calendar_spec.mjs`, which holds the specification cases, and the `documentation-artifact` workflow checks the specification layout and onboarding record.

## Prior-art decisions

The iCalendar escaping, folding and UID/SEQUENCE rules follow the standard so that a revision replaces the earlier entry, and the Google Calendar template link is the documented way to prefill an event. No code is copied. The Pacific-time event record and the closed-event behavior are this repository's own.
