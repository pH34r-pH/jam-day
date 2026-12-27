// Independent cases for the calendar links specification (spec/features/calendar-links).
// Cases are named "cl_<nnn> ..." after the cases in build/calendar-links/tests.md. Everything is synthetic: invented locations
// and event details. Expected stamps and lines are written here from the documented rules, never by calling the module.
import assert from "node:assert/strict";
import test from "node:test";

import { calendarUrls, jamDay } from "../site/calendar.js";

const CRLF = "\r\n";

function icsOf(result) {
  const prefix = "data:text/calendar;charset=utf-8,";
  assert.ok(result.ics.startsWith(prefix));
  return decodeURIComponent(result.ics.slice(prefix.length));
}

function unfold(text) {
  return text.replace(/\r\n /g, "");
}

function lines(text) {
  return unfold(text).split(CRLF).slice(0, -1);
}

function event(changes = {}) {
  return { ...jamDay, ...changes };
}

test("cl_001 the default event is a frozen record of the published event", () => {
  assert.ok(Object.isFrozen(jamDay));
  assert.deepEqual({ ...jamDay }, {
    uid: "jam-day-iii-2026@jamday.tyharbin.com", sequence: 0, revisedAt: "2026-09-23T00:00:00Z",
    startsAt: "2026-10-03T10:00:00-07:00", endsAt: "2026-10-03T19:00:00-07:00", timeZone: "America/Los_Angeles",
    locale: "en-US", title: "Jam Day III", details: "Third annual Jam Day. Bring jars + sugar.",
  });
  assert.throws(() => { jamDay.title = "Changed"; }, TypeError);
  const fields = Object.fromEntries(lines(icsOf(calendarUrls("Invented hall"))).map(line => [line.split(":")[0], line.slice(line.indexOf(":") + 1)]));
  assert.equal(fields.DTSTART, "20261003T170000Z");
  assert.equal(fields.DTEND, "20261004T020000Z");
  assert.equal(fields.DTSTAMP, "20260923T000000Z");
  assert.equal(fields.UID, "jam-day-iii-2026@jamday.tyharbin.com");
  assert.equal(fields.SEQUENCE, "0");
});

test("cl_002 timestamps carry an explicit offset and are written in UTC", () => {
  const stamp = changes => lines(icsOf(calendarUrls("Invented hall", event(changes)))).find(line => line.startsWith("DTSTART:"));
  for (const [input, expected] of [
    ["2026-10-03T10:00:00Z", "DTSTART:20261003T100000Z"], ["2026-10-03T10:00:00+00:00", "DTSTART:20261003T100000Z"],
    ["2026-10-03T10:00:00-07:00", "DTSTART:20261003T170000Z"], ["2026-10-03T10:00:00+05:30", "DTSTART:20261003T043000Z"],
    ["2026-10-03T00:30:00+01:00", "DTSTART:20261002T233000Z"], ["2026-12-31T23:59:59-00:30", "DTSTART:20270101T002959Z"],
  ]) {
    assert.equal(stamp({ startsAt: input, endsAt: "2030-01-01T00:00:00Z" }), expected, input);
  }
  const bad = ["2026-10-03T10:00:00", "2026-10-03", "2026-10-03 10:00:00Z", "2026-10-03T10:00:00+0700", "2026-10-03T10:00:00.000Z",
    "2026-10-03T10:00Z", "2026-10-03T10:00:00z", " 2026-10-03T10:00:00Z", "2026-10-03T10:00:00Z ", "2026-10-03T10:00:00+7:00", "", "next week"];
  for (const field of ["startsAt", "endsAt", "revisedAt"]) {
    for (const value of bad) {
      assert.throws(() => calendarUrls("Invented hall", event({ [field]: value })), error => error instanceof RangeError
        && error.message === "Calendar timestamps require an explicit offset.", `${field} ${value}`);
    }
  }
  for (const value of [undefined, null, 5, {}]) {
    assert.throws(() => calendarUrls("Invented hall", event({ startsAt: value })), RangeError, String(value));
  }
  for (const value of ["2026-13-03T10:00:00Z", "2026-10-32T10:00:00Z", "2026-10-03T25:00:00Z", "2026-10-03T10:00:60Z"]) {
    assert.throws(() => calendarUrls("Invented hall", event({ startsAt: value })), RangeError, value);
  }
  for (const field of ["startsAt", "endsAt", "revisedAt"]) {
    for (const value of ["2025-02-29T10:00:00Z", "2024-02-30T10:00:00Z", "2024-03-01T24:00:00Z"]) {
      const candidate = event({ startsAt: "2020-01-01T00:00:00Z", endsAt: "2030-01-01T00:00:00Z", [field]: value });
      assert.throws(() => calendarUrls("Invented hall", candidate), RangeError, `${field} ${value}`);
    }
  }
  for (const [field, value] of [["startsAt", "0000-01-01T00:00:00+01:00"], ["endsAt", "9999-12-31T23:59:59-01:00"],
    ["revisedAt", "0000-01-01T00:00:00+01:00"], ["revisedAt", "9999-12-31T23:59:59-01:00"]]) {
    const candidate = event({ startsAt: "0000-01-01T00:00:00Z", endsAt: "9999-12-31T23:59:59Z", [field]: value });
    assert.throws(() => calendarUrls("Invented hall", candidate), error => error instanceof RangeError
      && !error.message.includes("ordered interval"), `${field} ${value}`);
  }
});

