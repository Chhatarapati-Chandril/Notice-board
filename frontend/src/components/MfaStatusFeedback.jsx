export default function MfaStatusFeedback({ status, retry }) {
  if (status.kind === "loading") return <p role="status">Checking authenticator settings…</p>;
  if (status.kind !== "error") return null;
  return <>
    <p role="alert" className="campus-error">Authenticator settings could not be loaded. Check your connection and retry.</p>
    <button type="button" className="campus-action" onClick={retry}>Retry settings</button>
  </>;
}
