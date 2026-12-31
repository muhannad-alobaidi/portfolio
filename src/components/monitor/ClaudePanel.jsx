/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { ClaudeIcon, CloseIcon, FilesIcon, SendIcon } from './icons';
import { askClaude } from '../brain/askClaude';
import { answerFromMemory, recall } from '../brain/recall';
import { getProject, LANG_META } from '../../constants/projects';

/*
  Ask Claude: the chat at the side of the editor. Same brain as the robot's
  questions (api/ask.js), but here Claude answers as itself, remembers the last
  few turns, and hands over the project files its answer rests on. If the AI
  can't be reached the site's own notes answer, and the chat says so.

  Stays mounted while closed, so the conversation is still there afterwards.
  Questions also arrive from the terminal and the palette, via `signal`.
*/
const IDEAS = [
  'What has Muhannad built with Flutter?',
  'Tell me about Temrinak',
  'Has Muhannad led a team?',
];

/* the brain's names for the projects -> their files here */
const FILE_OF = {
  'TEMRINAK APP': 'temrinak-app',
  'TEMRINAK WEB': 'temrinak-website',
  'TEMRINAK ADMIN': 'temrinak-admin',
  'GOV E-SERVICES': 'rowad-al-helool',
  'KASHFIA APP': 'kashfia-app',
  'KASHFIA WEB': 'kashfia-website',
  'KASHFIA ADMIN': 'kashfia-dashboard',
  'BAITY APP': 'baity-app',
  'BAITY WEB': 'baity-website',
  'BAITY ADMIN': 'baity-dashboard',
  'FINNAIR CARGO': 'finnair-cargo',
  'FINNAIR.COM': 'finnair',
  SALOMAA: 'salomaa',
  LAGERBLAD: 'lagerblad',
  SOLARFOODS: 'solarfoods',
  'SEK RENEWAL': 'sek',
  'THIS SITE': 'portfolio',
};
const filesOf = paths =>
  paths
    .filter(([category]) => category === 'PROJECTS')
    .map(([, name]) => getProject(FILE_OF[name]))
    .filter(Boolean);

const Turn = ({ turn, openProject }) => (
  <div className="flex flex-col gap-2">
    <p
      dir="auto"
      className="self-end max-w-[90%] px-2.5 py-1.5 rounded-lg bg-ide-active text-ide-strong break-words"
    >
      {turn.q}
    </p>
    <div className="flex gap-2">
      {turn.notes ? (
        <FilesIcon size={13} className="shrink-0 mt-[3px] text-ide-muted" />
      ) : (
        <ClaudeIcon size={13} className="shrink-0 mt-[3px]" />
      )}
      <div className="min-w-0 flex-1">
        {turn.a ? (
          <p dir="auto" className="whitespace-pre-line break-words text-ide-bright">
            {turn.a}
          </p>
        ) : (
          <span className="ask-thinking text-ide-muted">Thinking</span>
        )}
        {!turn.busy && turn.files.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {turn.files.map(p => (
              <button
                key={p.id}
                onClick={() => openProject(p.id)}
                title={`open ${p.folder ? `${p.folder}/` : ''}${p.file}`}
                className="inline-flex items-center gap-1.5 px-2 py-[3px] rounded border border-ide-line text-[10px] text-ide-text hover:border-ide-accent/50 hover:text-ide-accent transition-colors"
              >
                <span
                  className="w-1.5 h-1.5 rounded-[2px]"
                  style={{ background: LANG_META[p.lang]?.color }}
                />
                {p.title}
              </button>
            ))}
          </div>
        )}
        {turn.notes && (
          <p className="mt-1.5 text-[10px] text-ide-muted">
            Claude can’t be reached right now, so this is from the site’s own notes.
          </p>
        )}
      </div>
    </div>
  </div>
);