test("cl_003 the interval is ordered and the revision is a non-negative safe integer", () => {
  const same = "2026-10-03T10:00:00-07:00";
  for (const [startsAt, endsAt] of [[same, same], ["2026-10-03T10:00:00-07:00", "2026-10-03T16:59:59Z"],
    ["2026-10-03T10:00:00-07:00", "2026-10-03T17:00:00Z"], ["2027-01-01T00:00:00Z", "2026-10-03T00:00:00Z"]]) {
    assert.throws(() => calendarUrls("Invented hall", event({ startsAt, endsAt })), error => error instanceof RangeError
      && error.message === "Calendar requires an ordered interval and nonnegative revision.", `${startsAt} ${endsAt}`);
  }
  assert.ok(calendarUrls("Invented hall", event({ startsAt: "2026-10-03T10:00:00-07:00", endsAt: "2026-10-03T17:00:01Z" })));
  for (const sequence of [0, 1, 7, Number.MAX_SAFE_INTEGER]) {
    assert.equal(lines(icsOf(calendarUrls("Invented hall", event({ sequence })))).find(line => line.startsWith("SEQUENCE:")), `SEQUENCE:${sequence}`);
  }
  for (const sequence of [-1, 1.5, "1", NaN, Infinity, 2 ** 53, null, undefined, true]) {
    assert.throws(() => calendarUrls("Invented hall", event({ sequence })), error => error instanceof RangeError
      && error.message === "Calendar requires an ordered interval and nonnegative revision.", String(sequence));
  }
  assert.throws(() => calendarUrls("Invented hall", event({ startsAt: "bad", sequence: -1 })), /explicit offset/);
});

test("cl_004 the Google link carries exactly the five template parameters", () => {
  const location = "Invented hall & annex, 5th Ave = café +#1\nsecond line";
  const url = new URL(calendarUrls(location).google);
  assert.equal(`${url.origin}${url.pathname}`, "https://calendar.google.com/calendar/render");
  assert.deepEqual([...url.searchParams.keys()], ["action", "text", "dates", "details", "location"]);
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "Jam Day III");
  assert.equal(url.searchParams.get("dates"), "20261003T170000Z/20261004T020000Z");
  assert.equal(url.searchParams.get("details"), "Third annual Jam Day. Bring jars + sugar.");
  assert.equal(url.searchParams.get("location"), location);
  assert.equal(url.hash, "");
  const custom = new URL(calendarUrls("Elsewhere", event({ title: "Other; title, here", details: "Extra\ndetails", startsAt: "2027-01-02T03:04:05Z", endsAt: "2027-01-02T04:04:05Z" })).google);
  assert.equal(custom.searchParams.get("text"), "Other; title, here");
  assert.equal(custom.searchParams.get("details"), "Extra\ndetails");
  assert.equal(custom.searchParams.get("dates"), "20270102T030405Z/20270102T040405Z");
});

test("cl_005 the calendar file has the fixed lines in order, CRLF endings and a data URL", () => {
  const result = calendarUrls("Invented hall");
  assert.deepEqual(Object.keys(result), ["google", "ics"]);
  const text = icsOf(result);
  assert.ok(text.endsWith(CRLF));
  assert.ok(!text.replace(/\r\n/g, "").includes("\n"));
  assert.deepEqual(lines(text), [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Jam Day//EN", "BEGIN:VEVENT",
    "UID:jam-day-iii-2026@jamday.tyharbin.com", "SEQUENCE:0", "DTSTAMP:20260923T000000Z", "DTSTART:20261003T170000Z",
    "DTEND:20261004T020000Z", "SUMMARY:Jam Day III", "LOCATION:Invented hall",
    "DESCRIPTION:Third annual Jam Day. Bring jars + sugar.", "END:VEVENT", "END:VCALENDAR",
  ]);
  assert.equal(result.ics, `data:text/calendar;charset=utf-8,${encodeURIComponent(text)}`);
});

