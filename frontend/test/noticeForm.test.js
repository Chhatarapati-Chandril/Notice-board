import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_BYTES,
  MAX_FILES,
  editorCategories,
  initialDraft,
  noticePayload,
  validateFiles,
} from "../src/editorial/noticeForm.js";

const file = (
  name = "minutes.pdf",
  type = "application/pdf",
  size = MAX_BYTES,
) => ({ name, type, size });

test("file bounds are inclusive; oversized or extra attachments are rejected before upload", () => {
  assert.equal(validateFiles(Array(MAX_FILES).fill(file())), "");
  assert.match(validateFiles(Array(MAX_FILES + 1).fill(file())), /up to 5/);
  assert.match(
    validateFiles([file("minutes.pdf", "application/pdf", MAX_BYTES + 1)]),
    /larger than 10 MB/,
  );
});
test("file labels match supported formats and reject unknown extension or declared MIME mismatch", () => {
  assert.equal(
    validateFiles([
      file("MINUTES.PDF"),
      file("picture.jpg", "image/jpg"),
      file("brief.DOCX", ""),
    ]),
    "",
  );
  assert.match(validateFiles([file("minutes")]), /not a supported file type/);
  assert.match(
    validateFiles([file("minutes.pdf", "text/plain")]),
    /not a supported file type/,
  );
});
test("load/edit keeps nested category, plural audience, and an intentionally empty body", () => {
  const draft = initialDraft({
    title: " Updated dates ",
    content: null,
    category: { id: 27 },
    audience: "STUDENTS",
  });
  assert.deepEqual(noticePayload(draft, [], true), {
    title: "Updated dates",
    content: "",
    categoryId: "27",
    audience: "STUDENTS",
  });
  const payload = noticePayload(
    { ...draft, content: "  Deadline on Friday. " },
    [],
    false,
  );
  assert.deepEqual(Object.fromEntries(payload.entries()), {
    title: "Updated dates",
    content: "Deadline on Friday.",
    categoryId: "27",
    audience: "STUDENTS",
  });
});

test("retired categories remain available only for the notice already assigned to them", () => {
  const active = [{ id: 2, name: "Examinations" }],
    inactive = { id: 31, name: "Former programme" };
  assert.deepEqual(editorCategories([], inactive), [
    { ...inactive, retained: true },
  ]);
  assert.deepEqual(editorCategories(active, inactive), [
    { ...inactive, retained: true },
    ...active,
  ]);
  assert.equal(
    editorCategories(active, { id: "2", name: "Examinations" }),
    active,
  );
  assert.equal(editorCategories(active, null), active);
});
