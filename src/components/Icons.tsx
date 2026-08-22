import type { CSSProperties, ReactNode } from "react";

export type IconProps = {
  size?: number;
  className?: string;
  style?: CSSProperties;
};

type IconBaseProps = IconProps & {
  children: ReactNode;
};

function IconBase({ size = 20, className, style, children }: IconBaseProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      style={style}
      fill="none"
      focusable="false"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      >
        {children}
      </g>
    </svg>
  );
}

export function LogoMark(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 2.75 20.25 7.5v9L12 21.25 3.75 16.5v-9L12 2.75Z" />
      <path d="m8.25 9.2 3.75-2.15 3.75 2.15v4.3L12 15.65 8.25 13.5V9.2Z" />
      <path d="M12 15.65v5.6M3.75 7.5l4.5 2.6m7.5 0 4.5-2.6" />
    </IconBase>
  );
}

export function MusicIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 18V6.5l10-2V16" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </IconBase>
  );
}

export function SpeakerIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M11 5 6.5 8.75H3.5v6.5h3L11 19V5Z" />
      <path d="M15 9.25a3.75 3.75 0 0 1 0 5.5" />
      <path d="M17.75 6.5a7.5 7.5 0 0 1 0 11" />
    </IconBase>
  );
}

export function SpeakerOffIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M11 5 6.5 8.75H3.5v6.5h3L11 19V5Z" />
      <path d="m15.5 9.5 5 5m0-5-5 5" />
    </IconBase>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.5 5.25 18.5 12 7.5 18.75V5.25Z" />
    </IconBase>
  );
}

export function StopIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="12.5" rx="2" width="12.5" x="5.75" y="5.75" />
    </IconBase>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1.5 1.5" />
      <path d="M14 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1.5-1.5" />
    </IconBase>
  );
}

export function CursorIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5 3.5 12.75 8.2-5.6 1.05-3.1 4.8L5 3.5Z" />
      <path d="m12.2 12.8 4.15 4.15" />
    </IconBase>
  );
}

export function HandIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.75 11.25V6.5a1.5 1.5 0 0 1 3 0v3.25-5a1.5 1.5 0 0 1 3 0v5-4a1.5 1.5 0 0 1 3 0v4.5-2.5a1.5 1.5 0 0 1 3 0v5.5c0 4.42-3.58 8-8 8h-.45a6 6 0 0 1-4.7-2.27L3.9 15.6a1.7 1.7 0 0 1 2.56-2.22l1.29 1.12v-3.25Z" />
    </IconBase>
  );
}

export function TokenIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="9" r="2.35" />
      <path d="M7.9 17.15c.75-2.17 2.12-3.25 4.1-3.25s3.35 1.08 4.1 3.25" />
    </IconBase>
  );
}

export function EyeOffIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 3 21 21" />
      <path d="M10.58 5.15A10.3 10.3 0 0 1 12 5c5.15 0 8.5 5.25 8.5 7 0 .72-.57 1.87-1.58 3.03M6.3 6.32C4.55 7.55 3.5 9.18 3.5 12c0 1.75 3.35 7 8.5 7 1.13 0 2.17-.25 3.1-.66" />
      <path d="M9.88 9.86A3 3 0 0 0 14.1 14.1" />
    </IconBase>
  );
}

export function EraserIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m14.9 4.1 5 5a1.5 1.5 0 0 1 0 2.12l-7.85 7.85a2.5 2.5 0 0 1-3.53 0L4.1 14.65a1.5 1.5 0 0 1 0-2.12l8.68-8.43a1.5 1.5 0 0 1 2.12 0Z" />
      <path d="m8.15 8.63 7.22 7.22M10.75 20.25H21" />
    </IconBase>
  );
}

export function GridIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="16" rx="1.5" width="16" x="4" y="4" />
      <path d="M9.33 4v16M14.67 4v16M4 9.33h16M4 14.67h16" />
    </IconBase>
  );
}

export function ImageIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="16" rx="2" width="18" x="3" y="4" />
      <circle cx="8.25" cy="9" r="1.5" />
      <path d="m4 17 4.6-4.6a1.5 1.5 0 0 1 2.12 0l2.05 2.05 1.3-1.3a1.5 1.5 0 0 1 2.12 0L20 17" />
    </IconBase>
  );
}

