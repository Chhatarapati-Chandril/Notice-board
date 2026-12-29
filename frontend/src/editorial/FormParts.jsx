import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiEye, FiEyeOff } from "react-icons/fi";

export function Section({ title, children }) {
  return (
    <section className="editorial-section">
      <h2>{title}</h2>
      <div className="field-stack">{children}</div>
    </section>
  );
}

export function Field({ label, id, hint, children }) {
  return (
    <div className="campus-field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <span className="editorial-hint" id={id + "-hint"}>
          {hint}
        </span>
      )}
      {children}
    </div>
  );
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  hint,
  autoComplete = "new-password",
  minLength,
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} hint={hint}>
      <div className="campus-pass">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          aria-describedby={hint ? id + "-hint" : undefined}
        />
        <button
          type="button"
          className="campus-icon"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? (
            <FiEyeOff aria-hidden="true" />
          ) : (
            <FiEye aria-hidden="true" />
          )}
        </button>
      </div>
    </Field>
  );
}

export function Feedback({ error }) {
  return error ? (
    <p role="alert" className="campus-error">
      {error}
    </p>
  ) : null;
}

export function Receipt({
  title,
  children,
  to = "/noticeboard",
  action = "Return to bulletin",
}) {
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="editorial-receipt" aria-labelledby="receipt-title">
      <h2 id="receipt-title" ref={heading} tabIndex="-1">
        {title}
      </h2>
      {children}
      <Link className="campus-action primary" to={to}>
        {action}
      </Link>
    </section>
  );
}
