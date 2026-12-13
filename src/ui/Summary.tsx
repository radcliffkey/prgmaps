import type { JSX } from 'preact';
import type { PlanStats } from '../state/selectors';
import type { DistrictId, Plan } from '../state/types';
import { formatInt, formatPercent, partsWord } from './format';
import { S } from './strings';
import { hatchBackground } from './swatch';

/** With more districts the stacked bar would be confetti: one bar for the assigned share instead. */
const MAX_BAR_SEGMENTS = 24;
const RULER_TICKS = ['0', '25', '50', '75', '100 %'];

interface Props {
  plan: Plan;
  stats: PlanStats;
  activeId: DistrictId | null;
}

/** The assigned share as a stacked bar of district hatches, as in the legend, the active one solid red, over a 0–100 % ruler. */
function StackBar({ plan, stats, activeId }: Props): JSX.Element {
  const nonEmpty = plan.districts.filter((d) => (stats.byDistrict.get(d.id)?.kuCount ?? 0) > 0);
  return (
    <div class="stack-wrap">
      <div class="stack" role="img" aria-label={S.assignedShareLabel(formatPercent(stats.assignedShare))}>
        {nonEmpty.length > MAX_BAR_SEGMENTS ? (
          <span class="stack-seg stack-all" style={{ flexGrow: stats.assignedPop }} />
        ) : (
          nonEmpty.map((d) => {
            const s = stats.byDistrict.get(d.id)!;
            return (
              <span
                key={d.id}
                class={`stack-seg${d.id === activeId ? ' is-active' : ''}`}
                style={{ flexGrow: s.pop, background: d.id === activeId ? undefined : hatchBackground(d.color) }}
                title={`${d.name}: ${formatInt(s.pop)} (${formatPercent(s.share)})`}
              />
            );
          })
        )}
        <span class="stack-rest" style={{ flexGrow: stats.unassigned.pop }} />
      </div>
      <div class="ruler" aria-hidden="true">
        {RULER_TICKS.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  );
}

export function Summary(props: Props): JSX.Element {
  const { stats } = props;
  const kuTotal = stats.assignedKu + stats.unassigned.kuCount;

  return (
    <section class="summary" aria-labelledby="summary-head">
      <h2 class="block-head" id="summary-head">
        {S.summaryHeading}
      </h2>
      <div class="summary-cells">
        <div class="summary-cell">
          <div class="label">{S.assignedKu}</div>
          <div class="figure">
            {stats.assignedKu}
            <span class="figure-of"> / {kuTotal}</span>
          </div>
        </div>
        <div class="summary-cell">
          <div class="label">{S.assignedPeople}</div>
          <div class="figure">{formatPercent(stats.assignedShare)}</div>
          <div class="figure-sub">
            {formatInt(stats.assignedPop)} {S.of} {formatInt(stats.popTotal)}
          </div>
        </div>
      </div>
      <StackBar {...props} />
      {stats.nonEmptyCount > 0 && (
        <dl class="summary-stats">
          <div>
            <dt class="label">{partsWord(stats.nonEmptyCount)}</dt>
            <dd>{stats.nonEmptyCount}</dd>
          </div>
          <div>
            <dt class="label">{S.average}</dt>
            <dd>{formatInt(stats.avgPop)}</dd>
          </div>
          <div>
            <dt class="label">{S.smallest}</dt>
            <dd>{formatInt(stats.minPop)}</dd>
          </div>
          <div>
            <dt class="label">{S.largest}</dt>
            <dd>{formatInt(stats.maxPop)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
