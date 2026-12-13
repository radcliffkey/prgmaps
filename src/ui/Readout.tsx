import type { JSX } from 'preact';
import type { Observable } from '../state/observable';
import { districtNumber } from '../state/selectors';
import { useApp } from './context';
import { useHistory, useObservable } from './hooks';
import { S } from './strings';
import { Swatch } from './swatch';

function ReadoutBody({ index }: { index: number }): JSX.Element | null {
  const { store, data } = useApp();
  const { plan } = useHistory(store).present;
  const ku = data.kus[index];
  if (!ku) return null;
  const owner = plan.districts.find((d) => d.id === plan.assign[ku.kod]);
  return (
    // Not a live region: it changes with every pan, which would drown a screen reader.
    <div class="readout" role="note" aria-label={S.readoutLabel}>
      <span class="readout-code">{S.kuCode(ku.kod)}</span>
      <strong class="readout-name">{ku.nazev}</strong>
      {owner && (
        <span class="readout-district">
          <span class="district-no">{districtNumber(plan, owner.id)}</span>
          <Swatch color={owner.color} />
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
