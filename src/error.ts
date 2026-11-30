/**
 * ExtensionError — typed error envelope.
 *
 * Extension-emitted errors carry a typed `SEGMENT_*` code. ExtensionError
 * extends Error and preserves the original message, so `.rejects.toThrow("<message>")`
 * assertions keep working.
 */

export class ExtensionError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "ExtensionError";
  }
}

/** SEGMENT_* codes emitted by this package. */
export const SegmentErrorCode = {
  VALIDATION_ERROR: "SEGMENT_VALIDATION_ERROR",
  API_ERROR: "SEGMENT_API_ERROR",
  CREDENTIAL_BROKER_UNAVAILABLE: "SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE",
} as const;
