import type { JSX, RefObject } from 'preact';
import type { History } from '../state/history';
import { districtNumber, planStats } from '../state/selectors';
import { useApp } from './context';
import { DistrictList } from './DistrictList';
import { formatPeopleShort, formatPercent } from './format';
import { ChevronIcon, CloseIcon, PlusIcon } from './icons';
import { S } from './strings';
import { Summary } from './Summary';
import { Swatch } from './swatch';

const REPO_URL = 'https://github.com/radcliffkey/prgmaps';

interface Props {
  panelRef: RefObject<HTMLElement | null>;
  history: History;
  /** District count of the current-MČ preset while its note is shown. */
  mcNote: number | null;
  onDismissMcNote(): void;
  /** Bottom-sheet layout (phones): the sources scroll with the list instead of taking fixed room. */
  mobile: boolean;
  collapsed: boolean;
  onToggleCollapsed(): void;
}

function CollapsedSummary({ history }: { history: History }): JSX.Element {
  const { data } = useApp();
  const { plan, activeId } = history.present;
  const stats = planStats(plan, data);
  const active = plan.districts.find((d) => d.id === activeId);
  if (active) {
    return (
      <span class="sheet-summary">
        <span class="district-no">{districtNumber(plan, active.id)}</span>
        <Swatch color={active.color} active />
        <strong>{active.name}</strong> {formatPeopleShort(stats.byDistrict.get(active.id)?.pop ?? 0)}
      </span>
    );
  }
  return (
    <span class="sheet-summary">
      {S.assignedKu} <strong>{stats.assignedKu}</strong>/{data.kus.length} · {formatPercent(stats.assignedShare)}
    </span>
  );
}

/** The data sources as a drawing's title block: caption cell on the left, entries on the right. */
function Sources(): JSX.Element {
  const { data } = useApp();
  return (
    <footer class="panel-foot">
      <h2>{S.sources}</h2>
      <ul>
        {data.meta.sources.map((s) => (
          <li key={s.name}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.licence}>
              {s.name}
            </a>
          </li>
        ))}
        <li>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            {S.sourceCode}
          </a>
        </li>
      </ul>
    </footer>
  );
}

export function Panel({ panelRef, history, mcNote, onDismissMcNote, mobile, collapsed, onToggleCollapsed }: Props): JSX.Element {
  const { data, commands } = useApp();
  const state = history.present;
  const stats = planStats(state.plan, data);

  return (
    <aside ref={panelRef} class={`panel${collapsed ? ' is-collapsed' : ''}`} aria-label={S.appTitle}>
      <button
        type="button"
        class="sheet-handle"
        aria-label={collapsed ? S.sheetExpand : S.sheetCollapse}
        aria-expanded={!collapsed}
        onClick={onToggleCollapsed}
      >
        <span class="grip" aria-hidden="true" />
        <CollapsedSummary history={history} />
        <ChevronIcon up={collapsed} />
      </button>

      <div class="panel-scroll">
        {mcNote !== null && (
          <div class="note" role="note">
            <p>{S.mcNote(data.mcSplitCount, mcNote, data.meta.mcCount)}</p>
            <button type="button" class="icon-btn" aria-label={S.close} onClick={onDismissMcNote}>
              <CloseIcon />
            </button>
          </div>
        )}
        <Summary plan={state.plan} stats={stats} activeId={state.activeId} />
        <DistrictList state={state} stats={stats} />
        {mobile && <Sources />}
      </div>

      <div class="panel-action">
        <button type="button" class="btn btn-new" onClick={commands.newDistrict}>
          <PlusIcon /> {S.newDistrict}
          <kbd>N</kbd>
        </button>
      </div>
      {!mobile && <Sources />}
    </aside>
  );
}
