/**
 * The element with this id on the page in view. Next.js keeps the pages visited before in the document,
 * hidden, so the first one with an id may be on another page.
 */
export function visibleById(id: string): Element | undefined {
  return [...document.querySelectorAll(`[id="${id}"]`)].find((element) => element.checkVisibility());
}
