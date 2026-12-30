import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiPaperclip } from "react-icons/fi";
import api from "../redux/api";
import useResource from "../bulletin/useResource";
import { AUDIENCES, safeUrl } from "../bulletin/model";
import { safeReturnTo } from "../bulletin/routes";
import PageFrame from "./PageFrame";
import { Feedback, Field, Receipt, Section } from "./FormParts";
import useSubmission from "./useSubmission";
import {
  editorCategories,
  fileAccept,
  initialDraft,
  MAX_FILES,
  noticePayload,
  TITLE_LIMIT,
  validateFiles,
} from "./noticeForm";

const listing = "/noticeboard/notices";

function EditorForm({ categories, notice, back }) {
  const editing = Boolean(notice);
  const [draft, setDraft] = useState(() => initialDraft(notice));
  const [files, setFiles] = useState([]);
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useSubmission();
  const attached = editing ? notice.files || [] : files;
  const category = categories.find(
    (c) => String(c.id) === draft.categoryId,
  )?.name;
  const change = ({ target }) => {
    setError("");
    setDraft((d) => ({ ...d, [target.name]: target.value }));
  };
  const onFiles = (event) => {
    const selection = [...files, ...event.target.files];
    event.target.value = "";
    const problem = validateFiles(selection);
    setError(problem);
    if (!problem) setFiles(selection);
  };
  const submit = (event) => {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError("Enter a title that readers will recognise.");
      event.currentTarget.elements.title.focus();
      return;
    }
    if (!draft.content.trim() && !attached.length) {
      setError("Add notice text or at least one attachment.");
      event.currentTarget.elements.content.focus();
      return;
    }
    run(async () => {
      const payload = noticePayload(draft, files, editing);
      if (editing) await api.patch(listing + "/" + notice.id, payload);
      else await api.post(listing, payload);
      setSaved(true);
    }, "We couldn’t confirm the result. Check the bulletin before trying again.");
  };
  if (saved)
    return (
      <Receipt title={editing ? "Changes saved" : "Notice published"} to={back}>
        <p>
          <strong>{draft.title.trim()}</strong>
          <br />
          {category} · {AUDIENCES[draft.audience]}
        </p>
      </Receipt>
    );
  return (
    <div className="editorial-layout">
      <div className="campus-form editorial-form">
        <form onSubmit={submit} aria-label="Notice form" aria-busy={busy}>
          <fieldset disabled={busy} className="editorial-fields">
            <legend className="campus-sr">Notice details</legend>
            <Section title="Notice details">
              <Field
                id="notice-title"
                label="Title (required)"
                hint={
                  "Up to " +
                  TITLE_LIMIT +
                  " characters. Use a specific subject."
                }
              >
                <input
                  name="title"
                  id="notice-title"
                  required
                  maxLength={TITLE_LIMIT}
                  value={draft.title}
                  onChange={change}
                  aria-describedby="notice-title-hint"
                />
              </Field>
              <div className="editorial-pair">
                <Field label="Category (required)" id="notice-category">
                  <select
                    id="notice-category"
                    name="categoryId"
                    required
                    value={draft.categoryId}
                    onChange={change}
                  >
                    <option value="">Select a category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.retained ? " (existing category)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Audience (required)" id="notice-audience">
                  <select
                    id="notice-audience"
                    name="audience"
                    required
                    value={draft.audience}
                    onChange={change}
                  >
                    {Object.entries(AUDIENCES).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Section>
            <Section title="Message and attachments">
              <Field
                label="Notice text"
                id="notice-content"
                hint="Include what readers need to do and any deadline. Text is optional if a file is attached."
              >
                <textarea
                  name="content"
                  id="notice-content"
                  rows="5"
                  value={draft.content}
                  onChange={change}
                  aria-describedby="notice-content-hint"
                />
              </Field>
              {!editing && (
                <Field
                  id="notice-files"
                  label="Attach files"
                  hint={`Up to ${MAX_FILES} files, 10 MB each. PDF, Word, Excel, PowerPoint, text, JPG, PNG or WebP.`}
                >
                  <input
                    type="file"
                    id="notice-files"
                    accept={fileAccept}
                    multiple
                    onChange={onFiles}
                    aria-describedby="notice-files-hint"
                  />
                </Field>
              )}
              {editing && (
                <p className="editorial-hint">
                  {attached.length
                    ? "Existing attachments are kept when you save changes."
                    : "No attachments were published with this notice."}
                </p>
              )}
              {attached.length > 0 && (
                <ul
                  className="editorial-files"
                  aria-label={
                    editing ? "Existing attachments" : "Selected files"
                  }
                >
                  {attached.map((f, i) => {
                    const name =
                        f.original_name || f.name || `Attachment ${i + 1}`,
                      url = editing && safeUrl(f.file_url);
                    return (
                      <li key={i}>
                        <FiPaperclip aria-hidden="true" />
                        {url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {name}
                            <span className="campus-sr">
                              {" "}
                              (opens in a new tab)
                            </span>
                          </a>
                        ) : (
                          <span>{name}</span>
                        )}
                        {!editing && (
                          <button
                            type="button"
                            className="campus-text-action"
                            aria-label={"Remove " + name}
                            onClick={() => {
                              setFiles((f) => f.filter((_, n) => n !== i));
                              setError("");
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
          </fieldset>
          <Feedback error={error} />
          <div className="editorial-actions">
            <button
              className="campus-submit"
              disabled={busy || categories.length === 0}
            >
              {busy ? "Saving…" : editing ? "Save changes" : "Publish notice"}
            </button>
            {!busy && (
              <Link className="campus-action" to={back}>
                Cancel
              </Link>
            )}
          </div>
        </form>
      </div>
      <aside className="editorial-summary" aria-label="Publication details">
        <p className="campus-kicker">
          <span className="press-rule" /> Publication details
        </p>
        <h2>Distribution</h2>
        <dl>
          <div>
            <dt>Readers</dt>
            <dd>{AUDIENCES[draft.audience]}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{category || "Not selected"}</dd>
          </div>
          <div>
            <dt>Attachments</dt>
            <dd>{attached.length || "None"}</dd>
          </div>
        </dl>
        <p>
          {draft.audience === "PUBLIC"
            ? "Public notices can be read without signing in."
            : "Readers must sign in with a matching campus role. Administrators can also read this notice."}
        </p>
      </aside>
    </div>
  );
}

export default function NoticeEditor({ id }) {
  const location = useLocation();
  const back = safeReturnTo(location.state?.fromBoard, {
    collectionOnly: true,
  });
  const load = useCallback(
    async (signal) => {
      const [categoryResult, noticeResult] = await Promise.all([
        api.get("/noticeboard/categories", { signal }),
        id ? api.get(listing + "/" + id, { signal }) : null,
      ]);
      return {
        categories: editorCategories(
          categoryResult.data.data,
          noticeResult?.data.data.category,
        ),
        notice: noticeResult?.data.data,
      };
    },
    [id],
  );
  const { state, data, status, retry } = useResource(load);
  return (
    <PageFrame
      area="Publishing desk"
      back={back}
      title={id ? "Edit notice" : "Publish a notice"}
      description={
        id
          ? "Update the details and readership of an existing notice."
          : "Prepare an announcement and choose who can read it."
      }
    >
      {state === "ready" && data.categories.length ? (
        <EditorForm key={id || "new"} {...data} back={back} />
      ) : (
        <section className="editorial-receipt" aria-label="Editor status">
          <p role={state === "loading" ? "status" : "alert"}>
            {state === "loading"
              ? "Opening the publishing desk…"
              : state === "error"
                ? [403, 404].includes(status)
                  ? "This notice is no longer available to this account."
                  : "We couldn’t load the publishing desk. Check your connection or return to the bulletin."
                : "No publication categories are available. A category is required before publishing."}
          </p>
          {state !== "loading" && ![403, 404].includes(status) && (
            <button className="campus-action" onClick={retry}>
              Try again
            </button>
          )}
        </section>
      )}
    </PageFrame>
  );
}
