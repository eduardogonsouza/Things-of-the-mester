import { attributes, toNumber } from "@/helpers/bestiary/ordemParanormal";

const RADIUS = 35;
const CENTER = 50;

const POSITION_BY_ATTRIBUTE = {
  AGI: 0,
  INT: 1,
  VIG: 2,
  PRE: 3,
  FOR: 4,
} as const;

function point(index: number, total: number, radius: number) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return {
    x: CENTER + Math.cos(angle) * radius,
    y: CENTER + Math.sin(angle) * radius,
  };
}

export function AttributeStar({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (key: string, value: number) => void;
}) {
  const total = attributes.length;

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
        const index = POSITION_BY_ATTRIBUTE[attribute.short];
        const position = point(index, total, RADIUS);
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
              value={toNumber(data[attribute.key])}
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
