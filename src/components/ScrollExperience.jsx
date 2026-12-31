import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import World from './world/World';
import { sceneReady } from '../utils/preloadScenes';
import { spelled } from '../utils/boot';
import { prefersReducedMotion } from '../utils/device';
import { setWind } from '../utils/sound';
import { onStep } from '../utils/steps';
import ErrorBoundary from './ErrorBoundary';
import HeroRole from './HeroRole';
import {
  opacities,
  visibility,
  band,
  inTunnel,
  activeSection,
  SECTIONS,
} from '../utils/sceneTransition';

// what lies over the workstation and the brain; the World loads their 3D parts
// itself
const PCSection = lazy(() => import('./PCSection'));
const BrainSection = lazy(() => import('./brain/BrainSection'));

/*
  The whole site is one full-screen 3D world (world/World) with one camera that
  flies from the name to the workstation to the brain. On top of it are three
  fixed layers of HTML, one per section, for everything that is read, typed into
  or clicked, and an invisible 300vh scroll proxy with CSS snap.

  After the brain comes the hero again, so the page never ends: the proxy has a
  fourth stop that looks exactly like the first, and once the scroll has come to
  rest there it is moved back to the top (and the other way round).

  Scroll progress (0..3, where 3 is 0 again) drives everything, but nothing here re-renders on it.
  The previous version called setState on every scroll frame, re-rendering the
  whole layer tree ~200 times per pass; layer styling is now written straight to
  the DOM from a rAF loop, and React state is reserved for mount decisions,
  which change a handful of times per session.

  That loop also damps: it eases a displayed progress toward the raw scroll
  position rather than tracking it exactly. Wheel and trackpad deliver chunky
  deltas and the browser's snap animation can hitch, and damping decouples the
  crossfade from both — which is most of what makes the transition feel smooth.
*/

// roughly how long the displayed progress takes to catch up, in seconds. It is
// a critically damped spring, so it eases out of rest as well as into it: the
// camera has weight, and a flick of the wheel becomes one long glide.
const GLIDE = 0.85;
// from the desk into his head is a journey, not a cut: no faster than this many
// scenes a second, however hard the wheel was turned: at leisure up to his ear,
// quicker down the tunnel, and a little quicker on the way out
const INTO = 0.11;
const DOWN = 0.25;
const OUT_OF = 0.24;
const calm = prefersReducedMotion();

/* the most the camera may do at `p`, on its way to something `gap` further */
const limit = (p, gap) => {
  if (calm) return Infinity;
  if (gap < 0) return p > 1 && p <= 2 ? OUT_OF : Infinity;
  if (p >= 1) return p < 2 ? INTO + (DOWN - INTO) * band(p, 1.46, 1.62) : Infinity;
  // straight through the room: slow down in time
  return gap > 1.01 - p ? INTO + 2.5 * (1 - band(p, 0.55, 1)) : Infinity;
};
// below this the follower has effectively arrived; park the loop so the page
// can go fully idle instead of burning a rAF forever
const SETTLED = 5e-4;

// no wheel or scroll event for this long means the gesture is over
const QUIET = 160;

// how near the camera has to be, in scenes, before it takes another step
const NEAR = 0.15;
const locked = () => document.body.classList.contains('no-scroll');

const wrap = p => ((p % SECTIONS) + SECTIONS) % SECTIONS;


