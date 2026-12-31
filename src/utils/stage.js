/*
  The few bits of state that both the DOM and the 3D scene need to agree on:
  whether the phone is up, whether he is a hologram, what the cursor is over.
  A plain store, so opening the phone doesn't re-render the whole experience.
*/
import { useSyncExternalStore } from 'react';

let state = {
  phone: false, // the 3D phone is up and running the app
  phoneReady: false, // it has arrived and faces the camera
  lang: 'en', // language of the app on the phone
  holo: false, // he is showing as a hologram, skills around him
  monitor: false, // the camera is at the monitor, or on its way
  laptop: false, // the camera is at the laptop, or on its way
  laptopOpen: false, // it has arrived, and the game's pages are up
  laptopRect: null, // where its screen is in the window
  globe: 'up', // on his cabinet: up | down (on the floor) | fetch (the robot is on it)
  letter: false, // the CV is in front of your eyes
  command: null, // what the visitor told the robot to do, until it is done
  inside: false, // one of the brain's nodes is open, or on its way
  screenHover: false, // the cursor is on the monitor
};
const listeners = new Set();

export const getStage = () => state;
export const setStage = patch => {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
};
const subscribe = l => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useStage = key =>
  useSyncExternalStore(subscribe, () => state[key]);

/*
  Where the camera was orbiting before something borrowed it: { pos, look }.
  Shared because one flight can hand over to another (monitor -> phone), and
  the last one has to bring the camera all the way home.
*/
export const cameraHome = { current: null };

/* flies into the monitor; screen.jsx puts it here */
export const screenAction = { current: null };

/* flies to the laptop; canvas/Laptop.jsx puts it here */
export const laptopAction = { current: null };

/* the phone as a thing: the group it is, where it belongs ({ pos, quat }), and
   whether the robot has it */
export const phoneProp = { group: null, rest: null, taken: false };

/* the mouse on his desk: where it was modelled (its middle, on the desk), how far
   it has been moved from there and turned, and whether the robot has it */
export const mouseProp = { home: { x: -1.02, z: 1.97 }, x: 0, z: 0, yaw: 0, held: false };

export const openPhone = () => setStage({ phone: true, holo: false });
export const closePhone = () => setStage({ phone: false, phoneReady: false });

/* `whole`: not only its pages, the camera is no longer there either */
export const closeLaptop = whole =>
  setStage({ laptopOpen: false, laptopRect: null, ...(whole ? { laptop: false } : null) });
