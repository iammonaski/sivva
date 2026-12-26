import { vi } from "vitest";

const storage = vi.hoisted(() => ({
  uploadOriginal: vi.fn(async ({ storageId }: { buffer: Buffer; storageId: string }) => ({
    storageId,
  })),
  deleteOriginal: vi.fn(async (_storageId: string) => {}),
  getSignedOriginalUrl: vi.fn(
    (storageId: string) => `https://example.invalid/download/${encodeURIComponent(storageId)}`,
  ),
  uploadChatImage: vi.fn(async ({ storageId }: { buffer: Buffer; storageId: string }) => ({
    storageId,
  })),
  deleteChatImage: vi.fn(async (_storageId: string) => {}),
  getSignedChatImageUrl: vi.fn(
    (storageId: string, _format?: string) =>
      `https://example.invalid/image/${encodeURIComponent(storageId)}`,
  ),
  readChatImage: vi.fn(async (_storageId: string, _signal?: AbortSignal, _format?: string) =>
    Buffer.from("image-bytes"),
  ),
}));
vi.mock("@/lib/storage/cloudinary", () => storage);
export { storage };
