'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, Clock, FileUp, Loader2, Plus } from 'lucide-react';

import { EmptyState } from '@/components/ui/EmptyState';
import { SkipToContentLink } from '@/components/ui/SkipToContentLink';
import { SubPageHeader } from '@/components/ui/SubPageHeader';
import { formatDeadline, formatMoment, isPast } from '@/lib/relative-time';
import { createClient } from '@/lib/supabase/client';
import { beginFileUploadAction } from '@/app/actions/files';
import { submitAssignmentAction } from '@/app/actions/assignments';
import { sha256Hex } from '@/lib/files/client-hash';
import { waitForFileReady } from '@/lib/files/poll-status';
import type { AssignmentSummary } from '@/lib/content/assignments';
import { attempt } from '@/lib/attempt';
import { submissionProblem } from '@/lib/files/submission-check';
import { Groups, type Group } from '@/components/ui/Groups';

interface AssignmentsViewProps {
  assignments: readonly AssignmentSummary[];
  canCreate: boolean;
}

type SubmissionStep =
  'hashing' | 'starting' | 'uploading' | 'verifying' | 'recording';

type SubmissionState =
  | { readonly status: 'idle' }
  | { readonly status: 'refused'; readonly message: string }
  | { readonly status: 'selected'; readonly file: File }
  | {
      readonly status: 'working';
      readonly file: File;
      readonly step: SubmissionStep;
    }
  | { readonly status: 'error'; readonly file: File; readonly message: string };

const STEP_LABEL: Record<SubmissionStep, string> = {
  hashing: 'Checking file…',
  starting: 'Preparing upload…',
  uploading: 'Uploading…',
  verifying: 'Verifying upload…',
  recording: 'Recording submission…',
};

/** What the server would accept work for: published, started, not closed and not past its deadline. */
function isOpen(assignment: AssignmentSummary): boolean {
  return (
    assignment.lifecycle === 'published' &&
    assignment.closedAt === null &&
    (assignment.availableFrom === null || isPast(assignment.availableFrom)) &&
    !isPast(assignment.dueAt)
  );
}

function statusLabel(assignment: AssignmentSummary): string | null {
  if (assignment.lifecycle === 'draft') return 'Draft';
  if (assignment.lifecycle === 'archived') return 'Archived';
  if (assignment.closedAt) return 'Closed';
  return assignment.availableFrom && !isPast(assignment.availableFrom)
    ? `Opens ${formatMoment(assignment.availableFrom)}`
    : null;
}

const TEACHER_GROUPS: readonly Group<AssignmentSummary>[] = [
  { title: 'Drafts', includes: (a) => a.lifecycle === 'draft' },
  { title: 'Open', includes: isOpen },
  {
    title: 'Not open yet',
    includes: (a) =>
      a.lifecycle === 'published' &&
      !a.closedAt &&
      a.availableFrom !== null &&
      !isPast(a.availableFrom),
  },
  { title: 'Finished', includes: () => true },
];
const STUDENT_GROUPS: readonly Group<AssignmentSummary>[] = [
  { title: 'To do', includes: (a) => isOpen(a) && !a.hasSubmitted },
  { title: 'Handed in', includes: (a) => a.hasSubmitted },
  { title: 'Missed or closed', includes: () => true },
];

async function submitFile(
  assignmentId: string,
  file: File,
  note: string,
): Promise<
  { ok: true } | { ok: false; message: string; step: SubmissionStep }
> {
  const mediaType =
    file.type === 'application/pdf'
      ? 'application/pdf'
      : 'application/octet-stream';
  const sha256 = await sha256Hex(file).catch(() => null);
  if (!sha256)
    return { ok: false, message: 'Could not read this file.', step: 'hashing' };

  const ticket = await attempt(
    beginFileUploadAction({
      filename: file.name,
      sizeBytes: file.size,
      sha256,
      mediaType,
    }),
  );
  if (!ticket.ok)
    return { ok: false, message: ticket.message, step: 'starting' };

  const supabase = createClient();
  const { error: uploadError } = await supabase.storage
    .from(ticket.file.bucket)
    .upload(ticket.file.objectName, file, {
      contentType: mediaType,
      upsert: false,
    });
  if (uploadError)
    return { ok: false, message: uploadError.message, step: 'uploading' };

  const verified = await waitForFileReady(ticket.file.id);
  if (!verified.ok)
    return { ok: false, message: verified.message, step: 'verifying' };

  const submitted = await attempt(
    submitAssignmentAction({
      assignmentId,
      fileId: ticket.file.id,
      note: note.trim() || undefined,
    }),
  );
  if (!submitted.ok)
    return { ok: false, message: submitted.message, step: 'recording' };

  return { ok: true };
}

