import ApiError from "../utils/ApiError.js";

export const MAX_SAVED_NOTICE_IDS = 100;
const MAX_NOTICE_ID = 2147483647; // Postgres integer identity column

export function parseSavedNoticeIds(value) {
  const parts = typeof value === "string" ? value.split(",") : [];
  if (parts.length < 1 || parts.length > MAX_SAVED_NOTICE_IDS ||
      parts.some(id => !/^[1-9][0-9]{0,9}$/.test(id) || Number(id) > MAX_NOTICE_ID)) {
    throw new ApiError(400, `Provide 1 to ${MAX_SAVED_NOTICE_IDS} positive notice IDs as a comma-separated list`);
  }
  return [...new Set(parts.map(Number))];
}
