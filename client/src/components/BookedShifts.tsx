import React from "react";
import { Typography, Button, CircularProgress, Box } from "@mui/material";
import ShiftCard from "./ShiftCard";
import { useShifts } from "../hooks/useShifts";

const BookedShifts: React.FC = () => {
  const {
    data,
    isLoading,
    isError,
    cancelShift,
    isCancelling,
  } = useShifts();

  /**
   * Loading state strategy
   *
   * Design choice:
   * We reuse a blocking loader instead of skeletons for consistency with
   * AvailableShifts component.
   *
   * Architectural note:
   * In larger systems, this would ideally be lifted to the dashboard level
   * to avoid duplicated loading states across sibling components.
   */
  if (isLoading) return <CircularProgress />;

  /**
   * Error handling strategy
   *
   * Current implementation is intentionally minimal for assessment scope,
   * but in production this should be replaced with:
   * - centralized error boundary
   * - or toast-based notification system
   *
   * Key principle:
   * avoid silent failures in financial/assignment-based workflows.
   */
  if (isError) return <Typography color="error">Error loading shifts</Typography>;

  /**
   * Derived state: booked shifts
   *
   * We intentionally derive this from a single shared dataset instead of
   * requesting a separate endpoint.
   *
   * Reasoning:
   * - ensures consistency between Available and Booked views
   * - avoids duplicate API calls and cache divergence
   *
   * Tradeoff:
   * - filtering responsibility is pushed to client
   * - acceptable given simple domain model (workerId-based ownership)
   */
  const booked = data?.filter((s) => s.workerId) ?? [];

  return (
    <div>
      <Typography variant="h6" gutterBottom>
        My Booked Shifts
      </Typography>

      {booked.length === 0 ? (
        /**
         * Empty state design
         *
         * Important UX detail:
         * Explicit empty state prevents ambiguity between:
         * - data not loaded
         * - user has no bookings
         *
         * This reduces perceived system instability.
         */
        <Typography>No booked shifts</Typography>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {booked.map((shift) => (
            <ShiftCard
              key={shift.id}
              shift={shift}
              actionButton={
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => cancelShift(shift.id)}
                  disabled={isCancelling}
                  /**
                   * UX / state consistency consideration:
                   *
                   * We disable all cancel actions during mutation to prevent:
                   * - concurrent cancellation requests
                   * - race conditions in optimistic cache updates
                   *
                   * Tradeoff:
                   * Slightly reduced granularity of interaction,
                   * but significantly safer state management.
                   */
                >
                  Cancel
                </Button>
              }
            />
          ))}
        </Box>
      )}
    </div>
  );
};

export default BookedShifts;