/** Why a form cannot be saved yet, and why the last save failed, in full. */
export function FormProblems({
  error,
  missing,
}: {
  readonly error: string | null;
  readonly missing: readonly string[];
}) {
  return (
    <>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800"
        >
          {error}
        </p>
      )}
      {missing.length > 0 && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-600">
          <p className="font-semibold text-slate-800">Before you can save</p>
          <ul className="mt-1 list-disc pl-5">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
