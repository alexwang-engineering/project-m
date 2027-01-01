'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Copy,
  ChevronDown,
  Download,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';

import {
  createPageAction,
  duplicatePageAction,
  updatePageAction,
  setPageLifecycleAction,
} from '@/app/actions/pages';
import { createFileDownloadAction } from '@/app/actions/files';
import { BlockEditor } from '@/components/pages/BlockEditor';
import {
  BLOCK_LABEL,
  isBlockReady,
  missingFromBlock,
  newBlock,
  serializeBlock,
  type BlockDraft,
} from '@/components/pages/block-draft';
import {
  exportPageAsMpx,
  importMpxFile,
} from '@/components/pages/mpx-transfer';
import { SkipToContentLink } from '@/components/ui/SkipToContentLink';
import { SubPageHeader } from '@/components/ui/SubPageHeader';
import {
  clearPageRecoveries,
  parsePageRecovery,
  recoveryKey,
  recoveryPrefix,
  serializePageRecovery,
  type PageRecovery,
} from '@/components/pages/page-recovery';
import { attempt } from '@/lib/attempt';
import { TagPicker } from '@/components/ui/TagPicker';
import { useLeaveWarning } from '@/lib/leave-warning';
import { useClickOutside } from '@/lib/use-click-outside';
import { formatMoment } from '@/lib/relative-time';

export interface EditorTag {
  readonly id: string;
  readonly name: string;
  readonly displayName: string;
}

export interface PageEditorProps {
  writableTags: readonly EditorTag[];
  initial: {
    id: string | null;
    parentId: string | null;
    title: string;
    slug: string;
    version: number | null;
    lifecycle: 'draft' | 'published' | 'archived';
    tagIds: readonly string[];
    blocks: readonly BlockDraft[];
  };
}

function slugify(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || 'page';
}

function signatureOf(page: {
  readonly title: string;
  readonly slug: string;
  readonly tagIds: readonly string[];
  readonly blocks: readonly BlockDraft[];
}): string {
  return JSON.stringify({
    title: page.title,
    slug: page.slug,
    tagIds: page.tagIds.toSorted(),
    blocks: page.blocks,
  });
}

/**
 * Creating a page moves to its own address, which starts a fresh editor from
 * what the server saved. Blocks that could not be saved yet, and files from an
 * imported MPX that can only be uploaded once the page exists, travel here.
 */
let carried: {
  readonly pageId: string;
  readonly blocks: readonly BlockDraft[];
  readonly files: ReadonlyMap<string, File>;
} | null = null;

const BLOCK_TYPES = Object.keys(BLOCK_LABEL) as BlockDraft['type'][];

