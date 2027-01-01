'use client';

import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';

import { createCalendarEventAction } from '@/app/actions/calendar';
import { attempt } from '@/lib/attempt';
import { TagPicker } from '@/components/ui/TagPicker';
import { isPast } from '@/lib/relative-time';

interface EditorTag {
  readonly id: string;
  readonly name: string;
}

interface CreateEventFormProps {
  readonly writableTags: readonly EditorTag[];
  readonly isAdmin: boolean;
}

const fieldClass =
  'max-w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12.5px] text-slate-800 outline-none focus:border-brand-400';

export function CreateEventForm({
  writableTags,
  isAdmin,
}: CreateEventFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [broadcast, setBroadcast] = useState(false);
  const [tagIds, setTagIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const problem =
    endsAt && startsAt && endsAt <= startsAt
      ? 'The end must be after the start.'
      : startsAt && isPast(startsAt)
        ? 'The start is in the past.'
        : null;
  const canSave =
    title.trim() !== '' &&
    startsAt !== '' &&
    problem === null &&
    (broadcast || tagIds.size > 0) &&
    !saving;

  async function handleCreate() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const result = await attempt(
      createCalendarEventAction({
        title: title.trim(),
        description: description.trim() || undefined,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        broadcast,
        tagIds: broadcast ? [] : Array.from(tagIds),
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(`Created "${title.trim()}".`);
    setTitle('');
    setDescription('');
    setStartsAt('');
    setEndsAt('');
    setBroadcast(false);
    setTagIds(new Set());
  }

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
      <p className="mb-3 text-[13px] font-semibold text-slate-900">
        Create an event
      </p>
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Event title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title"
            className={`${fieldClass} min-w-[180px] flex-1`}
          />
          <input
            aria-label="Starts at"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={fieldClass}
          />
          <span className="text-[12px] text-slate-400">to</span>
          <input
            aria-label="Ends at"
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className={fieldClass}
          />
        </div>
        <input
          aria-label="Event description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className={`${fieldClass} w-full`}
        />

        {isAdmin && (
          <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={broadcast}
              onChange={(e) => {
                setBroadcast(e.target.checked);
                if (e.target.checked) setTagIds(new Set());
              }}
            />
            Whole-school event (visible to everyone)
          </label>
        )}

        {!broadcast && (
          <TagPicker
            tags={writableTags}
            selected={tagIds}
            onChange={setTagIds}
          />
        )}

        <div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={!canSave}
            className="bg-brand-600 hover:bg-brand-700 flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Plus size={12} strokeWidth={2.4} />
            )}
            Create
          </button>
        </div>
      </div>
      {(error ?? problem) && (
        <p role="alert" className="mt-2 text-[12px] text-red-600">
          {error ?? problem}
        </p>
      )}
      {message && (
        <p role="status" className="mt-2 text-[12px] text-emerald-700">
          {message}
        </p>
      )}
    </div>
  );
}
