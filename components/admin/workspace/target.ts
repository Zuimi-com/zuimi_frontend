// Next's initial hash scroll can run before an asynchronous record exists.
export function revealRecord(element: HTMLElement | null) {
  if (!element || location.hash !== "#" + encodeURIComponent(element.id)) return;
  if (element instanceof HTMLDetailsElement) element.open = true;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: "center" });
}
