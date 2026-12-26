import { z } from "zod";
import {
  attachmentMetadataSchema,
  attachmentMimeTypes,
  MAX_ATTACHMENT_BYTES,
  type AttachmentMetadata,
} from "../schemas/tutor";

const MAX_IMAGE_EDGE = 1600;
const errorSchema = z.object({ error: z.string() });

function isAllowedMime(type: string) {
  return (attachmentMimeTypes as readonly string[]).includes(type);
}

export async function prepareImageForUpload(file: File) {
  if (!isAllowedMime(file.type)) {
    throw new Error("Choose a PNG, JPG or WebP image.");
  }
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES * 4) {
    throw new Error("Images must be 4 MB or smaller before resizing.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be read. Try another file.");
  }
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This image could not be prepared for upload.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const webp = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85),
    );
    const blob =
      webp ??
      (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85)));
    if (!blob) throw new Error("This image could not be prepared for upload.");
    if (blob.size > MAX_ATTACHMENT_BYTES) {
      throw new Error("Images must be 2 MB or smaller after resizing.");
    }
    const extension = blob.type === "image/jpeg" ? "jpg" : "webp";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return {
      blob,
      fileName: `${baseName}.${extension}`,
      mimeType: blob.type,
    };
  } finally {
    bitmap.close();
  }
}

export async function uploadChatAttachment({
  materialId,
  file,
  signal,
}: {
  materialId: string;
  file: File;
  signal?: AbortSignal;
}): Promise<AttachmentMetadata> {
  const prepared = await prepareImageForUpload(file);
  const form = new FormData();
  form.append("file", new File([prepared.blob], prepared.fileName, { type: prepared.mimeType }));
  const response = await fetch(
    `/api/materials/${encodeURIComponent(materialId)}/tutor/attachments`,
    { method: "POST", body: form, signal },
  );
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorSchema.safeParse(data);
    throw new Error(
      parsed.success ? parsed.data.error : "The image upload failed. Please try again.",
    );
  }
  return attachmentMetadataSchema.parse(data);
}
