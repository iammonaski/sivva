import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { env } from "@/lib/env";
import { MaterialError } from "@/features/materials/material-error";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

const uploadResultSchema = z.object({ public_id: z.string().min(1) });

export async function uploadOriginal({ buffer, storageId }: { buffer: Buffer; storageId: string }) {
  try {
    return await new Promise<{ storageId: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: storageId,
          // Dynamic folders organize the Media Library independently of public IDs.
          asset_folder: "sivva/materials",
          use_asset_folder_as_public_id_prefix: false,
          resource_type: "raw",
          type: "authenticated",
          overwrite: false,
          timeout: 60_000,
        },
        (error, result) => {
          if (error) return reject(error);
          const parsed = uploadResultSchema.safeParse(result);
          if (!parsed.success) return reject(parsed.error);
          resolve({ storageId: parsed.data.public_id });
        },
      );
      stream.on("error", reject);
      stream.end(buffer);
    });
  } catch (cause) {
    throw new MaterialError(
      "STORAGE_ERROR",
      "The document could not be stored. Please try again.",
      { cause },
    );
  }
}

export async function deleteOriginal(storageId: string) {
  try {
    const result: unknown = await cloudinary.uploader.destroy(storageId, {
      resource_type: "raw",
      type: "authenticated",
      invalidate: true,
    });
    const parsed = z.object({ result: z.enum(["ok", "not found"]) }).safeParse(result);
    if (!parsed.success) throw new Error("Unexpected storage deletion result.");
  } catch (cause) {
    throw new MaterialError(
      "STORAGE_ERROR",
      "The document could not be deleted. Please try again.",
      { cause },
    );
  }
}

export function getSignedOriginalUrl(storageId: string) {
  // Raw public IDs retain their extension. The download API's format is empty
  // because appending it again would target a different raw asset.
  return cloudinary.utils.private_download_url(storageId, "", {
    resource_type: "raw",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 60,
    attachment: true,
  });
}

export async function uploadChatImage({
  buffer,
  storageId,
}: {
  buffer: Buffer;
  storageId: string;
}) {
  try {
    return await new Promise<{ storageId: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: storageId,
          asset_folder: "sivva/chat-images",
          use_asset_folder_as_public_id_prefix: false,
          resource_type: "image",
          type: "authenticated",
          overwrite: false,
          timeout: 60_000,
        },
        (error, result) => {
          if (error) return reject(error);
          const parsed = uploadResultSchema.safeParse(result);
          if (!parsed.success) return reject(parsed.error);
          resolve({ storageId: parsed.data.public_id });
        },
      );
      stream.on("error", reject);
      stream.end(buffer);
    });
  } catch (cause) {
    throw new MaterialError("STORAGE_ERROR", "The image could not be stored. Please try again.", {
      cause,
    });
  }
}

export async function deleteChatImage(storageId: string) {
  try {
    const result: unknown = await cloudinary.uploader.destroy(storageId, {
      resource_type: "image",
      type: "authenticated",
      invalidate: true,
    });
    const parsed = z.object({ result: z.enum(["ok", "not found"]) }).safeParse(result);
    if (!parsed.success) throw new Error("Unexpected storage deletion result.");
  } catch (cause) {
    throw new MaterialError("STORAGE_ERROR", "The image could not be deleted. Please try again.", {
      cause,
    });
  }
}

export function getSignedChatImageUrl(storageId: string, format?: string) {
  // Authenticated image delivery is signed in the path; the URL is server-only
  // and never sent to the browser.
  return cloudinary.url(storageId, {
    resource_type: "image",
    type: "authenticated",
    sign_url: true,
    secure: true,
    ...(format ? { format } : {}),
  });
}

export async function readChatImage(storageId: string, signal?: AbortSignal, format?: string) {
  const timeout = AbortSignal.timeout(15_000);
  try {
    const response = await fetch(getSignedChatImageUrl(storageId, format), {
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok || !response.body) throw new Error(`Storage returned ${response.status}.`);
    const reader = response.body.getReader();
    const parts: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 4 * 1024 * 1024) {
          await reader.cancel();
          throw new Error("The stored image is larger than expected.");
        }
        parts.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    return Buffer.concat(parts);
  } catch (cause) {
    throw new MaterialError("STORAGE_ERROR", "The image could not be loaded. Please try again.", {
      cause,
    });
  }
}
