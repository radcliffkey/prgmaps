import type { JSX } from 'preact';
import { orderedDistricts, type PlanStats } from '../state/selectors';
import type { AppState } from '../state/types';
import { DistrictRow, NumberCells } from './DistrictRow';
import { useApp } from './context';
import { SortMark } from './icons';
import { S } from './strings';

function EmptyState(): JSX.Element {
  const { commands, touch } = useApp();
  return (
    <div class="empty-state">
      <h3>{S.emptyTitle}</h3>
      <ol>
        {(touch ? S.emptyStepsTouch : S.emptySteps).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div class="empty-presets">
        <button type="button" class="btn" onClick={() => commands.applyPreset('currentMc')}>
          {S.startFromCurrentMc}
        </button>
        <button type="button" class="btn" onClick={() => commands.applyPreset('onePerKu')}>
          {S.preset.onePerKu}
        </button>
      </div>
    </div>
  );
}

/**
 * The legend's column header. "č." and "obyv." are the two sort orders the list supports, so
 * they double as the sort control; the other captions only label the columns visually.
 */
function ColumnHead(): JSX.Element {
  const { prefs, commands } = useApp();
  const sortButton = (byPop: boolean, label: string, title: string, cls: string): JSX.Element => (
    <button
      type="button"
      class={`col ${cls} col-sort`}
      aria-pressed={prefs.sortByPop === byPop}
      aria-label={`${label} – ${S.sortLabel.toLowerCase()} ${title}`}
      title={`${S.sortLabel} ${title}`}
      onClick={() => commands.setPrefs({ sortByPop: byPop })}
    >
      {label}
      {prefs.sortByPop === byPop && <SortMark />}
    </button>
  );
  return (
    <div class="legend-cols" role="group" aria-label={S.sortLabel}>
      {sortButton(false, S.colNumber, S.sortCreated, 'col-no')}
      <span class="col col-name" aria-hidden="true">
        {S.colName}
      </span>
      <span class="col col-ku" aria-hidden="true">
        {S.colKu}
      </span>
      {sortButton(true, S.colPop, S.sortPop, 'col-pop')}
      <span class="col col-share" aria-hidden="true">
        {S.colShare}
      </span>
    </div>
  );
}

export function DistrictList({ state, stats }: { state: AppState; stats: PlanStats }): JSX.Element {
  const { map, prefs, editingId } = useApp();
  const districts = orderedDistricts(state.plan, stats, prefs.sortByPop);
  // Numbers follow creation order whatever the list is sorted by (see districtNumber).
  const numbers = new Map(state.plan.districts.map((d, i) => [d.id, i + 1]));
  const { unassigned } = stats;

  return (
    <section class="legend" aria-labelledby="legend-head">
      <h2 class="block-head" id="legend-head">
        {S.legendHeading}
      </h2>

      {districts.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <ColumnHead />
          <ul class="district-list">
            {districts.map((d) => (
              <DistrictRow
                key={d.id}
                district={d}
                number={numbers.get(d.id)!}
                stats={stats.byDistrict.get(d.id)!}
                active={d.id === state.activeId}
                editing={d.id === editingId}
              />
            ))}
          </ul>
        </>
      )}

      {unassigned.kuCount > 0 && (
        <button type="button" class="unassigned" onClick={() => map?.flash(unassigned.codes)}>
          <span class="district-no" aria-hidden="true">
            –
          </span>
          <span class="swatch swatch-empty" aria-hidden="true" />
          <span class="district-name">{S.unassigned}</span>
          <NumberCells kuCount={unassigned.kuCount} pop={unassigned.pop} share={stats.popTotal > 0 ? unassigned.pop / stats.popTotal : 0} />
        </button>
      )}
    </section>
  );
}
