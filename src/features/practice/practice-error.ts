export class PracticeError extends Error {
  constructor(
    readonly code:
      | "NOT_FOUND"
      | "NOT_READY"
      | "NOT_ENOUGH_SOURCE"
      | "PROVIDER_ERROR"
      | "INVALID_OUTPUT"
      | "INVALID_ANSWERS"
      | "ATTEMPT_CONFLICT",
    message: string,
  ) {
    super(message);
    this.name = "PracticeError";
  }
}
