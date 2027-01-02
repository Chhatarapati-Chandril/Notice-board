import { useEffect, useState } from "react";
import api from "../redux/api";

export default function useAdminMfaStatus(enabled = true) {
  const [state, setState] = useState({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    api.get("/auth/admin/mfa/status", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted)
          setState({ kind: "ready", data: data.data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setState({ kind: "error" });
      });
    return () => controller.abort();
  }, [enabled, attempt]);

  function retry() {
    setState({ kind: "loading" });
    setAttempt(value => value + 1);
  }
  return { status: state, retry };
}
