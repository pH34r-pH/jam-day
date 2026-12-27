# Jam Day III · Preview the page and test the RSVP clients

Jam Day III has ended. A visitor can still read the schedule and what to
bring. The **RSVPs closed** button scrolls to a notice on that same page.
The retained JavaScript clients let maintainers check how a submission or
organizer view would work using only synthetic data.

## Preview the invitation

Use Python 3 and a browser. From the repository root, start a loopback-only
server. There is no build or package install.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

1. Open <http://127.0.0.1:8000/>. Look for **Jam Day III** and the October 3 schedule.
2. Select **RSVPs closed**. The URL should end in `#rsvp` and the heading
   should read “RSVPs are closed.” There is no submission form.
3. Stop the server with Ctrl+C. If the page was unstyled, check that you
   served `site/` as the root. The stylesheet URL starts with `/`. If port
   8000 is busy, change it in both the command and the URL.

For an offline preview stay on the invitation. The recipe link leaves the
site, and the separate organizer page attempts a network request on load.
Serving those JavaScript files locally does **not** redirect their requests.

## Which code runs?

```mermaid
flowchart TD
    Page["Invitation"] --> Anchor["RSVPs closed"]
    Anchor --> Notice["On-page notice"]
    Tests["Offline tests"] --> Client["RSVP client"]
    Tests --> Host["Host view"]
    Client --> Reply["Mock reply"]
    Reply --> Result["Links or retry"]
    Host --> List["Mock guest list"]
    List --> Table["Show or clear totals"]
```

The invitation branch runs on the public page. The two clients run in
separate test harnesses. The [invitation](../site/index.html) links its
[stylesheet](../site/styles.css) directly and loads neither client.

## Try a submission and a host view offline

Use Node.js 24, the version in the [quality workflow](../.github/workflows/quality.yml).
Run these tests from the root with the preview server stopped.

```sh
node --test scripts/test_calendar.mjs scripts/test_admin_browser.mjs
```

Look for six passing tests and zero failures. Both suites replace network
calls with prepared responses. They exercise browser logic without making a
reservation, reading attendee data or checking any deployed service.

| Scenario | Expected behavior | Where to follow it |
| --- | --- | --- |
| Headcount is zero | No submission leaves the form. Valid counts are integers from 1 to 30. | [RSVP client](../site/app.js) and [request contract](rsvp-api.md) |
| Two clicks while waiting | One request is in flight. Failure permits a retry. Only a successful reply with a nonblank location reveals the calendar links. | [Submission fixture](../scripts/test_calendar.mjs) |
| Compare the calendar exports | Both encode the same time interval. The iCalendar download is generated locally. Opening the Google Calendar link would share the location with Google. | [Calendar helper](../site/calendar.js) |
| One list with parties of two and three | The host sees two rows and a total of five. A malformed list or denied request hides even previously displayed rows. | [Organizer client](../site/admin/admin.js), [fixture](../scripts/test_admin_browser.mjs) and [response contract](admin-api.md) |

If the schedule test fails, compare the two `time` elements with
`jamDay.startsAt` and `jamDay.endsAt` in the helper. The end falls on the
next day in UTC. Keep all examples synthetic and leave private event details
out of the site and test data.
