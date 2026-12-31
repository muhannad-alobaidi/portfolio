/*
  One question to /api/ask, for the robot (AskBrain) and for the editor on the
  monitor. The answer streams in through `onText`, always as the whole text so
  far; `onNodes` gets the parts of the graph it rests on, as soon as they are
  known. Resolves with the full answer, and throws when there isn't one.
*/
import { knownPaths } from './recall';

export async function askClaude({ question, voice, history, signal, onNodes, onText }) {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question, voice, history }),
    signal,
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
      onNodes?.(
        knownPaths(
          all
            .slice(6, cut)
            .split(';')
            .map(s => s.trim())
        )
      );
    }
    const body = (named ? all.slice(cut + 1) : all).trimStart();
    if (body) await onText?.(body);
  }
  const body = all.replace(/^NODES:.*(\n|$)/, '').trim();
  if (!body) throw new Error('ask: empty');
  return body;
}
