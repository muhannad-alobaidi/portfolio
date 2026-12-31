/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createBrain } from './brainEngine';
import { BRAIN_GRAPH } from './brainData';
import { contactTracker, coreTracker, pathTracker, ringTracker, selfTracker, starsTracker, studyTracker } from './trackers';
import AskBrain from './AskBrain';
import GuideButton from './GuideButton';
import BrainMark from './BrainMark';
import ContactWords from './ContactWords';
import NodeDetail from './NodeDetail';
import StudyWords from './StudyWords';
import SpeechBubble from '../SpeechBubble';
import { nano } from '../nano/nano';
import { sounds } from '../../utils/sound';
import { setStage, useStage } from '../../utils/stage';
import { onStep } from '../../utils/steps';
import AboutWords from './AboutWords';
import MoreWords from './MoreWords';

/*
  Full-screen interactive "neural index": the jarvis brain core with nodes
  for skills / experience / projects / education / contact. Click a node to
  dive into its sub-brain, and a leaf in there to open it; scrolling or the arrow
  keys go from one leaf to the next, Escape one level up. The hologram and the stages behind all this
  are in the World's scene (BrainCore).
*/
const BrainSection = ({ progress }) => {
  const canvasRef = useRef(null);
  const cardRef = useRef(null);
  const brainRef = useRef(null);
  const backRef = useRef(null);
  const openRef = useRef(-1);
  const engaged = useStage('inside');
  const [hovered, setHovered] = useState(null);
  // null in the main view / mid-flight; { index, label, back } when focused
  const [focus, setFocus] = useState(null);
  const [open, setOpen] = useState(-1); // the leaf that is open in there
  const [part, setPart] = useState(null); // a star of it that was picked
  const [told, setTold] = useState(false); // About and Education: the words were asked for
  const toldRef = useRef(false);
  const at = useMemo(() => [focus?.index, open], [focus?.index, open]);
  useEffect(() => {
    const brain = createBrain(canvasRef.current, {
      coreTracker,
      stageTrackers: { ring: ringTracker, path: pathTracker, stars: starsTracker, self: selfTracker, contact: contactTracker, study: studyTracker },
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
          // a picture has it on top; a node below, as its name is above it
          else if (node.project || y > window.innerHeight - 130) {
            card.style.top = `${y - (node.project ? 30 : 48)}px`;
            card.style.transform = 'translateX(-50%) translateY(-100%)';
          } else {
            card.style.top = `${y + 24}px`;
            card.style.transform = 'translateX(-50%)';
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
        setTold(false);
        setHovered(null);
      },
      // lock page scroll while a node is open (focused or mid-flight) so the
      // snap-scroll can't yank the viewer off the brain
      onEngagedChange: engaged => {
        document.body.classList.toggle('no-scroll', engaged);
        setStage({ inside: engaged });
      },
      onPass: stage => stage === 'path' && sounds.tap(),
      onPart: name => setPart({ name }),
      onOpen: leaf => {
        setOpen(leaf);
        setTold(false);
        setPart(null);
        if (leaf >= 0) sounds.curious();
      },
    });
    brain.setGraph(BRAIN_GRAPH);
    brainRef.current = brain;
    nano.core = coreTracker.current; // where the bots go looking for answers
    return () => brain.dispose();
  }, [progress]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    toldRef.current = told;
    [selfTracker, studyTracker].forEach(({ current }) => current && (current.told = told));
  }, [told, focus]);
  const tell = on => {
    sounds.tap();
    setTold(on);
  };
  const inside = !!focus;
  useEffect(() => {
    if (!inside) return;
    const brain = brainRef.current;
    const stop = onStep({ blocked: () => false, step: brain.step, sideways: true });
    const onKey = e => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.target.matches?.('input')) return;
      if (toldRef.current) setTold(false);
      else if (openRef.current >= 0) brain.open(-1);
      else brain.back();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      stop();
      window.removeEventListener('keydown', onKey);
    };
  }, [inside]);

  const count = BRAIN_GRAPH.children.length;
  const category = focus && BRAIN_GRAPH.children[focus.index];
  const leaf = category?.children?.[open];
  const drawn = !!category?.dossier; // it is the drawing that speaks first
  const asked = drawn || !!category?.study; // the words wait until they are
  const hide = () => tell(false);

  return (
    <section
      id="brain-scene"
      className="relative w-full h-full overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full touch-pan-y cursor-grab [&.dragging]:cursor-grabbing [&.hovering]:cursor-pointer"
      />

      <AnimatePresence mode="wait">
        {leaf && category.contact && <ContactWords key={at.join()} leaf={leaf} />}
        {leaf && !category.contact && (!asked || told) && (
          <NodeDetail key={at.join()} at={at} node={leaf} category={category} brain={brainRef} part={part} onHide={asked ? hide : undefined} from={drawn ? 'the drawing' : 'the steps'} />
        )}
        {leaf && category.study && !told && <StudyWords key={at.join()} leaf={leaf} onTell={() => tell(true)} />}
        {!leaf && drawn && told && <AboutWords key="about" data={category.dossier} onHide={hide} />}
        {drawn && !told && <MoreWords key={`more ${open}`} leaf={leaf} onTell={() => tell(true)} />}
      </AnimatePresence>

      {/* the robot: to be asked at the brain, and your guide in there */}
      <AskBrain brain={brainRef} away={engaged} />
      <SpeechBubble name="guide" />
      {focus && <GuideButton onPoke={() => brainRef.current?.poke()} />}

      {/* the way back, on the line toward the brain */}
      {focus && (asked ? !told : !leaf || category.contact) && (
        <button
          ref={backRef}
          type="button"
          aria-label="Back to the brain"
          onClick={() => brainRef.current?.back()}
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-[46px] h-[46px] rounded-full border border-neon/40 text-neon bg-[#020e16]/70 backdrop-blur-sm hover:bg-neon/10 hover:shadow-[0_0_14px_rgba(75,232,255,0.4)] transition-[background-color,box-shadow]"
          style={{ left: focus.back[0], top: focus.back[1] }}
        >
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
        </button>
      )}

      {/* where you are, and what is on either side of it */}
      <AnimatePresence>
        {focus && (
          <motion.nav
            aria-label="Parts of the brain"
            className="node-bar"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {[-1, 0, 1].map(way => {
              const index = (focus.index + way + count) % count;
              const name = BRAIN_GRAPH.children[index].label.toLowerCase();
              if (!way) return <span key={name}>{name}</span>;
              return (
                <button key={name} type="button" onClick={() => brainRef.current?.focusNode(index)}>
                  <svg width="7" height="12" viewBox="0 0 7 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={way < 0 ? 'M6 1 1 6l5 5' : 'm1 1 5 5-5 5'} />
                  </svg>
                  <b>{name}</b>
                </button>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* what is under the cursor: a name and a line */}
      <div
        ref={cardRef}
        className={`node-tip ${hovered ? 'opacity-100' : 'opacity-0'}`}
        style={{ transform: 'translateX(-50%) translateY(-100%)' }}
      >
        {hovered && (
          <>
            {(hovered.project || hovered.beside) && (
              <b>{hovered.project?.title || hovered.label}</b>
            )}
            {inside ? hovered.project?.blurb || hovered.sub : hovered.info}
          </>
        )}
      </div>
    </section>
  );
};

export default BrainSection;