test("cl_006 text fields escape backslashes, line breaks, semicolons and commas and nothing else", () => {
  const raw = "a\\b;c,d\r\ne\rf\ng:h=i";
  const expected = "a\\\\b\\;c\\,d\\ne\\nf\\ng:h=i";
  const parsed = lines(icsOf(calendarUrls(raw, event({ uid: raw, title: raw, details: raw }))));
  for (const name of ["UID", "SUMMARY", "LOCATION", "DESCRIPTION"]) {
    assert.equal(parsed.find(line => line.startsWith(`${name}:`)), `${name}:${expected}`, name);
  }
  assert.equal(parsed.filter(line => line.includes("\\")).length, 4);
  for (const [input, output] of [["plain text", "plain text"], ["\\", "\\\\"], [";", "\\;"], [",", "\\,"], ["\r\n", "\\n"], ["\n\n", "\\n\\n"], ["\r", "\\n"],
    ["\\;", "\\\\\\;"], ["\\n", "\\\\n"], ["é あ 😀", "é あ 😀"]]) {
    assert.equal(lines(icsOf(calendarUrls(input))).find(line => line.startsWith("LOCATION:")), `LOCATION:${output}`, JSON.stringify(input));
  }
});

test("cl_007 long lines are folded at 75 bytes and never inside a character", () => {
  const encoder = new TextEncoder();
  const unfolded = calendarUrls("x".repeat(65)); // "LOCATION:" is 9 bytes, so this line is exactly 74 bytes
  assert.ok(!icsOf(unfolded).includes(`${CRLF} `));
  for (const [length, folds] of [[66, 0], [67, 1], [140, 1], [141, 2]]) {
    const text = icsOf(calendarUrls("y".repeat(length)));
    const physical = text.split(CRLF).filter(line => line.startsWith("LOCATION:") || line.startsWith(" "));
    assert.equal(physical.length - 1, folds, `length ${length}`);
    assert.ok(physical.slice(1).every(line => line.startsWith(" ")));
  }
  for (const sample of ["é", "あ", "😀", "aé", "a😀"]) {
    for (let count = 1; count <= 70; count += 1) {
      const text = icsOf(calendarUrls(sample.repeat(count)));
      for (const line of text.split(CRLF)) {
        assert.ok(encoder.encode(line).length <= 75, `${sample} ${count}`);
      }
      assert.ok(!text.includes("�"));
      assert.equal(lines(text).find(line => line.startsWith("LOCATION:")), `LOCATION:${sample.repeat(count)}`);
    }
  }
  const long = "あ".repeat(60);
  const parts = icsOf(calendarUrls(long)).split(CRLF);
  const start = parts.findIndex(line => line.startsWith("LOCATION:"));
  assert.deepEqual(parts.slice(start, start + 3).map(line => encoder.encode(line).length), [9 + 3 * 22, 1 + 3 * 24, 1 + 3 * 14]);
  assert.ok(parts[start + 1].startsWith(" ") && parts[start + 2].startsWith(" "));
});

test("cl_008 the location must be text and the event argument replaces the default", () => {
  for (const location of [undefined, null, 5, {}, ["x"]]) {
    assert.throws(() => calendarUrls(location), TypeError, String(location));
  }
  assert.equal(lines(icsOf(calendarUrls(""))).find(line => line.startsWith("LOCATION:")), "LOCATION:");
  const revised = event({ sequence: 3, revisedAt: "2026-10-01T00:00:00Z", title: "Renamed", uid: "other-uid@example.invalid" });
  const parsed = lines(icsOf(calendarUrls("Somewhere", revised)));
  assert.ok(parsed.includes("UID:other-uid@example.invalid"));
  assert.ok(parsed.includes("SEQUENCE:3"));
  assert.ok(parsed.includes("DTSTAMP:20261001T000000Z"));
  assert.ok(parsed.includes("SUMMARY:Renamed"));
  assert.equal(new URL(calendarUrls("Somewhere", revised).google).searchParams.get("text"), "Renamed");
  assert.equal(jamDay.sequence, 0);
});
