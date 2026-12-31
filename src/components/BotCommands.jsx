/* eslint-disable react/prop-types */
/*
  What you can tell the robot to do, under the nav while you are at the
  workstation. Everything here is something it can already do by itself
  (nano/life.js), except for bringing the CV, which it only does when asked.
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { nano } from './nano/nano';
import { CV, askCv, deliverCv, useCv } from '../utils/cv';
import { prefersReducedMotion } from '../utils/device';
import { festive } from '../utils/season';
import { sounds } from '../utils/sound';
import { setStage, useStage } from '../utils/stage';

const Icon = ({ children, size = 22 }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    className="shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.45"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/* its head, as it is in the room */
const HEAD = (
  <>
    <rect x="4.2" y="7.4" width="15.600" height="11.6" rx="4.4" />
    <path d="M2.4 11.800v2.800M21.6 11.800v2.800M12 7.400V5.200" />
    <circle cx="12" cy="4" r="1.2" />
    <path d="M9.2 12v2.200M14.8 12v2.200" strokeWidth="2" />
  </>
);
const PLANE = <path d="M20.5 4 3.5 10.800l6.2 2.500L20.5 4l-6.300 16-4.500-6.700M9.7 13.300v5.200l2.400-2.700" />;

const COMMANDS = [
  ['help', 'Help him out', <path key="i" d="M12 3.500a5.500 5.500 0 0 1 5.500 5.500v6a5.500 5.500 0 0 1-11 0V9A5.500 5.500 0 0 1 12 3.500zM12 7v3" />],
  ['watch', 'Check his code', <path key="i" d="m8 7.500-4.500 4.500L8 16.500M16 7.500l4.500 4.500-4.500 4.500M13.500 5.500l-3 13" />],
  ['text', 'Borrow his phone', <path key="i" d="M8.500 3.500h7A1.500 1.500 0 0 1 17 5v14a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19V5a1.500 1.500 0 0 1 1.500-1.500zM11 17.500h2" />],
  ['nap', 'Take a nap', <path key="i" d="M19.500 14.300A8 8 0 1 1 9.700 4.500a6.300 6.300 0 0 0 9.800 9.800z" />],
  ['dance', 'Dance', <path key="i" d="M9 17.500V6l10-2v11.500M9 17.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z" />],
  ['lap', 'Fly a lap', <path key="i" d="M12 9c5 0 9 1.600 9 3.500S17 16 12 16s-9-1.600-9-3.500c0-1.200 1.600-2.300 4-2.900M12 13V4M9.500 6.500 12 4l2.500 2.500" />],
];
const GLOBE = (
  <path d="M12 3.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM5.500 10h13M12 3.500c-3.600 3.800-3.600 9.200 0 13 3.600-3.800 3.600-9.200 0-13zM12 16.500v4M8.500 20.500h7" />
);

