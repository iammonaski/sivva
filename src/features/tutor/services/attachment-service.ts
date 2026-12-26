import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { chatAttachments, materials } from "@/lib/db/schema";
import { MaterialError } from "@/features/materials/material-error";
import { deleteChatImage, uploadChatImage } from "@/lib/storage/cloudinary";
import {
  attachmentMimeTypeSchema,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_TURN,
  type AttachmentMetadata,
  type AttachmentMimeType,
} from "../schemas/tutor";

export function imageFormat(mimeType: AttachmentMimeType) {
  return mimeType === "image/jpeg" ? "jpg" : mimeType === "image/png" ? "png" : "webp";
}

export function detectImageMime(buffer: Uint8Array): AttachmentMimeType | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    Buffer.from(buffer.subarray(0, 4)).toString("ascii") === "RIFF" &&
    Buffer.from(buffer.subarray(8, 12)).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function readAttachmentForm({
  request,
  maxBytes = MAX_ATTACHMENT_BYTES,
}: {
  request: Request;
  maxBytes?: number;
}): Promise<{ file: File }> {
  const maxBodyBytes = maxBytes + 64 * 1024;
  const contentType = request.headers.get("content-type");
  if (!contentType?.startsWith("multipart/form-data") || !request.body) {
    throw new MaterialError("INVALID_FILE", "Send a multipart form with one image.");
  }
  if (Number(request.headers.get("content-length")) > maxBodyBytes) {
    throw new MaterialError("TOO_LARGE", "Images must be 2 MB or smaller.");
  }
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        throw new MaterialError("TOO_LARGE", "Images must be 2 MB or smaller.");
      }
      parts.push(value);
    }
    const form = await new Response(Buffer.concat(parts), {
      headers: { "content-type": contentType },
    }).formData();
    const file = form.get("file");
    if (!(file instanceof File) || form.getAll("file").length !== 1) {
      throw new MaterialError("INVALID_FILE", "Select one PNG, JPG or WebP image.");
    }
    return { file };
  } catch (cause) {
    if (cause instanceof MaterialError) throw cause;
    throw new MaterialError("INVALID_FILE", "The image upload could not be read.", { cause });
  } finally {
    reader.releaseLock();
  }
}

export async function validateChatImage(file: File): Promise<{
  buffer: Buffer;
  mimeType: AttachmentMimeType;
  fileName: string;
  fileSize: number;
}> {
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
    throw new MaterialError("TOO_LARGE", "Images must be 2 MB or smaller.");
  }
  const fileName = (file.name.split(/[\\/]/).pop() ?? "").trim().slice(0, 255);
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageMime(buffer);
  if (!detected || !attachmentMimeTypeSchema.safeParse(detected).success) {
    throw new MaterialError("INVALID_FILE", "Upload a PNG, JPG or WebP image.");
  }
  const claimed = file.type.toLowerCase();
  if (claimed && claimed.startsWith("image/") && claimed !== detected) {
    throw new MaterialError("INVALID_FILE", "The image type does not match its contents.");
  }
  if (claimed && !claimed.startsWith("image/") && claimed !== "application/octet-stream") {
    throw new MaterialError("INVALID_FILE", "Upload a PNG, JPG or WebP image.");
  }
  return {
    buffer,
    mimeType: detected,
    fileName:
      fileName ||
      `image.${detected === "image/png" ? "png" : detected === "image/jpeg" ? "jpg" : "webp"}`,
    fileSize: buffer.byteLength,
  };
}

export async function createChatAttachment({
  materialId,
  userId,
  file,
}: {
  materialId: string;
  userId: string;
  file: File;
}): Promise<AttachmentMetadata> {
  const [material] = await db
    .select({ id: materials.id })
    .from(materials)
    .where(and(eq(materials.id, materialId), eq(materials.userId, userId)))
    .limit(1);
  if (!material) throw new MaterialError("NOT_FOUND", "Material not found or access denied.");
  const validated = await validateChatImage(file);
  const id = crypto.randomUUID();
  const storageId = `chat-images/${id}`;
  const uploaded = await uploadChatImage({ buffer: validated.buffer, storageId });
  try {
    await db.insert(chatAttachments).values({
      id,
      materialId,
      userId,
      storageId: uploaded.storageId,
      mimeType: validated.mimeType,
      fileName: validated.fileName,
      fileSize: validated.fileSize,
    });
  } catch (cause) {
    try {
      await deleteChatImage(uploaded.storageId);
    } catch (cleanupError) {
      console.error("Failed to clean up unrecorded chat image", cleanupError);
    }
    throw cause;
  }
  return {
    id,
    mimeType: validated.mimeType,
    fileName: validated.fileName,
    fileSize: validated.fileSize,
  };
}

type StoredAttachment = AttachmentMetadata & { storageId: string };

export async function findOwnedChatAttachments({
  materialId,
  userId,
  ids,
}: {
  materialId: string;
  userId: string;
  ids: string[];
}): Promise<StoredAttachment[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({
      id: chatAttachments.id,
      mimeType: chatAttachments.mimeType,
      fileName: chatAttachments.fileName,
      fileSize: chatAttachments.fileSize,
      storageId: chatAttachments.storageId,
    })
    .from(chatAttachments)
    .where(
      and(
        eq(chatAttachments.materialId, materialId),
        eq(chatAttachments.userId, userId),
        inArray(chatAttachments.id, ids),
      ),
    );
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const parsed = attachmentMimeTypeSchema.safeParse(row.mimeType);
    if (!parsed.success) {
      throw new MaterialError("INVALID_FILE", "Unsupported image attachment.");
    }
    return [{ ...row, mimeType: parsed.data }];
  });
}

export async function getOwnedChatAttachments({
  materialId,
  userId,
  ids,
}: {
  materialId: string;
  userId: string;
  ids: string[];
}): Promise<StoredAttachment[]> {
  if (ids.length === 0) return [];
  if (ids.length > MAX_ATTACHMENTS_PER_TURN) {
    throw new MaterialError("INVALID_FILE", "Attach up to 3 images per question.");
  }
  const rows = await findOwnedChatAttachments({ materialId, userId, ids });
  if (rows.length !== ids.length) {
    throw new MaterialError("NOT_FOUND", "Image attachment not found or access denied.");
  }
  return rows;
}

export async function getOwnedChatAttachment({
  materialId,
  userId,
  attachmentId,
}: {
  materialId: string;
  userId: string;
  attachmentId: string;
}): Promise<StoredAttachment> {
  const [row] = await getOwnedChatAttachments({
    materialId,
    userId,
    ids: [attachmentId],
  });
  return row;
}
