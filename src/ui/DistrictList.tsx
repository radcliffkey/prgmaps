import type { JSX } from 'preact';
import { orderedDistricts, type PlanStats } from '../state/selectors';
import type { AppState } from '../state/types';
import { DistrictRow } from './DistrictRow';
import { useApp } from './context';
import { formatPeopleShort } from './format';
import { S } from './strings';

function EmptyState(): JSX.Element {
  const { commands, touch } = useApp();
  return (
    <div class="empty-state">
      <h2>{S.emptyTitle}</h2>
      <ol>
        {(touch ? S.emptyStepsTouch : S.emptySteps).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div class="empty-presets">
        <button type="button" class="btn btn-quiet" onClick={() => commands.applyPreset('currentMc')}>
          {S.startFromCurrentMc}
        </button>
        <button type="button" class="btn btn-quiet" onClick={() => commands.applyPreset('onePerKu')}>
          {S.preset.onePerKu}
        </button>
      </div>
    </div>
  );
}

export function DistrictList({ state, stats }: { state: AppState; stats: PlanStats }): JSX.Element {
  const { map, prefs, commands, editingId } = useApp();
  const districts = orderedDistricts(state.plan, stats, prefs.sortByPop);

  return (
    <section class="districts" aria-label={S.districtsHeading}>
      {districts.length > 0 && (
        <div class="list-head">
          <h2>{S.districtsHeading}</h2>
          <div class="segmented" role="group" aria-label={S.sortLabel}>
            <button type="button" aria-pressed={!prefs.sortByPop} onClick={() => commands.setPrefs({ sortByPop: false })}>
              {S.sortCreated}
            </button>
            <button type="button" aria-pressed={prefs.sortByPop} onClick={() => commands.setPrefs({ sortByPop: true })}>
              {S.sortPop}
            </button>
          </div>
        </div>
      )}

      {districts.length === 0 ? (
        <EmptyState />
      ) : (
        <ul class="district-list">
          {districts.map((d) => (
            <DistrictRow
              key={d.id}
              district={d}
              stats={stats.byDistrict.get(d.id)!}
              active={d.id === state.activeId}
              editing={d.id === editingId}
              maxPop={stats.maxPop}
            />
          ))}
        </ul>
      )}

      {stats.unassigned.kuCount > 0 && (
        <button type="button" class="unassigned" onClick={() => map?.flash(stats.unassigned.codes)}>
          <span class="swatch swatch-empty" aria-hidden="true" />
          <span class="unassigned-label">{S.unassigned}</span>
          <span class="unassigned-meta">
            {stats.unassigned.kuCount} {S.ku} · {formatPeopleShort(stats.unassigned.pop)}
          </span>
        </button>
      )}
    </section>
  );
}
