import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { PRESET_IDS } from '../state/presets';
import { useApp } from './context';
import { useDismiss } from './hooks';
import { DownloadIcon, HelpIcon, MapIcon, MoreIcon, UndoIcon, UploadIcon } from './icons';
import { S } from './strings';

export function Menu(): JSX.Element {
  const { commands, hasBackup } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, () => setOpen(false), open);
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div class="menu-wrap" ref={ref}>
      <button
        type="button"
        class="cell cell-icon"
        aria-label={S.more}
        title={S.more}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon />
      </button>
      {open && (
        <div class="menu" role="menu">
          <div class="menu-heading">{S.presetsHeading}</div>
          {PRESET_IDS.map((id) => (
            <button key={id} type="button" role="menuitem" onClick={run(() => commands.applyPreset(id))}>
              <MapIcon /> {S.preset[id]}
            </button>
          ))}
          <hr />
          <button type="button" role="menuitem" onClick={run(commands.exportJson)}>
            <DownloadIcon /> {S.exportJson}
          </button>
          <button type="button" role="menuitem" onClick={run(commands.importJson)}>
            <UploadIcon /> {S.importJson}
          </button>
          {hasBackup && (
            <button type="button" role="menuitem" onClick={run(commands.restoreBackup)}>
              <UndoIcon /> {S.restoreBackup}
            </button>
          )}
          <hr />
          <button type="button" role="menuitem" onClick={run(commands.showHelp)}>
            <HelpIcon /> {S.help}
            <kbd>?</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
