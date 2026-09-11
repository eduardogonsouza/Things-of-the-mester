import type { CSSProperties } from "react";

export interface LogoMarkProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function LogoMark({ size = 20, className, style }: LogoMarkProps) {
  return (
    <img
      aria-hidden="true"
      className={className}
      style={style}
      height={size}
      src="/app-icon-192.png?v=dragon-royal"
      alt=""
      draggable={false}
      width={size}
    />
  );
}
