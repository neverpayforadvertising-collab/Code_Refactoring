import React from "react";
import { Card, CardContent, Typography, Box } from "@mui/material";
import { Shift } from "../types";

interface Props {
  shift: Shift;

  /**
   * Design choice:
   * We inject the action button as a prop instead of hardcoding actions here.
   *
   * Why:
   * This keeps ShiftCard purely presentational and reusable across:
   * - Available shifts (Claim action)
   * - Booked shifts (Cancel action)
   *
   * Tradeoff:
   * Slightly less explicit component API, but significantly better composability.
   */
  actionButton?: React.ReactNode;
}

/**
 * Date formatting helper
 *
 * Design decision:
 * We intentionally keep formatting local and lightweight instead of using
 * a global date utility layer.
 *
 * Reasoning:
 * - avoids over-engineering for a small domain
 * - keeps UI representation flexible per component
 *
 * If system scales:
 * this should be moved to a shared "formatters/date.ts" module.
 */
const formatDate = (date: string) =>
  new Date(date).toLocaleString();

const ShiftCard: React.FC<Props> = ({ shift, actionButton }) => {
  return (
    <Card variant="outlined">
      <CardContent sx={{ p: 3 }}>

        {/*
          Domain representation choice:
          We intentionally surface workplaceId as a primary identifier.

          In production systems, this might be replaced with:
          - workplace name (human-readable)
          - or enriched metadata from a join query

          Here we keep raw ID due to API constraints.
        */}
        <Typography variant="h6" gutterBottom>
          Workplace #{shift.workplaceId}
        </Typography>

        <Box sx={{ mb: 2 }}>
          {/*
            Time rendering strategy:

            We convert ISO strings into localized format at render time.

            Tradeoff:
            - avoids backend coupling to formatting rules
            - but may introduce inconsistency across locales if not standardized later
          */}
          <Typography variant="body2" color="text.secondary">
            Start: {formatDate(shift.startAt)}
          </Typography>

          <Typography variant="body2" color="text.secondary">
            End: {formatDate(shift.endAt)}
          </Typography>
        </Box>

        {/*
          Composition boundary:

          We deliberately do NOT embed business actions (claim/cancel)
          inside this component.

          Reason:
          - keeps ShiftCard reusable across different workflows
          - avoids coupling UI to mutation logic
          - supports future extensions (e.g. "View details", "Swap shift")
        */}
        {actionButton}
      </CardContent>
    </Card>
  );
};

export default ShiftCard;