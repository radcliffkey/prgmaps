import type { JSX } from 'preact';

/** Small stroke icons (24×24 grid, currentColor). */
function Icon({ d, size = 18 }: { d: string; size?: number }): JSX.Element {
  return (
    <svg
      class="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export const UndoIcon = () => <Icon d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />;
export const RedoIcon = () => <Icon d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />;
export const ShareIcon = () => <Icon d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />;
export const MoreIcon = () => <Icon d="M12 12h.01M19 12h.01M5 12h.01" />;
export const PlusIcon = () => <Icon d="M12 5v14M5 12h14" />;
export const PencilIcon = () => <Icon d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" size={15} />;
export const TrashIcon = () => <Icon d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" size={15} />;
export const CloseIcon = ({ size = 16 }: { size?: number }) => <Icon d="M18 6 6 18M6 6l12 12" size={size} />;
export const DownloadIcon = () => <Icon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" size={16} />;
export const UploadIcon = () => <Icon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" size={16} />;
export const HelpIcon = () => <Icon d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z" size={16} />;
export const MapIcon = () => <Icon d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" size={16} />;
export const LayersIcon = () => <Icon d="m12 2 10 5-10 5L2 7l10-5ZM2 12l10 5 10-5M2 17l10 5 10-5" size={16} />;
export const ChevronIcon = ({ up }: { up: boolean }) => <Icon d={up ? 'm18 15-6-6-6 6' : 'm6 9 6 6 6-6'} />;
export const WarnIcon = () => <Icon d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0ZM12 9v4M12 17h.01" size={13} />;
export const CheckIcon = () => <Icon d="M20 6 9 17l-5-5" size={14} />;
