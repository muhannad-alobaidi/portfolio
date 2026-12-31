/* eslint-disable react/prop-types */
import { CloseIcon, GearIcon, SearchIcon } from './icons';
import { MOD_K } from './keys';

const MENU = ['File', 'Edit', 'Selection', 'View', 'Go', 'Run', 'Terminal', 'Help'];

/*
  Window chrome: traffic lights (red actually closes, green toggles the
  explorer), fake menu, the title as the way into the command palette, and an
  explicit ✕ on the right for non-mac folks.
*/
const TitleBar = ({ onClose, onToggleExplorer, onPalette }) => {
  return (
    <div className="relative flex items-center h-7 @3xl:h-8 px-2.5 gap-3 bg-ide-chrome border-b border-ide-line select-none shrink-0">
      <div className="flex items-center gap-1.5 group/lights">
        <button
          onClick={onClose}
          title="close"
          className="w-2.5 h-2.5 @3xl:w-3 @3xl:h-3 rounded-full bg-[#ff5f57] grid place-items-center text-transparent group-hover/lights:text-black/60 text-[7px] leading-none font-bold"
        >
          ×
        </button>
        <span
          title="minimize (it’s decorative, like most minimize buttons)"
          className="w-2.5 h-2.5 @3xl:w-3 @3xl:h-3 rounded-full bg-[#febc2e] grid place-items-center text-transparent group-hover/lights:text-black/60 text-[7px] leading-none font-bold"
        >
          −
        </span>
        <button
          onClick={onToggleExplorer}
          title="toggle sidebar"
          className="w-2.5 h-2.5 @3xl:w-3 @3xl:h-3 rounded-full bg-[#28c840] grid place-items-center text-transparent group-hover/lights:text-black/60 text-[7px] leading-none font-bold"
        >
          +
        </button>
      </div>

      <nav className="hidden @5xl:flex items-center gap-3 text-[10.5px] text-ide-muted">
        {MENU.map(m => (
          <span key={m} className="hover:text-ide-bright cursor-default">
            {m}
          </span>
        ))}
      </nav>

      <button
        onClick={onPalette}
        aria-label="Search files and commands"
        aria-keyshortcuts="Meta+K Control+K"
        className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2 h-5 @3xl:h-[22px] px-2.5 max-w-[46%] rounded-md border border-ide-line bg-ide-side font-mono text-[9px] @3xl:text-[10.5px] text-ide-muted hover:text-ide-bright hover:border-ide-faint transition-colors"
      >
        <SearchIcon size={11} className="shrink-0" />
        <span className="truncate">~/projects — muha-code</span>
        <kbd className="hidden @3xl:inline shrink-0 text-[9px] text-ide-faint">{MOD_K}</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 text-ide-muted">
        <span className="hidden @3xl:grid w-6 h-6 place-items-center" title="settings">
          <GearIcon size={13} />
        </span>
        <button
          onClick={onClose}
          title="close (Esc)"
          className="w-6 h-6 grid place-items-center rounded hover:bg-[#ff5f57]/80 hover:text-white transition-colors"
        >
          <CloseIcon size={12} />
        </button>
      </div>
    </div>
  );
};

export default TitleBar;
