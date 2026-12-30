/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { createBrain } from './brainEngine';
import { BRAIN_GRAPH } from './brainData';
import { coreTracker, glyphTracker } from './trackers';
import AskBrain from './AskBrain';
import BrainMark from './BrainMark';
import { nano } from '../nano/nano';
import { sounds } from '../../utils/sound';
import AboutDossier from './AboutDossier';

// the ABOUT node's rich dossier payload (portrait/bio/hobbies/CV)
const ABOUT_DOSSIER = (
  BRAIN_GRAPH.children.find(c => c.dossier) || {}
).dossier;

/*
  Full-screen interactive "neural index": the jarvis brain core with nodes
  for skills / experience / projects / education / contact. Click a node to
  dive into its sub-brain; hover a node for details; click the core (or
  BACK) to surface again. The hologram and the particle icons behind all this
  are in the World's scene (BrainCore).
*/
const BrainSection = ({ progress }) => {
  const canvasRef = useRef(null);
  const cardRef = useRef(null);
  const brainRef = useRef(null);
  const backRef = useRef(null);
  const [hovered, setHovered] = useState(null);
  // null in the main view / mid-flight; {label, buttons:[...]} when focused
  const [focus, setFocus] = useState(null);
  useEffect(() => {
    const brain = createBrain(canvasRef.current, {
      glyphTracker,
      coreTracker,
      progress,
      onHover: (node, x, y, moveOnly) => {
        const card = cardRef.current;
        if (card && node) {
          // clamp so the 260px card never clips at the section edges
          const half = 134;
          const w = canvasRef.current
            ? canvasRef.current.clientWidth
            : window.innerWidth;
          card.style.left = `${Math.min(Math.max(x, half), w - half)}px`;
          if (node.beside) {
            card.style.top = `${y}px`;
            card.style.transform = 'translate(-50%, -50%)';
          }
          // flip below the node near the top edge so the fixed navbar
          // doesn't cover the card
          else if (y < 320) {
            card.style.top = `${y + 34}px`;
            card.style.transform = 'translateX(-50%)';
          } else {
            card.style.top = `${y - 30}px`;
            card.style.transform = 'translateX(-50%) translateY(-100%)';
          }
        }
        if (moveOnly) return;
        setHovered(node);
        if (node?.beside) node === BRAIN_GRAPH.halves[0] ? sounds.curious() : sounds.tap();
      },
      onBackMove: (x, y, angle) => {
        if (!backRef.current) return;
        backRef.current.style.left = `${x}px`;
        backRef.current.style.top = `${y}px`;
        backRef.current.style.setProperty('--to', `${angle}rad`);
      },
      onFocusChange: info => {
        setFocus(info);
        setHovered(null);
      },
      // lock page scroll while a node is open (focused or mid-flight) so the
      // snap-scroll can't yank the viewer off the brain
      onEngagedChange: engaged => {
        document.body.classList.toggle('no-scroll', engaged);
      },
      onActivate: node => {
        if (!node.href) return;
        if (/^https?:/i.test(node.href)) {
          window.open(node.href, '_blank', 'noopener');
        } else {
          // mailto:, tel: — hand off to the OS handler without a blank tab
          window.location.href = node.href;
        }
      },
    });
    brain.setGraph(BRAIN_GRAPH);
    brainRef.current = brain;
    nano.core = coreTracker.current; // where the bots go looking for answers
    return () => brain.dispose();
  }, [progress]);

  return (
    <section
      id="brain-scene"
      className="relative w-full h-full overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full touch-pan-y cursor-grab [&.dragging]:cursor-grabbing [&.hovering]:cursor-pointer"
      />

      {/* ABOUT focused -> the identity dossier */}
      <AnimatePresence>
        {focus && focus.label === 'ABOUT' && (
          <AboutDossier
            data={ABOUT_DOSSIER}
            onExit={() => brainRef.current && brainRef.current.back()}
          />
        )}
      </AnimatePresence>

      {/* its bubble would lie on the dossier */}
      <AskBrain brain={brainRef} quiet={focus?.label === 'ABOUT'} />

      {/* focus controls: BACK sits on the line toward the main core, and the
          sibling buttons sit in the actual directions of their nodes */}
      {focus &&
        focus.buttons.map(b => (
          <button
            key={b.kind}
            ref={b.kind === 'back' ? backRef : null}
            aria-label={b.kind === 'back' ? 'Back to the brain' : undefined}
            onClick={() => {
              const brain = brainRef.current;
              if (!brain) return;
              if (b.kind === 'back') brain.back();
              else brain.focusNode(b.target);
            }}
            className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-mono border border-neon/40 text-neon bg-[#020e16]/70 backdrop-blur-sm hover:bg-neon/10 hover:shadow-[0_0_14px_rgba(75,232,255,0.4)] transition-[background-color,box-shadow] ${
              b.kind === 'back'
                ? 'grid place-items-center w-[46px] h-[46px] rounded-full'
                : 'px-3 py-1.5 text-[11px] tracking-[2px]'
            }`}
            style={{ left: b.x, top: b.y }}
          >
            {b.kind === 'back' ? (
              <svg
                viewBox="-22 -22 44 44"
                className="w-11 h-11 [&_path]:[stroke-width:0.8px]"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <g transform="translate(-12.6 -12.6) scale(1.05)">
                  <BrainMark />
                </g>
                {/* turns round it to point where the brain is */}
                <path
                  d="M11.5 0h6M14.8-2.7 17.5 0l-2.7 2.7"
                  style={{ transform: 'rotate(var(--to, 180deg))' }}
                />
              </svg>
            ) : b.kind === 'prev' ? (
              `◂ ${b.label}`
            ) : (
              `${b.label} ▸`
            )}
          </button>
        ))}

      {/* hover details card */}
      <div
        ref={cardRef}
        className={`absolute z-10 w-[min(260px,86vw)] pointer-events-none border border-neon/40 bg-[#020e16]/95 shadow-[0_0_24px_rgba(75,232,255,0.18)] p-3 font-mono text-[11px] leading-relaxed transition-opacity duration-150 ${
          hovered ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transform: 'translateX(-50%) translateY(-100%)' }}
      >
        {hovered && (
          <>
            <b className="block text-white tracking-[2px] mb-1">
              {hovered.label}
            </b>
            <span className="text-[#b4ebff]/85">{hovered.info}</span>
            {hovered.stat && (
              <span className="block text-[#ffc36b] mt-1.5">
                ▸ {hovered.stat}
              </span>
            )}
            {hovered.tags && (
              <span className="flex flex-wrap gap-1 mt-2">
                {hovered.tags.map(tag => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 border border-neon/25 text-neon/90 text-[9px] tracking-wide"
                  >
                    {tag}
                  </span>
                ))}
              </span>
            )}
            {hovered.children && hovered.children.length > 0 && (
              <span className="block text-neon/60 mt-2 text-[9px] tracking-[2px]">
                ⤵ CLICK TO DIVE · {hovered.children.length} NODE
                {hovered.children.length === 1 ? '' : 'S'}
              </span>
            )}
            {hovered.dossier && (
              <span className="block text-neon/60 mt-2 text-[9px] tracking-[2px]">
                ⤵ CLICK TO OPEN DOSSIER
              </span>
            )}
            {hovered.href && (
              <span className="block text-neon/60 mt-2 text-[9px] tracking-[2px]">
                ⤴ CLICK TO OPEN
              </span>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default BrainSection;
