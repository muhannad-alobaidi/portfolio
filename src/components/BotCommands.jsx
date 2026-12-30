/* eslint-disable react/prop-types */
/*
  What you can tell the robot to do, under the nav while you are at the
  workstation. Everything here is something it can already do by itself
  (nano/life.js), except for bringing the CV, which it only does when asked.
*/
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { nano } from './nano/nano';
import { CV, askCv, deliverCv, useCv } from '../utils/cv';
import { prefersReducedMotion } from '../utils/device';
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

const BotCommands = ({ here }) => {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(null);
  const box = useRef(null);
  const button = useRef(null);
  const command = useStage('command');
  const globe = useStage('globe');
  const phone = useStage('phone');
  const monitor = useStage('monitor');
  const laptop = useStage('laptop');
  const shown = here && !phone && !monitor && !laptop;

  // nobody is waiting here for it any more
  useEffect(() => {
    if (shown) return;
    setOpen(false);
    deliverCv();
  }, [shown]);
  useEffect(() => {
    if (!here) nano.command?.(null);
  }, [here]);

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  // a finger has nothing to hover with
  const point = (e, label) => {
    const el = e.currentTarget;
    setHint({ label, x: el.offsetLeft + el.offsetWidth / 2 });
  };
  const hinting = label => ({
    onPointerEnter: e => e.pointerType === 'mouse' && point(e, label),
    onFocus: e => e.currentTarget.matches(':focus-visible') && point(e, label),
    onBlur: () => setHint(null),
  });

  const tell = what => {
    setHint(null);
    setOpen(false);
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

  return (
    <>
      <AnimatePresence>
        {shown && (
          <motion.div
            ref={box}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={soft}
            className="absolute right-0 md:right-1 top-full mt-2.5"
          >
            <div className={`bot-dock ${open ? 'is-open' : ''}`} onPointerLeave={() => setHint(null)}>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    id="bot-commands"
                    role="group"
                    aria-label="Robot commands"
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 'auto', opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ duration: 0.42, ease: [0.22, 0.7, 0.2, 1] }}
                    className="bot-tray"
                  >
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
                    {list.map(([key, label, icon]) => (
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
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
              <button
                ref={button}
                type="button"
                onClick={() => {
                  setHint(null);
                  setOpen(o => !o);
                }}
                aria-expanded={open}
                aria-controls="bot-commands"
                aria-label="Robot commands"
                className={`bot-button ${command ? 'is-busy' : ''}`}
                {...(open ? {} : hinting('Tell the robot'))}
              >
                <Icon size={21}>{HEAD}</Icon>
              </button>
              {/* one label that slides along to whatever is pointed at */}
              <span className="bot-hint" data-on={!!hint} style={{ left: hint?.x }} aria-hidden="true">
                {hint?.label}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Delivery />
    </>
  );
};

export default BotCommands;
