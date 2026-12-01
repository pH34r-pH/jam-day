---
schema_version: 1
document_id: jam-day/rsvp-browser
role: feature
feature_id: rsvp-browser
revision: 1
target_status: mature-complete-product
approval_status: proposed
artifact_acceptance: candidate-review
delivery_status: designed-only
delivery_evidence: []
qualifiers: [living-spec-paradigm, brownfield-characterized]
---

# Browser RSVP: the guest form and the organizer list

This feature characterizes the two small browser scripts that talk to the private RSVP API: the guest form client `site/app.js` and the organizer list `site/admin/admin.js`. It describes them as they behave today, including their on-page messages, which tests and the organizer see. The scripts hold only the public API address. The private event location, the production handler, the persistence and the sign-in belong to the private Fleet host and are not part of this feature. Examples use invented guests and locations.

## Product description

A guest who wants to attend gives a name and a headcount; the client checks them, sends one JSON request, and on a confirmed answer shows the private location and the two calendar links that the calendar helper builds from it. Anything else, including a refusal, a malformed answer and a network failure, leaves the form usable and reveals nothing. A second submission is ignored while the first is in flight.

The organizer opens a separate page that asks the same host for the list of RSVPs using the visitor's own sign-in. The page shows attendee data only after the whole answer validates, explains a missing or insufficient sign-in without touching the body, and shows a count, a total headcount and a table whose text is never interpreted as markup. The current public page is closed to RSVPs and does not load the guest client; the client and the contract are retained for a future event.

## Actors and acceptance scenarios

| Story | Actor and outcome | Independent acceptance scenarios |
| --- | --- | --- |
| RB-US1 | A guest sends an RSVP | AS1: a bad name or headcount is refused before any request. AS2: one request is sent however often the button is pressed. AS3: a confirmed RSVP shows the location and the calendar links. |
| RB-US2 | A guest is not misled | AS1: any answer that is not an exact confirmation shows one retry message. AS2: nothing private is revealed and the form is usable again. |
| RB-US3 | The organizer reviews the list | AS1: signing in is explained when needed and the list stays hidden. AS2: an invalid list is refused whole. AS3: the table, count and total are correct and safe. |

## Functional requirements

| ID | Required observable behavior |
| --- | --- |
| RB-FR-001 | On submission the form's default action is prevented. The name is trimmed and must be non-empty and at most 120 characters, and the headcount, read with JavaScript's `Number`, must be an integer from 1 to 30 (so `" 4 "` and `"1e1"` read as 4 and 10). Otherwise no request is sent, the status line reads `Please add your name and a valid headcount.` and the button stays enabled. A missing field counts as empty. |
| RB-FR-002 | A valid submission disables the button, shows `Sending RSVP…` and sends one `POST` to `<API host>/api/rsvp` with the header `content-type: application/json` and a JSON body of exactly `name` (trimmed) and `headcount` (a number). While the button is disabled a further submission does nothing. |
| RB-FR-003 | An answer that is successful, whose JSON has `ok` equal to `true` and whose `location` is a non-blank string, shows the location in the confirmation, sets the Google Calendar link and the calendar-file link from the calendar helper, hides the form and shows the confirmation. The button stays disabled. The calendar links are set only after such an answer. |
| RB-FR-004 | Any other outcome, whether an unsuccessful status, `ok` that is not exactly `true`, a missing, blank or non-text `location`, unreadable JSON, a null body or a network error, re-enables the button, sets the status line to `RSVP isn't available right now. Please try again.`, keeps the form visible and leaves the location and both calendar links unchanged. A later submission may succeed. |
| RB-FR-005 | When the organizer page loads it hides the table, empties the rows, count and total and shows the status line, then sends one request to `<API host>/api/organizer/rsvps` with credentials included and `accept: application/json`. An answer of status 401 sets the status to `Sign in with Microsoft to view RSVPs.` with a link to the host's Microsoft login that returns to `https://jamday.tyharbin.com/admin/`, and marks it as an error; status 403 sets `You’re signed in, but this account isn’t authorized for the Jam Day host view.` and marks it as an error; any other unsuccessful status, a thrown error or an invalid body sets `RSVPs couldn’t be loaded right now.` and marks it as an error. In each of these cases the table stays hidden, no row, count or total is shown, and for 401 and 403 the body is never read. |
| RB-FR-006 | A successful answer is accepted only if its JSON is an object whose `rsvps` is an array of records that each have a non-blank text `name` and an integer `headcount` from 1 to 30; a single bad record, or a different shape, refuses the whole list as in RB-FR-005. An empty list is valid. |
| RB-FR-007 | A valid list shows the total of the headcounts, the count as `<n> RSVP` or `<n> RSVPs` (`RSVP` only for exactly one), and one row per record in order with the name, the headcount and the submission time. The time is shown in the viewer's locale with the month, day, hour and minute, or as `—` when `submittedAt` is missing, not text or not a date. Names are set as text, never as markup. A non-empty list shows the table and hides the status line, and an empty list hides the table and shows `No RSVPs yet.` |

## Success criteria

| ID | Observable measure |
| --- | --- |
| RB-SC-001 | Every independent case in the rsvp-browser test contract passes. |

## Boundaries

The feature does not implement or specify the production handler, the RSVP storage, the private location, the sign-in provider or the page layout, and it never contains or discloses the private event location. The calendar links are produced by the calendar helper specified separately. Whether RSVPs are open is decided by the page, which currently does not load the guest client.
