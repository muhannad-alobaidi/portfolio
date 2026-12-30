/*
  The line under the name. Its letters are brought by bots too: each comes as a
  small cyan block and turns into its letter once it is in place. It says what
  the swarm above is showing, so the two always change together (nano.onAct).
*/
import { memo, useEffect, useRef, useState } from 'react';
import { nano } from './nano/nano';

const ROLE = 'Full stack & mobile developer';
const LINES = {
  name: ROLE,
  web: 'I build websites and dashboards',
  app: 'I build mobile apps',
  stack: 'I build the servers behind them',
  face: 'This one lives on my desk',
};
const LEAVE = 520; // ms, as long as role-out in the CSS takes at most
const NEAR = 110; // px round the cursor in which letters make way

/* a letter's way in and out, always the same for the same place in the line */
const way = i => {
  const a = i * 2.4;
  const far = 26 + ((i * 37) % 40);
  return {
    '--x': `${(Math.cos(a) * far * 1.6).toFixed(1)}px`,
    '--y': `${(Math.sin(a) * far).toFixed(1)}px`,
    '--late': `${((i * 53) % 340) + i * 9}ms`,
    '--soon': `${(i * 29) % 160}ms`,
    '--i': i,
  };
};

const HeroRole = () => {
  const [line, setLine] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    let timer = 0;
    let now = null;
    nano.onAct = act => {
      const next = LINES[act];
      if (!next || next === now) return;
      const first = now === null;
      now = next;
      clearTimeout(timer);
      setLeaving(!first);
      timer = setTimeout(
        () => {
          setLine(next);
          setLeaving(false);
        },
        first ? 0 : LEAVE
      );
    };
    return () => {
      nano.onAct = null;
      clearTimeout(timer);
    };
  }, []);

  // like the bots of the name, letters lean away from a cursor that comes near
  useEffect(() => {
    let stirred = false;
    const move = e => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const close =
        e.clientY > r.top - NEAR &&
        e.clientY < r.bottom + NEAR &&
        window.scrollY < 40;
      if (!close && !stirred) return;
      stirred = close;
      const letters = [...box.current.querySelectorAll('.role-letter')];
      // read everything first, then write
      const spots = letters.map(
        l => l.offsetLeft + l.offsetParent.offsetLeft + l.offsetWidth / 2
      );
      const y = e.clientY - (r.top + r.height / 2);
      letters.forEach((l, i) => {
        const x = e.clientX - (r.left + spots[i]);
        const d = Math.hypot(x, y) || 1;
        const push = close ? Math.max(0, 1 - d / NEAR) ** 2 * 12 : 0;
        l.style.transform = push
          ? `translate(${(-x / d) * push}px, ${(-y / d) * push}px)`
          : '';
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  let i = 0;
  return (
    <div className="absolute inset-x-4 top-[78%] text-center text-[16px] md:text-[21px] font-medium text-[#e6f7fb]">
      <p className="sr-only">{ROLE}</p>
      <div
        ref={box}
        aria-hidden="true"
        className={`relative inline-block ${leaving ? 'role-leaves' : ''}`}
      >
        {line?.split(' ').map((word, n) => (
          <span
            key={`${line}${n}`}
            className="relative inline-block mx-[0.14em]"
          >
            {[...word].map(letter => (
              <span key={i} className="role-letter" style={way(i++)}>
                <span>{letter}</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
};

export default memo(HeroRole);
