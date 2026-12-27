// Independent cases for the browser RSVP specification (spec/features/rsvp-browser).
// Cases are named "rb_<nnn> ..." after the cases in build/rsvp-browser/tests.md. Everything is synthetic: a hand-made document,
// invented guests and locations, and prepared fetch responses; nothing touches the network or the production API.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const API = "https://jamdayapi3f85618eecc2446c887f1ba78b11b78.azurewebsites.net";
const adminSource = await readFile(new URL("../site/admin/admin.js", import.meta.url), "utf8");
let imports = 0;

function element(initial = {}) {
  return {
    hidden: false, dataset: {}, children: [], textContent: "", href: "#",
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    ...initial,
  };
}

async function client({ name = "Invented guest", headcount = "2", responses = [] } = {}) {
  const submit = { disabled: false };
  const form = {
    hidden: false, data: new Map([["name", name], ["headcount", headcount]]),
    querySelector: () => submit,
    addEventListener(_type, listener) { this.listener = listener; },
  };
  const elements = {
    "#rsvp-form": form, "#form-status": element(), "#confirmation": element({ hidden: true }), "#private-location": element(),
    "#google-calendar": element(), "#ics-calendar": element(),
  };
  const requests = [];
  const originals = { document: globalThis.document, FormData: globalThis.FormData, fetch: globalThis.fetch };
  globalThis.document = { querySelector: selector => elements[selector] };
  globalThis.FormData = class { constructor(source) { this.get = key => (source.data.has(key) ? source.data.get(key) : null); } };
  globalThis.fetch = async (url, options) => {
    requests.push({ url, ...options });
    assert.ok(responses.length, "only prepared responses may be returned");
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  await import(`../site/app.js?case=${imports++}`);
  const submitForm = async () => { const prevented = { value: false }; await form.listener({ preventDefault() { prevented.value = true; } }); return prevented.value; };
  return { form, submit, elements, requests, responses, submitForm, restore: () => Object.assign(globalThis, originals) };
}

async function withClient(options, body) {
  const browser = await client(options);
  try { await body(browser); } finally { browser.restore(); }
}

const ok = location => ({ ok: true, json: async () => ({ ok: true, location }) });

test("the current public page is closed and does not load the guest client", async () => {
  const html = await readFile(new URL("../site/index.html", import.meta.url), "utf8");
  assert.match(html, /RSVPs are closed\./);
  assert.doesNotMatch(html, /<form\b|<script[^>]+\/app\.js/);
});

test("rb_001 the form needs a name of at most 120 characters and a whole headcount from 1 to 30", async () => {
  const message = "Please add your name and a valid headcount.";
  const refused = [["", "2"], ["   ", "2"], ["x".repeat(121), "2"], ["Guest", "0"], ["Guest", "31"], ["Guest", "2.5"], ["Guest", "abc"], ["Guest", ""],
    ["Guest", "-1"], ["Guest", "NaN"], ["Guest", "Infinity"], ["Guest", "1,5"], ["Guest", "  "]];
  for (const [name, headcount] of refused) {
    await withClient({ name, headcount }, async ({ elements, submit, requests, submitForm }) => {
      assert.equal(await submitForm(), true);
      assert.deepEqual(requests, [], `${name.slice(0, 10)} ${headcount}`);
      assert.equal(elements["#form-status"].textContent, message);
      assert.equal(submit.disabled, false);
    });
  }
  for (const [name, headcount, sent] of [["Guest", "1", 1], ["Guest", "30", 30], ["x".repeat(120), "2", 2], ["  Padded Name  ", "3", 3], ["Guest", " 4 ", 4], ["Guest", "1e1", 10]]) {
    await withClient({ name, headcount, responses: [ok("Invented hall")] }, async ({ requests, submitForm }) => {
      await submitForm();
      assert.equal(requests.length, 1);
      assert.deepEqual(JSON.parse(requests[0].body), { name: name.trim(), headcount: sent });
    });
  }
  await withClient({ responses: [ok("Invented hall")] }, async ({ form, requests, submitForm }) => {
    form.data.delete("name");
    await submitForm();
    assert.deepEqual(requests, []);
  });
});

test("rb_002 one JSON request is sent and a second submission is ignored while it is in flight", async () => {
  let resolve;
  const pending = new Promise(done => { resolve = done; });
  await withClient({ name: "Invented guest", headcount: "2", responses: [pending] }, async ({ elements, submit, requests, submitForm }) => {
    const first = submitForm();
    await Promise.resolve();
    assert.equal(submit.disabled, true);
    assert.equal(elements["#form-status"].textContent, "Sending RSVP…");
    await submitForm();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, `${API}/api/rsvp`);
    assert.equal(requests[0].method, "POST");
    assert.deepEqual(requests[0].headers, { "content-type": "application/json" });
    assert.deepEqual(Object.keys(JSON.parse(requests[0].body)), ["name", "headcount"]);
    resolve(ok("Invented hall"));
    await first;
    assert.equal(requests.length, 1);
  });
});

