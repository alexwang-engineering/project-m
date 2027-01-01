export const CHOICE_IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

/** The first id no choice is using. Counting choices instead would hand out an id twice after one is removed, and the answer key would then match both. */
export function nextChoiceId(
  choices: readonly { readonly id: string }[],
): string | undefined {
  return CHOICE_IDS.find((id) => !choices.some((choice) => choice.id === id));
}
