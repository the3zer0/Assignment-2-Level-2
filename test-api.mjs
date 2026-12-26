// EventHive API tester. Needs Node 18+ (built-in fetch). No packages needed.
// Usage:  node test-api.mjs                         -> tests http://localhost:3000
//         node test-api.mjs https://your-app.onrender.com
// Safe to run many times: it uses unique emails each run.

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "") + "/api/v1";
const run = Date.now();
let pass = 0, fail = 0;

async function call(method, path, token, body, raw) {
  const headers = {};
  if (token) headers.Authorization = token;
  let payload;
  if (body !== undefined) { headers["content-type"] = "application/json"; payload = JSON.stringify(body); }
  if (raw !== undefined) { headers["content-type"] = "application/json"; payload = raw; }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const json = await res.json().catch(() => null);
  return { s: res.status, j: json };
}
function check(name, got, expected) {
  const ok = got === expected;
  ok ? pass++ : fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `   (got ${got}, expected ${expected})`}`);
}
const bearer = (t) => "Bearer " + t;

(async () => {
  console.log(`Testing ${BASE}\n`);

  // ---------- AUTH ----------
  const signup = (name, email, role) =>
    call("POST", "/auth/signup", undefined, { name, email, password: "secret1", ...(role ? { role } : {}) });

  let r = await signup("Org One", `org1_${run}@t.com`, "organizer");
  check("1. signup organizer -> 201", r.s, 201);
  check("   password not in response", "password" in (r.j?.data || {}), false);
  await signup("Org Two", `org2_${run}@t.com`, "organizer");
  r = await signup("Att", `att_${run}@t.com`);
  check("   role defaults to attendee", r.j?.data?.role, "attendee");
  r = await signup("Att", `att_${run}@t.com`);
  check("   duplicate email -> 409", r.s, 409);
  r = await call("POST", "/auth/signup");
  check("   no body -> 400", r.s, 400);
  check("   400 has errors array", Array.isArray(r.j?.errors), true);
  r = await call("POST", "/auth/signup", undefined, { name: "x", email: "bad", password: "123456" });
  check("   invalid email -> 400", r.s, 400);
  r = await call("POST", "/auth/signup", undefined, { name: "x", email: `z${run}@t.com`, password: "123456", role: "admin" });
  check("   role=admin -> 400", r.s, 400);

  const login = (email, password = "secret1") => call("POST", "/auth/login", undefined, { email, password });
  r = await login(`org1_${run}@t.com`);
  check("2. login -> 200", r.s, 200);
  check("   returns token + user", !!r.j?.data?.token && !!r.j?.data?.user?.id, true);
  const org = r.j.data.token;
  const org2 = (await login(`org2_${run}@t.com`)).j.data.token;
  const att = (await login(`att_${run}@t.com`)).j.data.token;
  const wrongPw = await login(`org1_${run}@t.com`, "wrong");
  const noUser = await login(`nobody_${run}@t.com`, "wrong");
  check("   wrong password -> 401", wrongPw.s, 401);
  check("   unknown email -> 401", noUser.s, 401);
  check("   same message for both", wrongPw.j?.message === noUser.j?.message, true);
  r = await call("POST", "/auth/login");
  check("   no body -> 400", r.s, 400);

  // ---------- EVENTS ----------
  const ev = { title: `TypeScript Advanced ${run}`, description: "Deep dive", category: "tech",
               date: "2030-12-10T10:00:00.000Z", location: "Dhaka", total_seats: 50, price: 1500 };
  r = await call("POST", "/events", org, ev);
  check("3. create event -> 201", r.s, 201);
  const E = r.j?.data || {};
  check("   price is string '1500.00'", E.price, "1500.00");
  check("   available_seats = total_seats", E.available_seats, 50);
  r = await call("POST", "/events", att, ev);
  check("   attendee creates -> 403", r.s, 403);
  r = await call("POST", "/events", undefined, ev);
  check("   no token -> 401", r.s, 401);
  r = await call("POST", "/events", "garbage.token", ev);
  check("   invalid token -> 401", r.s, 401);
  r = await call("POST", "/events", bearer(org), ev);
  check("   'Bearer <token>' header works", r.s, 201);
  r = await call("POST", "/events", org);
  check("   no body -> 400", r.s, 400);
  r = await call("POST", "/events", org, { ...ev, total_seats: 0 });
  check("   total_seats 0 -> 400", r.s, 400);
  r = await call("POST", "/events", org, { ...ev, price: -5 });
  check("   negative price -> 400", r.s, 400);
  const past = (await call("POST", "/events", org, { ...ev, title: `Past ${run}`, date: "2020-01-01T10:00:00.000Z" })).j.data;

  r = await call("GET", "/events");
  check("4. list events -> 200", r.s, 200);
  r = await call("GET", `/events?search=typescript advanced ${run}`);
  check("   search (case-insensitive) finds it", r.j?.data?.length >= 1, true);
  r = await call("GET", "/events?search=zzzzqqqq");
  check("   no match -> 200 and []", r.s === 200 && r.j?.data?.length === 0, true);

  r = await call("GET", `/events/${E.id}`);
  check("5. get event -> 200", r.s, 200);
  check("   has organizer object", typeof r.j?.data?.organizer?.email, "string");
  r = await call("GET", "/events/99999999");
  check("   missing -> 404", r.s, 404);
  r = await call("GET", "/events/abc");
  check("   invalid id -> 400", r.s, 400);

  r = await call("PATCH", "/events/99999999", att, { title: "x" });
  check("6. attendee PATCH missing event -> 404", r.s, 404);
  r = await call("PATCH", `/events/${E.id}`, att, { title: "x" });
  check("   attendee PATCH real event -> 403", r.s, 403);
  r = await call("PATCH", `/events/${E.id}`, org2, { title: "x" });
  check("   other organizer -> 403", r.s, 403);
  r = await call("PATCH", `/events/${E.id}`, org, {});
  check("   empty body -> 400", r.s, 400);
  r = await call("PATCH", `/events/${E.id}`, org, { title: "TS Masterclass", total_seats: 60 });
  check("   owner update -> 200", r.s, 200);
  check("   available_seats 60", r.j?.data?.available_seats, 60);
  check("   other fields untouched", r.j?.data?.location, "Dhaka");

  // ---------- BOOKINGS ----------
  r = await call("POST", "/bookings", att);
  check("8. book, no body -> 400", r.s, 400);
  r = await call("POST", "/bookings", att, { event_id: E.id, tickets_booked: 0 });
  check("   tickets 0 -> 400", r.s, 400);
  r = await call("POST", "/bookings", undefined, { event_id: E.id, tickets_booked: 1 });
  check("   no token -> 401", r.s, 401);
  r = await call("POST", "/bookings", att, { event_id: 99999999, tickets_booked: 1 });
  check("   missing event -> 404", r.s, 404);
  r = await call("POST", "/bookings", org, { event_id: E.id, tickets_booked: 1 });
  check("   organizer books OWN event -> 403", r.s, 403);
  r = await call("POST", "/bookings", org2, { event_id: E.id, tickets_booked: 1 });
  check("   organizer books ANOTHER's event -> 201", r.s, 201);
  r = await call("POST", "/bookings", att, { event_id: past.id, tickets_booked: 1 });
  check("   past event -> 400", r.s, 400);
  r = await call("POST", "/bookings", att, { event_id: E.id, tickets_booked: 1000 });
  check("   more than available -> 400", r.s, 400);
  r = await call("POST", "/bookings", att, { event_id: E.id, tickets_booked: 10 });
  check("   book 10 tickets -> 201", r.s, 201);
  check("   total_price '15000.00'", r.j?.data?.total_price, "15000.00");
  check("   status confirmed", r.j?.data?.status, "confirmed");
  const B = r.j?.data || {};
  r = await call("GET", `/events/${E.id}`);
  check("   seats decreased (60-1-10=49)", r.j?.data?.available_seats, 49);

  r = await call("PATCH", `/events/${E.id}`, org, { total_seats: 70 });
  check("6. total_seats 70 -> available 59", r.j?.data?.available_seats, 59);
  r = await call("PATCH", `/events/${E.id}`, org, { total_seats: 5 });
  check("   total_seats below sold -> 400", r.s, 400);
  await call("PATCH", `/events/${E.id}`, org, { price: 2000 });

  r = await call("GET", "/bookings", att);
  check("9. my bookings -> 200", r.s, 200);
  check("   nested event.title", typeof r.j?.data?.[0]?.event?.title, "string");
  check("   old total_price kept after price change", r.j?.data?.[0]?.total_price, "15000.00");
  r = await call("GET", "/bookings");
  check("   no token -> 401", r.s, 401);

  r = await call("DELETE", `/events/${E.id}`, org);
  check("7. delete event with confirmed bookings -> 400", r.s, 400);
  r = await call("DELETE", "/events/99999999", att);
  check("   attendee DELETE missing event -> 404", r.s, 404);
  r = await call("DELETE", `/events/${E.id}`, org2);
  check("   other organizer -> 403", r.s, 403);

  r = await call("PATCH", "/bookings/99999999/cancel", att);
  check("10. cancel missing booking -> 404", r.s, 404);
  r = await call("PATCH", "/bookings/abc/cancel", att);
  check("    invalid id -> 400", r.s, 400);
  r = await call("PATCH", `/bookings/${B.id}/cancel`, org2);
  check("    someone else's booking -> 403", r.s, 403);
  r = await call("PATCH", `/bookings/${B.id}/cancel`, att);
  check("    cancel own -> 200", r.s, 200);
  check("    status cancelled", r.j?.data?.status, "cancelled");
  r = await call("GET", `/events/${E.id}`);
  check("    seats restored (59+10=69)", r.j?.data?.available_seats, 69);
  r = await call("PATCH", `/bookings/${B.id}/cancel`, att);
  check("    cancel again -> 409", r.s, 409);

  // delete works when only cancelled bookings remain
  const E2 = (await call("POST", "/events", org, ev)).j.data;
  const b2 = (await call("POST", "/bookings", att, { event_id: E2.id, tickets_booked: 1 })).j.data;
  await call("PATCH", `/bookings/${b2.id}/cancel`, att);
  r = await call("DELETE", `/events/${E2.id}`, org);
  check("7. delete with only cancelled bookings -> 200", r.s, 200);
  check("   data is null", r.j?.data, null);
  r = await call("GET", `/events/${E2.id}`);
  check("   event is gone -> 404", r.s, 404);

  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  if (fail) console.log("Fix the FAIL lines above.");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("\nCould not reach the server:", e.message); process.exit(1); });
