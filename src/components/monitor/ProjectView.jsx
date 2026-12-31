/* eslint-disable react/prop-types */
import { useState } from 'react';
import CodeBlock from './CodeBlock';
import DeviceFrame from './DeviceFrame';
import { ExternalIcon, CodeIcon, ChevronIcon } from './icons';

/*
  A project tab: the generated "source file" on the left, a rendered
  preview (device frame + details) on the right — like a markdown editor
  with live preview. Below @5xl the code collapses behind a toggle.
*/
const StatusBadge = ({ status }) => {
  const live = status === 'live';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-[3px] rounded-full font-mono text-[8.5px] @3xl:text-[9.5px] tracking-wider uppercase border ${
        live
          ? 'border-[#62de8a]/40 text-[#62de8a] bg-[#62de8a]/10'
          : 'border-ide-accent/40 text-ide-accent bg-ide-accent/10'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full animate-pulse ${
          live ? 'bg-[#62de8a]' : 'bg-ide-accent'
        }`}
      />
      {status}
    </span>
  );
};

const Details = ({ project, openPhone }) => (
  <div className="flex flex-col gap-3 @3xl:gap-4">
    <div className="flex items-center gap-2 flex-wrap">
      <StatusBadge status={project.status} />
      <span className="font-mono text-[9px] @3xl:text-[10px] text-ide-faint">
        {project.client} · {project.year} · {project.role}
      </span>
    </div>

    <DeviceFrame project={project} />
    {project.playable && (
      <button
        onClick={openPhone}
        className="self-center px-4 py-2 rounded-full bg-ide-accent text-ide-on-accent text-[11px] @3xl:text-[13px] font-semibold hover:bg-ide-accent-hi transition-colors"
      >
        Open it on the phone
      </button>
    )}

    <div>
      <h1 className="text-base @3xl:text-xl @6xl:text-2xl font-semibold text-ide-strong tracking-tight">
        {project.title}
      </h1>
      <p className="mt-1.5 text-[11px] @3xl:text-[12.5px] leading-relaxed text-ide-soft">
        {project.description}
      </p>
    </div>

    <ul className="flex flex-col gap-1">
      {project.highlights.map(h => (
        <li
          key={h}
          className="flex items-start gap-2 text-[10.5px] @3xl:text-[12px] text-ide-text"
        >
          <span className="text-[#62de8a] font-mono mt-px">✓</span>
          {h}
        </li>
      ))}
    </ul>

    <div className="flex flex-wrap gap-1.5">
      {project.tech.map(t => (
        <span
          key={t}
          className="px-2 py-[3px] rounded border border-ide-line bg-ide-side font-mono text-[9px] @3xl:text-[10px] text-ide-soft hover:text-ide-accent hover:border-ide-accent/40 transition-colors"
        >
          {t}
        </span>
      ))}
    </div>

    <div className="flex items-center gap-2 flex-wrap pb-1">
      {project.links?.preview ? (
        <a
          href={project.links.preview}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-ide-accent text-ide-on-accent text-[10px] @3xl:text-[11px] font-semibold hover:bg-ide-accent-hi transition-colors"
        >
          <ExternalIcon size={11} />
          {project.id === 'portfolio' ? 'you are here' : 'visit live'}
        </a>
      ) : (
        <span className="font-mono text-[9px] @3xl:text-[10px] text-ide-faint border border-dashed border-ide-line rounded px-2.5 py-1.5">
          internal product — no public link yet
        </span>
      )}
      {project.links?.github && (
        <a
          href={project.links.github}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-ide-line text-[10px] @3xl:text-[11px] text-ide-text hover:border-ide-accent/40 hover:text-ide-accent transition-colors"
        >
          <CodeIcon size={11} />
          source
        </a>
      )}
    </div>
  </div>
);

const ProjectView = ({ project, openPhone }) => {
  const [showSource, setShowSource] = useState(false);

  return (
    <div className="h-full bg-ide-bg">
      {/* wide: split editor — code left, preview right */}
      <div className="hidden @5xl:flex h-full">
        <div className="w-[42%] h-full overflow-y-auto overscroll-contain hide-scrollbar bg-ide-side border-r border-ide-line">
          <CodeBlock project={project} />
        </div>
        <div className="flex-1 h-full overflow-y-auto overscroll-contain hide-scrollbar">
          <div className="max-w-[760px] mx-auto px-6 py-5">
            <Details project={project} openPhone={openPhone} />
          </div>
        </div>
      </div>

      {/* narrow: preview first, source behind a toggle */}
      <div className="@5xl:hidden h-full overflow-y-auto overscroll-contain hide-scrollbar">
        <div className="px-3 @3xl:px-6 py-3 @3xl:py-5">
          <Details project={project} openPhone={openPhone} />
          <button
            onClick={() => setShowSource(s => !s)}
            className="mt-3 inline-flex items-center gap-1.5 font-mono text-[9.5px] @3xl:text-[10.5px] text-ide-muted hover:text-ide-accent transition-colors"
          >
            <ChevronIcon open={showSource} size={9} />
            <span>{'{ }'} view source</span>
          </button>
          {showSource && (
            <div className="mt-2 rounded-md border border-ide-line bg-ide-side overflow-hidden">
              <CodeBlock project={project} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectView;
