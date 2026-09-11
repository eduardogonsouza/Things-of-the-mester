import { attributes, toNumber } from "@/helpers/bestiary/ordemParanormal";

// Centros dos cinco círculos da arte original (não formam um pentágono regular).
const POSITION_BY_ATTRIBUTE = {
  AGI: { x: 50, y: 17.2 },
  INT: { x: 83.8, y: 40.2 },
  VIG: { x: 70, y: 80.1 },
  PRE: { x: 30, y: 80.1 },
  FOR: { x: 16.2, y: 40.2 },
} as const;

export function AttributeStar({
  data,
  onChange,
  disabled = false,
}: {
  data: Record<string, unknown> | null;
  onChange: (key: string, value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="sh-star">
      <img
        className="sh-star-art"
        src="/images/attribute-star-occult.png"
        alt=""
        draggable={false}
        aria-hidden="true"
      />

      <span className="sh-star-center" aria-hidden="true">
        Atributos
      </span>

      {attributes.map((attribute) => {
        const position = POSITION_BY_ATTRIBUTE[attribute.short];
        return (
          <div
            className="sh-attr"
            key={attribute.key}
            style={{ left: `${position.x}%`, top: `${position.y}%` }}
          >
            <input
              type="number"
              min={0}
              max={10}
              value={data === null ? "" : toNumber(data[attribute.key])}
              placeholder="—"
              disabled={disabled || data === null}
              aria-label={attribute.label}
              onChange={(event) => onChange(attribute.key, Number(event.target.value))}
            />
            <small>{attribute.label}</small>
            <b>{attribute.short}</b>
          </div>
        );
      })}
    </div>
  );
}
