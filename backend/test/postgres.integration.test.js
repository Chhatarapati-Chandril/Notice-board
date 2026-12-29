import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { testNoticePublication } from "../test-support/noticePublication.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

test("PostgreSQL models and Notice Board HTTP flows", { skip: !databaseUrl }, async (t) => {
  // The suite must never initialize or modify an existing database.
  process.env.DATABASE_URL = databaseUrl;
  process.env.NODE_ENV = "test";
  process.env.ACCESS_TOKEN_SECRET = randomBytes(32).toString("hex");
  process.env.REFRESH_TOKEN_SECRET = randomBytes(32).toString("hex");
  process.env.PASSWORD_RESET_TOKEN_SECRET = randomBytes(32).toString("hex");
  process.env.ACCESS_TOKEN_EXPIRY = "15m";
  process.env.REFRESH_TOKEN_EXPIRY = "7d";
  process.env.REFRESH_TOKEN_EXPIRY_DAYS = "7";
  process.env.ADMIN_LOGIN_SECRET = randomBytes(32).toString("hex");
  process.env.BREVO_API_KEY = "unused-for-tests";

  const { default: pool } = await import("../src/db/db.js");
  t.after(() => pool.end());
  const { rows: [{ count }] } = await pool.query(
    "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
  );
  assert.equal(count, 0, "Use a fresh test database; refusing to modify an initialized one");
  await pool.query(await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"));
  await pool.query(await readFile(new URL("../sql/seed.sql", import.meta.url), "utf8"));
  await pool.query(await readFile(new URL("../sql/seed.sql", import.meta.url), "utf8"));

  const password = randomBytes(30).toString("hex");
  const passwordHash = await bcrypt.hash(password, 4);
  const adminEmail = "migrationtestadmin@iiitsonepat.ac.in";
  const professorEmail = "migrationtestprofessor@iiitsonepat.ac.in";
  const rollNo = "99990001";
  const adminId = (await pool.query(
    "INSERT INTO admins (email, password_hash) VALUES ($1,$2) RETURNING id",
    [adminEmail, passwordHash]
  )).rows[0].id;
  const student = await import("../src/models/student.model.js");
  const professor = await import("../src/models/professor.model.js");
  const admin = await import("../src/models/admin.model.js");
  const otp = await import("../src/models/passwordResetOtp.model.js");
  const tokens = await import("../src/models/refreshToken.model.js");
  const attachment = await import("../src/models/noticeBoardAttachment.model.js");
  const categories = await import("../src/models/noticeBoardCategory.model.js");
  const noticesModel = await import("../src/models/noticeBoardNotice.model.js");
  const studentId = await student.createStudent({ roll_no: rollNo, email: null, password_hash: passwordHash });
  const professorId = await professor.createProfessor({ email: professorEmail, password_hash: passwordHash });
  assert.equal(typeof studentId, "number");
  assert.equal(typeof professorId, "number");
  assert.equal((await student.findStudentByRollNo(rollNo)).id, studentId);
  assert.equal((await student.findStudentById(studentId)).id, studentId);
  assert.equal((await professor.findProfessorByEmail(professorEmail.toUpperCase())).id, professorId);
  assert.equal((await professor.findProfessorById(professorId)).id, professorId);
  assert.equal((await admin.findAdminByEmail(adminEmail.toUpperCase())).id, adminId);
  assert.equal((await admin.findAdminById(adminId)).is_active, true);
  await assert.rejects(professor.createProfessor({email: professorEmail.toUpperCase(), password_hash: passwordHash}), {code: "23505"});
  await student.updateStudentPassword(studentId, passwordHash);
  await professor.updateProfessorPassword(professorId, passwordHash);
  await admin.updateAdminPassword(adminId, passwordHash);

  const { default: app } = await import("../src/app.js");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); });
  const origin = "http://127.0.0.1:" + server.address().port;
  async function request(path, { method = "GET", body, cookie, status = 200 } = {}) {
    const headers = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (cookie) headers.cookie = cookie;
    const response = await fetch(origin + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await response.json();
    assert.equal(response.status, status, path + " -> " + JSON.stringify(json));
    return { json, cookies: response.headers.getSetCookie().map(s => s.split(";")[0]).join("; ") };
  }
  const health = await request("/health");
  assert.equal(health.json.status, "ok");
  const categoryPath = "/api/v1/noticeboard/categories";
  const noticePath = "/api/v1/noticeboard/notices";
  const categoryResponse = await request(categoryPath);
  assert.equal(categoryResponse.json.data.length, 10);
  assert.equal((await categories.getActiveCategories()).length, 10);
  const categoryId = categoryResponse.json.data[0].id;
  const adminSession = await request("/api/v1/auth/admin/login", {
    method: "POST", body: { email: adminEmail, password, admin_secret: process.env.ADMIN_LOGIN_SECRET }
  });
  const studentSession = await request("/api/v1/auth/student/login", {
    method: "POST", body: { roll_no: rollNo, password }
  });
  const professorSession = await request("/api/v1/auth/professor/login", {
    method: "POST", body: { email: professorEmail.toUpperCase(), password }
  });
  assert.equal(adminSession.json.data.role, "ADMIN");
  assert.equal(studentSession.json.data.role, "STUDENT");
  assert.equal(professorSession.json.data.role, "PROFESSOR");

  const ids = {};
  for (const audience of ["PUBLIC", "STUDENTS", "PROFESSORS", "BOTH"]) {
    const response = await request(noticePath, {
      method: "POST", cookie: adminSession.cookies, status: 201,
      body: { title: "Migration " + audience, content: "Test fixture", categoryId, audience }
    });
    ids[audience] = response.json.data.noticeId;
    assert.equal(typeof ids[audience], "number");
  }
  // An expired notice for tab/date filters.
  const oldId = (await pool.query(
    "INSERT INTO notices (title,notice_category_id,created_at) VALUES ($1,$2,NOW()-INTERVAL '40 days') RETURNING id",
    ["Old migration test",categoryId]
  )).rows[0].id;
  const guestList = (await request(noticePath + "?search=migration&categoryId=" + categoryId + "&page=1&limit=1")).json.data;
  assert.equal(guestList.pagination.totalItems, 1);
  assert.equal(typeof guestList.pagination.totalItems, "number");
  assert.equal(guestList.items[0].id, ids.PUBLIC);
  assert.equal((await request(noticePath, {cookie: studentSession.cookies})).json.data.pagination.totalItems, 3);
  assert.equal((await request(noticePath, {cookie: professorSession.cookies})).json.data.pagination.totalItems, 3);
  assert.equal((await request(noticePath, {cookie: adminSession.cookies})).json.data.pagination.totalItems, 4);
  assert.equal((await request(noticePath+"?tab=old")).json.data.items[0].id, oldId);
  const today = new Date().toISOString().slice(0,10);
  assert.equal((await request(noticePath+"?date="+today+"&search=migration")).json.data.pagination.totalItems, 1);
  assert.equal((await request(noticePath+"?from="+today+"&to="+today+"T23:59:59Z")).json.data.pagination.totalItems, 1);
  assert.ok((await noticesModel.getNotices({search:"migration",categoryId,limit:2})).length);
  assert.equal((await noticesModel.getNoticeById(ids.PUBLIC)).id, ids.PUBLIC);
  await request(noticePath+"/"+ids.STUDENTS,{status:404});
  await request(noticePath+"/"+ids.STUDENTS,{cookie:studentSession.cookies});
  await request(noticePath+"/"+ids.PROFESSORS,{cookie:professorSession.cookies});
  await request(noticePath+"/"+ids.PUBLIC,{method:"PATCH",cookie:adminSession.cookies,body:{title:"Updated title",audience:"BOTH"}});
  await request(noticePath+"/"+ids.PUBLIC,{status:404});
  const updated = (await request(noticePath+"/"+ids.PUBLIC,{cookie:studentSession.cookies})).json.data;
  assert.equal(updated.title, "Updated title");
  assert.equal(updated.audience, "BOTH");
  await pool.query("INSERT INTO notice_files (notice_id,file_url,original_name) VALUES ($1,$2,$3)",[ids.PUBLIC,"https://example.invalid/test.pdf","test.pdf"]);
  assert.equal((await attachment.getFilesByNoticeId(ids.PUBLIC))[0].original_name,"test.pdf");
  assert.equal((await request(noticePath+"/"+ids.PUBLIC,{cookie:studentSession.cookies})).json.data.files.length,1);
  await request(noticePath+"/"+ids.PUBLIC,{method:"DELETE",cookie:adminSession.cookies});
  await request(noticePath+"/"+ids.PUBLIC,{cookie:adminSession.cookies,status:404});

  await t.test("saved bookmarks include archived and off-page notices, never unrelated notices", async () => {
    // Save one item before the current first 100 are posted, plus one older than 30 days.
    const { rows: [buried] } = await pool.query(
      "INSERT INTO notices (title,notice_category_id,created_at) VALUES ('Buried bulletin',$1,NOW()-INTERVAL '10 days') RETURNING id",
      [categoryId],
    );
    await pool.query(
      "INSERT INTO notices (title,notice_category_id) SELECT 'News ' || seq, $1 FROM generate_series(1,105) seq",
      [categoryId],
    );
    const legacy = (await request(noticePath + "?page=1&limit=10000")).json.data;
    assert.equal(legacy.items.length, 100);
    assert.ok(!legacy.items.some(({ id }) => id === buried.id || id === oldId));

    const saved = (await request(noticePath + `?tab=saved&ids=${oldId},${buried.id},${buried.id}&limit=100`)).json.data;
    assert.deepEqual(saved.items.map(({ id }) => id), [buried.id, oldId]);
    assert.deepEqual(saved.pagination, { page: 1, limit: 100, totalItems: 2, totalPages: 1 });
  });

  await t.test("saved bookmarks respect visibility, combined filters, and stable pagination", async () => {
    // PUBLIC fixture has been soft-deleted above; the other three remain.
    const idsParam = [ids.PUBLIC, ids.BOTH, ids.STUDENTS, ids.PROFESSORS, oldId, 2147483647].join(",");
    const query = noticePath + "?tab=saved&ids=" + idsParam;
    const cases = [
      [undefined, [oldId]],
      [studentSession.cookies, [ids.STUDENTS, ids.BOTH, oldId]],
      [professorSession.cookies, [ids.PROFESSORS, ids.BOTH, oldId]],
      [adminSession.cookies, [ids.STUDENTS, ids.PROFESSORS, ids.BOTH, oldId]],
    ];
    for (const [cookie, expected] of cases) {
      const { data } = (await request(query, { cookie })).json;
      assert.deepEqual(data.items.map(({ id }) => id).sort((a, b) => a - b), expected.sort((a, b) => a - b));
      assert.equal(data.pagination.totalItems, expected.length);
    }
    const archived = (await request(query + "&categoryId=" + categoryId + "&search=old")).json.data;
    assert.deepEqual(archived.items.map(({ id }) => id), [oldId]);
    const otherCategory = categoryResponse.json.data.find(({ id }) => id !== categoryId);
    assert.equal((await request(query + "&categoryId=" + otherCategory.id)).json.data.pagination.totalItems, 0);
    assert.equal((await request(query + "&date=" + today)).json.data.pagination.totalItems, 0);
    assert.equal((await request(query + "&from=" + today)).json.data.pagination.totalItems, 0);
    assert.equal((await request(query + "&to=2000-01-01")).json.data.pagination.totalItems, 0);

    await pool.query("UPDATE notices SET created_at = $1::timestamptz WHERE id = ANY($2::integer[])", [
      "2020-05-15T12:00:00Z", [ids.BOTH, ids.STUDENTS],
    ]);
    const tied = noticePath + `?tab=saved&ids=${ids.BOTH},${ids.STUDENTS}&limit=1`;
    for (const [page, expected] of [[1, ids.BOTH], [2, ids.STUDENTS], [3, undefined]]) {
      const data = (await request(tied + "&page=" + page, { cookie: studentSession.cookies })).json.data;
      assert.deepEqual(data.items.map(({ id }) => id), expected === undefined ? [] : [expected]);
      assert.deepEqual(data.pagination, { page, limit: 1, totalItems: 2, totalPages: 2 });
    }
  });

  await t.test("saved mode rejects a missing, malformed, or oversized list instead of falling back to recent", async () => {
    const endpoint = noticePath + "?tab=saved";
    for (const suffix of ["", "&ids=", "&ids=0", "&ids=2.5", "&ids=2,,3", "&ids=-1", "&ids=2147483648",
      "&ids=" + Array.from({ length: 101 }, (_, i) => i + 1).join(",")]) {
      await request(endpoint + suffix, { status: 400 });
    }
    await request(endpoint + "&ids=" + Array.from({ length: 100 }, (_, i) => i + 1).join(",") + "&limit=100");
  });

  // Token + OTP persistence without contacting any mail service.
  const refreshResponse = await request("/api/v1/auth/refresh",{method:"POST",cookie:studentSession.cookies});
  assert.equal(refreshResponse.json.data.role,"STUDENT");
  assert.equal(refreshResponse.json.data.userId,studentId);
  assert.equal(studentSession.json.data.userId,studentId);
  assert.equal(professorSession.json.data.userId,professorId);
  assert.equal(adminSession.json.data.userId,adminId);
  await request("/api/v1/auth/logout",{method:"POST",cookie:refreshResponse.cookies});
  const resetContext = randomUUID();
  await otp.createPasswordResetOtp({userId:studentId,userType:"STUDENT",otpHash:passwordHash,expiresAt:new Date(Date.now()+60000),resetContext});
  const otpRecord = await otp.findValidOtpByContext(resetContext);
  assert.equal(otpRecord.user_id,studentId);
  await otp.markOtpUsed(otpRecord.id);
  assert.equal(await otp.findValidOtpByContext(resetContext),null);
  await tokens.saveRefreshToken({userId:professorId,userType:"PROFESSOR",token:"test-persistence-"+randomUUID(),expiresAt:new Date(Date.now()+60000)});
  await tokens.deleteAllRefreshTokens(professorId,"PROFESSOR");
  const deleted = await pool.query("DELETE FROM password_reset_otp WHERE expires_at < NOW() - ($1::integer * INTERVAL '1 day')",[10]);
  assert.equal(deleted.rowCount,0);

  await testNoticePublication(t, { origin, noticePath, pool, categoryId, adminCookie: adminSession.cookies });

});
