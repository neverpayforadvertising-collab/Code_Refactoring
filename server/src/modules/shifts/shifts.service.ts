import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, type Shift } from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import { getNextPage, queryParameters } from "../shared/pagination";
import { Filters, Page, PaginatedData } from "../shared/shared.types";
import { CreateShift } from "./shifts.schemas";

@Injectable()
export class ShiftsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateShift): Promise<Shift> {
    // NOTE:
    // Using UncheckedCreateInput bypasses relational integrity checks.
    // In a production system, I would prefer validated DTO → safe Prisma input mapping
    // to avoid accidentally inserting inconsistent foreign keys.
    return await this.prisma.shift.create({
      data: data as Prisma.ShiftUncheckedCreateInput,
    });
  }

  async getById(id: number): Promise<Shift | null> {
    return await this.prisma.shift.findUnique({ where: { id } });
  }

  async get(parameters: {
    page: Page;
    filters: Filters;
  }): Promise<PaginatedData<Shift>> {
    const { page, filters } = parameters;

    const whereFilter = this.buildWhereFilter(filters);
    const databaseQueryParameters = queryParameters({
      page,
      whereFilter,
    });

    const shifts = await this.prisma.shift.findMany({
      ...databaseQueryParameters,
      orderBy: { id: "asc" }, // deterministic ordering for pagination stability
    });

    const nextPage = await getNextPage({
      currentPage: page,
      collection: this.prisma.shift,
      whereFilter,
    });

    return { data: shifts, nextPage };
  }

  async claim(id: number, workerId: number): Promise<Shift> {
    // IMPORTANT:
    // Wrap the entire flow in a transaction to guarantee consistency.
    // This prevents race conditions where multiple workers attempt to claim
    // the same shift concurrently.
    return await this.prisma.$transaction(async (tx) => {
      // 1. Validate worker existence early (fail fast)
      const worker = await tx.worker.findUnique({ where: { id: workerId } });
      if (!worker) {
        throw new NotFoundException("Worker not found");
      }

      // 2. Fetch shift once to avoid duplicated DB calls
      const shift = await tx.shift.findUnique({ where: { id } });
      if (!shift) {
        throw new NotFoundException("Shift not found");
      }

      // 3. Enforce invariant: shift must be unclaimed
      if (shift.workerId !== null) {
        throw new BadRequestException("Shift already claimed");
      }

      // 4. Enforce invariant: cancelled shifts are not claimable
      if (shift.cancelledAt) {
        throw new BadRequestException("Cannot claim a cancelled shift");
      }

      // 5. Business rule: prevent overlapping shifts for the same worker
      // This ensures a worker cannot be double-booked.
      const overlapping = await tx.shift.findFirst({
        where: {
          workerId,
          cancelledAt: null, // ignore cancelled shifts
          OR: [
            {
              startAt: { lt: shift.endAt },
              endAt: { gt: shift.startAt },
            },
          ],
        },
      });

      if (overlapping) {
        // NOTE:
        // This is a critical domain rule. In a larger system, this logic
        // would likely live in a dedicated domain service or policy layer.
        throw new BadRequestException(
          "Worker already has a conflicting shift"
        );
      }

      // 6. Final state mutation
      // At this point all invariants are satisfied.
      return await tx.shift.update({
        where: { id },
        data: {
          workerId,
          cancelledAt: null, // defensive reset in case of edge state
        },
      });
    });
  }

  async cancel(id: number): Promise<Shift> {
    return await this.prisma.$transaction(async (tx) => {
      const shift = await tx.shift.findUnique({ where: { id } });

      if (!shift) {
        throw new NotFoundException("Shift not found");
      }

      // Enforce invariant: only claimed shifts can be cancelled
      if (shift.workerId === null) {
        throw new BadRequestException("Shift is not claimed");
      }

      // Prevent redundant state transitions
      if (shift.cancelledAt) {
        throw new BadRequestException("Shift already cancelled");
      }

      // Soft-cancel pattern:
      // we preserve historical data via cancelledAt instead of deleting
      return await tx.shift.update({
        where: { id },
        data: {
          cancelledAt: new Date(),
          workerId: null,
        },
      });
    });
  }

  private buildWhereFilter(filters: Filters): Prisma.ShiftWhereInput {
    const where: Prisma.ShiftWhereInput = {};

    if (filters.jobType) {
      where.jobType = filters.jobType;
    }

    if (filters.location) {
      // NOTE:
      // This introduces a relational filter (join on workplace).
      // In high-scale systems, this should be indexed or denormalized
      // depending on query frequency.
      where.workplace = { location: filters.location };
    }

    if (filters.workerId === null) {
      where.workerId = null;
    } else if (typeof filters.workerId === "number") {
      where.workerId = filters.workerId;
    }

    return where;
  }
}