function AssignmentCard({
  assignment,
  viewerCanSubmit,
  state,
  onSelectFile,
  note,
  onNoteChange,
  onSubmit,
}: {
  assignment: AssignmentSummary;
  viewerCanSubmit: boolean;
  state: SubmissionState;
  onSelectFile: (file: File | null) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onSubmit: () => void;
}) {
  const overdue = isPast(assignment.dueAt);
  const canSubmit =
    viewerCanSubmit &&
    isOpen(assignment) &&
    (!assignment.hasSubmitted || assignment.allowResubmission);
  const working = state.status === 'working';

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-[18px] shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[14px] leading-snug font-semibold tracking-tight text-slate-900">
            <Link
              href={`/assignments/${assignment.id}`}
              className="hover:text-brand-600 transition"
            >
              {assignment.title}
            </Link>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {assignment.tags.map((tag) => (
              <span
                key={tag.name}
                className="flex h-5 items-center rounded-md border border-slate-200 bg-slate-50 px-2 text-[10.5px] font-bold text-slate-500"
              >
                {tag.name}
              </span>
            ))}
          </div>
        </div>
        {statusLabel(assignment) && (
          <span
            className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
            suppressHydrationWarning
          >
            {statusLabel(assignment)}
          </span>
        )}
        {assignment.hasSubmitted && (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 size={13} strokeWidth={2.4} />
            Submitted
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 text-[12px] text-slate-500">
        <Clock size={13} strokeWidth={2} />
        {assignment.dueAt ? (
          <span
            className={
              overdue && viewerCanSubmit && !assignment.hasSubmitted
                ? 'font-semibold text-[#c2483a]'
                : ''
            }
            suppressHydrationWarning
          >
            Due {formatDeadline(assignment.dueAt)}
          </span>
        ) : (
          <span>No deadline</span>
        )}
      </div>

      {assignment.instructions && (
        <Link
          href={assignment.instructions.canonicalUrl}
          className="hover:border-brand-400 hover:text-brand-700 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] font-semibold text-slate-700 transition"
        >
          Read instructions: {assignment.instructions.title}
        </Link>
      )}

      {viewerCanSubmit && !assignment.hasSubmitted && !isOpen(assignment) && (
        <p className="text-[12px] text-slate-600">
          This no longer takes work. Ask your teacher if you need more time.
        </p>
      )}

      {canSubmit && (
        <div className="mt-1 flex flex-col gap-2 border-t border-slate-200 pt-3">
          <textarea
            aria-label={`Submission note for ${assignment.title}`}
            value={note}
            maxLength={2000}
            rows={2}
            disabled={working}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="Add a note for your teacher (optional)"
            className="focus:border-brand-400 resize-none rounded-xl border border-slate-200 px-3 py-2 text-[12.5px] text-slate-700 outline-none placeholder:text-slate-400 disabled:opacity-60"
          />
          <label className="focus-within:outline-brand-600 hover:border-brand-500 hover:text-brand-600 relative flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-[12.5px] font-medium text-slate-600 transition focus-within:outline-2 focus-within:outline-offset-2">
            <FileUp size={15} strokeWidth={2} />
            {'file' in state ? state.file.name : 'Choose a file'}
            <input
              type="file"
              accept=".pdf,.mpx,application/pdf,application/zip"
              className="sr-only"
              disabled={working}
              onChange={(event) => {
                onSelectFile(event.target.files?.[0] ?? null);
                // So that the same file, once corrected, can be chosen again.
                event.target.value = '';
              }}
            />
          </label>

          <p className="text-[11.5px] text-slate-500">
            PDF or MPX, up to 25 MB.
          </p>

          {'file' in state && (
            <button
              type="button"
              onClick={onSubmit}
              disabled={working}
              className="bg-brand-600 hover:bg-brand-700 flex h-10 items-center justify-center gap-2 rounded-xl text-[12.5px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              {working ? (
                <>
                  <Loader2
                    size={15}
                    strokeWidth={2.4}
                    className="animate-spin"
                  />
                  {STEP_LABEL[state.step]}
                </>
              ) : assignment.hasSubmitted ? (
                'Resubmit'
              ) : (
                'Submit'
              )}
            </button>
          )}

          {'message' in state && (
            <p role="alert" className="text-[12px] text-[#c2483a]">
              {state.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AssignmentsView({
  assignments,
  canCreate,
}: AssignmentsViewProps) {
  const [states, setStates] = useState<Record<string, SubmissionState>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState<ReadonlySet<string>>(new Set());

  function stateFor(id: string): SubmissionState {
    return states[id] ?? { status: 'idle' };
  }

  function handleSelectFile(assignmentId: string, file: File | null) {
    const problem = file && submissionProblem(file);
    setStates((prev) => ({
      ...prev,
      [assignmentId]: problem
        ? { status: 'refused', message: problem }
        : file
          ? { status: 'selected', file }
          : { status: 'idle' },
    }));
  }

  async function handleSubmit(assignmentId: string) {
    const current = stateFor(assignmentId);
    if (current.status !== 'selected' && current.status !== 'error') return;
    const file = current.file;

    setStates((prev) => ({
      ...prev,
      [assignmentId]: { status: 'working', file, step: 'hashing' },
    }));
    const result = await submitFile(
      assignmentId,
      file,
      notes[assignmentId] ?? '',
    );
    if (result.ok) {
      setStates((prev) => ({ ...prev, [assignmentId]: { status: 'idle' } }));
      setNotes((prev) => ({ ...prev, [assignmentId]: '' }));
      setCompleted((prev) => new Set(prev).add(assignmentId));
    } else {
      setStates((prev) => ({
        ...prev,
        [assignmentId]: { status: 'error', file, message: result.message },
      }));
    }
  }

  const displayAssignments = assignments.map((assignment) =>
    completed.has(assignment.id)
      ? { ...assignment, hasSubmitted: true }
      : assignment,
  );

  return (
    <div className="min-h-screen bg-[#f7f8fa]">
      <SkipToContentLink />
      <SubPageHeader
        backHref="/"
        backLabel="Dashboard"
        title="Assignments"
        actions={
          canCreate ? (
            <Link
              href="/assignments/new"
              className="bg-brand-600 hover:bg-brand-700 flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-semibold text-white transition"
            >
              <Plus size={14} strokeWidth={2.4} />
              New assignment
            </Link>
          ) : undefined
        }
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[900px] px-8 pt-9 pb-24"
      >
        <p
          role="status"
          className={
            completed.size > 0
              ? 'mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-[13px] font-semibold text-emerald-800'
              : 'sr-only'
          }
        >
          {completed.size > 0 &&
            `Handed in: ${assignments
              .filter((assignment) => completed.has(assignment.id))
              .map((assignment) => assignment.title)
              .join(', ')}`}
        </p>
        {displayAssignments.length === 0 ? (
          <EmptyState
            icon={<FileUp size={20} strokeWidth={2} />}
            title="No assignments yet"
            description={
              canCreate
                ? 'Create one with New assignment. Pupils see it once you publish it.'
                : "Assignments you're set will appear here once a teacher publishes one to your tags."
            }
          />
        ) : (
          <Groups
            items={displayAssignments}
            groups={canCreate ? TEACHER_GROUPS : STUDENT_GROUPS}
          >
            {(assignment) => (
              <AssignmentCard
                key={assignment.id}
                assignment={assignment}
                viewerCanSubmit={!canCreate}
                state={stateFor(assignment.id)}
                onSelectFile={(file) => handleSelectFile(assignment.id, file)}
                note={notes[assignment.id] ?? ''}
                onNoteChange={(note) =>
                  setNotes((previous) => ({
                    ...previous,
                    [assignment.id]: note,
                  }))
                }
                onSubmit={() => handleSubmit(assignment.id)}
              />
            )}
          </Groups>
        )}
      </main>
    </div>
  );
}
