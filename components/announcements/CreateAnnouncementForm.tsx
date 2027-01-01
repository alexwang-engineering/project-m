'use client';

import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';

import { createAnnouncementAction } from '@/app/actions/announcements';
import { attempt } from '@/lib/attempt';
import { TagPicker } from '@/components/ui/TagPicker';

interface EditorTag {
  readonly id: string;
  readonly name: string;
}

interface CreateAnnouncementFormProps {
  readonly writableTags: readonly EditorTag[];
  readonly isAdmin: boolean;
}

/** What the server accepts. */
const BODY_LIMIT = 4000;

const fieldClass =
  'rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12.5px] text-slate-800 outline-none focus:border-brand-400';

export function CreateAnnouncementForm({
  writableTags,
  isAdmin,
}: CreateAnnouncementFormProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [broadcast, setBroadcast] = useState(false);
  const [tagIds, setTagIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canSave =
    title.trim() !== '' &&
    body.trim() !== '' &&
    (broadcast || tagIds.size > 0) &&
    !saving;

  async function handleCreate() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const result = await attempt(
      createAnnouncementAction({
        title: title.trim(),
        body: body.trim(),
        broadcast,
        tagIds: broadcast ? [] : Array.from(tagIds),
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(`Posted "${title.trim()}".`);
    setTitle('');
    setBody('');
    setBroadcast(false);
    setTagIds(new Set());
  }

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
      <p className="mb-3 text-[13px] font-semibold text-slate-900">
        Post an announcement
      </p>
      <div className="flex flex-col gap-2.5">
        <input
          aria-label="Announcement title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Announcement title"
          maxLength={240}
          className={`${fieldClass} w-full`}
        />
        <textarea
          aria-label="Announcement body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What do you want to say?"
          rows={3}
          maxLength={BODY_LIMIT}
          className={`${fieldClass} w-full resize-y`}
        />
        {body.length > BODY_LIMIT * 0.8 && (
          <p role="status" className="text-[12px] text-slate-600">
            {BODY_LIMIT - body.length} characters left.
          </p>
        )}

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
            Whole-school announcement (visible to everyone)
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
            Post
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[12px] text-red-600">
          {error}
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
