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

/* the phone as a thing: the group it is, where it belongs ({ pos, quat }), and
   whether the robot has it */
export const phoneProp = { group: null, rest: null, taken: false };

export const openPhone = () => setStage({ phone: true, holo: false });
export const closePhone = () => setStage({ phone: false, phoneReady: false });
