import { createTRPCContext } from "@/server/trpc/context";
import { materialErrorResponse } from "@/server/material-error-response";
import { materialIdSchema } from "@/features/materials/schemas/material";
import { readMaterialOriginal } from "@/features/materials/services/material.service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ materialId: string }> },
) {
  try {
    const { session } = await createTRPCContext();
    if (!session?.user)
      return Response.json({ error: "Sign in to view documents." }, { status: 401 });
    const input = materialIdSchema.safeParse({ id: (await params).materialId });
    if (!input.success) return Response.json({ error: "Invalid document ID." }, { status: 400 });
    const pdf = await readMaterialOriginal({
      ...input.data,
      userId: session.user.id,
      fileType: "pdf",
      signal: request.signal,
    });
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return materialErrorResponse(error);
  }
}
