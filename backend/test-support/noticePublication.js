import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { v2 as cloudinary } from "cloudinary";

export async function testNoticePublication(t, { origin, noticePath, pool, categoryId, adminCookie }) {
  // Only the remote object store is substituted. Express, multipart parsing/auth,
  // temporary files, and PostgreSQL visibility/constraints are the production paths.
  async function post(title, filenames) {
    const form = new FormData();
    for (const [key, value] of Object.entries({ title, content: "Fixture", categoryId, audience: "PUBLIC" })) {
      form.set(key, value);
    }
    for (const name of filenames) form.append("files", new Blob(["Example"], { type: "text/plain" }), name);
    return fetch(origin + noticePath, { method: "POST", headers: { cookie: adminCookie }, body: form });
  }
  async function publicItems(title) {
    const res = await fetch(origin + noticePath + "?search=" + encodeURIComponent(title));
    assert.equal(res.status, 200);
    return (await res.json()).data.items;
  }
  const existingTempFiles = () => readdir("public/uploads/notices");
  const resultFor = (id) => ({ secure_url: "https://assets.example.invalid/" + id, public_id: id, resource_type: "raw" });

  await t.test("failed second upload never publishes a partial notice, and cleans submitted files", async (t) => {
    const title = "Publication failure fixture";
    const removed = [], visibleDuringUpload = [];
    let attempts = 0;
    t.mock.method(cloudinary.uploader, "upload", async () => {
      visibleDuringUpload.push((await publicItems(title)).length);
      if (++attempts === 2) throw new Error("simulated unavailable file service");
      return resultFor("first-file");
    });
    t.mock.method(cloudinary.uploader, "destroy", async (id, options) => {
      removed.push([id, options.resource_type]);
      return { result: "ok" };
    });
    const prefix = "audit-" + randomUUID();
    const res = await post(title, ["before", "during", "after"].map(suffix => prefix + "-" + suffix + ".txt"));
    assert.deepEqual(await publicItems(title), []);
    assert.deepEqual(visibleDuringUpload, [0, 0]);
    assert.equal(res.status, 502);
    assert.deepEqual(removed, [["first-file", "raw"]]);
    assert.equal((await existingTempFiles()).some((file) => file.startsWith(prefix)), false);
  });

  await t.test("database attachment failure rolls back the notice and every attachment together", async (t) => {
    const title = "Publication rollback fixture";
    let attempts = 0;
    const removed = [];
    t.mock.method(cloudinary.uploader, "upload", async () => {
      const item = resultFor("db-fixture-" + ++attempts);
      // Real schema limits file_url to 255 characters.
      if (attempts === 2) item.secure_url += "x".repeat(256);
      return item;
    });
    t.mock.method(cloudinary.uploader, "destroy", async (id) => {
      removed.push(id);
      return { result: "ok" };
    });
    const res = await post(title, ["audit-db-first.txt", "audit-db-second.txt"]);
    assert.equal(res.status, 500);
    assert.equal((await publicItems(title)).length, 0);
    assert.equal((await pool.query("SELECT id FROM notice_files WHERE original_name LIKE 'audit-db-%'")).rowCount, 0);
    assert.deepEqual(removed.sort(), ["db-fixture-1", "db-fixture-2"]);
  });

  await t.test("an existing storage asset is never claimed or deleted by a failed publication", async (t) => {
    const title = "Publication existing asset fixture";
    t.mock.method(cloudinary.uploader, "upload", async (_path, options) => {
      assert.equal(options.overwrite, false);
      return { ...resultFor("pre-existing"), existing: true };
    });
    const destroy = t.mock.method(cloudinary.uploader, "destroy", async () => ({ result: "ok" }));
    const response = await post(title, ["audit-existing.txt"]);
    assert.equal(response.status, 502);
    assert.equal(destroy.mock.callCount(), 0);
    assert.equal((await publicItems(title)).length, 0);
  });

  await t.test("invalid notice metadata leaves no temporary uploads", async (t) => {
    const upload = t.mock.method(cloudinary.uploader, "upload", async () => resultFor("unexpected-upload"));
    const prefix = "audit-invalid-" + randomUUID();
    const response = await post("", [prefix + ".txt"]);
    assert.equal(response.status, 400);
    assert.equal(upload.mock.callCount(), 0);
    assert.ok(!(await existingTempFiles()).some(name => name.startsWith(prefix)));
  });

  await t.test("successful publication exposes all attachments only after all uploads finish", async (t) => {
    const title = "Publication success fixture";
    let attempts = 0;
    const visible = [];
    t.mock.method(cloudinary.uploader, "upload", async () => {
      visible.push((await publicItems(title)).length);
      return resultFor("success-file-" + ++attempts);
    });
    const res = await post(title, ["audit-success-first.txt", "audit-success-last.txt"]);
    assert.equal(res.status, 201);
    const id = (await res.json()).data.noticeId;
    const detail = await fetch(origin + noticePath + "/" + id);
    assert.equal(detail.status, 200);
    const files = (await detail.json()).data.files;
    assert.deepEqual(visible, [0, 0]);
    assert.deepEqual(files.map(f => f.original_name).sort(), ["audit-success-first.txt", "audit-success-last.txt"]);
  });
}