/* for a week (utils/season.js) */
const TREE = <path d="M12 3 7.500 8.800h2.200L6 13.600h2.600L4.500 18.500h15l-4.100-4.900H18l-3.700-4.800h2.200L12 3zM12 18.500V21" />;
const FESTIVE = [
  ['tree', 'Decorate the tree', TREE],
  ['gift', 'Open his present', <path key="i" d="M4.500 11h15v8.500h-15zM3.500 7.500h17V11h-17zM12 7.500v12M12 7.500C9.500 7.500 7.500 6.500 7.500 5s2.500-2 4.500 2.500C14 3 16.500 3.500 16.500 5s-2 2.500-4.500 2.500z" />],
  ['own', 'Open its own present', <path key="i" d="M12 3.500a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM8 16l-1.500 4.500h11L16 16M12 6.500 9.500 11.500h5L12 6.500zM12 11.500v1.500" />],
  ['pup', 'Open the box that barks', <path key="i" d="M7.500 8.500 4.500 6v6.500l2 1.500M16.500 8.500l3-2.500v6.500l-2 1.500M7.500 8.500h9v7a4.500 4.500 0 0 1-9 0zM10 11.500v.6M14 11.500v.6M11.200 15h1.600" />],
  ['remote', 'Do not press', <path key="i" d="M8.500 6.500h7A1.500 1.500 0 0 1 17 8v11a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19V8a1.500 1.500 0 0 1 1.500-1.500zM14.500 6.500V3M12 9.500a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM10 17.500h4" />],
  ['snowball', 'Throw a snowball', <path key="i" d="M15 6.500a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM2.500 9.500h4M4 12.500h3M2.500 15.500h4" />],
  ['snow', 'Make it snow', <path key="i" d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.800 4.500 12 6.500l2.200-2M9.800 19.500l2.200-2 2.200 2" />],
  ['sing', 'Sing a carol', <path key="i" d="M12 4a5 5 0 0 1 5 5c0 4.500 2 6 2 7.500H5C5 15 7 13.500 7 9a5 5 0 0 1 5-5zM12 4V2.500M10 19a2.100 2.100 0 0 0 4 0" />],
  ['fireworks', 'Fireworks', <path key="i" d="M12 9V3.500M12 20.500V15M9 12H3.500M20.500 12H15M9.900 9.900 6 6M18 18l-3.900-3.900M14.100 9.900 18 6M6 18l3.900-3.900" />],
];

const soft = { duration: 0.28, ease: [0.22, 0.7, 0.2, 1] };

/* where the CV has got to, and the way out for whoever is in a hurry */
const Delivery = () => {
  const cv = useCv();
  return createPortal(
    <div className="fixed z-50 inset-x-0 bottom-6 flex justify-center pointer-events-none" role="status">
      <AnimatePresence mode="wait">
        {cv !== 'idle' && (
          <motion.div
            key={cv}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={soft}
            className="bot-delivery"
          >
            <span>{cv === 'coming' ? 'The robot is bringing the CV' : 'CV downloaded'}</span>
            {cv === 'coming' ? (
              <button type="button" onClick={deliverCv}>
                Download now
              </button>
            ) : (
              <a href={CV} target="_blank" rel="noreferrer">
                Open it
              </a>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};

/* a button that widens into a row of icons; `children` gets what shows a label */
const Dock = ({ id, label, hint: tip, icon, busy, open, setOpen, children }) => {
  const [hint, setHint] = useState(null);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) {
      setHint(null);
      return;
    }
    const onDown = e => !box.current?.contains(e.target) && setOpen(false);
    const onKey = e => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  // a finger has nothing to hover with
  const point = (e, text) => {
    const el = e.currentTarget;
    setHint({ label: text, x: el.offsetLeft + el.offsetWidth / 2 });
  };
  const hinting = text => ({
    onPointerEnter: e => e.pointerType === 'mouse' && point(e, text),
    onFocus: e => e.currentTarget.matches(':focus-visible') && point(e, text),
    onBlur: () => setHint(null),
  });

  return (
    <div ref={box} className={`bot-dock ${open ? 'is-open' : ''}`} onPointerLeave={() => setHint(null)}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            role="group"
            aria-label={label}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 'auto', opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 0.7, 0.2, 1] }}
            className="bot-tray"
          >
            {children(hinting)}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        ref={button}
        type="button"
        onClick={() => {
          setHint(null);
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        className={`bot-button ${busy ? 'is-busy' : ''}`}
        {...(open ? {} : hinting(tip))}
      >
        <Icon size={21}>{icon}</Icon>
      </button>
      {/* one label that slides along to whatever is pointed at */}
      <span className="bot-hint" data-on={!!hint} style={{ left: hint?.x }} aria-hidden="true">
        {hint?.label}
      </span>
    </div>
  );
};

const BotCommands = ({ here }) => {
  const [open, setOpen] = useState(null); // robot | season
  const command = useStage('command');
  const globe = useStage('globe');
  const phone = useStage('phone');
  const monitor = useStage('monitor');
  const laptop = useStage('laptop');
  const shown = here && !phone && !monitor && !laptop;

  // nobody is waiting here for it any more
  useEffect(() => {
    if (shown) return;
    setOpen(null);
    deliverCv();
  }, [shown]);
  useEffect(() => {
    if (!here) nano.command?.(null);
  }, [here]);

  // each of the two only ever closes itself
  const [setRobot, setSeason] = useMemo(
    () => ['robot', 'season'].map(id => on => setOpen(was => (on ? id : was === id ? null : was))),
    []
  );

  const tell = what => {
    setOpen(null);
    sounds.tap();
    setStage({ holo: false });
    if (what === 'cv') {
      askCv();
      // no show for whoever doesn't want things to move, or without a robot
      if (prefersReducedMotion() || !nano.command) {
        deliverCv();
        return;
      }
    }
    nano.command?.(what);
  };

  const list = [
    ...COMMANDS,
    globe === 'up' ? ['shove', 'Push the globe', GLOBE] : ['fetch', 'Get the globe', GLOBE],
  ];
  const icons = (of, hinting) =>
    of.map(([key, label, icon]) => (
      <button
        key={key}
        type="button"
        className="bot-do"
        aria-label={label}
        aria-pressed={command === key}
        onClick={() => tell(key)}
        {...hinting(label)}
      >
        <Icon size={18}>{icon}</Icon>
      </button>
    ));
  const seasonal = festive && FESTIVE.some(([key]) => key === command);

  return (
    <>
      <AnimatePresence>
        {shown && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={soft}
            className="absolute right-0 md:right-1 top-full mt-2.5 flex flex-col items-end gap-2"
          >
            <Dock
              id="bot-commands"
              label="Robot commands"
              hint="Tell the robot"
              icon={HEAD}
              busy={command && !seasonal}
              open={open === 'robot'}
              setOpen={setRobot}
            >
              {hinting => (
                <>
                  <button
                    type="button"
                    className="bot-cv"
                    aria-label="Bring me the CV, as a PDF"
                    onClick={() => tell('cv')}
                    {...hinting('Bring me the CV')}
                  >
                    <Icon size={17}>{PLANE}</Icon>
                    CV
                  </button>
                  {icons(list, hinting)}
                </>
              )}
            </Dock>
            {festive && (
              <Dock
                id="bot-season"
                label="Holiday commands"
                hint="Happy holidays"
                icon={TREE}
                busy={seasonal}
                open={open === 'season'}
                setOpen={setSeason}
              >
                {hinting => icons(FESTIVE, hinting)}
              </Dock>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <Delivery />
    </>
  );
};

export default BotCommands;
