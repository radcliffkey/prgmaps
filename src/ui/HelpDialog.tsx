import type { JSX } from 'preact';
import { useApp } from './context';
import { Dialog } from './Dialog';
import { S } from './strings';

const Rows = ({ rows }: { rows: [string, string][] }) => (
  <dl class="help-list">
    {rows.map(([k, v]) => (
      <div key={k}>
        <dt>
          <kbd>{k}</kbd>
        </dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

const isMac = (): boolean => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function HelpDialog({ onClose }: { onClose(): void }): JSX.Element {
  const { data, touch } = useApp();
  const { meta } = data;
  return (
    <Dialog title={S.helpTitle} onClose={onClose}>
      <p>{S.helpIntro(meta.kuCount)}</p>
      {touch && (
        <>
          <h3>{S.helpTouchHeading}</h3>
          <Rows rows={S.helpTouch} />
        </>
      )}
      <h3>{S.helpMouseHeading}</h3>
      <Rows rows={S.helpMouse} />
      <h3>{S.helpKeysHeading}</h3>
      <Rows rows={S.helpKeys(isMac() ? '⌘' : 'Ctrl')} />
      <p class="muted small">{S.helpData(meta.popYear, meta.popPreliminary)}</p>
    </Dialog>
  );
}