export function LibraryIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="16" rx="2" width="18" x="3" y="4" />
      <path d="M3 15.5h18M8.5 4v11.5M15.5 4v11.5" />
      <circle cx="6" cy="10" r="1.4" />
      <circle cx="12" cy="8" r="1.4" />
      <circle cx="18" cy="11" r="1.4" />
      <path d="M6 15.5V20M12 15.5V20M18 15.5V20" />
    </IconBase>
  );
}

export function AddSceneIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="14" rx="2" width="17" x="3" y="5" />
      <circle cx="7.25" cy="9.25" r="1.25" />
      <path d="m4 16 4-3.75a1.4 1.4 0 0 1 1.92 0l2 1.85 1.15-1.05" />
      <path d="M18.5 3.5v6M15.5 6.5h6" />
    </IconBase>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="10.75" cy="10.75" r="6.25" />
      <path d="m15.4 15.4 4.1 4.1" />
    </IconBase>
  );
}

export function UndoIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m8 7-4 4 4 4" />
      <path d="M4 11h9a6 6 0 0 1 6 6v1" />
    </IconBase>
  );
}

export function RedoIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m16 7 4 4-4 4" />
      <path d="M20 11h-9a6 6 0 0 0-6 6v1" />
    </IconBase>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m5 12 7 4 7-4" />
      <path d="m5 16 7 4 7-4" />
    </IconBase>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 7v5h-5" />
      <path d="M18.1 16.5A8 8 0 1 1 20 12" />
    </IconBase>
  );
}

export function LoaderIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3a9 9 0 1 1-8.49 6" />
    </IconBase>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m10 6-6 6 6 6" />
      <path d="M4 12h16" />
    </IconBase>
  );
}

export function SparklesIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m12 3 1.25 3.75L17 8l-3.75 1.25L12 13l-1.25-3.75L7 8l3.75-1.25L12 3Z" />
      <path d="m18.5 14 .7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z" />
      <path d="m5 13 .55 1.45L7 15l-1.45.55L5 17l-.55-1.45L3 15l1.45-.55L5 13Z" />
    </IconBase>
  );
}

export function CloudUploadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 18H5.5a3.5 3.5 0 0 1-.45-6.97A6.5 6.5 0 0 1 17.4 9.1 4.5 4.5 0 0 1 18.5 18H17" />
      <path d="M12 20V11" />
      <path d="m8.5 14.5 3.5-3.5 3.5 3.5" />
    </IconBase>
  );
}

export function FocusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <circle cx="12" cy="12" r="2.25" />
    </IconBase>
  );
}

export function MeasureIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5.2 17.3 11.9-11.9a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2L7.7 19.8a1.4 1.4 0 0 1-2 0l-.5-.5a1.4 1.4 0 0 1 0-2Z" />
      <path d="m14.6 7.9 1.8 1.8M11.8 10.7l1.2 1.2M9 13.5l1.8 1.8M6.2 16.3l1.2 1.2" />
    </IconBase>
  );
}

export function MeasureAreaIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 18.5 7.25 6.25 18.5 4.5 20 17 5 18.5Z" />
      <path d="m7.25 6.25 5.1 5.25L20 17" strokeDasharray="2.5 2.5" />
      <circle cx="5" cy="18.5" r="1.25" />
      <circle cx="7.25" cy="6.25" r="1.25" />
      <circle cx="18.5" cy="4.5" r="1.25" />
      <circle cx="20" cy="17" r="1.25" />
    </IconBase>
  );
}

export function BrushIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m14.25 4.25 5.5 5.5-7.6 7.6-5.5-5.5 7.6-7.6Z" />
      <path d="M6.65 11.85c-1.7.13-2.9.84-3.58 2.14 1.2.19 1.95.73 2.25 1.62.35 1.05-.02 2.1-1.12 3.14 2.94.3 5.58-.17 7.95-1.4" />
      <path d="m12.3 6.2 5.5 5.5" />
    </IconBase>
  );
}

