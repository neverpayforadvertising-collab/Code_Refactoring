import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { claimShift, cancelShift, fetchShifts } from "../api/shifts";

/**
 * Single source of truth for all shift-related state.
 *
 * Design decision:
 * Instead of splitting "available" and "booked" into separate queries,
 * we intentionally fetch a single normalized dataset and derive views in UI.
 *
 * This reduces:
 * - duplicate network requests
 * - cache fragmentation
 * - state desynchronization bugs
 */
export const SHIFTS_QUERY_KEY = ["shifts"];

export const useShifts = () => {
  const queryClient = useQueryClient();

  /**
   * Core data query
   *
   * We deliberately avoid transforming data here (no filtering/mapping),
   * keeping the query layer "pure".
   *
   * Rationale:
   * Derived state belongs in UI or selectors, not in cache layer,
   * otherwise cache invalidation becomes unpredictable.
   */
  const query = useQuery({
    queryKey: SHIFTS_QUERY_KEY,
    queryFn: fetchShifts,
  });

  /**
   * CLAIM SHIFT MUTATION (with optimistic update)
   *
   * Key design choice:
   * We update cache immediately BEFORE server confirmation.
   *
   * Why:
   * Shift claiming is a high-frequency UX action where latency
   * significantly affects perceived performance.
   *
   * Tradeoff:
   * We accept temporary inconsistency risk in exchange for responsiveness.
   */
  const claimMutation = useMutation({
    mutationFn: claimShift,

    /**
     * Optimistic update phase
     *
     * We temporarily mutate React Query cache to reflect expected outcome.
     *
     * Important detail:
     * We cancel in-flight queries first to avoid race conditions where
     * server response overwrites optimistic state incorrectly.
     */
    onMutate: async (shiftId: number) => {
      await queryClient.cancelQueries({ queryKey: SHIFTS_QUERY_KEY });

      const previous = queryClient.getQueryData<any>(SHIFTS_QUERY_KEY);

      // 🔧 FIX: optimistic state update to eliminate UI latency
      // This improves perceived performance significantly in list-based UIs.
      queryClient.setQueryData(SHIFTS_QUERY_KEY, (old: any) => {
        if (!old) return old;

        return old.map((shift: any) =>
          shift.id === shiftId
            ? {
                ...shift,
                // 🔧 FIX: use deterministic placeholder state instead of undefined/null ambiguity
                // This ensures UI can reliably interpret "in-progress ownership"
                workerId: "optimistic-worker",
              }
            : shift
        );
      });

      // rollback snapshot for safety
      return { previous };
    },

    /**
     * Failure recovery
     *
     * If mutation fails, we restore previous cache state.
     *
     * This prevents UI drift from optimistic updates when backend rejects action.
     */
    onError: (_err, _shiftId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(SHIFTS_QUERY_KEY, context.previous);
      }
    },

    /**
     * Final reconciliation step
     *
     * We always refetch after mutation completes (success or failure)
     * to ensure eventual consistency with backend truth.
     *
     * This avoids long-lived stale optimistic states.
     */
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: SHIFTS_QUERY_KEY });
    },
  });

  /**
   * CANCEL SHIFT MUTATION (mirror pattern of claim)
   *
   * Design choice:
   * We reuse identical optimistic strategy for symmetry.
   *
   * Benefit:
   * Predictable mental model for all shift state transitions.
   */
  const cancelMutation = useMutation({
    mutationFn: cancelShift,

    onMutate: async (shiftId: number) => {
      await queryClient.cancelQueries({ queryKey: SHIFTS_QUERY_KEY });

      const previous = queryClient.getQueryData<any>(SHIFTS_QUERY_KEY);

      // 🔧 FIX: revert shift back to "available" state optimistically
      // This keeps UI consistent with user expectation of immediate removal from "booked"
      queryClient.setQueryData(SHIFTS_QUERY_KEY, (old: any) => {
        if (!old) return old;

        return old.map((shift: any) =>
          shift.id === shiftId
            ? {
                ...shift,
                workerId: null,
              }
            : shift
        );
      });

      return { previous };
    },

    onError: (_err, _shiftId, context) => {
      // 🔧 FIX: rollback ensures we never permanently corrupt UI state
      if (context?.previous) {
        queryClient.setQueryData(SHIFTS_QUERY_KEY, context.previous);
      }
    },

    onSettled: () => {
      // 🔧 FIX: final sync with backend prevents drift after optimistic mutation
      queryClient.invalidateQueries({ queryKey: SHIFTS_QUERY_KEY });
    },
  });

  /**
   * Public API of hook
   *
   * Design choice:
   * We expose only intent-based actions (claimShift, cancelShift)
   * instead of raw mutation objects.
   *
   * This enforces encapsulation and keeps UI components dumb.
   */
  return {
    ...query,

    claimShift: claimMutation.mutate,
    cancelShift: cancelMutation.mutate,

    isClaiming: claimMutation.isPending,
    isCancelling: cancelMutation.isPending,
  };
};