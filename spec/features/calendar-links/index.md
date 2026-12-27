---
schema_version: 1
document_id: jam-day/calendar-links
role: feature
feature_id: calendar-links
revision: 1
target_status: mature-complete-product
approval_status: proposed
artifact_acceptance: candidate-review
delivery_status: designed-only
delivery_evidence: []
qualifiers: [living-spec-paradigm, brownfield-characterized]
---

# Calendar links: the event as a Google link and a calendar file

This feature characterizes the helper that turns the Jam Day event and a location into two calendar links. It describes `site/calendar.js` as it behaves today. Examples use invented locations: the specification never contains the private event address, which the public source must not hold.

## Product description

An attendee who has the event location can add the event to their calendar. The helper produces two things from one event record and one location string: a Google Calendar template link and a data URL holding an iCalendar file. Both name the same interval, so they agree on the Pacific-time schedule, and the calendar file carries a stable identifier, a revision number and a revision time, so a later change to the event replaces the earlier entry instead of adding a second one.

The helper is a pure function of its inputs. It performs no network access, stores nothing and never holds the location itself. The retained RSVP client passes the location in only after a successful RSVP. The current public page is closed and does not load that client. The helper does not decide whether RSVPs are open.

## Actors and acceptance scenarios

| Story | Actor and outcome | Independent acceptance scenarios |
| --- | --- | --- |
| CL-US1 | An attendee adds the event to a calendar | AS1: the Google link has the title, interval, details and location. AS2: the calendar file has the same interval and a stable identifier. AS3: special characters in the location survive in both. |
| CL-US2 | The organizer revises the event | AS1: a revision keeps the identifier and raises the sequence. AS2: a repeated local hour is told apart by its offset. AS3: a time without an explicit offset is refused. |
| CL-US3 | A calendar application reads the file | AS1: lines end with CRLF and none exceeds 75 bytes. AS2: text values are escaped. AS3: no character is split by folding. |

## Functional requirements

| ID | Required observable behavior |
| --- | --- |
| CL-FR-001 | `jamDay` is a frozen record of the published event: UID `jam-day-iii-2026@jamday.tyharbin.com`, sequence 0, revised at `2026-09-23T00:00:00Z`, starting `2026-10-03T10:00:00-07:00` and ending `2026-10-03T19:00:00-07:00` in `America/Los_Angeles` with locale `en-US`, titled `Jam Day III` with the details `Third annual Jam Day. Bring jars + sugar.` An attempt to change it fails. With no event argument the links describe this event, starting `20261003T170000Z` and ending `20261004T020000Z` in UTC. |
| CL-FR-002 | The start, end and revision time must each be written `YYYY-MM-DDTHH:MM:SS` followed by `Z` or an offset `+HH:MM` or `-HH:MM`, with no fraction, space, compact offset, lower-case zone or surrounding text; any other value, including a missing or non-text one, raises a `RangeError` with the message `Calendar timestamps require an explicit offset.` A value of that shape with an invalid wall date or time (including a nonexistent leap day or `24:00`) raises a `RangeError` rather than being normalized. Offset conversion must remain within the four-digit UTC year range or raise a `RangeError`. Valid values convert to UTC and are written `YYYYMMDDTHHMMSSZ`. |
| CL-FR-003 | The end must be strictly after the start and the sequence must be a non-negative safe integer, otherwise a `RangeError` with the message `Calendar requires an ordered interval and nonnegative revision.` The start and end are validated before this check and the revision time after it. |
| CL-FR-004 | The Google link is `https://calendar.google.com/calendar/render` with exactly the query parameters `action` (`TEMPLATE`), `text` (the title), `dates` (the start and the end joined by `/`), `details` and `location`, in that order, encoded as a URL query so that special characters and line breaks round-trip. |
| CL-FR-005 | The calendar file consists of the lines `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID:-//Jam Day//EN`, `BEGIN:VEVENT`, `UID`, `SEQUENCE`, `DTSTAMP` (the revision time in UTC), `DTSTART`, `DTEND`, `SUMMARY` (the title), `LOCATION`, `DESCRIPTION` (the details), `END:VEVENT` and `END:VCALENDAR`, each ending with CRLF, and is returned as `data:text/calendar;charset=utf-8,` followed by the URI-encoded file. The result is an object with exactly `google` and `ics`. |
| CL-FR-006 | The values of UID, SUMMARY, LOCATION and DESCRIPTION are escaped: a backslash becomes two, a CRLF, CR or LF becomes the two characters `\n`, and a semicolon or comma is preceded by a backslash; backslashes are escaped first so the added ones are not doubled. Other characters, including colons and equals signs, are unchanged, and the other lines are not escaped. |
| CL-FR-007 | Each line is folded so that no physical line exceeds 75 bytes of UTF-8: a line of up to 75 bytes is not folded, and a longer one is continued after a CRLF and a single space, with the space counting toward the next line's 75 bytes. A character is never split, so folding happens before a code point that would not fit, and unfolding restores the original line. |
| CL-FR-008 | The location must be text, otherwise a `TypeError` is raised, and an empty location gives an empty `LOCATION`. A second argument replaces the default event, so its UID, sequence, revision time, title, details and interval appear in both links, and the default record is not changed. |

## Success criteria

| ID | Observable measure |
| --- | --- |
| CL-SC-001 | Every independent case in the calendar-links test contract passes. |

## Boundaries

The feature does not decide whether the event is open for RSVP, never holds or discloses the private event location, does not send or store anything and does not render the page. The RSVP client, the closed-event notice, the admin view and the page layout are specified by their own documentation and tests.
