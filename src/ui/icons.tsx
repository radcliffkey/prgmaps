import type { JSX } from 'preact';

/** Small stroke icons (24×24 grid, currentColor), drawn with square ends like the sheet's linework. */
function Icon({ d, size = 16 }: { d: string; size?: number }): JSX.Element {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export const UndoIcon = () => <Icon d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />;
export const RedoIcon = () => <Icon d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />;
export const ShareIcon = () => <Icon d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />;
export const MoreIcon = () => <Icon d="M5 12h1M12 12h1M19 12h1" size={18} />;
export const PlusIcon = () => <Icon d="M12 4v16M4 12h16" />;
export const PencilIcon = () => <Icon d="M16 4l4 4L8 20H4v-4Z" size={13} />;
export const TrashIcon = () => <Icon d="M4 6h16M18 6l-1 15H7L6 6M10 10v7M14 10v7M9 6V3h6v3" size={13} />;
export const CloseIcon = ({ size = 14 }: { size?: number }) => <Icon d="M18 6 6 18M6 6l12 12" size={size} />;
export const DownloadIcon = () => <Icon d="M3 15v6h18v-6M7 10l5 5 5-5M12 15V3" />;
export const UploadIcon = () => <Icon d="M3 15v6h18v-6M17 8l-5-5-5 5M12 3v12" />;
export const HelpIcon = () => <Icon d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01M3 3h18v18H3Z" />;
export const MapIcon = () => <Icon d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" />;
export const LayersIcon = () => <Icon d="m12 3 9 5-9 5-9-5 9-5ZM3 12.5l9 5 9-5M3 17l9 5 9-5" />;
export const ChevronIcon = ({ up }: { up: boolean }) => <Icon d={up ? 'm18 15-6-6-6 6' : 'm6 9 6 6 6-6'} size={18} />;
export const WarnIcon = () => <Icon d="M12 3 2 21h20L12 3ZM12 10v5M12 18v.01" size={11} />;

/** The app's mark: a sheet with a red corner parcel and two cadastral boundaries. */
export function LogoMark(): JSX.Element {
  return (
    <svg class="logo" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect x="1" y="1" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" />
      <path d="M1 10h9V1M10 10l6 7h9M16 17v8" fill="none" stroke="currentColor" stroke-width="1.2" />
      <rect x="1" y="1" width="9" height="9" fill="var(--red)" />
    </svg>
  );
}

/** The ▼ that marks the column the legend is sorted by. */
export const SortMark = () => (
  <svg class="sort-mark" width="8" height="6" viewBox="0 0 8 6" aria-hidden="true">
    <path d="M0 0h8L4 6z" fill="currentColor" />
  </svg>
);