const ScrollExperience = () => {
  const progress = useRef(0); // damped, continuous — read by the scenes
  // the brain waits until the workstation is up, or, if that takes long, until
  // the name has been spelled; from then on it stays
  const [brain, setBrain] = useState(false);
  // the monitor: open or not, and where its panel is in the window
  const [showUI, setShowUI] = useState(false);
  const [screenRect, setScreenRect] = useState(null);
  const monitor = useMemo(() => ({ showUI, setShowUI, setScreenRect }), [showUI]);

  const heroRef = useRef(null);
  const pcRef = useRef(null);
  const brainRef = useRef(null);
  const logoRef = useRef(null);
  const hintRef = useRef(null);

  const [active, setActive] = useState(0);

  useEffect(() => {
    let then = 0;
    const id = setInterval(() => {
      if (!sceneReady.current && !spelled() && progress.current < 1) return;
      clearInterval(id);
      then = setTimeout(() => setBrain(true), 900); // not into the first scroll
    }, 200);
    return () => {
      clearInterval(id);
      clearTimeout(then);
    };
  }, []);

  useEffect(() => {
    const layers = {
      hero: heroRef.current,
      pc: pcRef.current,
      brain: brainRef.current,
    };

    let raf = 0;
    let last = performance.now();
    let target = 0;
    let shown = 0; // unwrapped: keeps counting up or down through the loop
    let speed = 0;
    let laps = 0;
    let steppedAt = -1e9;
    let quietTimer = 0;
    let running = false;
    // last values pushed to React, so we only setState on an actual change
    let lastActive = activeSection(progress.current);

    const readTarget = () => {
      const vh = window.innerHeight || 1;
      target = laps * SECTIONS + Math.min(SECTIONS, window.scrollY / vh);
    };

    const paint = p => {
      const o = opacities(p);
      const vis = visibility(p);

      for (const key of ['hero', 'pc', 'brain']) {
        const el = layers[key];
        if (!el) continue;
        // no transform: the brain's canvas measures itself, and its size with it
        el.style.opacity = o[key];
        // not display:none, for the same reason
        el.style.visibility = vis[key] ? 'visible' : 'hidden';
      }

      if (logoRef.current) {
        const on = p > 0.6 && p < 2.4;
        logoRef.current.style.opacity = on ? 1 : 0;
        logoRef.current.style.pointerEvents = on ? 'auto' : 'none';
      }
      if (hintRef.current) hintRef.current.style.opacity = p < 0.05 || p > 2.95 ? 1 : 0;
    };

    const tick = now => {
      // a frame can carry a time from just before start() was called
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;

      // critically damped spring, solved exactly so it can't blow up on a
      // long frame
      const w = 2 / GLIDE;
      const gap = shown - target;
      const pull = (speed + w * gap) * dt;
      const decay = Math.exp(-w * dt);
      const next = target + (gap + pull) * decay;
      speed = (speed - w * pull) * decay;
      const most = limit(wrap(shown), target - shown);
      if (Math.abs(next - shown) > most * dt) {
        speed = Math.sign(next - shown) * most;
        shown += speed * dt;
      } else shown = next;

      const arrived =
        Math.abs(target - shown) < SETTLED && Math.abs(speed) < 0.01;
      if (arrived) {
        shown = target;
        speed = 0;
      }
      const p = wrap(shown);
      setWind(speed * (1 + 3 * inTunnel(p)));
      progress.current = p;
      paint(p);

      const act = activeSection(p);
      if (act !== lastActive) {
        lastActive = act;
        setActive(act);
      }

      if (arrived) {
        running = false; // park until the next scroll
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    // both ends of the page show the hero, so swapping one for the other is
    // invisible, once the page has come to rest there.
    const jump = (top, lap) => {
      laps += lap;
      window.scrollTo({ top, behavior: 'instant' });
      readTarget();
    };
    const end = () => SECTIONS * (window.innerHeight || 1);
    const afterQuiet = () => {
      if (window.scrollY >= end() - 2) jump(0, 1);
    };
    const onScroll = () => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(afterQuiet, QUIET);
      readTarget();
      start();
    };

    const step = way => {
      const now = performance.now();
      if (now - steppedAt < 600 || Math.abs(shown - target) > NEAR) return;
      steppedAt = now;
      const vh = window.innerHeight || 1;
      let at = Math.round(window.scrollY / vh);
      if (way > 0 && at === SECTIONS) {
        jump(0, 1);
        at = 0;
      } else if (way < 0 && at === 0) {
        jump(end(), -1);
        at = SECTIONS;
      }
      window.scrollTo({ top: (at + way) * vh, behavior: 'smooth' });
    };

    readTarget();
    shown = target; // no opening slide if reloaded mid-page
    progress.current = wrap(shown);
    paint(progress.current);
    start();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const stop = onStep({ blocked: locked, step });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(quietTimer);
      stop();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  /*
    Static per-layer style. opacity/visibility are owned by the rAF loop from here
    on; the values seeded here are just the resting state at p=0, so the first
    paint matches before the loop's first frame lands.
    will-change is opacity ONLY — promoting the layer for transform would invite
    exactly the transform these layers must not have.
  */
  const layerStyle = useMemo(() => {
    const o = opacities(0);
    const v = visibility(0);
    return (key, z) => ({
      zIndex: z,
      willChange: 'opacity',
      opacity: o[key],
      visibility: v[key] ? 'visible' : 'hidden',
    });
  }, []);

  return (
    <>
      <div
        className="fixed inset-0"
        style={{ zIndex: 1, pointerEvents: active === 1 ? 'auto' : 'none' }}
        onPointerLeave={() => (document.body.style.cursor = 'auto')}
      >
        <World progress={progress} monitor={monitor} brain={brain} />
      </div>

      {/* the HTML over it */}
      <div
        ref={heroRef}
        className="fixed inset-0"
        style={{ ...layerStyle('hero', 2), pointerEvents: 'none' }}
      >
        {/* the name itself is the swarm, not DOM text. This line sits low
            enough to clear every shape it takes. */}
        <h1 className="sr-only">Muhannad Alobaidi</h1>
        <HeroRole />
      </div>

      <div
        ref={pcRef}
        className="fixed inset-0"
        style={{ ...layerStyle('pc', 2), pointerEvents: 'none' }}
      >
        <ErrorBoundary>
          <Suspense fallback={null}>
            <PCSection showUi={showUI} setShowUi={setShowUI} screenRect={screenRect} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <div
        ref={brainRef}
        className="fixed inset-0"
        style={{
          ...layerStyle('brain', 3),
          pointerEvents: active === 2 ? 'auto' : 'none',
        }}
      >
        {brain && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <BrainSection progress={progress} />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>

      {/* corner monogram, the way back home */}
      <div
        ref={logoRef}
        className="site-chrome fixed top-2 left-2 md:top-3 md:left-4 transition-opacity duration-700"
        style={{ zIndex: 5, opacity: 0, pointerEvents: 'none' }}
      >
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="back to top"
          aria-label="Muhannad Alobaidi — back to top"
          className="h-11 px-3 font-extrabold text-[20px] md:text-[23px] text-neon/85 hover:text-neon transition-colors cursor-pointer"
        >
          &lt;MA/&gt;
        </button>
      </div>

      {/* invisible scroll proxy: 3 snap stops, then the first one again */}
      <div className="relative" style={{ zIndex: 0 }}>
        <section id="hero" className="snap-section" />
        <section id="model" className="snap-section" />
        <section id="brain" className="snap-section" />
        <section aria-hidden="true" className="snap-section" />
      </div>

      {/* scroll hint, fades once you move */}
      <div
        ref={hintRef}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 pointer-events-none transition-opacity duration-500"
        style={{ opacity: 1, zIndex: 4 }}
      >
        {/* a bot on its way down */}
        <span className="boot-in block w-px h-9 bg-gradient-to-b from-transparent to-neon/40">
          <span className="scroll-bot" />
        </span>
      </div>
    </>
  );
};

export default ScrollExperience;
