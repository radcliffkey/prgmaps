import { render } from 'preact';
import { loadDataset } from './data/dataset';
import { fetchBasemapStyle } from './map/createMap';
import { loadPlan, safeStorage } from './state/persist';
import { createStore } from './state/store';
import { EMPTY_PLAN } from './state/types';
import { App } from './ui/App';
import { S } from './ui/strings';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/app.css';

async function main(root: HTMLElement): Promise<void> {
  // The basemap style loads in parallel with our data; it never rejects.
  const basemap = fetchBasemapStyle();
  const data = await loadDataset(import.meta.env.BASE_URL);
  const storage = safeStorage();
  const store = createStore(data, loadPlan(storage, data) ?? { plan: EMPTY_PLAN, activeId: null });
  render(<App store={store} data={data} storage={storage} basemap={basemap} />, root);
}

const root = document.getElementById('app')!;
main(root).catch((err: unknown) => {
  console.error(err);
  root.replaceChildren();
  const p = document.createElement('p');
  p.className = 'fatal';
  p.textContent = S.dataLoadFailed;
  root.append(p);
});
