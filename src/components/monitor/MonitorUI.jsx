/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import BootSequence from './BootSequence';
import TitleBar from './TitleBar';
import ActivityBar from './ActivityBar';
import Explorer from './Explorer';
import EditorTabs from './EditorTabs';
import WelcomeView from './WelcomeView';
import ProjectView from './ProjectView';
import Terminal from './Terminal';
import StatusBar from './StatusBar';
import ClaudePanel from './ClaudePanel';
import CommandPalette from './CommandPalette';
import { THEMES, savedTheme, saveTheme } from './themes';
import { CV } from '../../utils/cv';
import { getProject, LANG_META, PROJECTS } from '../../constants/projects';
import { AccountIcon, ClaudeIcon, CodeIcon, ExternalIcon, FilesIcon } from './icons';

/*
  What's on the monitor: a developer's machine, mid-session. Boots once
  per visit, then drops you into "muha-code" — explorer, tabs, a
  code-with-live-preview editor and a terminal that actually answers.
*/
let bootedThisSession = false;

const README = 'readme';

const Dot = ({ color }) => (
  <span className="w-2 h-2 rounded-[2px]" style={{ background: color }} />
);

const MonitorUI = ({ setShowUi, openPhone }) => {
  const [phase, setPhase] = useState(bootedThisSession ? 'ide' : 'boot');
  const [tabs, setTabs] = useState([README]);
  const [activeTab, setActiveTab] = useState(README);
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [termSignal, setTermSignal] = useState(null);
  const [compact, setCompact] = useState(false);
  const [palette, setPalette] = useState(false);
  const [claude, setClaude] = useState(false);
  const [claudeSignal, setClaudeSignal] = useState(null);
  const [theme, setTheme] = useState(savedTheme);
  const seq = useRef(0);
  const rootRef = useRef(null);

  // small monitors (phones / shallow rects) start with the terminal folded
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const { height } = entries[0].contentRect;
      setCompact(height < 440);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== 'ide') return;
    const onKey = e => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey)
        return;
      e.preventDefault();
      setPalette(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const pushTerm = spans => {
    seq.current += 1;
    setTermSignal({ seq: seq.current, lines: [spans] });
  };

  const openProject = id => {
    const p = getProject(id);
    if (!p) return;
    setTabs(t => (t.includes(id) ? t : [...t, id]));
    if (activeTab !== id) {
      pushTerm([
        { c: 'dim', x: '$ ' },
        { c: 'cmd', x: `code ./${p.folder ? `${p.folder}/` : ''}${p.file}` },
        { c: 'ok', x: '  ✓' },
      ]);
    }
    setActiveTab(id);
  };

  const openReadme = () => {
    setTabs(t => (t.includes(README) ? t : [README, ...t]));
    setActiveTab(README);
  };

  /* opens the chat, with a question if there is one */
  const askClaude = text => {
    seq.current += 1;
    setClaudeSignal({ seq: seq.current, text });
    setClaude(true);
  };

  /* on a small screen the chat covers the editor, so it makes way for the file */
  const openFromClaude = id => {
    openProject(id);
    if (rootRef.current?.clientWidth < 1024) setClaude(false);
  };

  const closeTab = id => {
    setTabs(t => {
      const next = t.filter(x => x !== id);
      if (activeTab === id) {
        const idx = t.indexOf(id);
        setActiveTab(next[idx - 1] ?? next[0] ?? null);
      }
      return next;
    });
  };

  const activeProject = activeTab && activeTab !== README ? getProject(activeTab) : null;

  const commands = [
    {
      id: 'claude',
      group: 'Actions',
      label: 'Ask Claude',
      words: 'ai chat question',
      icon: <ClaudeIcon size={13} />,
      run: () => askClaude(''),
    },
    {
      id: 'cv',
      group: 'Actions',
      label: 'Download CV',
      words: 'resume pdf hire',
      icon: <FilesIcon size={13} />,
      run: () => {
        const a = document.createElement('a');
        a.href = CV;
        a.download = CV.slice(1);
        a.click();
      },
    },
    {
      id: 'email',
      group: 'Actions',
      label: 'Send an email',
      detail: 'muhannad.alobaidi@yahoo.com',
      words: 'contact mail hire reach',
      icon: <AccountIcon size={13} />,
      run: () => window.open('mailto:muhannad.alobaidi@yahoo.com', '_self'),
    },
    {
      id: 'linkedin',
      group: 'Actions',
      label: 'Open LinkedIn',
      words: 'contact hire reach social',
      icon: <ExternalIcon size={13} />,
      run: () =>
        window.open('https://www.linkedin.com/in/muhannad-alobaidi/', '_blank', 'noopener'),
    },
    {
      id: 'readme',
      group: 'Files',
      label: 'README.md',
      words: 'home welcome start',
      icon: <Dot color={LANG_META.md.color} />,
      run: openReadme,
    },
    ...PROJECTS.map(p => ({
      id: p.id,
      group: 'Files',
      label: p.title,
      detail: `${p.folder ? `${p.folder}/` : ''}${p.file}`,
      words: `${p.client} ${p.tech.join(' ')}`,
      icon: <Dot color={LANG_META[p.lang]?.color} />,
      run: () => openProject(p.id),
    })),
    ...THEMES.map(t => ({
      id: `theme-${t.id}`,
      group: 'Theme',
      label: `Theme: ${t.label}`,
      detail: t.id === theme ? 'current' : '',
      words: 'color colour dark',
      icon: <Dot color={t.dot} />,
      run: () => {
        setTheme(t.id);
        saveTheme(t.id);
      },
    })),
  ];

  return (
    <div
      ref={rootRef}
      data-theme={theme}
      id="ScreenElements"
      className="@container relative w-full h-full overflow-hidden rounded-[3px] bg-ide-bg"
    >
      {phase === 'boot' ? (
        <BootSequence
          onDone={() => {
            bootedThisSession = true;
            setPhase('ide');
          }}
        />
      ) : (
        <div className="flex flex-col w-full h-full text-ide-text">
          <motion.div
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <TitleBar
              onClose={() => setShowUi(false)}
              onToggleExplorer={() => setExplorerOpen(o => !o)}
              onPalette={() => setPalette(true)}
            />
          </motion.div>

          <div className="relative flex flex-1 min-h-0">
            <motion.div
              initial={{ x: -12, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="flex min-h-0"
            >
              <ActivityBar
                explorerOpen={explorerOpen}
                onToggleExplorer={() => setExplorerOpen(o => !o)}
                onPalette={() => setPalette(true)}
              />
              <Explorer
                open={explorerOpen}
                activeTab={activeTab}
                openProject={openProject}
                openReadme={openReadme}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.16 }}
              className="flex flex-col flex-1 min-w-0 min-h-0"
            >
              <EditorTabs
                tabs={tabs}
                activeTab={activeTab}
                onSelect={setActiveTab}
                onClose={closeTab}
                claudeOpen={claude}
                onClaude={() => setClaude(o => !o)}
              />

              <div className="flex-1 min-h-0 relative">
                {activeTab === README ? (
                  <WelcomeView openProject={openProject} />
                ) : activeProject ? (
                  <ProjectView
                    key={activeProject.id}
                    project={activeProject}
                    openPhone={openPhone}
                  />
                ) : (
                  <div className="h-full grid place-items-center bg-ide-bg">
                    <div className="flex flex-col items-center gap-3 text-center px-6">
                      <CodeIcon size={44} className="text-ide-line" />
                      <p className="text-[11px] @3xl:text-[12px] text-ide-muted">
                        no file open — pick a project from the explorer
                      </p>
                      <button
                        onClick={openReadme}
                        className="font-mono text-[10px] @3xl:text-[11px] text-ide-accent border border-ide-accent/30 rounded px-3 py-1.5 hover:bg-ide-accent/10 transition-colors"
                      >
                        open README.md
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <Terminal
                signal={termSignal}
                openProject={openProject}
                openReadme={openReadme}
                askClaude={askClaude}
                closeUi={() => setShowUi(false)}
                defaultCollapsed={compact}
              />
            </motion.div>

            <ClaudePanel
              open={claude}
              onClose={() => setClaude(false)}
              signal={claudeSignal}
              openProject={openFromClaude}
            />
          </div>

          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <StatusBar project={activeProject} />
          </motion.div>
        </div>
      )}

      {palette && (
        <CommandPalette
          commands={commands}
          onClose={() => setPalette(false)}
          askClaude={askClaude}
        />
      )}

      {/* glass: glare, vignette and faint scanlines over everything */}
      <div className="screen-glass" />
    </div>
  );
};

export default MonitorUI;
