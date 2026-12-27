# RSVP API contract

## Purpose

RSVP is deliberately approximate planning data: who is coming and roughly how many people to expect. It is not an attendee account or registration-management system.

## Source and ownership

The [public invitation](../site/index.html) shows a closed notice and loads
no form or submission script. The [retained client](../site/app.js) implements
the request for a future form. The [offline walkthrough](architecture-guide.md)
exercises this contract with synthetic replies. The handler, persistence,
private location and host view are outside this repository.

## `POST /api/rsvp`

Request:

```json
{"name":"Ada","headcount":2}
```

Rules:

- `name`: trimmed, non-empty string, maximum 120 characters.
- `headcount`: integer from 1 through 30.
- Ignore/reject additional attendee fields; the client sends only these two values.

Persistence needs only `name` and `headcount`. A server-generated record ID and submission timestamp are useful operational metadata but are not part of the attendee-facing contract.

Success:

```json
{
  "ok": true,
  "location": "<private production event location>"
}
```

The public source and static artifact must never contain the production value of `location`. Fleet supplies it from private production configuration only after a successful RSVP.

## Duplicate submissions

Keep this intentionally lightweight. Disable repeat submission in the browser while a request is in flight, and let production apply a short bounded duplicate/double-submit guard if useful. There is no attendee identity, durable idempotency token, edit flow, cancellation flow, or RSVP-management API.

## Host view

The operational requirement is a private list of names/headcounts and a summed total headcount. This view belongs to Fleet/production, not the public site.

## Calendar exports

[The calendar helper](../site/calendar.js) fixes the public event identity
and schedule. Jam Day III runs from 10 AM to about 7 PM on October 3, 2026
in `America/Los_Angeles`, with `en-US` labels. Google Calendar and the
downloadable iCalendar file use the same UTC instants. The public page's
machine-readable times carry the Pacific offset for that date.

Keep the event UID stable when revising that event. Advance the sequence
and revision timestamp for a changed schedule. Supply the start, end and
revision as text with whole seconds and an explicit offset, including across
daylight-saving transitions. Each must be a real calendar date with an hour
from 00 through 23 and convert to a four-digit UTC year. Invalid timestamps
stop link generation. The download uses
escaped text, CRLF line endings, and UTF-8 line folding.
[RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html)

Calendar links become available after a successful RSVP. The download is
generated in the browser. Clicking the Google Calendar link passes the
confirmed location to Google as part of the template. Local fixtures use
synthetic responses and exercise retries and concurrent submissions.

## Errors

Use generic 4xx responses for invalid input/rate limits and 5xx for unavailable persistence. Do not return storage names, connection details, private configuration, or other RSVP records.