export function PageEditor({ writableTags, initial }: PageEditorProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(initial.id !== null);
  const [tagIds, setTagIds] = useState<Set<string>>(new Set(initial.tagIds));
  const [arrived] = useState(() =>
    initial.id !== null && carried?.pageId === initial.id ? carried : null,
  );
  useEffect(() => {
    carried = null;
  }, []);
  const [blocks, setBlocks] = useState<BlockDraft[]>([
    ...(arrived?.blocks ?? initial.blocks),
  ]);
  const pageId = initial.id;
  const [version, setVersion] = useState(initial.version);
  const [lifecycle, setLifecycle] = useState(initial.lifecycle);
  const [makePublic, setMakePublic] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Ids of blocks the last save had to leave out because they were not finished. */
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(
    () => new Set(arrived?.blocks.map((block) => block.id)),
  );
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null,
  );
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useClickOutside<HTMLDivElement>(() =>
    setAddMenuOpen(false),
  );
  const [removed, setRemoved] = useState<{
    readonly block: BlockDraft;
    readonly index: number;
  } | null>(null);
  const [pendingImportFiles, setPendingImportFiles] = useState<
    Map<string, File>
  >(() => new Map(arrived?.files));
  const [mpxBusy, setMpxBusy] = useState(false);
  const [mpxError, setMpxError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<PageRecovery | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [recoveryReady, setRecoveryReady] = useState(false);
  /** What the server has. Compared with `signature` to know what is unsaved. */
  const [cleanSignature, setCleanSignature] = useState(() =>
    signatureOf(initial),
  );
  const signature = signatureOf({
    title,
    slug,
    tagIds: Array.from(tagIds),
    blocks,
  });
  const dirty = signature !== cleanSignature;
  useLeaveWarning(dirty);

  useEffect(() => {
    let cancelled = false;
    let newest: PageRecovery | null = null;
    try {
      const prefix = recoveryPrefix(initial.id);
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (!key?.startsWith(prefix)) continue;
        const candidate = parsePageRecovery(localStorage.getItem(key) ?? '');
        if (candidate && (!newest || candidate.savedAt > newest.savedAt))
          newest = candidate;
      }
    } catch {
      // Private browsing can disable storage; editing and explicit saves still work.
    }
    queueMicrotask(() => {
      if (cancelled) return;
      setRecovery(newest);
      setRecoveryReady(newest === null);
    });
    return () => {
      cancelled = true;
    };
  }, [initial.id]);

  useEffect(() => {
    if (!recoveryReady) return;
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      const serialized = serializePageRecovery({
        pageId,
        baseVersion: version,
        title,
        slug,
        tagIds: Array.from(tagIds),
        blocks,
      });
      if (serialized) {
        try {
          localStorage.setItem(recoveryKey(pageId, version), serialized);
        } catch {
          // Quota/privacy failures must not break editing or explicit server saves.
        }
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [blocks, dirty, pageId, recoveryReady, slug, tagIds, title, version]);

  const canSave =
    title.trim() !== '' && slug.trim() !== '' && tagIds.size > 0 && !saving;

  // By id, not position: an upload can finish after blocks were moved or removed.
  function updateBlock(block: BlockDraft) {
    setBlocks((prev) => prev.map((b) => (b.id === block.id ? block : b)));
  }

  function removeBlock(index: number) {
    const block = blocks[index];
    if (!block) return;
    setRemoved({ block, index });
    setBlocks((prev) => prev.filter((b) => b.id !== block.id));
  }

  function undoRemove() {
    if (!removed) return;
    setBlocks((prev) => prev.toSpliced(removed.index, 0, removed.block));
    setRemoved(null);
  }

  function moveBlock(index: number, direction: -1 | 1) {
    setBlocks((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const moved = next[index];
      const displaced = next[target];
      if (!moved || !displaced) return prev;
      next[index] = displaced;
      next[target] = moved;
      return next;
    });
  }

  async function resolveBlockFile(
    fileId: string,
  ): Promise<{ ok: true; file: File } | { ok: false; message: string }> {
    const download = await attempt(createFileDownloadAction(fileId));
    if (!download.ok) return { ok: false, message: download.message };
    const response = await fetch(download.download.url);
    if (!response.ok)
      return { ok: false, message: 'Could not download this file for export.' };
    const bytes = await response.arrayBuffer();
    return {
      ok: true,
      file: new File([bytes], download.download.filename, {
        type: download.download.mediaType,
      }),
    };
  }

  async function handleExport() {
    setMpxBusy(true);
    setMpxError(null);
    const result = await exportPageAsMpx({
      title,
      blocks,
      resolveFile: resolveBlockFile,
    });
    setMpxBusy(false);
    if (!result.ok) setMpxError(result.message);
  }

  async function handleImportFile(file: File) {
    setMpxBusy(true);
    setMpxError(null);
    const result = await importMpxFile(file);
    setMpxBusy(false);
    if (!result.ok) {
      setMpxError(result.message);
      return;
    }
    if (
      (title.trim() !== '' || blocks.length > 0) &&
      !window.confirm(
        `Replace the title and ${blocks.length === 1 ? '1 block' : `${blocks.length} blocks`} on this page with “${result.title}”?`,
      )
    )
      return;
    setTitle(result.title);
    if (!slugTouched) setSlug(slugify(result.title));
    setBlocks([...result.blocks]);
    setPendingImportFiles(new Map(result.pendingFiles));
  }

  /** Saves, and returns the new version when everything on the page was saved. */
  async function handleSave(): Promise<number | null> {
    setSaving(true);
    setError(null);
    // Blocks still mid-upload (e.g. an image with no file chosen yet) have
    // nothing valid to persist - the server would reject an empty fileId
    // outright, and silently blocking that would make the two-phase
    // create-then-attach flow impossible to get out of.
    const content = {
      schemaVersion: 1 as const,
      blocks: blocks.filter(isBlockReady).map(serializeBlock),
    };
    const input = {
      title: title.trim(),
      slug,
      parentId: initial.parentId,
      tagIds: Array.from(tagIds),
      content,
    };

    if (pageId === null) {
      const result = await attempt(createPageAction(input));
      if (!result.ok) {
        setError({ code: result.code, message: result.message });
        setSaving(false);
        return null;
      }
      clearPageRecoveries(null);
      if (blocks.some((block) => missingFromBlock(block)))
        carried = {
          pageId: result.page.id,
          blocks,
          files: pendingImportFiles,
        };
      // Still "saving" until the new page's own editor replaces this one.
      router.replace(`/pages/${result.page.id}/edit`);
      return null;
    }
    const result = await attempt(
      updatePageAction({
        pageId,
        expectedVersion: version,
        ...input,
      }),
    );
    if (!result.ok) {
      setError({ code: result.code, message: result.message });
      setSaving(false);
      return null;
    }
    setVersion(result.page.version);
    clearPageRecoveries(pageId);
    const unfinished = blocks.filter((block) => missingFromBlock(block));
    setLeftOut(new Set(unfinished.map((block) => block.id)));
    // Unfinished blocks stay out of the clean state, so the browser draft
    // keeps a copy of them until they are really saved.
    setCleanSignature(
      signatureOf({
        title,
        slug,
        tagIds: Array.from(tagIds),
        blocks: blocks.filter((block) => !missingFromBlock(block)),
      }),
    );
    setSaving(false);
    return unfinished.length === 0 ? result.page.version : null;
  }

  // Cmd+S or Ctrl+S, where the browser would offer to save the web page.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's')
        return;
      event.preventDefault();
      if (canSave) void handleSave();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function restoreRecovery() {
    if (!recovery) return;
    setTitle(recovery.title);
    setSlug(recovery.slug);
    setSlugTouched(true);
    setTagIds(new Set(recovery.tagIds));
    setBlocks([...recovery.blocks]);
    // The text fields read their text once, so they have to start again.
    setEditorKey((key) => key + 1);
    setRecovery(null);
    setRecoveryReady(true);
  }

  function discardRecovery() {
    clearPageRecoveries(initial.id);
    setRecovery(null);
    setRecoveryReady(true);
  }

  async function handlePublishToggle() {
    if (pageId === null || version === null) return;
    const nextState = lifecycle === 'published' ? 'draft' : 'published';
    // Pupils get what is on the screen, not what was last saved.
    const readyVersion =
      nextState === 'published' && dirty ? await handleSave() : version;
    if (readyVersion === null) return;
    setSaving(true);
    setError(null);
    const result = await attempt(
      setPageLifecycleAction({
        pageId,
        expectedVersion: readyVersion,
        nextState,
        makePublic: nextState === 'published' && makePublic,
      }),
    );
    if (!result.ok) {
      setError({ code: result.code, message: result.message });
      setSaving(false);
      return;
    }
    setVersion(result.page.version);
    setLifecycle(nextState);
    setSaving(false);
  }

  async function handleArchive() {
    if (
      pageId === null ||
      version === null ||
      !window.confirm('Move this page to Recently deleted?')
    )
      return;
    setSaving(true);
    setError(null);
    const result = await attempt(
      setPageLifecycleAction({
        pageId,
        expectedVersion: version,
        nextState: 'archived',
        makePublic: false,
      }),
    );
    if (!result.ok) {
      setError({ code: result.code, message: result.message });
      setSaving(false);
      return;
    }
    clearPageRecoveries(pageId);
    router.push('/recently-deleted');
  }

  async function handleDuplicate() {
    if (pageId === null) return;
    const duplicateTitle = window
      .prompt('Title for the copy', `Copy of ${title}`)
      ?.trim();
    if (!duplicateTitle) return;
    const duplicateSlug = window
      .prompt('URL slug for the copy', `${slug}-copy`)
      ?.trim();
    if (!duplicateSlug) return;
    setSaving(true);
    setError(null);
    const result = await attempt(
      duplicatePageAction({
        pageId,
        title: duplicateTitle,
        slug: duplicateSlug,
      }),
    );
    if (!result.ok) {
      setError({ code: result.code, message: result.message });
      setSaving(false);
      return;
    }
    router.push(`/pages/${result.page.id}/edit`);
  }

  const notSaved = blocks.flatMap((block, index) => {
    const missing = leftOut.has(block.id) ? missingFromBlock(block) : null;
    return missing
      ? [`${BLOCK_LABEL[block.type]} (block ${index + 1}): ${missing}`]
      : [];
  });

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <SkipToContentLink />
      <SubPageHeader
        backHref="/"
        backLabel="Dashboard"
        title={pageId === null ? 'New page' : 'Edit page'}
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            {lifecycle}
          </span>
        }
        actions={
          <>
            <p role="status" className="text-[12.5px] text-slate-600">
              {pageId === null
                ? ''
                : saving
                  ? 'Saving…'
                  : dirty
                    ? 'Unsaved changes'
                    : 'Saved'}
            </p>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave}
              title={
                !canSave
                  ? 'Enter a page title and select a tag first'
                  : undefined
              }
              className="bg-brand-600 hover:bg-brand-700 flex h-9 items-center gap-1.5 rounded-lg px-4 text-[12.5px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              {pageId === null ? 'Create draft' : 'Save'}
            </button>
            {pageId !== null && lifecycle !== 'published' && (
              <label className="flex items-center gap-1.5 text-[12px] text-slate-500">
                <input
                  type="checkbox"
                  checked={makePublic}
                  onChange={(e) => setMakePublic(e.target.checked)}
                />
                Public (visible to everyone, not just your tags)
              </label>
            )}
            {pageId !== null && (
              <button
                type="button"
                onClick={handlePublishToggle}
                disabled={
                  saving || (lifecycle !== 'published' && dirty && !canSave)
                }
                className="hover:border-brand-400 hover:text-brand-700 flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-4 text-[12.5px] font-semibold text-slate-700 transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {lifecycle === 'published'
                  ? 'Unpublish'
                  : dirty
                    ? 'Save and publish'
                    : 'Publish'}
              </button>
            )}
            {pageId !== null && (
              <button
                type="button"
                onClick={handleArchive}
                disabled={saving}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-[12.5px] font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={13} />
                Archive
              </button>
            )}
          </>
        }
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[960px] px-4 pt-10 pb-32 sm:px-8"
      >
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-800"
          >
            {error.code === 'conflict' ? (
              <>
                <p className="font-semibold">
                  Someone else changed this page since you started editing.
                </p>
                <p className="mt-1">
                  Your version is kept in this browser. Reload to see theirs,
                  and choose “Restore draft” there to bring yours back.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-2 font-semibold underline underline-offset-2"
                >
                  Reload latest version
                </button>
              </>
            ) : (
              error.message
            )}
          </div>
        )}
        {recovery && (
          <section
            className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            aria-label="Unsaved draft recovery"
          >
            <p className="font-semibold">Unsaved browser draft found</p>
            <p className="mt-1 text-[12.5px]">
              You changed this page on {formatMoment(recovery.savedAt)} and did
              not save it.
              {recovery.baseVersion !== version &&
                ' The page has been saved again since then, so read it through before you save.'}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={restoreRecovery}
                className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Restore draft
              </button>
              <button
                type="button"
                onClick={discardRecovery}
                className="rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-semibold"
              >
                Discard
              </button>
            </div>
          </section>
        )}
        {notSaved.length > 0 && (
          <section
            role="alert"
            className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-[12.5px] text-amber-950"
          >
            <p className="text-sm font-semibold">
              The page was saved without {notSaved.length}{' '}
              {notSaved.length === 1 ? 'block that is' : 'blocks that are'} not
              finished
            </p>
            <ul className="mt-1 list-disc pl-5">
              {notSaved.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="mt-1">Finish or remove them, then save again.</p>
          </section>
        )}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <input
            aria-label="Page title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            placeholder="Page title"
            className="w-full border-none text-[22px] font-semibold tracking-tight text-slate-950 outline-none placeholder:text-slate-300"
          />
          <div className="flex items-center gap-2 text-[12.5px] text-slate-500">
            <span>/</span>
            <input
              aria-label="Page URL slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              onBlur={() => setSlug((current) => slugify(current || title))}
              className="flex-1 rounded border-none bg-slate-50 px-2 py-1 font-mono outline-none focus:bg-slate-100"
            />
          </div>
          <TagPicker
            tags={writableTags}
            selected={tagIds}
            onChange={setTagIds}
            className="border-t border-slate-100 pt-3"
          />
          {pageId === null && !canSave && (
            <p className="text-[12px] text-slate-500">
              Enter a page title and select at least one tag to create the
              draft.
            </p>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          {pageId !== null && (
            <button
              type="button"
              onClick={handleDuplicate}
              disabled={saving}
              className="hover:border-brand-400 hover:text-brand-700 flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[12px] font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy size={12} strokeWidth={2.4} />
              Duplicate
            </button>
          )}
          {pageId !== null && (
            <button
              type="button"
              onClick={handleExport}
              disabled={mpxBusy}
              className="hover:border-brand-400 hover:text-brand-700 flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[12px] font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mpxBusy ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Download size={12} strokeWidth={2.4} />
              )}
              Export MPX
            </button>
          )}
          {pageId === null && (
            <label className="focus-within:outline-brand-600 hover:border-brand-400 hover:text-brand-700 relative flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 text-[12px] font-semibold text-slate-600 focus-within:outline-2 focus-within:outline-offset-2">
              {mpxBusy ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Upload size={12} strokeWidth={2.4} />
              )}
              Import MPX
              <input
                type="file"
                accept=".mpx"
                className="sr-only"
                disabled={mpxBusy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {mpxError && (
            <p role="alert" className="text-[12px] text-red-600">
              {mpxError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {blocks.map((block, index) => (
            <BlockEditor
              key={`${editorKey}-${block.id}`}
              block={block}
              pageId={pageId}
              pendingImportFile={pendingImportFiles.get(block.id)}
              onChange={updateBlock}
              onRemove={() => removeBlock(index)}
              onMove={(direction) => moveBlock(index, direction)}
              canMoveUp={index > 0}
              canMoveDown={index < blocks.length - 1}
            />
          ))}
        </div>

        <div role="status">
          {removed && (
            <p className="mt-3 flex items-center gap-3 rounded-lg bg-slate-800 px-4 py-2.5 text-[13px] text-white">
              {BLOCK_LABEL[removed.block.type]} removed.
              <button
                type="button"
                onClick={undoRemove}
                className="font-semibold underline underline-offset-2"
              >
                Undo
              </button>
            </p>
          )}
        </div>

        <div ref={addMenuRef} className="relative mt-4">
          <button
            type="button"
            onClick={() => setAddMenuOpen((v) => !v)}
            aria-expanded={addMenuOpen}
            className="hover:border-brand-400 hover:text-brand-700 flex h-10 items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 text-[12.5px] font-semibold text-slate-500"
          >
            <Plus size={14} strokeWidth={2.4} />
            Add block
            <ChevronDown size={13} strokeWidth={2.4} />
          </button>
          {addMenuOpen && (
            <div className="absolute top-11 left-0 z-10 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              {BLOCK_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setBlocks((prev) => [...prev, newBlock(type)]);
                    setAddMenuOpen(false);
                  }}
                  className="block w-full px-3.5 py-2.5 text-left text-[13px] text-slate-700 hover:bg-slate-50"
                >
                  {BLOCK_LABEL[type]}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
