/*
  From the loading screen (src/boot/boot.js) to the site. Once the workstation
  has been warmed up, or there has been enough waiting, the last bots land, the
  screen fades off the real swarm, which stands there in the same shape, and
  that one sets off to spell the name.
*/
import { sceneReady } from './preloadScenes';

const MAX_WAIT = 5000; // the home screen needs none of what is still loading
const FADE = 650; // ms
const HOLD = 420; // into the fade before the swarm leaves

/* open: the swarm may go. Read every frame by NanoSwarm */
export const boot = { open: !window.__boot };

let started = false;
export async function leaveBoot() {
  const screen = window.__boot;
  if (started || !screen) return;
  started = true;

  await new Promise(resolve => {
    const tick = setInterval(() => {
      const late = performance.now() > MAX_WAIT;
      if (!sceneReady.current && !late) return;
      clearInterval(tick);
      screen.ready();
      resolve();
    }, 60);
  });
  await screen.built;

  screen.el.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: FADE,
    easing: 'ease-in-out',
    fill: 'forwards',
  }).onfinish = screen.end;
  setTimeout(() => {
    boot.open = true;
    document.documentElement.classList.remove('booting');
  }, HOLD);
}
