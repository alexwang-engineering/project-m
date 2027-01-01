export const MAX_SUBMISSION_BYTES = 25 * 1024 * 1024;

/** Why this file would be refused after the upload, checked before it. */
export function submissionProblem(file: File): string | null {
  if (!/\.(pdf|mpx)$/i.test(file.name))
    return `${file.name} is not a PDF or MPX file. Save or export your work as a PDF, then choose that.`;
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_SUBMISSION_BYTES)
    return `${file.name} is ${Math.ceil(file.size / (1024 * 1024))} MB. The limit is 25 MB.`;
  return null;
}
