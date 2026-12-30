/*
  Handing over the CV. The robot brings it (nano/life.js, `cv`), which takes a
  while and can be interrupted at any moment, so whoever asked for it gets it
  exactly once: when it arrives, when they won't wait, or when anything gets in
  the way.
*/
import { useSyncExternalStore } from 'react';

export const CV = '/Muhannad-Alobaidi-CV.pdf';
/* its first page, for the sheet in the robot's hands. Make a new one along with
   a new CV. */
export const CV_PAGE = '/cv-page.webp';
const PATIENCE = 45000; // ms, whatever happens

let state = 'idle'; // idle | coming | done
let timer = 0;
const listeners = new Set();
const set = next => {
  state = next;
  listeners.forEach(l => l());
};

export function askCv() {
  clearTimeout(timer);
  timer = setTimeout(deliverCv, PATIENCE);
  set('coming');
}
export function deliverCv() {
  if (state !== 'coming') return;
  clearTimeout(timer);
  const a = document.createElement('a');
  a.href = CV;
  a.download = CV.slice(1);
  document.body.append(a);
  a.click();
  a.remove();
  set('done');
  timer = setTimeout(() => set('idle'), 7000);
}
export const useCv = () =>
  useSyncExternalStore(
    l => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state
  );
