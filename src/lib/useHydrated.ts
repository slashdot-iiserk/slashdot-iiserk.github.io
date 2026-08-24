"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Returns `false` during server render and the hydration pass, then `true`
 * once the client has hydrated.
 *
 * This is the hydration-safe replacement for the common
 * `const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), [])`
 * idiom — same rendering timeline (server HTML matches first client paint),
 * but without calling setState synchronously inside an effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
