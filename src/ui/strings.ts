import type { PresetId } from '../state/presets';
import { partsWord, plural } from './format';

/** All user-facing Czech texts. */
export const S = {
  appTitle: 'Praha po svém',
  appSubtitle: 'Poskládejte si městské části z katastrálních území',

  undo: 'Zpět',
  redo: 'Znovu',
  share: 'Sdílet',
  more: 'Další možnosti',
  exportJson: 'Stáhnout jako JSON',
  importJson: 'Načíst ze souboru JSON…',
  restoreBackup: 'Obnovit plán před sdíleným odkazem',
  presetsHeading: 'Začít od',
  preset: {
    empty: 'Prázdná mapa',
    currentMc: 'Současné MČ (přibližně)',
    onePerKu: 'Každé k.ú. zvlášť',
  } satisfies Record<PresetId, string>,
  startFromCurrentMc: 'Začít od současných MČ',
  help: 'Nápověda',
  fitMap: 'Zobrazit celou Prahu',

  newDistrict: 'Nová městská část',
  unassigned: 'Nepřiřazeno',
  empty: 'prázdná',
  nonContiguous: (parts: number) => `nesouvislá (${parts} ${partsWord(parts)})`,
  nonContiguousHint: 'Část se skládá z několika oddělených kusů území.',
  rename: 'Přejmenovat',
  recolor: 'Změnit barvu',
  delete: 'Smazat',
  removeKu: (name: string) => `Odebrat ${name}`,
  customColor: 'Vlastní barva…',
  patternHeading: 'Šrafura',
  pattern: (n: number, color: string) => `Vzor ${n} (${color})`,
  sortLabel: 'Řadit',
  sortCreated: 'podle pořadí',
  sortPop: 'podle počtu obyvatel',
  legendHeading: 'Legenda — městské části',
  colNumber: 'č.',
  colName: 'název',
  colKu: 'k.ú.',
  colPop: 'obyv.',
  colShare: 'podíl',

  summaryHeading: 'Bilance',
  assignedKu: 'Přiřazeno k.ú.',
  assignedPeople: 'Přiřazeno obyvatel',
  assignedShareLabel: (share: string) => `Přiřazeno ${share} obyvatel`,
  of: 'z',
  ku: 'k.ú.',
  average: 'průměr',
  smallest: 'nejmenší',
  largest: 'největší',

  emptyTitle: 'Jak na to',
  emptySteps: [
    'Klikněte na katastrální území v mapě – vznikne nová městská část.',
    'Dalšími kliknutími přidáváte území k aktivní části (se Shiftem můžete táhnout a „malovat“).',
    'Klávesou Esc nebo kliknutím na řádek aktivní část opustíte a můžete začít další.',
  ],
  emptyStepsTouch: [
    'Klepněte na katastrální území v mapě a zvolte „Začít novou část“.',
    'Klepnutím na další území a volbou „Přidat do …“ část rozšiřujete.',
    'Klepnutím na řádek aktivní část opustíte a můžete začít další.',
  ],

  tooltipUnassigned: 'nepřiřazeno',
  kuCode: (kod: string) => `k.ú. ${kod}`,
  tooltipToday: (mc: string, share: string, split: boolean) =>
    split ? `dnes převážně ${mc} (${share} plochy)` : `dnes ${mc}`,
  tapAdd: (name: string) => `Přidat do ${name}`,
  tapRemove: (name: string) => `Odebrat z ${name}`,
  tapActivate: (name: string) => `Vybrat ${name}`,
  tapStart: 'Začít novou část',

  layers: 'Vrstvy',
  toggleKuLabels: 'Názvy k.ú.',
  toggleDistrictLabels: 'Popisky částí',
  toggleMc: 'Současné MČ',
  toggleBasemap: 'Podkladová mapa',

  toastDeleted: (name: string) => `Smazáno: ${name}`,
  toastUndoAction: 'Vrátit',
  toastLinkCopied: 'Odkaz zkopírován do schránky',
  toastSharedLoaded: 'Načten sdílený plán',
  toastBackupRestored: 'Obnoven plán před sdíleným odkazem',
  toastPresetLoaded: (name: string) => `Načteno: ${name}`,
  toastImported: (count: number, dropped: number, duplicates: number) =>
    [
      `Načteno ze souboru (${count} ${partsWord(count)})`,
      dropped > 0 &&
        `${dropped} ${plural(dropped, 'neznámý kód k.ú. vynechán', 'neznámé kódy k.ú. vynechány', 'neznámých kódů k.ú. vynecháno')}`,
      duplicates > 0 &&
        `${duplicates} ${plural(duplicates, 'opakovaný k.ú. vynechán', 'opakované k.ú. vynechány', 'opakovaných k.ú. vynecháno')}`,
    ]
      .filter(Boolean)
      .join(', '),
  toastImportFailed: 'Soubor se nepodařilo načíst.',
  toastShareFailed: 'Odkaz se nepodařilo vytvořit.',
  toastBasemapFailed: 'Podkladová mapa není dostupná',
  toastStorageFailed: 'Plán se nepodařilo uložit v prohlížeči; použijte Sdílet nebo Stáhnout jako JSON.',
  shareDialogTitle: 'Odkaz ke sdílení',
  shareDialogHint: 'Odkaz obsahuje celé rozdělení. Kdo ho otevře, uvidí vaši mapu.',
  copy: 'Kopírovat',
  close: 'Zavřít',

  mcNote: (split: number, districts: number, total: number) =>
    `Přibližné: ${split} k.ú. ${plural(split, 'je', 'jsou', 'je')} dnes ${plural(split, 'rozděleno', 'rozdělena', 'rozděleno')} mezi více MČ; každé je přiřazeno té, která zabírá největší část jeho plochy. Vzniklo ${districts} z ${total} MČ.`,

  dataLoadFailed: 'Data se nepodařilo načíst. Zkuste stránku obnovit.',
  mapFailed: 'Mapu se nepodařilo zobrazit. Prohlížeč pravděpodobně nepodporuje WebGL nebo ho má vypnuté.',
  loading: 'Načítám mapu…',
  mapLabel: 'Mapa katastrálních území Prahy',

  sources: 'Zdroje dat',
  sourceCode: 'Zdrojový kód na GitHubu',
  attribution: 'Zdroje mapy',
  attributionData: 'Data: ČSÚ · IPR Praha · ČÚZK',
  osmContributors: '© přispěvatelé OpenStreetMap',

  helpTitle: 'Nápověda',
  helpIntro: (kuCount: number) =>
    `Praha je rozdělena na ${kuCount} katastrálních území (k.ú.). Poskládejte z nich vlastní městské části a sledujte, kolik obyvatel v nich žije.`,
  helpMouseHeading: 'Myš',
  helpTouchHeading: 'Dotyk',
  helpKeysHeading: 'Klávesy',
  helpMouse: [
    ['Klik', 'přidá k.ú. k aktivní části, nebo ho z ní odebere; bez aktivní části založí novou'],
    ['Shift + tažení', 'maluje – přidává všechna k.ú., přes která přejedete'],
    ['Pravé tlačítko / Alt + klik', 'aktivuje část, do které k.ú. patří'],
    ['Klik na řádek části', 'aktivuje / deaktivuje část'],
    ['Dvojklik na řádek', 'přejmenuje část'],
  ] as [string, string][],
  helpTouch: [
    ['Klepnutí na k.ú.', 'ukáže údaje o území a tlačítko pro přidání, odebrání nebo novou část'],
    ['Druhé klepnutí na totéž k.ú.', 'provede nabízenou akci'],
    ['Klepnutí na řádek části', 'aktivuje / deaktivuje část'],
  ] as [string, string][],
  helpKeys: (mod: string) =>
    [
      ['N', 'nová městská část (prázdnou aktivní část jen přejmenuje)'],
      [`${mod} + Z`, 'zpět'],
      [`${mod} + Shift + Z / ${mod} + Y`, 'znovu'],
      ['Esc', 'zrušit výběr aktivní části'],
      ['↑ / ↓', 'předchozí / další část'],
      ['F2 / Enter', 'přejmenovat aktivní část'],
      ['Delete', 'smazat aktivní část'],
      ['L', 'zapnout / vypnout názvy k.ú.'],
      ['M', 'zapnout / vypnout hranice současných MČ'],
      ['?', 'tato nápověda'],
    ] as [string, string][],
  helpData: (popYear: number, preliminary: boolean) =>
    `Počty obyvatel jsou ${preliminary ? 'předběžné ' : ''}údaje ČSÚ k 31. 12. ${popYear}. Rozdělení je uloženo jen ve vašem prohlížeči; tlačítkem Sdílet získáte odkaz.`,

  sheetExpand: 'Rozbalit panel',
  sheetCollapse: 'Sbalit panel',
  readoutLabel: 'Území uprostřed mapy',
} as const;
