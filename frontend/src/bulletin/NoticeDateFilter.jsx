import { useEffect, useState } from "react";
import {
  formatDate,
  getNoticeDateBounds,
  isNoticeFilterDate,
  millisecondsUntilNoticeDayChanges,
} from "./model.js";

function useDateBounds() {
  const [bounds, setBounds] = useState(getNoticeDateBounds);
  useEffect(() => {
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, millisecondsUntilNoticeDayChanges());
    };
    const refresh = () => {
      const next = getNoticeDateBounds();
      setBounds((current) => (current.max === next.max ? current : next));
      schedule();
    };
    schedule();
    // Suspended tabs may miss midnight. Refresh as soon as they resume.
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return bounds;
}

const initialDraft = (value) => ({ committed: value, value, invalid: false });

export default function NoticeDateFilter({ value, onChange }) {
  const bounds = useDateBounds();
  const [draft, setDraft] = useState(() => initialDraft(value));
  // Navigation (including Back and Forward) updates the committed selection
  // without remounting the native date input or losing keyboard focus.
  if (draft.committed !== value) {
    setDraft(initialDraft(value));
  }
  const range = `${formatDate(bounds.min)} through ${formatDate(bounds.max)} (India time)`;
  return (
    <div>
      <label htmlFor="board-date">Published on</label>
      <input
        id="board-date"
        type="date"
        min={bounds.min}
        max={bounds.max}
        value={draft.value}
        aria-invalid={draft.invalid || undefined}
        aria-describedby="board-date-range"
        onChange={({ currentTarget }) => {
          const next = currentTarget.value;
          // Native year/month/day entry can be temporarily incomplete. Let
          // users finish or correct it, but only commit valid complete dates.
          const valid =
            !currentTarget.validity.badInput &&
            (!next || isNoticeFilterDate(next));
          setDraft({ committed: value, value: next, invalid: !valid });
          if (valid && next !== value) onChange(next);
        }}
        onBlur={() => {
          if (draft.invalid) setDraft(initialDraft(value));
        }}
      />
      <span id="board-date-range" className="sr-only">
        Allowed publication dates: {range}.
      </span>
      {draft.invalid && (
        <p role="status" className="board-date-feedback">
          Choose a date from {range}.
        </p>
      )}
    </div>
  );
}
