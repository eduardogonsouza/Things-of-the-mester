import { cn } from "@/helpers/cn";

export interface AvatarProps {
  initial: string;
  size?: "md" | "lg";
}

export function Avatar({ initial, size = "md" }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center bg-tally-500 font-cond font-bold text-tally-ink",
        size === "lg" ? "size-12 rounded-lg text-xl" : "size-7 rounded-md text-sm",
      )}
    >
      {initial}
    </span>
  );
}