const ClaudePanel = ({ open, onClose, signal, openProject }) => {
  const [turns, setTurns] = useState([]);
  const [value, setValue] = useState('');
  const running = useRef(null);
  const seen = useRef(0);
  const input = useRef(null);
  const body = useRef(null);
  const count = useRef(0);

  useEffect(() => () => running.current?.abort(), []);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open, signal]);

  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [turns, open]);

  const ask = async text => {
    const q = text.trim().slice(0, 300);
    if (!q) return;
    running.current?.abort();
    const abort = (running.current = new AbortController());
    const id = (count.current += 1);
    const found = recall(q);
    const history = turns
      .filter(t => t.a && !t.busy && !t.notes)
      .slice(-3)
      .map(t => ({ q: t.q, a: t.a }));
    const change = patch =>
      setTurns(all => all.map(t => (t.id === id ? { ...t, ...patch } : t)));

    setValue('');
    // a question asked over an unfinished answer ends that one where it is
    setTurns(all => [
      ...all.filter(t => t.a).map(t => (t.busy ? { ...t, busy: false } : t)),
      { id, q, a: '', busy: true, files: [] },
    ]);

    const timeout = setTimeout(() => abort.abort('slow'), 30000);
    try {
      const a = await askClaude({
        question: q,
        voice: 'claude',
        history,
        signal: abort.signal,
        onNodes: paths => running.current === abort && change({ files: filesOf(paths) }),
        onText: a => running.current === abort && change({ a }),
      });
      if (running.current === abort) change({ a, busy: false });
    } catch {
      if (running.current !== abort) return;
      change({
        a: answerFromMemory(found),
        files: filesOf(found.slice(0, 3).map(f => f.path)),
        busy: false,
        notes: true,
      });
    } finally {
      clearTimeout(timeout);
    }
  };

  // asked from the terminal or the palette
  useEffect(() => {
    if (!signal || signal.seq === seen.current) return;
    seen.current = signal.seq;
    if (signal.text) ask(signal.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signal]);

  return (
    <section
      aria-label="Ask Claude"
      onKeyDown={e => {
        if (e.key !== 'Escape') return;
        e.stopPropagation(); // the next Escape is for the monitor
        onClose();
      }}
      className={`${
        open ? 'flex' : 'hidden'
      } flex-col absolute inset-0 z-20 @5xl:static @5xl:w-[300px] @6xl:w-[340px] @5xl:shrink-0 min-h-0 bg-ide-side @5xl:border-l border-ide-line text-[11.5px] @3xl:text-[12px] leading-relaxed`}
    >
      <header className="flex items-center gap-2 h-8 shrink-0 pl-3 pr-1.5 border-b border-ide-line">
        <ClaudeIcon size={13} />
        <h2 className="text-[11px] font-medium text-ide-strong">Ask Claude</h2>
        {turns.length > 0 && (
          <button
            onClick={() => {
              running.current?.abort();
              running.current = null;
              setTurns([]);
              input.current?.focus();
            }}
            className="ml-auto px-1.5 h-6 rounded text-[10px] text-ide-muted hover:text-ide-strong hover:bg-white/10"
          >
            New chat
          </button>
        )}
        <button
          onClick={onClose}
          aria-label="Close Ask Claude"
          className={`${turns.length ? '' : 'ml-auto'} w-6 h-6 grid place-items-center rounded text-ide-muted hover:text-ide-strong hover:bg-white/10`}
        >
          <CloseIcon size={11} />
        </button>
      </header>

      <div
        ref={body}
        role="log"
        aria-busy={turns.some(t => t.busy)}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain hide-scrollbar p-3"
      >
        {turns.length ? (
          <div className="flex flex-col gap-4">
            {turns.map(t => (
              <Turn key={t.id} turn={t} openProject={openProject} />
            ))}
          </div>
        ) : (
          <div className="min-h-full flex flex-col items-center justify-center gap-3 text-center">
            <ClaudeIcon size={30} />
            <p className="text-ide-bright">Ask me about Muhannad’s work.</p>
            <div className="flex flex-col items-center gap-1.5">
              {IDEAS.map(text => (
                <button
                  key={text}
                  onClick={() => ask(text)}
                  className="px-3 py-1 rounded-full border border-ide-line text-[11px] text-ide-text hover:border-[#D97757]/60 hover:text-ide-strong transition-colors"
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          ask(value);
        }}
        className="m-2.5 mb-1.5 flex items-center h-9 shrink-0 rounded-lg border border-ide-line bg-ide-bg pl-3 pr-1 focus-within:border-[#D97757]/60 transition-colors"
      >
        <input
          ref={input}
          value={value}
          onChange={e => setValue(e.target.value)}
          maxLength={300}
          dir="auto"
          autoComplete="off"
          aria-label="Your question for Claude"
          placeholder={turns.length ? 'Ask a follow-up' : 'Ask a question'}
          className="flex-1 min-w-0 bg-transparent outline-none text-[16px] @3xl:text-[12px] text-ide-strong placeholder:text-ide-muted"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={!value.trim()}
          className="w-7 h-7 grid place-items-center rounded-md text-[#D97757] hover:bg-[#D97757]/15 disabled:opacity-35 transition-colors"
        >
          <SendIcon size={14} />
        </button>
      </form>
      <p className="pb-2 px-3 text-center text-[9.5px] text-ide-muted">
        Claude is AI and can make mistakes.
      </p>
    </section>
  );
};

export default ClaudePanel;
