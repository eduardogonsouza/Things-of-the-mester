const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

export function formatUpdatedAt(value: string | null | undefined): string {
  if (!value) return "nunca";
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) return "data indisponível";

  const diffDays = Math.round((parsed - Date.now()) / 86_400_000);
  if (Math.abs(diffDays) <= 30) return relative.format(diffDays, "day");

  return new Date(parsed).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatUpdatedAtTitle(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) return undefined;
  return new Date(parsed).toLocaleString("pt-BR", { dateStyle: "full", timeStyle: "short" });
}
