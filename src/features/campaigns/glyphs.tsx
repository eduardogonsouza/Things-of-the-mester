import type { IconProps } from "../../components/Icons";

export {
  CheckIcon,
  CloseIcon,
  ChevronRightIcon,
  MoreIcon,
  PlusIcon,
  TrashIcon,
  TvIcon,
  UploadIcon,
} from "../../components/Icons";

export function SearchGlyph({ size = 20, className, style }: IconProps) {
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
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.6-3.6" />
      </g>
    </svg>
  );
}
