/* eslint-disable react/prop-types */
import { motion, AnimatePresence } from 'framer-motion';
import { Callouts } from './canvas/Callouts';
import PhoneBar from './PhoneBar';
import RobotTalk from './RobotTalk';
import RoomWait from './RoomWait';
import { useBaghdad } from '../utils/baghdad';
import { closeLaptop, closePhone, openPhone, setStage, useStage } from '../utils/stage';
import { Suspense, lazy, useEffect, useCallback } from 'react';

// the fake VS Code UI is a sizeable tree pulled in only when the user clicks
// into the monitor — keep it out of the scene's initial chunk
const MonitorUI = lazy(() => import('./monitor/MonitorUI'));

const GamePages = lazy(() => import('./laptop/GamePages'));

const RoomClock = () => {
  const { clock, status } = useBaghdad();
  return (
    <div className="absolute left-4 md:left-10 bottom-20 md:bottom-7 font-mono text-[10px] tracking-[1px] leading-relaxed pointer-events-none">
      <span className="text-neon/80">Baghdad {clock}</span>
      <span className="block text-white/50">{status}</span>
    </div>
  );
};

/*
  What lies over the workstation, which itself is in the World's scene
  (canvas/Room). Clicking the monitor flies the camera in and puts the project UI
  exactly over the panel (screenRect).
*/
const PCSection = ({ showUi, setShowUi, screenRect }) => {
  const phone = useStage('phone');
  const holo = useStage('holo');
  const laptop = useStage('laptop');
  const laptopOpen = useStage('laptopOpen');
  const laptopRect = useStage('laptopRect');

  // hard scroll lock while zoomed in: freeze body AND the root scroller
  // (the actual snap container), keeping the scroll position pinned so
  // navigating inside the monitor can't snap the page to another section
  const locked = showUi || phone || laptop;
  useEffect(() => {
    if (!locked) return;
    const y = window.scrollY;
    document.body.classList.add('no-scroll');
    document.documentElement.classList.add('no-scroll');
    window.scrollTo(0, y); // guard against the root clamping while locked
    return () => {
      document.body.classList.remove('no-scroll');
      document.documentElement.classList.remove('no-scroll');
      window.scrollTo(0, y); // re-engage the snap exactly where we left
    };
  }, [locked]);

  // the phone gets the window to itself
  useEffect(() => {
    document.body.classList.toggle('phone-open', phone);
  }, [phone]);

  // Escape closes the screen UI as a fallback for the small X button
  useEffect(() => {
    if (!locked) return;
    const onKey = e => {
      if (e.key !== 'Escape') return;
      if (phone) closePhone();
      else if (laptop) {
        if (laptopOpen) closeLaptop();
      } else setShowUi(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, phone, laptop, laptopOpen, setShowUi]);

  // Temrinak leaves the monitor: the screen closes and the phone takes over
  const pickUpPhone = useCallback(() => {
    openPhone();
    setShowUi(false);
  }, [setShowUi]);

  return (
    <div className="relative w-full h-full pointer-events-none">
      {!locked && (
        <>
          <RoomClock />
          {holo && (
            <button
              type="button"
              onClick={() => setStage({ holo: false })}
              className="pointer-events-auto absolute bottom-6 left-1/2 -translate-x-1/2 h-10 px-4 rounded-full border border-neon/25 bg-[#04101a]/70 backdrop-blur-md text-[13px] text-white/80 hover:text-white hover:border-neon/60 transition-colors"
            >
              Bring me back
            </button>
          )}
        </>
      )}
      <RoomWait />
      <Callouts />
      <RobotTalk />
      <AnimatePresence>{phone && <PhoneBar />}</AnimatePresence>
      <AnimatePresence>
        {laptopOpen && laptopRect && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="pointer-events-auto fixed z-60 overflow-hidden rounded-[3px]"
            // like the monitor: too small to read on a phone, so it gets the window
            style={
              laptopRect.width < 700
                ? { inset: '72px 2vw 2dvh', borderRadius: 12 } // below the nav
                : laptopRect
            }
          >
            <Suspense fallback={null}>
              <GamePages close={() => closeLaptop()} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showUi && screenRect && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="pointer-events-auto z-60 rounded-[4px] bg-[#070b14] ring-1 ring-[#4be8ff]/20 shadow-[0_0_90px_rgba(75,232,255,0.14),0_25px_80px_rgba(0,0,0,0.6)]"
            // the 3D monitor occupies only a sliver of a phone screen, so when
            // its reported rect is too small to use, blow the IDE up to a
            // near-fullscreen panel (its @container queries then size text up)
            style={
              screenRect.width < 560
                ? {
                    position: 'fixed',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: 'min(96vw, 900px)',
                    height: 'min(88dvh, 620px)',
                  }
                : {
                    position: 'fixed',
                    left: screenRect.left,
                    top: screenRect.top,
                    width: screenRect.width,
                    height: screenRect.height,
                  }
            }
          >
            <Suspense fallback={null}>
              <MonitorUI setShowUi={setShowUi} openPhone={pickUpPhone} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PCSection;
