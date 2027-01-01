export interface AttemptFailure {
  readonly ok: false;
  readonly code: 'failed';
  readonly message: string;
}

/**
 * Turns a rejected server action (lost connection, server fault) into an
 * ordinary failed result. Without it the rejection skips the code after the
 * await, and the form stays on its spinner with no message and no retry.
 */
export async function attempt<T>(
  action: Promise<T>,
): Promise<T | AttemptFailure> {
  try {
    return await action;
  } catch {
    return {
      ok: false,
      code: 'failed',
      message:
        'The server could not be reached, so this may not have been saved. Check your connection, then try again.',
    };
  }
}