export function PenIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m14.1 3.9 6 6-11 11H3.1v-6l11-11Z" />
      <path d="m12.3 5.7 6 6" />
    </IconBase>
  );
}

export function RectangleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="14" rx="1.5" width="18" x="3" y="5" />
    </IconBase>
  );
}

export function EllipseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <ellipse cx="12" cy="12" rx="9" ry="6.5" />
    </IconBase>
  );
}

export function ConeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5 4.5 19.5h15L12 3.5Z" />
      <path d="M6.4 15.5h11.2" />
    </IconBase>
  );
}

export function TemplateIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17M3.5 12h17" strokeDasharray="2.6 2.6" />
    </IconBase>
  );
}

export function DoorIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 21V4.6L16 3v18" />
      <path d="M7 21h9M13.2 12.4v.1" />
    </IconBase>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 14.2A8.4 8.4 0 0 1 9.8 4 8.5 8.5 0 1 0 20 14.2Z" />
    </IconBase>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6" />
    </IconBase>
  );
}

export function FootprintsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5.5 20.5c-1 0-1.6-.7-1.6-1.7 0-1.2.5-2 .5-3.3 0-1-.4-1.5-.4-2.8 0-2.2 1-3.7 2.6-3.7s2.4 1.4 2.4 3.4c0 1.5-.4 2.3-.4 3.4 0 1.3.5 2 .5 3.1 0 1-.6 1.6-1.6 1.6Z" />
      <path d="M15.6 14.5c-1 0-1.6-.7-1.6-1.7 0-1.2.5-2 .5-3.3 0-1-.4-1.5-.4-2.8 0-2.2 1-3.7 2.6-3.7s2.4 1.4 2.4 3.4c0 1.5-.4 2.3-.4 3.4 0 1.3.5 2 .5 3.1 0 1-.6 1.6-1.6 1.6Z" />
    </IconBase>
  );
}

export function PresentIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="13" rx="1.5" width="18" x="3" y="4" />
      <path d="M8 21h8M12 17v4" />
      <path d="m10 8.25 4 2.25-4 2.25v-4.5Z" />
    </IconBase>
  );
}

export function MoreIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="5" cy="12" r=".75" />
      <circle cx="12" cy="12" r=".75" />
      <circle cx="19" cy="12" r=".75" />
    </IconBase>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M5 14.5v4a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-4" />
    </IconBase>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h16M9 7V4.5h6V7M6.5 7l.75 13h9.5l.75-13M10 11v5M14 11v5" />
    </IconBase>
  );
}

export function DuplicateIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="12" rx="1.5" width="12" x="8" y="8" />
      <path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />
    </IconBase>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="10" rx="1.75" width="14" x="5" y="10" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2" />
    </IconBase>
  );
}

export function UnlockIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="10" rx="1.75" width="14" x="5" y="10" />
      <path d="M8 10V7a4 4 0 0 1 7.65-1.65M12 14v2" />
    </IconBase>
  );
}

export function EyeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 12c0-1.75 3.35-7 8.5-7s8.5 5.25 8.5 7-3.35 7-8.5 7-8.5-5.25-8.5-7Z" />
      <circle cx="12" cy="12" r="3" />
    </IconBase>
  );
}

export function EyeClosedIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 10.5c1.8 2.2 4.47 3.5 8 3.5s6.2-1.3 8-3.5M6.5 13.2 5 16M10 14l-.5 3.2M14 14l.5 3.2M17.5 13.2 19 16" />
    </IconBase>
  );
}

export function ChevronIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m7 9.5 5 5 5-5" />
    </IconBase>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </IconBase>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4v12M7.5 11.5 12 16l4.5-4.5" />
      <path d="M5 18.5V20h14v-1.5" />
    </IconBase>
  );
}

export function FolderOpenIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 18.5V6a1.5 1.5 0 0 1 1.5-1.5h5l2 2h7A1.5 1.5 0 0 1 20.5 8v1.5" />
      <path d="M5.2 19.5h12.55a1.5 1.5 0 0 0 1.42-1.03l2-6A1.5 1.5 0 0 0 19.75 10H7.2a1.5 1.5 0 0 0-1.42 1.03l-2 6A1.5 1.5 0 0 0 5.2 19.5Z" />
    </IconBase>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5 12.5 4.25 4.25L19 7" />
    </IconBase>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14" />
    </IconBase>
  );
}

