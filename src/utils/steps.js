/*
  However hard you scroll, you go one step on. The wheel, a finger and the keys
  never move anything themselves: a gesture asks for one step, once.
    blocked()    whether this isn't the time or place
    step(way)    1 on, -1 back
    sideways     the left and right keys count too
*/
const QUIET = 160; // ms without a wheel event: that gesture is over
const SWIPE = 36; // px a finger has to travel

const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
const SIDE = { ArrowRight: 1, ArrowLeft: -1 };

/* something that scrolls by itself, or is typed into, keeps its own input */
const keeps = el => {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.matches?.('input, textarea, select, [contenteditable="true"]')) return true;
    if (
      el.scrollHeight > el.clientHeight + 1 &&
      /auto|scroll/.test(getComputedStyle(el).overflowY)
    )
      return true;
  }
  return false;
};

export function onStep({ blocked, step, sideways = false }) {
  // One push of a wheel or trackpad is a long run of events, the last second
  // or so of it only momentum. A new push starts after a silence, or where
  // the deltas, which only ever die down, suddenly grow.
  let wheelAt = -1e9;
  let level = 0;
  let used = false;
  let pushed = 0;
  const onWheel = e => {
    if (e.ctrlKey || blocked() || keeps(e.target)) return;
    e.preventDefault();
    const now = performance.now();
    const delta = e.deltaY * (e.deltaMode ? 16 : 1);
    const size = Math.abs(delta);
    if (now - wheelAt > QUIET || delta * pushed < 0 || (size > 30 && size > level * 2.5)) {
      used = false;
      pushed = 0;
    }
    wheelAt = now;
    level += (size - level) * 0.3;
    pushed += delta;
    if (used || Math.abs(pushed) < 4 || size < Math.abs(e.deltaX)) return;
    used = true;
    step(Math.sign(pushed));
  };

  let finger = null;
  const onTouchStart = e => {
    const t = e.touches[0];
    finger =
      e.touches.length > 1 || blocked() || keeps(e.target)
        ? null
        : { x: t.clientX, y: t.clientY };
  };
  const onTouchMove = e => {
    // the robot, while it is being dragged, has already claimed it
    if (!finger || e.defaultPrevented || blocked()) return;
    const dx = finger.x - e.touches[0].clientX;
    const dy = finger.y - e.touches[0].clientY;
    if (Math.abs(dy) <= Math.abs(dx)) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dy) < SWIPE || finger.done) return;
    finger.done = true;
    step(Math.sign(dy));
  };

  const onKey = e => {
    const way = KEYS[e.key] || (sideways && SIDE[e.key]);
    if (!way || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (blocked() || keeps(e.target)) return;
    if (e.key === ' ' && e.target.closest?.('button, a')) return;
    e.preventDefault();
    if (!e.repeat) step(e.key === ' ' && e.shiftKey ? -1 : way);
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('keydown', onKey);
  return () => {
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKey);
  };
}
