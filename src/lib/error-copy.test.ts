import { describe, expect, it } from "vitest";
import { describeError } from "./error-copy";

describe("describeError", () => {
  it.each(["UNAUTHORIZED", "FORBIDDEN"])("directs %s failures to sign-in", (code) => {
    expect(describeError({ data: { code } }).recovery).toBe("sign-in");
  });

  it("does not recommend retrying a missing item", () => {
    expect(describeError({ data: { code: "NOT_FOUND" } }).recovery).toBe("none");
  });

  it("shows reconnection guidance for paused requests", () => {
    expect(describeError(null, true)).toEqual({
      description: "Reconnect to the internet to continue.",
      tone: "offline",
      recovery: "retry",
    });
  });

  it("uses fixed copy instead of exposing exception messages", () => {
    const copy = describeError(
      Object.assign(new Error("private database details"), {
        data: { code: "INTERNAL_SERVER_ERROR" },
      }),
    );
    expect(copy).toEqual({
      description: "Try again in a moment.",
      tone: "error",
      recovery: "retry",
    });
  });
});
