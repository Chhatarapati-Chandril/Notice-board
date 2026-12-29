import { rm } from "node:fs/promises";
import pool from "../db/db.js";
import { AUDIENCE_VALUES } from "../constants.js";
import ApiError from "../utils/ApiError.js";
import { discardUpload, uploadNoticeFile } from "../utils/cloudinary.js";

function validateNotice({ title, categoryId, audience }) {
  if (typeof title !== "string" || !title.trim() || !categoryId || !audience) {
    throw new ApiError(400, "Title, category and audience are required");
  }
  if ([...title].length > 200) throw new ApiError(400, "Title cannot exceed 200 characters");
  if (!Number.isInteger(Number(categoryId)) || Number(categoryId) <= 0 || Number(categoryId) > 2147483647) {
    throw new ApiError(400, "Invalid category");
  }
  if (!AUDIENCE_VALUES.includes(audience)) throw new ApiError(400, "Invalid audience value");
}

// A failed cleanup must not turn a committed publication into an apparent failure.
async function cleanup(items, remove, label) {
  const results = await Promise.allSettled(items.map(remove));
  for (const result of results) {
    if (result.status === "rejected") console.error(label, result.reason?.message ?? "Unknown error");
  }
}

export async function publishNotice(fields, files, adminId) {
  const uploaded = [];
  let compensate = true;
  try {
    validateNotice(fields);
    // Stage files before opening a database transaction or making a notice visible.
    for (const file of files) uploaded.push(await uploadNoticeFile(file));

    const client = await pool.connect();
    let brokenConnection = false;
    try {
      await client.query("BEGIN");
      const { title, content, categoryId, audience } = fields;
      const { rows: [notice] } = await client.query(
        `INSERT INTO notices (title, content, notice_category_id, audience, posted_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [title, content || null, Number(categoryId), audience, adminId],
      );
      for (const file of uploaded) {
        await client.query(
          "INSERT INTO notice_files (notice_id, file_url, original_name) VALUES ($1, $2, $3)",
          [notice.id, file.url, file.originalName],
        );
      }
      // If the connection drops after COMMIT is sent, it may already have succeeded:
      // never remove files that a committed notice could reference.
      compensate = false;
      await client.query("COMMIT");
      return notice.id;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { brokenConnection = true; }
      throw error;
    } finally {
      client.release(brokenConnection);
    }
  } catch (error) {
    if (compensate) await cleanup(uploaded, discardUpload, "Unable to remove staged attachment:");
    throw error;
  } finally {
    // Multer has already written every file, even for invalid metadata or an early upload failure.
    await cleanup(files, file => rm(file.path, { force: true }), "Unable to remove temporary attachment:");
  }
}
