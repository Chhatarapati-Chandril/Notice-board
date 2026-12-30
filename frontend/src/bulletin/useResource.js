import { useEffect, useState } from "react";
export default function useResource(load) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setResult({ data, state: "ready", load, attempt });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({
            state: "error",
            status: error?.response?.status,
            load,
            attempt,
          });
      });
    return () => controller.abort();
  }, [load, attempt]);
  const current =
    result?.load === load && result?.attempt === attempt
      ? result
      : { state: "loading" };
  return { ...current, retry: () => setAttempt((x) => x + 1) };
}
