import type { JSX } from 'preact';
import type { History } from '../state/history';
import { LogoMark } from './icons';
import { S } from './strings';
import { Toolbar } from './Toolbar';

/** The sheet's title strip: the app's name and its tools, across the full width above map and legend. */
export function Header({ history }: { history: History }): JSX.Element {
  return (
    <header class="app-head">
      <div class="brand">
        <LogoMark />
        <h1>{S.appTitle}</h1>
        <p>{S.appSubtitle}</p>
      </div>
      <Toolbar history={history} />
    </header>
  );
}
