/*
  The robot shows you round. Inside a node it leaves its corner, goes from one thing
  to the next and says a line about each; on the ring it is the one who turns it, on
  the road it walks ahead. As soon as you go somewhere yourself it stops leading and
  comes along instead. A tap on it sends it on again, or has it wait.

  The brain engine moves this on. Where it stands at a thing, the stages say:
  guide(leaf, { w, h, dt, open }) -> { x, y, unit } in CSS px (its feet, and the size
  of one unit of it), `dir` (which side of it the thing is on), `look` (the thing
  itself), and maybe `pose`, `act` (instead of pointing), `heading`, `walk`, `tilt`, `under` (its bubble goes
  below it) or `there: false` (still on its way), or `host`: where his bubble goes. Robot.jsx flies it there, and
  tells back when it is `near`.
*/
import { nano } from '../nano/nano';
import { hush, speak, speaking, talking } from '../nano/speech';
import { createChat } from './chat';
import { GUIDE, REPLIES } from './guideLines';

const BREATH = 700; // ms between two stops...
const DRAWN = 2400; // ...and where something is being drawn
const SETTLE = 450; // before it says something about where you went

export function createGuide(calm, openLeaf) {
  let node = null;
  let stage = null;
  let stops = []; // { leaf, key, slot }
  let stop = -1; // -1: saying hello
  let start = 0;
  let leading = false;
  let taken = false; // you went somewhere yourself
  let done = false;
  let open = -1;
  let topic = null; // what it is at
  let since = 0; // ms there
  let said = false;
  let quiet = 0; // ms since it said it
  const chat = createChat(); // with him, at the end of the road
  let stirred = 0; // when you last did something
  let drawn = 0; // when this last ran
  let fetching = false; // on its way to a picture, to pull it to the front

  const at = () => {
    if (open >= 0) return { leaf: open, key: node.children[open].label };
    return stop < 0 ? { leaf: stops[start].leaf, key: 'start' } : stops[stop];
  };
  /* the stop that belongs to where you are now */
  const follow = () => {
    if (stop < 0 && !taken && (!said || talking())) return stop;
    const i = open >= 0 && !stage.slots ? stops.findIndex(s => s.leaf === open) : -1;
    if (i >= 0) return i;
    const { goal } = stage;
    if (goal === undefined || stops[stop]?.slot === goal) return stop;
    return stops.findIndex(s => s.slot === goal);
  };
  const go = i => {
    stop = i;
    const { leaf } = stops[i];
    fetching = stage.tracker === 'ring' && stops[i].slot !== stage.goal;
    if (stage.tracker === 'self') openLeaf(leaf);
    else if (!fetching) stage.show(leaf);
  };
  const on = () => {
    if (stop + 1 >= stops.length) {
      leading = false;
      done = true;
      if (stage.tracker === 'self') openLeaf(-1);
      topic = null;
      speak('happy', GUIDE[node.label].end);
    } else go(stop < 0 ? start : stop + 1);
  };

  return {
    enter(aNode, aStage, alone) {
      node = aNode;
      stirred = drawn = performance.now();
      chat.drop();
      stage = aStage;
      if (!stage?.guide || !GUIDE[node.label]) {
        stage = null;
        return;
      }
      const leaves = node.children;
      if (stage.tracker === 'ring')
        stops = stage.slots.map(({ name, items }, slot) => ({
          leaf: items[0],
          key: items.length > 1 ? name : leaves[items[0]].label,
          slot,
        }));
      else
        stops = (stage.order || leaves.map((_, i) => i)).map(leaf => ({
          leaf,
          key: leaves[leaf].label,
          slot: stage.slots ? stage.slots.indexOf(stage.panels[leaf].s) : undefined,
        }));
      start = Math.max(0, stops.findIndex(s => s.slot !== undefined && s.slot === stage.goal));
      stop = -1;
      open = -1;
      topic = null;
      done = said = fetching = false;
      leading = !calm && !alone;
      taken = alone;
    },
    /* the camera is leaving; `home`: all the way back to the brain */
    leave(home) {
      stage = null;
      hush();
      if (home) nano.guide = null;
    },
    touched() {
      stirred = performance.now();
      leading = fetching = false;
      taken = true;
    },
    poke() {
      if (!stage) return;
      if (leading) {
        leading = false;
        if (stop < 0) stop = start;
        topic = at(); // right here
        fetching = false;
        taken = said = true;
        speak('yes', REPLIES.wait);
        return;
      }
      leading = true;
      if (open >= 0 && stage.tracker !== 'self') openLeaf(-1);
      if (done || stop >= stops.length - 1) {
        stop = -1;
        start = 0;
      }
      done = false;
      topic = null; // wherever that is, it has been there
      said = true;
      quiet = 0;
      speak('happy', REPLIES.on);
    },
    /* what it points at, so that it wakes up */
    get points() {
      return stage && stop >= 0 && !stage.slots && stage.tracker !== 'self' && open < 0 && !done
        ? stops[stop].leaf
        : -1;
    },

    update({ dt, w, h, open: isOpen }) {
      // nothing is drawn while you look at another tab
      const away = performance.now() - drawn > 4000;
      drawn = performance.now();
      if (!stage) return;
      open = isOpen;
      const ready = nano.at === 'dock' && nano.solid >= 1;
      if (ready && !leading) {
        const i = follow();
        if (i !== stop) {
          stop = i;
          done = false;
        }
      }
      const now = at();
      if (now.key !== topic?.key) {
        const again = !topic; // it only carries on
        topic = now;
        since = 0;
        fetching &&= leading;
        if (!again) {
          hush();
          chat.drop();
        }
        if (!again || !(said || done)) said = false;
        quiet = 0;
      }
      const spot = stage.guide(now.leaf, { w, h, dt: dt / 1000, open });
      const line = speaking();
      const toHim = line && (line.who === 'host' || line.to === 'host');
      nano.guide = { ...spot, fresh: since < 1700 || toHim, pull: stage.tracker === 'ring' && Math.abs(stage.turn.s) > 0.25 };
      if (!ready) return;
      since += dt;

      if (fetching && (nano.near ? since > 250 : since > 1300)) {
        fetching = false;
        since = 0;
        stage.show(now.leaf);
      }
      const arrived = (nano.near && spot.there !== false) || since > 5000;
      if (!said && !fetching && arrived && since > (leading ? 200 : SETTLE)) {
        said = true;
        quiet = 0;
        const words = GUIDE[node.label][now.key];
        // on a phone the words lie where its bubble would be
        if (words && !(w < 900 && open >= 0 && stage.tracker !== 'self')) {
          speak(stop < 0 ? 'hello' : ['ask', 'yes', 'happy'][stop % 3], words);
          nano.act = spot.act || 'point';
        }
      }
      quiet = said && !talking() ? quiet + dt : 0;
      if (!leading && now.leaf === stage.host && open < 0 && nano.near) {
        if (away) chat.back();
        const next = chat.next(quiet, {
          hour: new Date().getHours(),
          idle: Math.round((performance.now() - stirred) / 1000),
          touch: matchMedia('(pointer: coarse)').matches,
        });
        if (next) {
          quiet = 0;
          speak(next.voice, next.text, undefined, next);
          if (next.who === 'robot' && next.voice === 'happy') nano.act = 'wave';
        }
        return;
      }
      if (quiet < (stage.tracker === 'self' ? DRAWN : BREATH) || stage.told) return;
      // where two jobs share a stop, it has something to say about both
      const both = !done && open < 0 && stop >= 0 && stage.slots && stops[stop + 1]?.slot === stops[stop].slot;
      if (leading || both) on();
    },
  };
}
