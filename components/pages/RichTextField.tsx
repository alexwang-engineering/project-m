'use client';

import { useEffect, useRef, useState } from 'react';
import { Bold, Italic, Link as LinkIcon } from 'lucide-react';

import { sanitizeEditorHtml } from '@/lib/html-sanitizer';

const FONT_SIZES = [
  '8',
  '9',
  '10',
  '11',
  '12',
  '14',
  '16',
  '18',
  '24',
  '36',
  '48',
];

interface RichTextFieldProps {
  /** Stable identity for the field - the DOM is only re-synced from `html` when this changes. */
  fieldKey: string;
  html: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  toolbar?: boolean;
}

/** Accepts "example.com" as well as a full address. Null when it is not a web or email address. */
export function linkAddress(typed: string): string | null {
  const text = typed.trim();
  const address = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text)
    ? text
    : /^[^\s/@]+@[^\s/@]+$/.test(text)
      ? `mailto:${text}`
      : `https://${text}`;
  const url = URL.canParse(address) ? new URL(address) : null;
  if (!url || !['http:', 'https:', 'mailto:'].includes(url.protocol))
    return null;
  return url.protocol === 'mailto:' || url.hostname.includes('.')
    ? address
    : null;
}

/**
 * Minimal contentEditable rich-text field. Uncontrolled by design: the DOM
 * is the source of truth while typing (re-setting innerHTML from React
 * state on every keystroke would reset the caret), and `onChange` reports
 * the live innerHTML upward. `document.execCommand` is deprecated but has
 * no replacement with this little code for a three-button toolbar, and
 * every allowed tag it can produce (b/i/a) is in the server sanitizer's
 * allow-list (lib/security.ts).
 */
export function RichTextField({
  fieldKey,
  html,
  onChange,
  placeholder,
  className,
  toolbar = true,
}: RichTextFieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const selection = useRef<Range | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = html;
    // Intentionally re-syncs only when the field identity changes, not on
    // every keystroke's `html` value - see the component doc comment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldKey]);

  function exec(command: string, value?: string) {
    ref.current?.focus();
    document.execCommand(command, false, value);
    // execCommand('bold'/'italic') emits <b>/<i> in most browsers, but the
    // server sanitizer's allow-list (lib/security.ts) only permits
    // <strong>/<em> - normalize immediately so what's saved matches what's
    // shown, instead of silently losing the formatting on save.
    ref.current?.querySelectorAll('b').forEach((el) => {
      const replacement = document.createElement('strong');
      replacement.innerHTML = el.innerHTML;
      el.replaceWith(replacement);
    });
    ref.current?.querySelectorAll('i').forEach((el) => {
      const replacement = document.createElement('em');
      replacement.innerHTML = el.innerHTML;
      el.replaceWith(replacement);
    });
    onChange(ref.current?.innerHTML ?? '');
  }

  function insertLink() {
    const address = linkAddress(linkUrl);
    if (!address) {
      setLinkError('That is not a web or email address.');
      return;
    }
    const activeSelection = document.getSelection();
    if (selection.current && activeSelection) {
      activeSelection.removeAllRanges();
      activeSelection.addRange(selection.current);
    }
    // With no words selected there is nothing to turn into a link.
    if (!activeSelection || activeSelection.isCollapsed) {
      setLinkError('Select the words to link first.');
      return;
    }
    exec('createLink', address);
    setLinkUrl('');
    setLinkError(null);
    setLinkOpen(false);
  }

  function applyFontSize(points: string) {
    const activeSelection = document.getSelection();
    if (selection.current && activeSelection) {
      activeSelection.removeAllRanges();
      activeSelection.addRange(selection.current);
    }
    ref.current?.focus();
    document.execCommand('fontSize', false, '7');
    ref.current?.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement('span');
      span.style.fontSize = `${points}pt`;
      span.innerHTML = font.innerHTML;
      font.replaceWith(span);
    });
    onChange(ref.current?.innerHTML ?? '');
  }

  function paste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const clipboard = event.clipboardData;
    const html = clipboard.getData('text/html');
    if (html) exec('insertHTML', sanitizeEditorHtml(html));
    else exec('insertText', clipboard.getData('text/plain'));
  }

  return (
    <div className="focus-within:border-brand-400 rounded-lg border border-slate-200 bg-white">
      {toolbar && (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-2 py-1">
          <select
            aria-label="Font size"
            defaultValue="11"
            onMouseDown={() => {
              const current = document.getSelection();
              selection.current = current?.rangeCount
                ? current.getRangeAt(0)
                : null;
            }}
            onChange={(event) => applyFontSize(event.target.value)}
            className="h-7 rounded border border-slate-200 bg-white px-1 text-xs text-slate-600 outline-none"
          >
            {FONT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} pt
              </option>
            ))}
          </select>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('bold')}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Bold"
          >
            <Bold size={14} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('italic')}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Italic"
          >
            <Italic size={14} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              const current = document.getSelection();
              selection.current = current?.rangeCount
                ? current.getRangeAt(0)
                : null;
            }}
            onClick={() => setLinkOpen((open) => !open)}
            aria-expanded={linkOpen}
            className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Insert link"
          >
            <LinkIcon size={14} strokeWidth={2.4} />
          </button>
          {linkOpen && (
            <form
              className="ml-1 flex flex-1 gap-1"
              onSubmit={(event) => {
                event.preventDefault();
                insertLink();
              }}
            >
              <input
                aria-label="Link URL"
                type="text"
                inputMode="url"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://…"
                className="min-w-0 flex-1 rounded border border-slate-200 px-2 text-xs outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="text-brand-700 px-2 text-xs font-semibold"
              >
                Add
              </button>
            </form>
          )}
        </div>
      )}
      {linkOpen && linkError && (
        <p role="alert" className="px-3 pt-2 text-xs text-red-600">
          {linkError}
        </p>
      )}
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        contentEditable
        suppressContentEditableWarning
        onPaste={paste}
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        data-placeholder={placeholder}
        className={
          className ??
          'min-h-[44px] px-3 py-2 text-[14px] leading-relaxed text-slate-800 outline-none empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)]'
        }
      />
    </div>
  );
}
