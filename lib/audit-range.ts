/** The most audit events one query returns. */
export const AUDIT_LOG_LIMIT = 5000;

/** Turns two calendar days into moments, in the reader's own time zone. The last day counts in full. */
export function auditRange(
  from: string,
  to: string,
): { readonly from?: string; readonly to?: string } {
  return {
    from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
  };
}
