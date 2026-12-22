// One spring for everything that has weight. Damping 1 settles without overshoot; below 1 it bounces.
// It always starts from the value on screen and keeps its speed, so it can be redirected at any moment.
export const calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)') ?? {matches: true};
export function spring(update, {value = 0, damping = 1, response = .35} = {}) {
  let x = value, v = 0, target = value, raf = 0, last = 0, done;
  const tick = now => {
    let left = Math.min(.05, (now - last) / 1000); last = now;
    const w = 2 * Math.PI / response;
    while (left > 0) { const dt = Math.min(left, 1 / 240); v += (w * w * (target - x) - 2 * damping * w * v) * dt; x += v * dt; left -= dt; }
    if (Math.abs(target - x) < .0015 && Math.abs(v) < .01) { x = target; v = 0; raf = 0; update(x); done?.(); return; }
    update(x); raf = requestAnimationFrame(tick);
  };
  return {
    get value() { return x; },
    to(next, {velocity, then} = {}) {
      target = next; done = then; if (velocity !== undefined) v = velocity;
      if (calm.matches) { cancelAnimationFrame(raf); raf = 0; x = next; v = 0; update(x); then?.(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    set(next) { cancelAnimationFrame(raf); raf = 0; x = target = next; v = 0; update(x); },
  };
}
