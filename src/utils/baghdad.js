/* What time it is where I work, and what that means for the room. */
import { useEffect, useState } from 'react';
import { smoothstep } from './sceneTransition';

const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Baghdad',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// ?hour=21.5 previews another time of day (dev only)
const forced = import.meta.env.DEV
  ? new URLSearchParams(window.location.search).get('hour')
  : null;

const statusAt = h => {
  if (h < 2) return 'still coding, probably';
  if (h < 8) return 'probably asleep';
  if (h < 9) return 'probably on the first coffee';
  if (h < 17) return 'probably coding now';
  if (h < 19) return 'probably at the gym';
  return 'probably coding something of his own';
};

export function baghdadNow() {
  let clock = format.format(new Date());
  if (forced !== null) {
    const h = Number(forced);
    clock = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  }
  const [hh, mm] = clock.split(':').map(Number);
  const hour = hh + mm / 60;
  const sun = Math.sin(((hour - 6) / 12) * Math.PI); // 1 at noon, < 0 at night
  return {
    clock,
    hour,
    sun,
    day: smoothstep((sun + 0.15) / 0.6), // 0 night .. 1 full daylight
    dusk: Math.exp(-((sun / 0.28) ** 2)), // peaks at sunrise and sunset
    status: statusAt(hour),
  };
}

export function useBaghdad() {
  const [now, setNow] = useState(baghdadNow);
  useEffect(() => {
    const id = setInterval(() => setNow(baghdadNow()), 20000);
    return () => clearInterval(id);
  }, []);
  return now;
}