test("rb_003 a confirmed RSVP shows the location and the two calendar links and hides the form", async () => {
  await withClient({ responses: [ok("Invented hall, room 5")] }, async ({ form, elements, submit, submitForm }) => {
    assert.equal(elements["#confirmation"].hidden, true);
    assert.equal(elements["#google-calendar"].href, "#");
    await submitForm();
    assert.equal(elements["#private-location"].textContent, "Invented hall, room 5");
    assert.match(elements["#google-calendar"].href, /^https:\/\/calendar\.google\.com\/calendar\/render\?/);
    assert.equal(new URL(elements["#google-calendar"].href).searchParams.get("location"), "Invented hall, room 5");
    const file = decodeURIComponent(elements["#ics-calendar"].href.slice(elements["#ics-calendar"].href.indexOf(",") + 1));
    assert.match(file, /LOCATION:Invented hall\\, room 5\r\n/);
    assert.equal(form.hidden, true);
    assert.equal(elements["#confirmation"].hidden, false);
    assert.equal(submit.disabled, true);
  });
});

test("rb_004 anything other than an exact confirmation re-enables the form and reveals nothing", async () => {
  const cases = [
    { ok: false, status: 500 }, { ok: false, json: async () => ({ ok: true, location: "Invented hall" }) },
    { ok: true, json: async () => ({ ok: "true", location: "Invented hall" }) }, { ok: true, json: async () => ({ ok: false, location: "Invented hall" }) },
    { ok: true, json: async () => ({ location: "Invented hall" }) }, { ok: true, json: async () => ({ ok: true }) },
    { ok: true, json: async () => ({ ok: true, location: "" }) }, { ok: true, json: async () => ({ ok: true, location: "   " }) },
    { ok: true, json: async () => ({ ok: true, location: 5 }) }, { ok: true, json: async () => ({ ok: true, location: null }) },
    { ok: true, json: async () => { throw new SyntaxError("not json"); } }, { ok: true, json: async () => null },
    new TypeError("network down"),
  ];
  for (const [index, response] of cases.entries()) {
    await withClient({ responses: [response] }, async ({ form, elements, submit, submitForm }) => {
      await submitForm();
      assert.equal(elements["#form-status"].textContent, "RSVP isn't available right now. Please try again.", String(index));
      assert.equal(submit.disabled, false);
      assert.equal(form.hidden, false);
      assert.equal(elements["#confirmation"].hidden, true);
      assert.equal(elements["#private-location"].textContent, "");
      assert.equal(elements["#google-calendar"].href, "#");
      assert.equal(elements["#ics-calendar"].href, "#");
    });
  }
  await withClient({ responses: [{ ok: false }, ok("Invented hall")] }, async ({ submit, elements, requests, submitForm }) => {
    await submitForm();
    assert.equal(submit.disabled, false);
    await submitForm();
    assert.equal(requests.length, 2);
    assert.equal(elements["#confirmation"].hidden, false);
  });
});

async function organizer(status, body) {
  const elements = {
    "#admin-status": element({ hidden: true }), "#table-wrap": element(), "#rsvp-rows": element({ children: [element()] }),
    "#total": element({ textContent: "99" }), "#count": element({ textContent: "99 RSVPs" }),
  };
  let bodyReads = 0;
  const requests = [];
  await runInNewContext(adminSource, {
    document: { querySelector: selector => elements[selector], createElement: () => element() },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (status === "network") throw new TypeError("network down");
      return { status, ok: status >= 200 && status < 300, json: async () => { bodyReads += 1; if (body instanceof Error) throw body; return body; } };
    },
  });
  return { elements, requests, bodyReads: () => bodyReads };
}

const hidden = ({ elements }) => {
  assert.equal(elements["#table-wrap"].hidden, true);
  assert.deepEqual(elements["#rsvp-rows"].children, []);
  assert.equal(elements["#count"].textContent, "");
  assert.equal(elements["#total"].textContent, "");
  assert.equal(elements["#admin-status"].hidden, false);
};

