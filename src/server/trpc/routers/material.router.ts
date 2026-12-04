import { after } from "next/server";
import { TRPCError } from "@trpc/server";
import { AnalysisError } from "@/features/analysis/analysis-error";
import { claimAnalysisRetry } from "@/features/analysis/services/analysis-service";
import { createTRPCRouter } from "../init";
import { protectedProcedure } from "../middleware";
import {
  listUserMaterials,
  markMaterialOpened,
  getMaterialById,
  getMaterialStatus,
  deleteMaterial,
} from "@/features/materials/services/material.service";
import { materialIdSchema, studyPositionSchema } from "@/features/materials/schemas/material";
import { MaterialError } from "@/features/materials/material-error";
import { getDocxSource } from "@/features/documents/services/document-service";

function mapMaterialError(error: unknown): never {
  if (error instanceof MaterialError) {
    throw new TRPCError({
      code: error.code === "NOT_FOUND" ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
      message: error.message,
      cause: error,
    });
  }
  throw error;
}

export const materialRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => listUserMaterials({ userId: ctx.user.id })),
  getById: protectedProcedure.input(materialIdSchema).query(async ({ ctx, input }) => {
    const material = await getMaterialById({ id: input.id, userId: ctx.user.id });
    if (!material)
      throw new TRPCError({ code: "NOT_FOUND", message: "Material not found or access denied." });
    return material;
  }),
  getDocxSource: protectedProcedure.input(materialIdSchema).query(async ({ ctx, input }) => {
    try {
      return await getDocxSource({ ...input, userId: ctx.user.id });
    } catch (error) {
      mapMaterialError(error);
    }
  }),
  markOpened: protectedProcedure.input(studyPositionSchema).mutation(async ({ ctx, input }) => {
    try {
      return await markMaterialOpened({ ...input, userId: ctx.user.id });
    } catch (error) {
      mapMaterialError(error);
    }
  }),
  getStatus: protectedProcedure.input(materialIdSchema).query(async ({ ctx, input }) => {
    try {
      return await getMaterialStatus({ id: input.id, userId: ctx.user.id });
    } catch (error) {
      mapMaterialError(error);
    }
  }),
  retryAnalysis: protectedProcedure.input(materialIdSchema).mutation(async ({ ctx, input }) => {
    try {
      const run = await claimAnalysisRetry({ ...input, userId: ctx.user.id });
      if (run) after(run);
      return {
        id: input.id,
        status: "analyzing" as const,
        errorMessage: null,
        canRetryAnalysis: false,
      };
    } catch (error) {
      if (error instanceof AnalysisError) {
        throw new TRPCError({
          code: error.code === "NOT_FOUND" ? "NOT_FOUND" : "PRECONDITION_FAILED",
          message: error.message,
        });
      }
      throw error;
    }
  }),
  delete: protectedProcedure.input(materialIdSchema).mutation(async ({ ctx, input }) => {
    try {
      const deleted = await deleteMaterial({ id: input.id, userId: ctx.user.id });
      if (!deleted)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Material not found or already deleted.",
        });
      return { success: true, id: deleted.id };
    } catch (error) {
      mapMaterialError(error);
    }
  }),
});
