import type { JSX, RefObject } from 'preact';
import type { History } from '../state/history';
import { planStats } from '../state/selectors';
import { useApp } from './context';
import { DistrictList } from './DistrictList';
import { formatPeopleShort, formatPercent } from './format';
import { ChevronIcon, CloseIcon, PlusIcon } from './icons';
import { S } from './strings';
import { Summary } from './Summary';
import { Toolbar } from './Toolbar';

const REPO_URL = 'https://github.com/radcliffkey/prgmaps';

interface Props {
  panelRef: RefObject<HTMLElement | null>;
  history: History;
  /** District count of the current-MČ preset while its note is shown. */
  mcNote: number | null;
  onDismissMcNote(): void;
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
        <span class="dot" style={{ background: active.color }} />
        <strong>{active.name}</strong> · {formatPeopleShort(stats.byDistrict.get(active.id)?.pop ?? 0)}
      </span>
    );
  }
  return (
    <span class="sheet-summary">
      {S.assignedKu} <strong>{stats.assignedKu}</strong>/{data.kus.length} · {formatPercent(stats.assignedShare)}
    </span>
  );
}

export function Panel({ panelRef, history, mcNote, onDismissMcNote, collapsed, onToggleCollapsed }: Props): JSX.Element {
  const { data, commands } = useApp();
  const state = history.present;
  const stats = planStats(state.plan, data);
  const { meta } = data;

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

      <header class="panel-head">
        <div class="brand">
          <h1>{S.appTitle}</h1>
          <p>{S.appSubtitle}</p>
        </div>
        <Toolbar history={history} />
      </header>

      <div class="panel-scroll">
        {mcNote !== null && (
          <div class="note" role="note">
            <p>{S.mcNote(data.mcSplitCount, mcNote, meta.mcCount)}</p>
            <button type="button" class="icon-btn small" aria-label={S.close} onClick={onDismissMcNote}>
              <CloseIcon size={14} />
            </button>
          </div>
        )}
        <Summary plan={state.plan} stats={stats} />
        <DistrictList state={state} stats={stats} />

        <footer class="panel-foot">
          <h2>{S.sources}</h2>
          <ul>
            {meta.sources.map((s) => (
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
      </div>

      <div class="panel-action">
        <button type="button" class="btn btn-new" onClick={commands.newDistrict}>
          <PlusIcon /> {S.newDistrict}
          <kbd>N</kbd>
        </button>
      </div>
    </aside>
  );
}