test("rb_005 the organizer view asks with credentials and explains a refusal without reading any data", async () => {
  const result = await organizer(401, { rsvps: [{ name: "Invented", headcount: 2 }] });
  assert.equal(result.requests.length, 1);
  assert.equal(result.requests[0].url, `${API}/api/organizer/rsvps`);
  assert.deepEqual(JSON.parse(JSON.stringify(result.requests[0].options)), { credentials: "include", headers: { accept: "application/json" } });
  hidden(result);
  assert.equal(result.bodyReads(), 0);
  assert.equal(result.elements["#admin-status"].dataset.kind, "error");
  const login = `${API}/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent("https://jamday.tyharbin.com/admin/")}`;
  assert.equal(result.elements["#admin-status"].innerHTML, `Sign in with Microsoft to view RSVPs. <a href="${login}">Sign in →</a>`);
  const denied = await organizer(403, { rsvps: [] });
  hidden(denied);
  assert.equal(denied.bodyReads(), 0);
  assert.equal(denied.elements["#admin-status"].textContent, "You’re signed in, but this account isn’t authorized for the Jam Day host view.");
  assert.equal(denied.elements["#admin-status"].dataset.kind, "error");
  for (const status of [500, 404, 302, "network"]) {
    const failed = await organizer(status, { rsvps: [] });
    hidden(failed);
    assert.equal(failed.elements["#admin-status"].textContent, "RSVPs couldn’t be loaded right now.", String(status));
    assert.equal(failed.elements["#admin-status"].dataset.kind, "error");
  }
});

test("rb_006 the whole organizer list is refused when any record is not a named guest with a headcount from 1 to 30", async () => {
  const good = { name: "Invented guest", headcount: 2 };
  const bad = [null, "text", [], {}, { rsvps: "x" }, { rsvps: null }, { rsvps: [good, null] }, { rsvps: [good, "guest"] }, { rsvps: [good, { name: "", headcount: 2 }] },
    { rsvps: [good, { name: "   ", headcount: 2 }] }, { rsvps: [good, { name: 5, headcount: 2 }] }, { rsvps: [good, { headcount: 2 }] },
    { rsvps: [good, { name: "Other", headcount: 0 }] }, { rsvps: [good, { name: "Other", headcount: 31 }] }, { rsvps: [good, { name: "Other", headcount: 2.5 }] },
    { rsvps: [good, { name: "Other", headcount: "3" }] }, { rsvps: [good, { name: "Other", headcount: null }] }, { rsvps: [good, { name: "Other" }] }];
  for (const body of bad) {
    const result = await organizer(200, body);
    hidden(result);
    assert.equal(result.elements["#admin-status"].dataset.kind, "error", JSON.stringify(body));
    assert.equal(result.elements["#admin-status"].textContent, "RSVPs couldn’t be loaded right now.");
  }
  const edges = await organizer(200, { rsvps: [{ name: "One", headcount: 1 }, { name: "Thirty", headcount: 30 }] });
  assert.equal(edges.elements["#total"].textContent, "31");
  const unreadable = await organizer(200, new SyntaxError("not json"));
  hidden(unreadable);
});

test("rb_007 valid RSVPs are shown as a table with a count, a total and safe text", async () => {
  const empty = await organizer(200, { rsvps: [] });
  assert.equal(empty.elements["#table-wrap"].hidden, true);
  assert.equal(empty.elements["#admin-status"].hidden, false);
  assert.equal(empty.elements["#admin-status"].textContent, "No RSVPs yet.");
  assert.equal(empty.elements["#count"].textContent, "0 RSVPs");
  assert.equal(empty.elements["#total"].textContent, "0");
  const one = await organizer(200, { rsvps: [{ name: "<b>Ada</b> & Bob", headcount: 4, submittedAt: "2026-09-20T18:30:00Z" }] });
  assert.equal(one.elements["#count"].textContent, "1 RSVP");
  assert.equal(one.elements["#total"].textContent, "4");
  assert.equal(one.elements["#table-wrap"].hidden, false);
  assert.equal(one.elements["#admin-status"].hidden, true);
  assert.equal(one.elements["#admin-status"].textContent, "");
  const [row] = one.elements["#rsvp-rows"].children;
  assert.equal(row.children.length, 3);
  assert.equal(row.children[0].textContent, "<b>Ada</b> & Bob");
  assert.equal(row.children[1].textContent, "4");
  assert.notEqual(row.children[2].textContent, "—");
  assert.match(row.children[2].textContent, /\d/);
  const many = await organizer(200, { rsvps: [{ name: "A", headcount: 1 }, { name: "B", headcount: 2, submittedAt: "not a date" }, { name: "C", headcount: 3, submittedAt: 5 },
    { name: "D", headcount: 4, submittedAt: "" }, { name: "E", headcount: 5, submittedAt: null }] });
  assert.equal(many.elements["#count"].textContent, "5 RSVPs");
  assert.equal(many.elements["#total"].textContent, "15");
  assert.deepEqual(many.elements["#rsvp-rows"].children.map(tr => tr.children[0].textContent), ["A", "B", "C", "D", "E"]);
  assert.deepEqual(many.elements["#rsvp-rows"].children.map(tr => tr.children[2].textContent), ["—", "—", "—", "—", "—"]);
  assert.deepEqual(many.elements["#rsvp-rows"].children.map(tr => tr.children[1].textContent), ["1", "2", "3", "4", "5"]);
});
