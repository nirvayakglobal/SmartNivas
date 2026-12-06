import { useCallback } from "react";

/**
 * useOptimisticMutation
 * Executes an optimistic state update immediately, runs the async API/storage action,
 * and rolls back to the previous snapshot while triggering an error toast if the action fails.
 */
export function useOptimisticMutation(showToast) {
  const runOptimistic = useCallback(
    async ({ applyOptimistic, rollback, commit, action, errorMessage }) => {
      const snapshot = applyOptimistic();
      try {
        const result = await action();
        if (result && result.ok === false) {
          rollback(snapshot);
          showToast?.({
            type: "error",
            message:
              result.errorMessage ||
              errorMessage ||
              "Action failed. Changes were reverted.",
          });
          return { ok: false, result };
        }
        commit?.(result, snapshot);
        return { ok: true, result };
      } catch (err) {
        rollback(snapshot);
        showToast?.({
          type: "error",
          message: err?.message || errorMessage || "Network error. Changes reverted.",
        });
        return { ok: false, error: err };
      }
    },
    [showToast]
  );

  return { runOptimistic };
}
