import { describe, expect, it } from "vitest";
import { detectImageMime } from "./attachment-service";

describe("chat image sniffing", () => {
  it("detects PNG, JPEG and WebP magic bytes", () => {
    expect(detectImageMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
    expect(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0x00]))).toBe("image/jpeg");
    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0, 0, 0, 0]),
      Buffer.from("WEBP"),
    ]);
    expect(detectImageMime(webp)).toBe("image/webp");
  });

  it.each([
    Buffer.from("RIFF"),
    Buffer.from("RIFF0000WAVE"),
    Buffer.from("<svg onload=alert(1)>"),
    Buffer.alloc(0),
  ])("rejects non-image content: %#", (buffer) => {
    expect(detectImageMime(buffer)).toBeNull();
  });
});
