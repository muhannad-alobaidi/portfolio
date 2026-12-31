/*
  From the loading screen (src/boot/boot.js) to the site. Once the workstation
  has been warmed up the last bots land, the screen fades off the real swarm,
  which stands there in the same shape, and that one sets off to spell the name.

  The name needs none of the workstation's files. If they won't be here soon
  nobody waits for them: the site opens, and they are unpacked, which takes the
  page's own thread, after the name has been spelled.
*/
import { holdScenes, sceneReady } from './preloadScenes';

const MAX_WAIT = 5000;
const UNPACK = 1200; // ms, from the last byte to a warm workstation
const SPELL = 3500; // ms for the swarm to spell the name
const FADE = 650; // ms
const HOLD = 420; // into the fade before the swarm leaves

/* open: the swarm may go (read every frame by NanoSwarm), since when, and
   drawn: it is there to be seen */
export const boot = { open: !window.__boot, since: 0, drawn: false };

/* the name has been spelled, so there is time for heavier things */
export const spelled = () =>
  boot.open && performance.now() - boot.since > SPELL;

let started = false;
export async function leaveBoot() {
  const screen = window.__boot;
  if (started || !screen) return;
  started = true;

  const from = performance.now();
  await new Promise(resolve => {
    const tick = setInterval(() => {
      const now = performance.now();
      if (!boot.drawn && now - from < MAX_WAIT) return;
      const late = now + Math.max(0, screen.left() + UNPACK) > MAX_WAIT;
      if (!sceneReady.current && !late) return;
      clearInterval(tick);
      screen.ready();
      resolve();
    }, 60);
  });
  if (!sceneReady.current)
    holdScenes(
      new Promise(resolve => {
        const tick = setInterval(() => {
          if (!spelled() && !window.scrollY) return;
          clearInterval(tick);
          resolve();
        }, 100);
      })
    );
  await screen.built;

  screen.el.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: FADE,
    easing: 'ease-in-out',
    fill: 'forwards',
  }).onfinish = screen.end;
  setTimeout(() => {
    boot.open = true;
    boot.since = performance.now();
    document.documentElement.classList.remove('booting');
  }, HOLD);
}
