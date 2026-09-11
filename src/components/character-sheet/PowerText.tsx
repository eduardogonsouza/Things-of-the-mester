import type { OrdemCatalog } from "@/helpers/ordem/catalog";
import type { PowerDef } from "@/helpers/ordem/types";

export function resolvePowerText(
  power: PowerDef,
  catalog: OrdemCatalog,
): { description: string; rules: string[]; from: PowerDef | null } {
  if (power.description.trim() || power.rules.length > 0) {
    return { description: power.description.trim(), rules: power.rules, from: null };
  }

  const referenced = catalog.findPower(power.referencePowerId);
  if (!referenced) {
    return { description: "", rules: [], from: null };
  }

  return {
    description: referenced.description.trim(),
    rules: referenced.rules,
    from: referenced,
  };
}

export function PowerText({
  power,
  catalog,
  tone = "default",
}: {
  power: PowerDef;
  catalog: OrdemCatalog;
  tone?: "default" | "muted";
}) {
  const { description, rules, from } = resolvePowerText(power, catalog);
  const body = tone === "muted" ? "text-xs text-ink-300" : "text-sm text-ink-200";

  if (!description && rules.length === 0) {
    return (
      <p className="text-xs text-ink-400">Sem texto no catálogo.</p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      {from ? (
        <p className="text-micro text-ink-400">
          Mesmas regras de {from.name}.
        </p>
      ) : null}

      {rules.length > 1 ? (
        <ul className={`flex list-none flex-col gap-1 p-0 ${body}`}>
          {rules.map((rule, index) => (
            <li key={index} className="flex gap-2">
              <span aria-hidden="true" className="text-ink-500">
                ·
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={body}>{description || rules[0]}</p>
      )}
    </div>
  );
}
