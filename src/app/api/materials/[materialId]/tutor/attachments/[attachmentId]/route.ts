import { z } from "zod";
import { createTRPCContext } from "@/server/trpc/context";
import { materialErrorResponse } from "@/server/material-error-response";
import { MaterialError } from "@/features/materials/material-error";
import { getOwnedChatAttachment, imageFormat } from "@/features/tutor/services/attachment-service";
import { readChatImage } from "@/lib/storage/cloudinary";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ materialId: string; attachmentId: string }> },
) {
  try {
    const { session } = await createTRPCContext();
    if (!session?.user) {
      return Response.json({ error: "Sign in to view images." }, { status: 401 });
    }
    const parsed = z
      .object({ materialId: z.uuid(), attachmentId: z.uuid() })
      .safeParse(await params);
    if (!parsed.success) {
      throw new MaterialError("NOT_FOUND", "Image attachment not found or access denied.");
    }
    const attachment = await getOwnedChatAttachment({
      materialId: parsed.data.materialId,
      userId: session.user.id,
      attachmentId: parsed.data.attachmentId,
    });
    const buffer = await readChatImage(
      attachment.storageId,
      request.signal,
      imageFormat(attachment.mimeType),
    );
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'inline; filename="image"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return materialErrorResponse(error);
  }
}
