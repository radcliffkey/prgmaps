import type { JSX } from 'preact';
import type { Observable } from '../state/observable';
import { useApp } from './context';
import { useHistory, useObservable } from './hooks';
import { S } from './strings';

function ReadoutBody({ index }: { index: number }): JSX.Element | null {
  const { store, data } = useApp();
  const { plan } = useHistory(store).present;
  const ku = data.kus[index];
  if (!ku) return null;
  const owner = plan.districts.find((d) => d.id === plan.assign[ku.kod]);
  return (
    <div class="readout" aria-label={S.readoutLabel}>
      <strong>{ku.nazev}</strong>
      {owner && (
        <span class="readout-district">
          <span class="dot" style={{ background: owner.color }} />
          {owner.name}
        </span>
      )}
    </div>
  );
}

/** Names the k.ú. in the middle of the view when zoomed in too far for any k.ú. label to be visible. */
export function Readout({ centerKu }: { centerKu: Observable<number | null> }): JSX.Element | null {
  const index = useObservable(centerKu);
  return index === null ? null : <ReadoutBody index={index} />;
}
