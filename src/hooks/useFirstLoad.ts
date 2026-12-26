import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";

/**
 * True while something on the screen is still waiting for its very first answer from the server.
 * "No cars here" or a 0 shown at that moment would be a guess, so empty states and count tiles wait.
 * Background refreshes, retries after an error and anything slower than 10 s do not count.
 */
export function useFirstLoad(): boolean {
  const waiting = useIsFetching({
    predicate: (q) => q.state.data === undefined && q.state.fetchFailureCount === 0 && q.state.fetchStatus === "fetching" && q.getObserversCount() > 0,
  }) > 0;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, [waiting]);
  return waiting && !slow;
}
