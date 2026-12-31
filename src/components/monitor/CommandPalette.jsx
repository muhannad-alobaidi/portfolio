/* eslint-disable react/prop-types */
import { useEffect, useId, useRef, useState } from 'react';
import { ClaudeIcon, SearchIcon } from './icons';

/*
  Cmd/Ctrl+K: one box that finds every file and action in the editor. Whatever
  is typed can also go to Claude, always the last row, so there is no dead end.

  A command: { id, group, label, detail, words, icon, run }.
*/
/* every word typed has to be somewhere; names that start with it come first */
const search = (commands, query) => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return commands;
  return commands
    .map((command, i) => {
      const label = command.label.toLowerCase();
      const all = `${label} ${command.detail || ''} ${command.words || ''}`.toLowerCase();
      if (!terms.every(t => all.includes(t))) return null;
      const rank = label.startsWith(terms[0]) ? 0 : label.includes(terms[0]) ? 1 : 2;
      return { command, rank, i };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map(found => found.command);
};

const CommandPalette = ({ commands, onClose, askClaude }) => {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef(null);
  const active = useRef(null);
  const listId = useId();

  // give the focus back to where it was, unless a command took it elsewhere
  const cameFrom = useRef(null);
  useEffect(() => {
    cameFrom.current ??= document.activeElement;
    input.current?.focus({ preventScroll: true });
  }, []);
  const dismiss = () => {
    onClose();
    cameFrom.current?.focus?.({ preventScroll: true });
  };

  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest' });
  }, [at, query]);

  const typed = query.trim();
  const rows = search(commands, typed);
  if (typed)
    rows.push({
      id: 'ask-typed',
      label: `Ask Claude: “${typed}”`,
      icon: <ClaudeIcon size={13} />,
      run: () => askClaude(typed),
    });
  const current = Math.min(at, rows.length - 1);

  const run = command => {
    onClose();
    command.run();
  };

  const onKeyDown = e => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.stopPropagation(); // or it would switch the monitor off
      dismiss();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const way = e.key === 'ArrowDown' ? 1 : -1;
      setAt((current + way + rows.length) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(rows[current]);
    } else if (e.key === 'Tab') {
      e.preventDefault(); // the arrows move through the list
    }
  };

  return (
    <div className="absolute inset-0 z-60 bg-black/35" onMouseDown={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
        onMouseDown={e => {
          e.stopPropagation();
          if (e.target !== input.current) e.preventDefault(); // keep the focus in the box
        }}
        className="palette-in absolute top-2 left-1/2 -translate-x-1/2 w-[min(94%,480px)] max-h-[calc(100%-1rem)] flex flex-col rounded-lg border border-ide-line bg-ide-side shadow-[0_18px_60px_rgba(0,0,0,0.6)] overflow-hidden"
      >
        <div className="flex items-center gap-2 h-10 shrink-0 px-3 border-b border-ide-line text-ide-muted">
          <SearchIcon size={14} />
          <input
            ref={input}
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setAt(0);
            }}
            maxLength={300}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={`${listId}-${current}`}
            aria-label="Search files and commands"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search, or ask a question"
            className="flex-1 min-w-0 bg-transparent outline-none text-[16px] @3xl:text-[12.5px] text-ide-strong placeholder:text-ide-muted"
          />
          <kbd className="text-[9.5px]">esc</kbd>
        </div>

        <div
          id={listId}
          role="listbox"
          aria-label="Files and commands"
          className="max-h-[320px] min-h-0 overflow-y-auto overscroll-contain hide-scrollbar p-1"
        >
          {rows.map((c, i) => (
            <div key={c.id} role="presentation">
              {!typed && c.group !== rows[i - 1]?.group && (
                <div role="presentation" className="px-2 pt-2 pb-1 text-[9.5px] text-ide-muted">
                  {c.group}
                </div>
              )}
              <div
                id={`${listId}-${i}`}
                ref={i === current ? active : null}
                role="option"
                aria-selected={i === current}
                onMouseMove={() => i !== current && setAt(i)}
                onClick={() => run(c)}
                className={`flex items-center gap-2.5 h-7 px-2 rounded cursor-pointer text-[11.5px] ${
                  i === current ? 'bg-ide-active text-ide-strong' : 'text-ide-text'
                }`}
              >
                <span className="w-4 grid place-items-center shrink-0 text-ide-muted">{c.icon}</span>
                <span className="truncate">{c.label}</span>
                {c.detail && (
                  <span className="ml-auto pl-3 shrink-0 max-w-[50%] truncate font-mono text-[9.5px] text-ide-muted">
                    {c.detail}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
