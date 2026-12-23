/**
 * The control with the keyboard's focus, when it is one of the page's own words: the key it shares
 * with its twin on the glass, and its name. Read again each time it is needed, because Vue uses the
 * same element again for the next page, and focus stays on it.
 */
export function focusedControl(): { key?: string; name: string } | null {
  const control = document.activeElement;
  if (!(control instanceof HTMLElement) || !control.closest('.words')) return null;
  if (!control.matches('a, input, button:not([type="submit"])')) return null;
  return { key: control.dataset.key, name: control.ariaLabel ?? firstWords(control) };
}

/** What a link says before its smaller print. Vue puts empty texts and comments around a slot. */
function firstWords(control: HTMLElement) {
  const texts = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const words = texts.currentNode.textContent?.trim();
    if (words) return words;
  }
  return '';
}
