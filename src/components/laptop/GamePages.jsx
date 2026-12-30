/* eslint-disable react/prop-types */
/*
  The pages of the game on the laptop's screen (canvas/Laptop.jsx puts them
  there). Sized by their own box, not the window: on a phone they get most of it.
*/
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sounds } from '../../utils/sound';
import { ART, CHAPTERS, COUNTS, FACTIONS, HEROES, LOG, PARTS } from './game';

const GOLD = 'text-[#f1d9a4]';
const SOFT = 'text-[#b9c6d8]';
const PANEL = 'rounded-lg border border-[#e8c478]/20 bg-[#070d1e]/70';

const Img = ({ src, alt = '', className }) => (
  <img src={`${ART}${src}.webp`} alt={alt} draggable="false" className={className} />
);

const Game = ({ go }) => (
  <div className="min-h-full flex flex-col justify-end gap-5 @3xl:gap-7">
    <div>
      <p className={`text-[13px] ${SOFT}`}>Sneak peek, in development</p>
      <h2 className={`mt-1 text-4xl @3xl:text-6xl font-semibold ${GOLD}`}>Two Rivers</h2>
      <p className="mt-3 max-w-[54ch] text-sm @3xl:text-base leading-relaxed text-[#e3ebf5]">
        A tower defense and hero collection game set in the myths of Mesopotamia. Monsters march for
        the Tablet. You choose the heroes, and where they stand. I am building it in Unity.
      </p>
    </div>
    <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-2 @3xl:gap-3">
      {[
        [COUNTS.heroes, 'heroes in the game', 'Heroes'],
        [COUNTS.monsters, 'monsters and bosses', 'Monsters'],
        [COUNTS.stages, 'campaign stages', 'World'],
        [COUNTS.factions, 'factions', 'Heroes'],
      ].map(([n, label, page]) => (
        <button
          key={label}
          type="button"
          onClick={() => go(page)}
          className={`${PANEL} px-4 py-3 text-left transition-colors hover:border-[#e8c478]/60`}
        >
          <b className={`block text-2xl @3xl:text-3xl font-semibold ${GOLD}`}>{n}</b>
          <span className={`text-[13px] ${SOFT}`}>{label}</span>
        </button>
      ))}
    </div>
  </div>
);

