import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { canRedo, canUndo, type History } from '../state/history';
import { useApp } from './context';
import { Menu } from './Menu';
import { RedoIcon, ShareIcon, UndoIcon } from './icons';
import { S } from './strings';

/**
 * The header's tool cells. Each label is real text, so on phones, where only the icons
 * fit, CSS hides it visually and it still names the button.
 */
export const Toolbar = memo(function Toolbar({ history }: { history: History }): JSX.Element {
  const { store, commands } = useApp();
  return (
    <div class="toolbar">
      <button
        type="button"
        class="cell"
        title={`${S.undo} (Ctrl+Z)`}
        disabled={!canUndo(history)}
        onClick={() => store.dispatch({ type: 'undo' })}
      >
        <UndoIcon /> <span class="cell-label">{S.undo}</span>
      </button>
      <button
        type="button"
        class="cell"
        title={`${S.redo} (Ctrl+Shift+Z)`}
        disabled={!canRedo(history)}
        onClick={() => store.dispatch({ type: 'redo' })}
      >
        <RedoIcon /> <span class="cell-label">{S.redo}</span>
      </button>
      <button type="button" class="cell cell-primary" onClick={commands.share}>
        <ShareIcon /> <span class="cell-label">{S.share}</span>
      </button>
      <Menu />
    </div>
  );
});
