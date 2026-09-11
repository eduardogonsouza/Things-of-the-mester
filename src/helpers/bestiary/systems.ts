import { elementLabel } from "@/helpers/bestiary/ordemParanormal";

export type FieldKind = "text" | "number" | "textarea" | "select";

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  min?: number;
  max?: number;
  hint?: string;
  placeholder?: string;
  wide?: boolean;
  options?: Array<{ value: string; label: string }>;
}

export interface GroupSpec {
  title: string;
  note?: string;
  fields: FieldSpec[];
}

export interface SystemSpec {
  id: string;
  name: string;
  groups: GroupSpec[];
  summaryKeys: string[];
}

const ordemParanormal: SystemSpec = {
  id: "ordem-paranormal",
  name: "Ordem Paranormal",
  summaryKeys: ["vd", "elemento", "pv"],
  groups: [],
};

const livre: SystemSpec = {
  id: "livre",
  name: "Livre",
  summaryKeys: ["resumo"],
  groups: [
    {
      title: "Ficha",
      note: "Sem sistema definido — descreva do seu jeito.",
      fields: [
        {
          key: "resumo",
          label: "Resumo",
          kind: "text",
          wide: true,
          placeholder: "Uma linha para reconhecer a criatura",
        },
        {
          key: "ficha",
          label: "Ficha",
          kind: "textarea",
          wide: true,
          placeholder: "Atributos, ataques, o que for necessário",
        },
      ],
    },
  ],
};

export const systems: SystemSpec[] = [ordemParanormal, livre];

export const defaultSystemId = ordemParanormal.id;

export function getSystem(id: string): SystemSpec {
  return systems.find((system) => system.id === id) ?? livre;
}

export function summarize(
  system: SystemSpec,
  data: Record<string, unknown>,
): string {
  const parts = system.summaryKeys
    .map((key) => {
      const value = data[key];
      if (value === undefined || value === null || value === "") return null;

      if (key === "elemento") return elementLabel(value);

      const field = system.groups
        .flatMap((group) => group.fields)
        .find((entry) => entry.key === key);

      if (field?.kind === "select") {
        const option = field.options?.find((entry) => entry.value === value);
        return option && option.value ? option.label : null;
      }

      if (key === "vd") return `VD ${value}`;
      if (key === "pv") return `PV ${value}`;
      return String(value);
    })
    .filter((part): part is string => part !== null);

  return parts.length > 0 ? parts.join(" · ") : "Sem ficha preenchida";
}
