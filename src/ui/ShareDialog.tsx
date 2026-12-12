import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Dialog } from './Dialog';
import { S } from './strings';

/** Fallback when the clipboard API is not available: shows the link for manual copying. */
export function ShareDialog({ url, onClose }: { url: string; onClose(): void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Dialog title={S.shareDialogTitle} onClose={onClose}>
      <p class="muted">{S.shareDialogHint}</p>
      <div class="share-row">
        <input ref={ref} readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label={S.shareDialogTitle} />
        <button
          type="button"
          class="btn btn-primary"
          onClick={() => {
            ref.current?.select();
            document.execCommand('copy');
          }}
        >
          {S.copy}
        </button>
      </div>
    </Dialog>
  );
}
