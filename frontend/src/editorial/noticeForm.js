export const MAX_FILES = 5;
export const MAX_BYTES = 10 * 1024 * 1024;
export const TITLE_LIMIT = 200;
// Mirror upload middleware. A missing browser MIME is allowed through to server validation.
const attachments = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
};
export const fileAccept = Object.keys(attachments)
  .map((ext) => "." + ext)
  .join(",");
export function validateFiles(files) {
  if (files.length > MAX_FILES)
    return `Choose up to ${MAX_FILES} files in total.`;
  for (const file of files) {
    const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
    const mime = file.type === "image/jpg" ? "image/jpeg" : file.type;
    if (
      !Object.hasOwn(attachments, extension) ||
      (mime && mime !== attachments[extension])
    ) {
      return `“${file.name}” is not a supported file type.`;
    }
    if (file.size > MAX_BYTES) return `“${file.name}” is larger than 10 MB.`;
  }
  return "";
}
export function initialDraft(notice) {
  return {
    title: notice?.title ?? "",
    content: notice?.content ?? "",
    audience: notice?.audience ?? "PUBLIC",
    categoryId: String(notice?.category?.id ?? ""),
  };
}
export function noticePayload(draft, files, editing) {
  const data = {
    ...draft,
    title: draft.title.trim(),
    content: draft.content.trim(),
  };
  if (editing) return data;
  const payload = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (key !== "content" || value) payload.append(key, value);
  });
  files.forEach((file) => payload.append("files", file));
  return payload;
}

// The catalog lists only active categories; notice detail preserves historical
// categories. An older notice may keep its own category without offering it on new posts.
export function editorCategories(active, current) {
  if (!current || active.some((row) => String(row.id) === String(current.id)))
    return active;
  return [{ ...current, retained: true }, ...active];
}
