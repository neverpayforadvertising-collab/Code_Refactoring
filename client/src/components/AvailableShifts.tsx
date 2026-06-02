import React from "react";
import { Typography, Button, CircularProgress, Box } from "@mui/material";
import ShiftCard from "./ShiftCard";
import { useShifts } from "../hooks/useShifts";

const AvailableShifts: React.FC = () => {
  const {
    data,
    isLoading,
    isError,
    claimShift,
    isClaiming,
  } = useShifts();

  /**
   * Loading state
   *
   * Design choice:
   * We use a blocking loader instead of skeletons because this view
   * is secondary to the dashboard layout and does not require layout stability.
   *
   * Tradeoff:
   * Slight UI "blanking" in exchange for simplicity and faster implementation.
   */
  if (isLoading) return <CircularProgress />;

  /**
   * Error state
   *
   * Production improvement note:
   * In real systems, this should likely be replaced with a retry-capable UI
   * or a toast-based global error handler.
   *
   * Kept minimal here to match assessment scope while still surfacing failure state.
   */
  if (isError) return <Typography color="error">Error loading shifts</Typography>;

  /**
   * Derived state (important architectural decision)
   *
   * We intentionally derive "available shifts" at render time instead of
   * storing separate server queries.
   *
   * Reasoning:
   * - avoids duplicated network requests
   * - keeps server data source-of-truth intact
   * - reduces cache fragmentation in React Query
   *
   * Tradeoff:
   * - UI does filtering work instead of backend
   * - but acceptable given dataset size and simplicity of domain logic
   */
  const available = data?.filter((s) => !s.workerId) ?? [];

  return (
    <div>
      <Typography variant="h6" gutterBottom>
        Available Shifts
      </Typography>

      {available.length === 0 ? (
        /**
         * Empty state handling
         *
         * Design choice:
         * We explicitly render empty state instead of rendering nothing
         * to avoid ambiguity between "loading bug" and "no data".
         */
        <Typography>No available shifts</Typography>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {available.map((shift) => (
            <ShiftCard
              key={shift.id}
              shift={shift}
              actionButton={
                <Button
                  variant="contained"
                  onClick={() => claimShift(shift.id)}
                  disabled={isClaiming}
                  /**
                   * UX consideration:
                   * We disable all claim buttons during mutation to prevent
                   * concurrent conflicting requests.
                   *
                   * Tradeoff:
                   * Slightly reduced granularity (one mutation blocks all),
                   * but significantly simplifies state consistency guarantees.
                   */
                >
                  Claim Shift
                </Button>
              }
            />
          ))}
        </Box>
      )}
    </div>
  );
};

export default AvailableShifts;