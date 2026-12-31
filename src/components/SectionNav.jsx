/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import BotCommands from './BotCommands';
import BrainMark from './brain/BrainMark';
import { setSound, useSound } from '../utils/sound';
import { useStage } from '../utils/stage';

/* Drawn on one 24 x 24 grid and all 18 or so across. The stroke keeps its width
   whatever an icon is scaled by. */
const Icon = ({ children }) => (
  <svg
    viewBox="0 0 24 24"
    className="w-[22px] h-[22px] [&_*]:[vector-effect:non-scaling-stroke] [&_*]:[stroke-width:1.35px]"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const SECTIONS = [
  {
    id: 'hero',
    label: 'Home',
    icon: (
      <>
        <path d="M3.5 11 12 3.800l8.5 7.2" />
        <path d="M5.8 9.300v9.200a1.5 1.5 0 0 0 1.5 1.500h9.400a1.5 1.5 0 0 0 1.5-1.500V9.3" />
        <path d="M9.8 20v-5.200h4.400V20" />
      </>
    ),
  },
  {
    id: 'model',
    label: 'Workstation',
    icon: (
      <>
        <rect x="3.2" y="4.3" width="17.6" height="11.9" rx="1.8" />
        <path d="M12 16.200v3.500M8.3 19.700h7.4" />
      </>
    ),
  },
  {
    id: 'brain',
    label: 'Brain',
    icon: (
      <g transform="translate(-3 -3) scale(1.25)">
        <BrainMark />
      </g>
    ),
  },
];

// the size of a button, which is also how far the marker has to go
const STEP = 44;

/* what a button is for, next to it while the cursor or the focus is on it */
const Tip = ({ children }) => (
  <span className="hidden md:block absolute right-full mr-3 px-2.5 py-1 rounded-md bg-[#04101a]/90 border border-white/10 text-[12px] leading-none text-[#d6e6ee] whitespace-nowrap pointer-events-none opacity-0 translate-x-1 transition duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0">
    {children}
  </span>
);

const BUTTON =
  'group relative grid place-items-center w-11 h-11 rounded-full outline-none focus-visible:ring-1 focus-visible:ring-neon transition-colors duration-300';

const SoundButton = () => {
  const on = useSound();
  return (
    <button
      type="button"
      onClick={() => setSound(!on)}
      aria-pressed={on}
      aria-label="Sound"
      className={`${BUTTON} ${on ? 'text-neon' : 'text-white/50 hover:text-white'}`}
    >
      <Icon>
        <path d="M4 9.700v4.600h3.200l4.6 3.900V5.800L7.2 9.700z" />
        {on ? (
          <path d="M15.2 9.300a3.9 3.9 0 0 1 0 5.400M17.9 6.700a7.6 7.6 0 0 1 0 10.6" />
        ) : (
          <path d="m15.8 9.8 4.4 4.400M20.2 9.800l-4.4 4.4" />
        )}
      </Icon>
      <Tip>{on ? 'Sound on' : 'Sound off'}</Tip>
    </button>
  );
};

// mirrors the scroll proxy in ScrollExperience (0 = hero, 1 = model, 2 = brain,
// 3 = hero again) but tracks it independently with a plain scroll listener rather
// than tapping into that component's rAF-driven progress ref
//
// Inside a node of the brain the scenes fold into a dot, so that its stage has the
// room; a cursor on the dot, or a tap, brings them back
const SectionNav = () => {
  const [active, setActive] = useState(0);
  const inside = useStage('inside');
  const [peek, setPeek] = useState(false);
  if (peek && !inside) setPeek(false);
  const folded = inside && !peek;
  const nav = useRef(null);
  const list = useRef(null);
  const openedAt = useRef(0);
  const unfold = () => {
    if (!folded) return;
    openedAt.current = performance.now();
    setPeek(true);
  };

  useEffect(() => {
    if (!peek) return;
    const away = e => !nav.current?.contains(e.target) && setPeek(false);
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [peek]);

  useEffect(() => {
    const onScroll = () => {
      const vh = window.innerHeight || 1;
      setActive(Math.round(window.scrollY / vh) % SECTIONS.length);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const goTo = index => {
    // the click that was meant for the dot, which has just made way
    if (inside && performance.now() - openedAt.current < 450) return;
    const vh = window.innerHeight || 1;
    // from the last scene, home is one step further on, not all the way back
    const top = index === 0 && active === 2 ? SECTIONS.length : index;
    window.scrollTo({ top: top * vh, behavior: 'smooth' });
  };

  return (
    // on a phone it lies flat beside the logo, clear of everything else
    <div className="boot-in fixed right-3 top-3 md:right-6 md:top-1/2 md:-translate-y-1/2 z-50">
      <nav
        ref={nav}
        aria-label="Sections and sound"
        onPointerLeave={e => e.pointerType === 'mouse' && setPeek(false)}
        onBlur={e => e.relatedTarget && !nav.current.contains(e.relatedTarget) && setPeek(false)}
        className="flex items-center md:flex-col p-1 rounded-full bg-[#04101a]/55 backdrop-blur-md border border-white/10"
      >
        <div
          className="relative h-11 w-(--long) md:w-11 md:h-(--long) transition-[width,height] duration-500 ease-out"
          style={{ '--long': `${(folded ? 1 : SECTIONS.length) * STEP}px` }}
        >
          <div
            ref={list}
            inert={folded}
            className={`absolute left-0 top-0 flex md:flex-col transition-opacity ${folded ? 'opacity-0 duration-200' : 'opacity-100 duration-400 delay-150'}`}
          >
            {/* one marker that glides from button to button */}
            <span
              className="absolute left-1 top-1 w-9 h-9 rounded-full bg-neon/12 border border-neon/35 transition-transform duration-500 ease-out pointer-events-none translate-x-(--at) md:translate-x-0 md:translate-y-(--at)"
              style={{ '--at': `${active * STEP}px` }}
            />
            {SECTIONS.map((section, index) => {
              const isActive = active === index;
              return (
                <button
                  key={section.id}
                  type="button"
                  aria-label={section.label}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => goTo(index)}
                  className={`${BUTTON} ${isActive ? 'text-neon' : 'text-white/50 hover:text-white'}`}
                >
                  <Icon>{section.icon}</Icon>
                  <Tip>{section.label}</Tip>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Show the scenes"
            aria-expanded={!folded}
            inert={!folded}
            onPointerEnter={e => e.pointerType === 'mouse' && unfold()}
            onClick={e => {
              unfold();
              // from the keyboard: on to what has opened
              if (!e.detail) requestAnimationFrame(() => list.current?.querySelector('[aria-current]')?.focus());
            }}
            className={`${BUTTON} absolute! left-0 top-0 text-neon transition-opacity! ${folded ? 'opacity-100 delay-150' : 'opacity-0'}`}
          >
            <span className="w-2 h-2 rounded-full bg-current shadow-[0_0_10px_rgba(75,232,255,0.7)]" />
          </button>
        </div>
        <span className="w-px h-5 mx-1 md:w-5 md:h-px md:mx-0 md:my-1 bg-white/12" />
        <SoundButton />
      </nav>
      <BotCommands here={active === 1} />
    </div>
  );
};

export default SectionNav;
