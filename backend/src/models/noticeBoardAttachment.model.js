import pool from "../db/db.js";

export const getFilesByNoticeId = async (noticeId) => {
  const { rows } = await pool.query(
    `
    SELECT file_url, original_name
    FROM notice_files
    WHERE notice_id = $1
    `,
    [noticeId],
  );

  return rows;
};
