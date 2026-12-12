import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { canRedo, canUndo, type History } from '../state/history';
import { useApp } from './context';
import { Menu } from './Menu';
import { RedoIcon, ShareIcon, UndoIcon } from './icons';
import { S } from './strings';

export const Toolbar = memo(function Toolbar({ history }: { history: History }): JSX.Element {
  const { store, commands } = useApp();
  return (
    <div class="toolbar">
      <button
        type="button"
        class="icon-btn"
        aria-label={S.undo}
        title={`${S.undo} (Ctrl+Z)`}
        disabled={!canUndo(history)}
        onClick={() => store.dispatch({ type: 'undo' })}
      >
        <UndoIcon />
      </button>
      <button
        type="button"
        class="icon-btn"
        aria-label={S.redo}
        title={`${S.redo} (Ctrl+Shift+Z)`}
        disabled={!canRedo(history)}
        onClick={() => store.dispatch({ type: 'redo' })}
      >
        <RedoIcon />
      </button>
      <button type="button" class="btn btn-primary" onClick={commands.share}>
        <ShareIcon /> {S.share}
      </button>
      <Menu />
    </div>
  );
});
