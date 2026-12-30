import { setSound, useSound } from '../utils/sound';

const BARS = [0.45, 1, 0.65, 0.85];

const SoundToggle = () => {
  const on = useSound();
  return (
    <button
      type="button"
      onClick={() => setSound(!on)}
      aria-pressed={on}
      aria-label={on ? 'Mute sound' : 'Turn sound on'}
      title={on ? 'mute' : 'sound on'}
      className={`site-chrome fixed right-4 md:right-6 bottom-5 z-50 w-11 h-11 rounded-full grid place-items-center bg-[#04101a]/40 backdrop-blur-md border border-neon/15 transition-colors ${
        on ? 'text-neon' : 'text-white/40 hover:text-white/80'
      }`}
    >
      <span className="flex items-center gap-[3px] h-4">
        {BARS.map((h, i) => (
          <span
            key={i}
            className={`w-[2px] rounded-full bg-current origin-center ${on ? 'sound-bar' : ''}`}
            style={{
              height: on ? `${h * 100}%` : '3px',
              animationDelay: `${i * -0.23}s`,
            }}
          />
        ))}
      </span>
    </button>
  );
};

export default SoundToggle;
