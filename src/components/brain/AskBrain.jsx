/* eslint-disable react/prop-types */
/*
  Ask my brain. The question goes to /api/ask, which streams back an answer
  made only from what is in the graph; its first line names the nodes it used,
  and those light up. If the AI isn't reachable (or has no key yet), the brain
  answers from its own notes instead.

  You ask the little robot in the corner, next to the whole brain; inside a node it
  is `away`, showing you round (guide.js), and what was asked waits here. It is in the World's scene
  (nano/Robot); here are only its speech bubble, a real text field, and the mood
  it should be in. While it thinks, bots fly off to search the brain.
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { answerFromMemory, knownPaths, recall } from './recall';
import { dock, nano } from '../nano/nano';
import { sounds } from '../../utils/sound';

const IDEAS = [
  'What have you built with Flutter?',
  'Have you led a team?',
  'What are you working on now?',
  'How do I reach you?',
];

// long enough for the bots to reach the brain and be seen looking
const LOOK_AROUND = 2300;
const wait = ms => new Promise(done => setTimeout(done, ms));

const useDock = () => {
  const measure = () => dock(window.innerWidth, window.innerHeight);
  const [spot, setSpot] = useState(measure);
  useEffect(() => {
    const onResize = () => setSpot(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return spot;
};

const AskBrain = ({ brain, away }) => {
  const spot = useDock();
  const [open, setOpen] = useState(false);
  const [there, setThere] = useState(false); // the robot, in its corner
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState(null); // { asked, text, busy, notes }
  const running = useRef(null);
  const input = useRef(null);

  useEffect(() => () => running.current?.abort(), []);

  useEffect(() => {
    if (open && !away) input.current?.focus({ preventScroll: true });
  }, [open, away]);

  // the robot acts it out
  const spoken = reply && !reply.busy;
  useEffect(() => {
    if (reply) nano.mood = reply.text ? 'talk' : 'think';
    else nano.mood = open ? 'listen' : 'idle';
    if (!spoken) return;
    const id = setTimeout(() => (nano.mood = 'idle'), Math.min(6000, 1200 + reply.text.length * 18));
    return () => clearTimeout(id);
  }, [open, reply, spoken]);
  useEffect(() => {
    nano.onDock = setThere;
    return () => {
      nano.onDock = null;
      nano.mood = 'idle';
    };
  }, []);

  // the answer stays here, so the camera does too
  const light = paths => brain.current?.light(paths);

  const ask = async text => {
    const asked = text.trim().slice(0, 300);
    if (!asked) return;
    running.current?.abort();
    const abort = (running.current = new AbortController());
    setQuestion('');
    setReply({ asked, text: '', busy: true });
    sounds.note();

    const found = recall(asked);
    light(found.map(f => f.path));

    const timeout = setTimeout(() => abort.abort('slow'), 30000);
    const looked = wait(LOOK_AROUND);
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: asked }),
        signal: abort.signal,
      });
      if (!res.ok || !res.headers.get('content-type')?.startsWith('text/plain'))
        throw new Error(`ask: ${res.status}`);

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let all = '';
      let placed = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        all += value;
        // first line: "NODES: SKILLS / MOBILE; PROJECTS / KASHFIA APP"
        const cut = all.indexOf('\n');
        if (cut < 0) continue;
        const named = all.startsWith('NODES:');
        if (named && !placed) {
          placed = true;
          const paths = knownPaths(
            all.slice(6, cut).split(';').map(s => s.trim())
          );
          if (paths.length) light(paths);
        }
        const body = (named ? all.slice(cut + 1) : all).trimStart();
        if (!body) continue;
        await looked;
        if (running.current !== abort) return;
        setReply({ asked, text: body, busy: true });
      }
      const body = all.replace(/^NODES:.*(\n|$)/, '').trim();
      if (!body) throw new Error('ask: empty');
      await looked;
      if (running.current !== abort) return;
      setReply({ asked, text: body, busy: false });
    } catch {
      await looked;
      // a newer question replaced this one; it owns the panel now
      if (running.current !== abort) return;
      light(found.map(f => f.path));
      setReply({ asked, text: answerFromMemory(found), busy: false, notes: true });
    } finally {
      clearTimeout(timeout);
    }
  };

  const clear = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setReply(null);
    setOpen(false);
    brain.current?.light([]);
  }, [brain]);

  const greet = () => {
    if (open) {
      clear();
      return;
    }
    nano.cheer?.();
    sounds.note();
    setOpen(true);
  };

  if (away) return null;
  return (
    <>
      <button
        type="button"
        onClick={greet}
        aria-expanded={open}
        aria-label={open ? 'Close the questions' : 'Ask my bot a question'}
        className="absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer"
        style={{ left: spot.x, top: spot.y - spot.unit * 0.35, width: spot.unit * 1.1, height: spot.unit * 1.5 }}
      />

      {!open && there && (
        <button
          type="button"
          onClick={greet}
          tabIndex={-1}
          className="ask-bubble absolute z-20 left-[92px] bottom-[64px] md:left-[158px] md:bottom-[88px] px-4 py-2.5 text-left text-[14px] text-[#eaf6fb] hover:border-neon/60"
        >
          Ask me anything
        </button>
      )}

      {open && (
        <div
          onKeyDown={e => e.key === 'Escape' && clear()}
          className="ask-bubble absolute z-20 left-3 right-3 bottom-[128px] md:left-[158px] md:right-auto md:bottom-7 md:w-[370px] p-4"
        >
          <button
            type="button"
            onClick={clear}
            aria-label="Close"
            className="absolute right-1.5 top-1.5 w-9 h-9 grid place-items-center text-white/50 hover:text-white"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.5">
              <path d="M1 1l10 10M11 1L1 11" />
            </svg>
          </button>

          {reply ? (
            <div role="status" aria-live="polite" aria-busy={reply.busy} className="pr-7">
              <p className="text-[12px] text-[#8fb8c9]">{reply.asked}</p>
              <div className="mt-2 max-h-[26vh] md:max-h-[42vh] overflow-y-auto overscroll-contain whitespace-pre-line text-[14px] leading-relaxed text-[#eaf6fb]">
                {reply.text || <span className="ask-thinking">Looking around in there</span>}
              </div>
              {reply.notes && (
                <p className="mt-2 text-[11px] text-[#8fb8c9]">
                  Straight from my notes, without the AI.
                </p>
              )}
            </div>
          ) : (
            <div className="pr-7">
              <p className="text-[14px] text-[#eaf6fb]">What do you want to know?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {IDEAS.map(text => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => ask(text)}
                    className="px-3 py-1.5 rounded-full border border-neon/25 text-[12.5px] text-[#bfe6f2] hover:border-neon/70 hover:text-white transition-colors"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={e => {
              e.preventDefault();
              ask(question);
              input.current?.blur();
            }}
            className="mt-4 flex items-center h-11 rounded-full border border-neon/25 bg-black/25 pl-4 pr-1 focus-within:border-neon/70 transition-colors"
          >
            <input
              ref={input}
              value={question}
              onChange={e => setQuestion(e.target.value)}
              maxLength={300}
              aria-label="Your question"
              placeholder={reply ? 'Ask something else' : 'Or type your own'}
              className="flex-1 min-w-0 bg-transparent outline-none text-[16px] md:text-[14px] text-white placeholder:text-white/45"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-full bg-neon text-[#04121c] text-[13px] font-semibold hover:bg-[#8ff2ff] transition-colors"
            >
              Ask
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default AskBrain;
