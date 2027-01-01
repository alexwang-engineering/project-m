interface TagPickerProps {
  readonly tags: readonly {
    readonly id: string;
    readonly name: string;
    readonly displayName?: string;
  }[];
  readonly selected: ReadonlySet<string>;
  readonly onChange: (next: Set<string>) => void;
  readonly className?: string;
}

/** The audience buttons every create form uses. */
export function TagPicker({
  tags,
  selected,
  onChange,
  className = '',
}: TagPickerProps) {
  function toggle(id: string) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  }

  return (
    <fieldset className={className}>
      <legend className="float-left mb-1.5 w-full text-[12.5px] font-medium text-slate-600">
        Who can see it{selected.size > 0 && ` (${selected.size} selected)`}
      </legend>
      <div className="clear-both flex flex-wrap gap-1.5">
        {tags.length === 0 && (
          <p className="text-[12.5px] text-slate-500">
            You have no tags you can publish to.
          </p>
        )}
        {tags.map((tag) => (
          <button
            key={tag.id}
            type="button"
            title={tag.displayName}
            aria-pressed={selected.has(tag.id)}
            onClick={() => toggle(tag.id)}
            className="aria-pressed:border-brand-500 aria-pressed:bg-brand-50 aria-pressed:text-brand-700 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-slate-300"
          >
            {tag.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
