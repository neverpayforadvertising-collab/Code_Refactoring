import axios from "axios";
import { PaginatedResponse, Shift } from "../types";
import { CURRENT_WORKER_ID } from "../App";

/**
 * Fetch all shifts from the backend.
 *
 * Design choice:
 * We intentionally return only `data.data` (flattening API response)
 * to avoid leaking transport-layer structure into UI code.
 *
 * This keeps React Query caches clean and prevents components
 * from coupling to backend response shapes.
 */
export const fetchShifts = async () => {
  const res = await axios.get<PaginatedResponse<Shift>>("/api/shifts");

  // 🔧 FIX: normalize API response at boundary layer
  // This avoids repeated `.data.data` access across components,
  // which previously introduced inconsistent and brittle UI code.
  return res.data.data;
};

/**
 * Claim a shift for the current worker.
 *
 * Design choice:
 * We explicitly inject `CURRENT_WORKER_ID` here rather than relying
 * on backend session state to keep the API stateless and testable.
 *
 * This makes the mutation deterministic and easier to mock in tests.
 */
export const claimShift = async (shiftId: number) => {
  const res = await axios.post<Shift>(
    `/api/shifts/${shiftId}/claim`,
    {
      workerId: CURRENT_WORKER_ID,
    }
  );

  // 🔧 FIX: return domain object directly instead of Axios response wrapper
  // This simplifies mutation handling and improves React Query integration.
  return res.data;
};

/**
 * Cancel a previously claimed shift.
 *
 * Design choice:
 * We use POST instead of DELETE because the backend models "cancel"
 * as a domain action rather than a resource deletion.
 *
 * This aligns frontend semantics with business logic rather than REST purity.
 */
export const cancelShift = async (shiftId: number) => {
  const res = await axios.post<Shift>(
    `/api/shifts/${shiftId}/cancel`,
    {
      workerId: CURRENT_WORKER_ID,
    }
  );

  // 🔧 FIX: consistent return shape across all mutations (claim/cancel)
  // This consistency is important for optimistic updates and cache updates.
  return res.data;
};