export function ExpandIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5" />
      <path d="m4 9 5-5M15 4l5 5M20 15l-5 5M9 20l-5-5" />
    </IconBase>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m9 5 7 7-7 7" />
    </IconBase>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </IconBase>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.08V21h-4v-.08A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.08-.4H3v-4h.08A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.08V3h4v.08A1.7 1.7 0 0 0 15.4 4a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.13.38.34.72.6 1 .3.28.68.42 1.08.4H21v4h-.08a1.7 1.7 0 0 0-1.52.6Z" />
    </IconBase>
  );
}

export function LogoutIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" />
    </IconBase>
  );
}

export function DiceIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="16" rx="3" width="16" x="4" y="4" />
      <circle cx="8.5" cy="8.5" fill="currentColor" r="1" stroke="none" />
      <circle cx="15.5" cy="8.5" fill="currentColor" r="1" stroke="none" />
      <circle cx="12" cy="12" fill="currentColor" r="1" stroke="none" />
      <circle cx="8.5" cy="15.5" fill="currentColor" r="1" stroke="none" />
      <circle cx="15.5" cy="15.5" fill="currentColor" r="1" stroke="none" />
    </IconBase>
  );
}

export function SwordsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="m13 19 6-6M16 16l4 4M19 21l2-2" />
      <path d="M9.5 17.5 21 6V3h-3L6.5 14.5" />
      <path d="m11 19-6-6M8 16l-4 4M5 21l-2-2" />
    </IconBase>
  );
}

export function CommandIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
    </IconBase>
  );
}

export function MapIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 6 9 3l6 3 6-3v15l-6 3-6-3-6 3V6Z" />
      <path d="M9 3v15M15 6v15" />
    </IconBase>
  );
}

export function SkullIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9" cy="12" fill="currentColor" r="1.2" stroke="none" />
      <circle cx="15" cy="12" fill="currentColor" r="1.2" stroke="none" />
      <path d="M12 2a8 8 0 0 0-8 8c0 3.5 2.2 6.5 5 7.6V20a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-2.4c2.8-1.1 5-4.1 5-7.6a8 8 0 0 0-8-8Z" />
      <path d="M10 21v-3M14 21v-3" />
    </IconBase>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M8.5 14.5A3.5 3.5 0 0 0 12 18a3.5 3.5 0 0 0 3.5-3.5c0-2-1.5-3.5-2.5-4.5C12 9 12 7 12 5c-3 3-5 5.5-5 8 0 .5.5 1.1 1.5 1.5Z" />
      <path d="M12 2c5 4.5 8 8 8 12a8 8 0 1 1-16 0c0-4 3-7.5 8-12Z" />
    </IconBase>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    </IconBase>
  );
}

export function ZapIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
    </IconBase>
  );
}

export function HelpCircleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" />
    </IconBase>
  );
}

export function TvIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect height="14" rx="2" width="20" x="2" y="7" />
      <path d="m17 2-5 5-5-5" />
    </IconBase>
  );
}

export function ObjectIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <path d="m3.27 6.96 8.73 5.05 8.73-5.05M12 22.08V12" />
    </IconBase>
  );
}
export function PencilIcon(props: IconProps) { return <IconBase {...props}><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5.5l3.5 3.5z" /></IconBase>; }

export function PauseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.5 5.75v12.5M16.5 5.75v12.5" />
    </IconBase>
  );
}

export function ShuffleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 6.5h3.2l9.3 11h4.5M3.5 17.5h3.2l3.35-3.95M16 6.5h4.5" />
      <path d="m17.5 3.5 3 3-3 3M17.5 14.5l3 3-3 3" />
    </IconBase>
  );
}

export function QueueIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6.5h13M4 12h13M4 17.5h9" />
      <circle cx="19.5" cy="17.5" r="1.6" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 18.5v-13M6.5 10.5 12 5l5.5 5.5" />
    </IconBase>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 5.5v13M6.5 13.5 12 19l5.5-5.5" />
    </IconBase>
  );
}
