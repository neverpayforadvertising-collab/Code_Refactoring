import React from "react";
import { Container, Grid, Typography, Paper } from "@mui/material";
import AvailableShifts from "./AvailableShifts";
import BookedShifts from "./BookedShifts";

const ShiftDashboard: React.FC = () => {
  return (
    <Container maxWidth="xl" sx={{ py: 6 }}>

      {/*
        Page-level composition layer

        Design intent:
        This component is intentionally "dumb" — it does not manage:
        - data fetching
        - business logic
        - mutation state

        Responsibility is purely layout orchestration.

        This separation ensures:
        - predictable rendering
        - easier testing
        - clear ownership of state in child hooks
      */}
      <Typography
        variant="h4"
        component="h1"
        gutterBottom
        sx={{
          textAlign: "left",
          mb: 4,
          fontWeight: 700,
          color: "text.primary",
          textShadow: "0 2px 4px rgba(0,0,0,0.05)",

          /*
            Subtle visual enhancement:
            The text shadow is intentionally minimal to improve hierarchy
            without affecting readability or accessibility contrast significantly.
          */
        }}
      >
        My Shifts Dashboard
      </Typography>

      <Grid container spacing={4}>

        {/*
          Layout decision: 2-column split view

          Rationale:
          We intentionally separate "Available" vs "Booked" shifts
          as two independent mental models for the user.

          This avoids cognitive overload and reinforces:
          - supply side (available shifts)
          - ownership side (booked shifts)
        */}
        <Grid item xs={12} md={6}>
          <Paper
            elevation={0}
            sx={{
              p: 4,
              borderRadius: 3,
              background: "rgba(255,255,255,0.9)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)",

              /*
                Design tradeoff:
                Glassmorphism styling improves visual hierarchy,
                but slightly increases rendering cost on low-end devices.

                Acceptable here because:
                - dashboard is lightweight
                - no heavy re-render loops
              */
            }}
          >
            {/*
              Component boundary:
              Available shifts are fully encapsulated in their own module.

              Design principle:
              "feature ownership belongs to feature component"
              not the page container.
            */}
            <AvailableShifts />
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            elevation={0}
            sx={{
              p: 4,
              borderRadius: 3,
              background: "rgba(255,255,255,0.9)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)",

              /*
                Consistency decision:
                Both panels share identical styling to reinforce symmetry
                between "available" and "booked" states.

                This avoids accidental UI hierarchy bias.
              */
            }}
          >
            {/*
              Booked shifts panel

              Important architectural note:
              This is NOT derived or coupled to AvailableShifts.

              Instead both depend on a shared data hook (useShifts),
              ensuring eventual consistency without cross-component dependency.
            */}
            <BookedShifts />
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default ShiftDashboard;