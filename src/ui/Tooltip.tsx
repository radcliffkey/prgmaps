import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { HoverInfo } from '../map/interaction';
import type { Observable } from '../state/observable';
import { districtNumber } from '../state/selectors';
import { useApp } from './context';
import { formatPeopleShort, formatPercent0 } from './format';
import { useHistory, useObservable } from './hooks';
import { CloseIcon } from './icons';
import { S } from './strings';
import { Swatch } from './swatch';

const OFFSET = 16;
const EDGE = 8;

/** What a tap on the k.ú. would do, as the card's button label. */
function tapActionLabel(ownerId: string | undefined, activeId: string | null, names: Map<string, string>): string {
  if (activeId !== null) {
    const active = names.get(activeId) ?? '';
    return ownerId === activeId ? S.tapRemove(active) : S.tapAdd(active);
  }
  return ownerId === undefined ? S.tapStart : S.tapActivate(names.get(ownerId) ?? '');
}

function TooltipBody({ info, onClose }: { info: HoverInfo; onClose(): void }): JSX.Element | null {
  const { store, data } = useApp();
  const { plan, activeId } = useHistory(store).present;
  const ref = useRef<HTMLDivElement>(null);

  // The hover tooltip follows the pointer and flips at the map edges; the card is docked by CSS.
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    if (info.card) {
      // A tap shows the hover tooltip first (the browser's compatibility mousemove), and the
      // card reuses its element: the position it was given would beat the dock.
      el.style.removeProperty('left');
      el.style.removeProperty('top');
      return;
    }
    const { width, height } = el.getBoundingClientRect();
    const bounds = parent.getBoundingClientRect();
    let left = info.x + OFFSET;
    let top = info.y + OFFSET;
    if (left + width > bounds.width - EDGE) left = info.x - OFFSET - width;
    if (top + height > bounds.height - EDGE) top = info.y - OFFSET - height;
    el.style.left = `${Math.max(EDGE, left)}px`;
    el.style.top = `${Math.max(EDGE, top)}px`;
    el.style.visibility = 'visible';
  }, [info]);

  const ku = data.kus[info.index];
  if (!ku) return null;
  const ownerId = plan.assign[ku.kod];
  const owner = plan.districts.find((d) => d.id === ownerId);
  const names = new Map(plan.districts.map((d) => [d.id, d.name]));

  return (
    <div
      ref={ref}
      class={`tooltip${info.card ? ' is-card' : ''}`}
      style={info.card ? undefined : { visibility: 'hidden' }}
      role={info.card ? 'group' : undefined}
      aria-label={info.card ? ku.nazev : undefined}
      aria-hidden={info.card ? undefined : true}
    >
      <div class="tooltip-head">
        <span class="tooltip-name">{ku.nazev}</span>
        <span class="tooltip-code">{S.kuCode(ku.kod)}</span>
        {info.card && (
          <button type="button" class="icon-btn tooltip-close" aria-label={S.close} onClick={onClose}>
            <CloseIcon />
          </button>
        )}
      </div>
      <div class="tooltip-pop">{formatPeopleShort(ku.pop)}</div>
      <div class="tooltip-district">
        {owner ? (
          <>
            <span class="district-no">{districtNumber(plan, owner.id)}</span>
            <Swatch color={owner.color} active={owner.id === activeId} />
            <span class="tooltip-owner">{owner.name}</span>
          </>
        ) : (
          <span class="muted">{S.tooltipUnassigned}</span>
        )}
      </div>
      <div class="tooltip-today">{S.tooltipToday(ku.mcMajority, formatPercent0(ku.mcShare), ku.mcSplit)}</div>
      {info.card && (
        <button type="button" class="btn btn-primary tooltip-action" onClick={() => store.dispatch({ type: 'toggleKu', kod: ku.kod })}>
          {tapActionLabel(ownerId, activeId, names)}
        </button>
      )}
    </div>
  );
}

/** Hover tooltip (mouse) or info card with an action (touch) for one k.ú. */
export function Tooltip({ hover }: { hover: Observable<HoverInfo | null> }): JSX.Element | null {
  const { map } = useApp();
  const info = useObservable(hover);
  if (!info) return null;
  return <TooltipBody info={info} onClose={() => map?.closeCard()} />;
}
