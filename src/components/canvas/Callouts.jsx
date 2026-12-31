/* eslint-disable react/prop-types */
/*
  Quiet guides on the things you can touch. A dot settles on the object, a line
  grows out of it, and the words write themselves in, one callout after the
  other. They follow the scene as it turns and leave when their object faces
  away or is behind something. The labels are real buttons, so they work by keyboard and on a phone.

  <CalloutTracker/> lives in the canvas and projects the anchors; <Callouts/> is
  the DOM. The tracker writes styles straight to the elements, so nothing
  re-renders per frame.
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getStage, laptopAction, openPhone, phoneProp, screenAction, setStage, useStage } from '../../utils/stage';
import { sounds } from '../../utils/sound';
import { prefersReducedMotion } from '../../utils/device';
import { CLOCK } from './revealMaterial';
import { visible, watcher } from './sight';
import { paint } from '../world/page';
import { festive, season } from '../../utils/season';
import { nano } from '../nano/nano';

const LIST = [
  {
    id: 'screen',
    title: 'My screen',
    text: 'Every project, open in the editor',
    at: [-0.18, 4.62, 3.05],
    lift: 62,
    seen: c => c.z < 2.6, // the glass faces him, so only from his side
    act: () => screenAction.current?.(),
  },
  {
    id: 'phone',
    title: 'My phone',
    text: 'Temrinak is running on it, try it',
    at: [1.7, 3.08, 2.0],
    lift: 40,
    act: openPhone,
  },
  {
    id: 'laptop',
    title: 'My game',
    text: 'Two Rivers, a sneak peek',
    at: [-2.48, 3.39, 2.16],
    lift: 34,
    seen: c => (c.x + 2.48) * 0.679 - (c.z - 2.16) * 0.734 > 0.6, // its lid hides the rest
    act: () => laptopAction.current?.(),
  },
  {
    id: 'me',
    title: 'Me',
    text: 'Tap to see what I am made of',
    at: null, // over his head, from the skeleton: nothing is in front of that
    lift: 88,
    act: () => {
      sounds.unscan(1.5);
      setStage({ holo: true });
    },
  },
  ...(festive
    ? [
        {
          id: 'gift',
          title: 'A present for me',
          text: 'Let the robot open it',
          at: [-3.05, 0.95, -1.32],
          lift: 44,
          side: 1, // the tree is on the other
          // and not from behind the tree
          seen: c => season.wrapped?.() && (c.x + 3.05) * 0.55 - (c.z + 1.32) * 0.83 < 0.7 * Math.hypot(c.x + 3.05, c.z + 1.32),
          act: () => nano.command?.('gift'),
        },
      ]
    : []),
];
const FIRST = 0.8; // seconds after the reveal
const GAP = 1.5;
const NARROW = 640; // px: less than this has room for one at a time
const TURN = 5; // seconds each, then

/* shared between the two halves: id -> { el, side } */
const slots = Object.fromEntries(LIST.map(c => [c.id, { el: null, side: 0, watch: watcher() }]));

export const CalloutTracker = ({ progress }) => {
  const size = useThree(s => s.size);
  const scene = useThree(s => s.scene);
  const clock = useRef(0);
  const head = useRef(null);
  const v = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, dt) => {
    if (paint.room <= 0) return;
    const s = getStage();
    const moving = Math.abs(progress.current - 1) > 0.02;
    const busy = !CLOCK.done || moving || s.phone || s.monitor || s.laptop || s.holo || s.letter || season.showing?.();
    if (CLOCK.done && !moving) clock.current += dt;
    head.current ??= scene.getObjectByProperty('isSkinnedMesh', true)
      ?.skeleton.bones.find(b => /Head(_\d+)?$/.test(b.name));

    const narrow = size.width < NARROW;
    const turn = Math.floor(Math.max(0, clock.current - FIRST) / TURN) % LIST.length;
    LIST.forEach((c, i) => {
      const slot = slots[c.id];
      if (!slot.el) return;
      if (c.at) v.fromArray(c.at);
      else if (head.current) {
        head.current.getWorldPosition(v);
        v.y += 0.72;
      } else return;
      const lent = c.id === 'phone' && phoneProp.taken; // to the robot
      const due = clock.current > FIRST + (narrow ? 0 : i * GAP) && (!narrow || i === turn);
      const on = !busy && !lent && due && slot.watch((!c.at || visible(v, camera)) && (c.seen?.(camera.position) ?? true), dt);
      v.project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      slot.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      // grow away from the middle, or towards it where the edge is too close;
      // some slack so it can't flicker between sides
      let off = (x - size.width / 2) * (narrow ? -1 : 1);
      // his label and the screen's sit at the same height: never on one side
      if (!narrow && c.id === 'me' && slots.screen.el?.dataset.on === 'true')
        off = -100 * slots.screen.side;
      if (c.side) off = 100 * c.side;
      if (!slot.side || Math.abs(off) > 40) {
        const side = off < (slot.side ? 0 : -40) ? -1 : 1;
        if (side !== slot.side && (!slot.side || !on || Math.abs(off) > 90)) {
          slot.side = side;
          slot.el.dataset.side = side < 0 ? 'left' : 'right';
        }
      }
      if ((slot.el.dataset.on === 'true') !== on) {
        slot.el.dataset.on = on;
        slot.write?.(on);
      }
    });
  });
  return null;
};

const GLYPHS = '/\\<>-_=+*·:';

/* Letters settle left to right out of a little noise. */
const useWriter = text => {
  const [shown, setShown] = useState('');
  const timer = useRef(0);
  const write = on => {
    clearInterval(timer.current);
    if (!on) {
      setShown('');
      return;
    }
    if (prefersReducedMotion()) {
      setShown(text);
      return;
    }
    let n = -14; // waits for the line to be drawn
    timer.current = setInterval(() => {
      n += 0.6;
      if (n >= text.length) {
        clearInterval(timer.current);
        setShown(text);
      } else if (n > 0) {
        const done = Math.floor(n);
        let tail = '';
        for (let i = done; i < Math.min(text.length, done + 3); i++)
          tail += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        setShown(text.slice(0, done) + tail);
      }
    }, 34);
  };
  useEffect(() => () => clearInterval(timer.current), []);
  return [shown, write];
};

const Callout = ({ item }) => {
  const [title, writeTitle] = useWriter(item.title);
  const [text, writeText] = useWriter(item.text);
  const { lift } = item;
  return (
    <div
      ref={el => {
        const slot = slots[item.id];
        slot.el = el;
        slot.side = 0;
        slot.write = on => {
          writeTitle(on);
          writeText(on);
          if (on) sounds.note();
        };
      }}
      data-on="false"
      data-side="right"
      className="callout absolute left-0 top-0"
      style={{ '--lift': `${lift}px` }}
    >
      <span className="callout-dot" />
      <svg className="callout-line" width="64" height={lift} viewBox={`0 0 64 ${lift}`}>
        <path d={`M0 ${lift} L${lift * 0.45} 1 L64 1`} pathLength="1" />
      </svg>
      <button
        type="button"
        onClick={item.act}
        aria-label={`${item.title}. ${item.text}`}
        className="callout-label"
      >
        <b>{title}</b>
        <span>{text}</span>
      </button>
    </div>
  );
};

export const Callouts = () => {
  // hides the buttons from the keyboard while something else has the stage
  const phone = useStage('phone');
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" hidden={phone}>
      {LIST.map(item => (
        <Callout key={item.id} item={item} />
      ))}
    </div>
  );
};
