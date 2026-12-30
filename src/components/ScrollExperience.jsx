import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import World from './world/World';
import { sceneReady } from '../utils/preloadScenes';
import { setWind } from '../utils/sound';
import ErrorBoundary from './ErrorBoundary';
import {
  opacities,
  visibility,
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
// below this the follower has effectively arrived; park the loop so the page
// can go fully idle instead of burning a rAF forever
const SETTLED = 5e-4;

// no wheel or scroll event for this long means the gesture is over
const QUIET = 160;

const wrap = p => ((p % SECTIONS) + SECTIONS) % SECTIONS;


const ScrollExperience = () => {
  const progress = useRef(0); // damped, continuous — read by the scenes
  // the brain waits until the workstation is up; from then on it stays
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
      if (!sceneReady.current && progress.current < 1) return;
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
    let lastInput = 0;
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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // critically damped spring, solved exactly so it can't blow up on a
      // long frame
      const w = 2 / GLIDE;
      const gap = shown - target;
      const pull = (speed + w * gap) * dt;
      const decay = Math.exp(-w * dt);
      shown = target + (gap + pull) * decay;
      speed = (speed - w * pull) * decay;

      const arrived =
        Math.abs(target - shown) < SETTLED && Math.abs(speed) < 0.01;
      if (arrived) {
        shown = target;
        speed = 0;
      }
      setWind(speed);

      const p = wrap(shown);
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
    // invisible. Only once the gesture is over: momentum left in the trackpad
    // would otherwise carry straight on into the next scene.
    const jump = (top, lap) => {
      laps += lap;
      window.scrollTo({ top, behavior: 'instant' });
      readTarget();
    };
    const end = () => SECTIONS * (window.innerHeight || 1);
    const afterQuiet = () => {
      if (window.scrollY >= end() - 2) jump(0, 1);
    };
    const touched = () => {
      lastInput = performance.now();
      clearTimeout(quietTimer);
      quietTimer = setTimeout(afterQuiet, QUIET);
    };

    const onScroll = () => {
      touched();
      readTarget();
      start();
    };
    const onWheel = e => {
      const fresh = performance.now() - lastInput > QUIET;
      if (
        e.deltaY < 0 &&
        fresh &&
        window.scrollY <= 1 &&
        !document.body.classList.contains('no-scroll')
      ) {
        jump(end(), -1);
        window.scrollTo({
          top: (SECTIONS - 1) * window.innerHeight,
          behavior: 'smooth',
        });
      }
      touched();
    };

    readTarget();
    shown = target; // no opening slide if reloaded mid-page
    progress.current = wrap(shown);
    paint(progress.current);
    start();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(quietTimer);
      window.removeEventListener('wheel', onWheel);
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
        <div
          className="absolute left-1/2 top-[78%] -translate-x-1/2 text-center font-mono text-[11px] md:text-sm tracking-[3px] md:tracking-[5px] text-neon/70 pointer-events-none"
          style={{ zIndex: 1 }}
        >
          FULLSTACK / MOBILE DEVELOPER
        </div>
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
        className="fixed bottom-6 left-1/2 -translate-x-1/2 font-mono text-[10px] tracking-[4px] text-neon/60 pointer-events-none transition-opacity duration-500"
        style={{ opacity: 1, zIndex: 4 }}
      >
        SCROLL ▾
      </div>
    </>
  );
};

export default ScrollExperience;
