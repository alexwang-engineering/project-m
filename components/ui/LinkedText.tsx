/** Plain text with its web addresses made clickable. Never renders HTML from the text. */
export function LinkedText({ text }: { readonly text: string }) {
  // The closing punctuation of a sentence is not part of the address.
  return text
    .split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]'])/g)
    .map((part, index) =>
      index % 2 === 1 ? (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-600 break-all underline underline-offset-2"
        >
          {part}
        </a>
      ) : (
        part
      ),
    );
}
