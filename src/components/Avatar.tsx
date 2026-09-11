import { cn } from "@/helpers/cn";

export interface AvatarProps {
  initial: string;
  size?: "md" | "lg";
  tone?: "accent" | "neutral";
}

export function Avatar({ initial, size = "md", tone = "accent" }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center font-cond font-bold",
        tone === "accent"
          ? "bg-tally-500 text-tally-ink"
          : "bg-ink-800 text-ink-200 shadow-[inset_0_0_0_1px_var(--color-line)]",
        size === "lg" ? "size-12 rounded-lg text-xl" : "size-7 rounded-md text-sm",
      )}
    >
      {initial}
    </span>
  );
}
