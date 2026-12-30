/* What sits beside the phone (above it on small screens) while it is open. */
import { motion } from 'framer-motion';
import { closePhone, setStage, useStage } from '../utils/stage';

const LANGS = [
  ['en', 'EN'],
  ['ar', 'ع'],
];

const PhoneBar = () => {
  const lang = useStage('lang');
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: 0.8 } }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-20 pointer-events-none"
    >
      <div className="hidden sm:block absolute inset-y-0 left-0 w-[420px] bg-gradient-to-r from-[#02070d]/85 to-transparent" />
      <div className="absolute inset-x-3 top-2 h-11 flex items-center justify-between sm:inset-x-auto sm:top-auto sm:left-10 sm:bottom-10 sm:h-auto sm:w-[270px] sm:flex-col sm:items-start sm:gap-4">
        <div className="hidden sm:block">
          <h2 className="text-2xl font-semibold text-white">Temrinak</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#aebed6]">
            The app I am building, running right here. Tap around: log a set,
            add water, browse the exercises. The data is made up and nothing
            you do is saved.
          </p>
        </div>
        <div
          role="group"
          aria-label="App language"
          className="pointer-events-auto flex rounded-full border border-neon/25 bg-[#04101a]/70 backdrop-blur-md p-1"
        >
          {LANGS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStage({ lang: id })}
              aria-pressed={lang === id}
              className={`min-w-11 h-8 rounded-full text-[13px] transition-colors ${
                lang === id
                  ? 'bg-neon text-[#04121c] font-semibold'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="sm:hidden text-[11px] text-[#aebed6]">
          Made-up data, nothing saved
        </span>
        <button
          type="button"
          onClick={closePhone}
          className="pointer-events-auto h-10 px-4 rounded-full border border-neon/25 bg-[#04101a]/70 backdrop-blur-md text-[13px] text-white/80 hover:text-white hover:border-neon/60 transition-colors"
        >
          <span className="hidden sm:inline">Put the phone down</span>
          <span className="sm:hidden">Close</span>
        </button>
      </div>
    </motion.div>
  );
};

export default PhoneBar;