const Heroes = () => {
  const [hero, setHero] = useState(HEROES[0]);
  return (
    <div className="flex flex-col @2xl:flex-row gap-4 @3xl:gap-6 @2xl:h-full">
      <div className="flex @2xl:flex-col gap-4 @2xl:w-[30%] shrink-0">
        <div className="relative w-28 @2xl:w-full aspect-[360/500] shrink-0 @2xl:max-h-[62%] rounded-lg overflow-hidden border border-[#e8c478]/50">
          <AnimatePresence initial={false}>
            <motion.div
              key={hero.id}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute inset-0"
            >
              <Img src={`heroes/${hero.id}`} alt={hero.name} className="w-full h-full object-cover object-top" />
            </motion.div>
          </AnimatePresence>
        </div>
        <div aria-live="polite">
          <h3 className={`text-xl @3xl:text-2xl font-semibold leading-tight ${GOLD}`}>{hero.name}</h3>
          <p lang="ar" dir="rtl" className="text-left text-base text-white/80">{hero.ar}</p>
          <p className="mt-1.5 flex items-center gap-2 text-[13px] text-white/85">
            <Img src={`heroes/faction_${hero.faction}`} className="w-6 h-6" />
            {FACTIONS[hero.faction]}, {hero.role}
          </p>
          <p className={`mt-1.5 text-[13px] leading-relaxed ${SOFT}`}>{hero.text}</p>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className={`mb-3 text-[13px] ${SOFT}`}>
          {HEROES.length} of the {COUNTS.heroes} in the game so far. {COUNTS.planned} are planned for launch.
        </p>
        <div className="grid grid-cols-4 @xl:grid-cols-5 gap-2">
          {HEROES.map(h => (
            <button
              key={h.id}
              type="button"
              aria-label={h.name}
              aria-pressed={h === hero}
              onClick={() => {
                sounds.tap();
                setHero(h);
              }}
              className={`aspect-[5/6] overflow-hidden rounded-md border transition duration-300 ${
                h === hero ? 'border-[#f1d9a4]' : 'border-white/10 opacity-70 hover:opacity-100'
              }`}
            >
              <Img src={`heroes/${h.id}`} className="w-full h-full object-cover object-top" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const Monsters = () => (
  <div className="grid grid-cols-1 @2xl:grid-cols-2 @2xl:grid-rows-2 @2xl:h-full gap-3 @3xl:gap-4">
    {CHAPTERS.map(({ band, boss: [id, name, text], monsters }) => (
      <section key={band} className={`${PANEL} p-3 @3xl:p-4 min-h-0 flex gap-4`}>
        <Img src={`monsters/${id}`} alt={name} className="w-24 h-24 @2xl:w-[42%] @2xl:h-full object-cover rounded-md shrink-0" />
        <div className="min-w-0 flex-1 flex flex-col">
          <h3 className={`text-lg @3xl:text-2xl font-semibold leading-tight ${GOLD}`}>{name}</h3>
          <p className={`mt-0.5 text-[13px] leading-snug ${SOFT}`}>{text}</p>
          <p className="mt-auto pt-2 mb-1.5 text-[13px] text-white/85">{band}</p>
          <div className="flex gap-1.5">
            {monsters.map(([m, label]) => (
              <Img key={m} src={`monsters/${m}`} alt={label} className="min-w-0 flex-1 max-w-14 rounded" />
            ))}
          </div>
        </div>
      </section>
    ))}
  </div>
);

const World = () => {
  const [at, setAt] = useState(0);
  const [board, setBoard] = useState(false);
  const chapter = CHAPTERS[at];
  const src = `world/${board ? 'stage' : 'map'}${at + 1}`;
  return (
    <div className="flex flex-col gap-3 @2xl:h-full">
      <div className="relative w-full aspect-[4/5] @2xl:aspect-auto @2xl:flex-1 min-h-0 overflow-hidden rounded-lg border border-[#e8c478]/30">
        <AnimatePresence initial={false}>
          <motion.div
            key={src}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="absolute inset-0"
          >
            <Img
              src={src}
              alt={`${board ? 'A battle board' : 'The map'} of ${chapter.land}`}
              className="w-full h-full object-cover"
            />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-x-0 bottom-0 p-3 @3xl:p-4 flex items-end justify-between gap-3 bg-gradient-to-t from-[#050a18]/95 to-transparent">
          <div>
            <h3 className={`text-lg @3xl:text-xl font-semibold leading-tight ${GOLD}`}>{chapter.land}</h3>
            <p className="text-[13px] text-[#dbe5f1]">
              Chapter {at + 1}, {chapter.stages} stages
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBoard(b => !b)}
            className="shrink-0 h-9 px-3.5 rounded-full border border-[#e8c478]/50 bg-[#070d1e]/85 text-[13px] text-white/90 hover:border-[#f1d9a4]"
          >
            {board ? 'See the map' : 'See a battle board'}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2 shrink-0">
        {CHAPTERS.map((c, i) => (
          <button
            key={c.land}
            type="button"
            aria-label={c.land}
            aria-pressed={i === at}
            onClick={() => setAt(i)}
            className={`h-12 @3xl:h-16 overflow-hidden rounded-md border transition duration-300 ${
              i === at ? 'border-[#f1d9a4]' : 'border-white/10 opacity-60 hover:opacity-100'
            }`}
          >
            <Img src={`world/map${i + 1}`} className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
};

const STATE = {
  done: ['In the game', 'bg-[#7fd6a4]'],
  now: ['Working on it', 'bg-[#f1c469]'],
  next: ['Later', 'bg-white/25'],
};
const Progress = () => (
  <div className="flex flex-col gap-4 @3xl:gap-5 @2xl:min-h-full">
    <div>
      <p className="flex justify-between text-sm text-white/90">
        <span>Heroes</span>
        <span>
          {COUNTS.heroes} of {COUNTS.planned}
        </span>
      </p>
      <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden">
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: COUNTS.heroes / COUNTS.planned }}
          transition={{ duration: 1.6, ease: [0.22, 0.7, 0.2, 1] }}
          className="h-full origin-left bg-gradient-to-r from-[#b98a3a] to-[#f1d9a4]"
        />
      </div>
    </div>
    <div className="flex-1 grid @2xl:grid-cols-[3fr_2fr] gap-4 @3xl:gap-5">
      <ul className={`${PANEL} px-4 py-1 flex flex-col divide-y divide-white/[0.07]`}>
        {PARTS.map(([text, state]) => (
          <li key={text} className="flex-1 py-2 flex items-center gap-3 text-[13px] text-white/90">
            <i className={`w-2 h-2 rounded-full shrink-0 ${STATE[state][1]}`} />
            <span className="flex-1">{text}</span>
            <span className={`shrink-0 ${SOFT}`}>{STATE[state][0]}</span>
          </li>
        ))}
      </ul>
      <ol className="ml-1.5 border-l border-[#e8c478]/30 flex flex-col justify-between gap-3">
        {LOG.map(([day, text]) => (
          <li key={day} className="relative pl-5 text-[13px] text-white/90">
            <i className="absolute -left-[4.5px] top-1.5 w-2 h-2 rounded-full bg-[#e8c478]" />
            <b className={`block font-medium ${GOLD}`}>{day}</b>
            {text}
          </li>
        ))}
      </ol>
    </div>
  </div>
);

const PAGES = { 'The game': Game, Heroes, Monsters, World, Progress };

const GamePages = ({ close }) => {
  const [page, setPage] = useState('The game');
  const Page = PAGES[page];
  const first = page === 'The game';
  const go = to => {
    sounds.tap();
    setPage(to);
  };
  return (
    <div className="@container relative w-full h-full overflow-hidden bg-[#050a18] text-white">
      {['gate', 'night'].map(art => (
        <Img
          key={art}
          src={art}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
            (art === 'gate') === first ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div
        className={`absolute inset-0 transition-colors duration-700 ${first ? 'bg-transparent' : 'bg-[#050a18]/55'}`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#050a18]/95 via-[#050a18]/45 to-[#050a18]/70" />
      <div className="relative h-full flex flex-col">
        <header className="shrink-0 flex items-center gap-2 pl-2 pr-2 @3xl:px-5 h-13 border-b border-[#e8c478]/15">
          <nav aria-label="Two Rivers" className="flex-1 min-w-0 flex overflow-x-auto hide-scrollbar">
            {Object.keys(PAGES).map(name => (
              <button
                key={name}
                type="button"
                aria-current={name === page ? 'page' : undefined}
                onClick={e => {
                  go(name);
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }}
                className={`relative h-13 px-2 @3xl:px-4 shrink-0 text-[13px] @3xl:text-sm transition-colors ${
                  name === page ? GOLD : 'text-white/70 hover:text-white'
                }`}
              >
                {name}
                {name === page && (
                  <motion.i layoutId="game-tab" className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#e8c478]" />
                )}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={close}
            aria-label="Close the laptop view"
            className="shrink-0 w-10 h-10 grid place-items-center rounded-full text-white/75 hover:text-white hover:bg-white/10"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M3 3l10 10M13 3L3 13" />
            </svg>
          </button>
        </header>
        <motion.main
          key={page}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 @3xl:p-6"
        >
          <Page go={go} />
        </motion.main>
      </div>
    </div>
  );
};

export default GamePages;
