import { z } from "zod";
import { createTRPCContext } from "@/server/trpc/context";
import { materialErrorResponse } from "@/server/material-error-response";
import { MaterialError } from "@/features/materials/material-error";
import { env } from "@/lib/env";
import {
  createChatAttachment,
  readAttachmentForm,
} from "@/features/tutor/services/attachment-service";
import { attachmentMetadataSchema } from "@/features/tutor/schemas/tutor";

export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ materialId: string }> },
) {
  try {
    if (request.headers.get("origin") !== new URL(env.BETTER_AUTH_URL).origin) {
      return Response.json(
        { error: "Upload images from this application's workspace." },
        { status: 403 },
      );
    }
    const { session } = await createTRPCContext();
    if (!session?.user) {
      return Response.json({ error: "Sign in to upload images." }, { status: 401 });
    }
    const parsedId = z.uuid().safeParse((await params).materialId);
    if (!parsedId.success) {
      throw new MaterialError("NOT_FOUND", "Material not found or access denied.");
    }
    const { file } = await readAttachmentForm({ request });
    const attachment = await createChatAttachment({
      materialId: parsedId.data,
      userId: session.user.id,
      file,
    });
    return Response.json(attachmentMetadataSchema.parse(attachment), { status: 201 });
  } catch (error) {
    return materialErrorResponse(error);
  }
}
