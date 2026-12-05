export type ErrorTone = "error" | "warning" | "offline";

type ErrorCopy = {
  description: string;
  tone: ErrorTone;
  recovery: "retry" | "sign-in" | "none";
};

/** Only use the public error code, never the server's raw message. */
export function describeError(error: unknown, offline = false): ErrorCopy {
  const code = (error as { data?: { code?: unknown } } | null | undefined)?.data?.code;

  switch (code) {
    case "UNAUTHORIZED":
      return { description: "Sign in again to continue.", tone: "warning", recovery: "sign-in" };
    case "FORBIDDEN":
      return {
        description:
          "You don’t have access. If this belongs to you, sign in with the account that owns it.",
        tone: "warning",
        recovery: "sign-in",
      };
    case "NOT_FOUND":
      return {
        description: "It may have been removed, or you may not have access to it.",
        tone: "warning",
        recovery: "none",
      };
    case "TOO_MANY_REQUESTS":
      return {
        description: "Wait a moment before trying again.",
        tone: "warning",
        recovery: "retry",
      };
    default:
      return offline
        ? {
            description: "Reconnect to the internet to continue.",
            tone: "offline",
            recovery: "retry",
          }
        : { description: "Try again in a moment.", tone: "error", recovery: "retry" };
  }
}
