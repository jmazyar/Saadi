// swipe.js — turning pages with a finger or the arrow keys.
//
// A page marks its links to the previous and next page with data-turn="prev" and data-turn="next".
// Where text runs left to right, moving the finger left goes on, as in a book; from right to left, the other way.

const FAR = 60, FAST = 700, EDGE = 24; // pixels, milliseconds, and the edge that phones use for "back"

/** Follows the link that lies in this direction ("left" or "right": where the finger goes). */
function turn(root, finger) {
  const link = root.querySelector("[data-turn]");
  if (!link) return false;
  const rightToLeft = getComputedStyle(link.parentElement).direction === "rtl";
  const target = root.querySelector(`[data-turn="${(finger === "left") !== rightToLeft ? "next" : "prev"}"]`);
  target?.click();
  return Boolean(target);
}

/** Whether something between the finger and the page can itself be moved sideways, such as the row of themes. */
function movesSideways(element, root) {
  for (let e = element; e && e !== root; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
  return false;
}

export function turnPagesIn(root) {
  let start;
  root.addEventListener("touchstart", (event) => {
    const [touch] = event.touches;
    const fine = event.touches.length === 1 && touch.clientX > EDGE && touch.clientX < innerWidth - EDGE
      && (visualViewport?.scale ?? 1) < 1.05 && !event.target.closest("input, select, textarea") && !movesSideways(event.target, root);
    start = fine ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp } : null;
  }, { passive: true });
  root.addEventListener("touchend", (event) => {
    if (!start || event.touches.length) return;
    const [touch] = event.changedTouches;
    const [x, y] = [touch.clientX - start.x, touch.clientY - start.y];
    const quick = event.timeStamp - start.time < FAST;
    start = null;
    if (quick && Math.abs(x) > FAR && Math.abs(x) > 2 * Math.abs(y) && getSelection().isCollapsed) turn(root, x < 0 ? "left" : "right");
  }, { passive: true });
  addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !/^Arrow(Left|Right)$/.test(event.key)) return;
    if (event.target.closest?.("input, select, textarea, dialog") || movesSideways(event.target, root)) return;
    if (turn(root, event.key === "ArrowRight" ? "left" : "right")) event.preventDefault();
  });
}
