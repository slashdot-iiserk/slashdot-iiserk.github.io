"use client";

/**
 * Runs a View Transition and guarantees its lifecycle promises are handled.
 *
 * WHY THIS EXISTS:
 * `transition.ready` and `transition.finished` reject with an AbortError
 * ("Transition was skipped") whenever the transition is superseded by another
 * `startViewTransition` call, interrupted by navigation, or skipped because the
 * document became hidden. Left unhandled, those rejections surface as
 * unhandled promise rejection errors in the console.
 */
export function supportsViewTransitions(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function"
  );
}

export function runViewTransition(callback: () => void): void {
  if (!supportsViewTransitions()) {
    // Graceful fallback for unsupported browsers — apply the update instantly.
    callback();
    return;
  }

  const transition = document.startViewTransition(callback);
  // Swallow benign AbortErrors from skipped/interrupted transitions.
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}
