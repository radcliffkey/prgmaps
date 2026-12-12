import type { JSX } from 'preact';
import type { PlanStats } from '../state/selectors';
import type { Plan } from '../state/types';
import { formatInt, formatPercent, partsWord } from './format';
import { S } from './strings';

/** With more districts the stacked bar would be confetti: one bar for the assigned share instead. */
const MAX_BAR_SEGMENTS = 24;

export function Summary({ plan, stats }: { plan: Plan; stats: PlanStats }): JSX.Element {
  const kuTotal = stats.assignedKu + stats.unassigned.kuCount;
  const nonEmpty = plan.districts.filter((d) => (stats.byDistrict.get(d.id)?.kuCount ?? 0) > 0);

  return (
    <section class="summary" aria-label={S.summaryLabel}>
      <div class="summary-tiles">
        <div>
          <div class="tile-label">{S.assignedKu}</div>
          <div class="tile-value">
            {stats.assignedKu}
            <span class="tile-of"> / {kuTotal}</span>
          </div>
        </div>
        <div>
          <div class="tile-label">{S.assignedPeople}</div>
          <div class="tile-value">{formatPercent(stats.assignedShare)}</div>
          <div class="tile-sub">
            {formatInt(stats.assignedPop)} {S.of} {formatInt(stats.popTotal)}
          </div>
        </div>
      </div>
      <div class="stack" role="img" aria-label={S.assignedShareLabel(formatPercent(stats.assignedShare))}>
        {nonEmpty.length > MAX_BAR_SEGMENTS ? (
          <span class="stack-seg stack-all" style={{ flexGrow: stats.assignedPop }} />
        ) : (
          nonEmpty.map((d) => {
            const s = stats.byDistrict.get(d.id)!;
            return (
              <span
                key={d.id}
                class="stack-seg"
                style={{ flexGrow: s.pop, background: d.color }}
                title={`${d.name}: ${formatInt(s.pop)} (${formatPercent(s.share)})`}
              />
            );
          })
        )}
        <span class="stack-seg stack-rest" style={{ flexGrow: stats.unassigned.pop }} />
      </div>
      {stats.nonEmptyCount > 0 && (
        <dl class="summary-stats">
          <div>
            <dt>{partsWord(stats.nonEmptyCount)}</dt>
            <dd>{stats.nonEmptyCount}</dd>
          </div>
          <div>
            <dt>{S.average}</dt>
            <dd>{formatInt(stats.avgPop)}</dd>
          </div>
          <div>
            <dt>{S.smallest}</dt>
            <dd>{formatInt(stats.minPop)}</dd>
          </div>
          <div>
            <dt>{S.largest}</dt>
            <dd>{formatInt(stats.maxPop)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
