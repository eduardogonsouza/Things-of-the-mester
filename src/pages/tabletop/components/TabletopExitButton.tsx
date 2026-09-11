import { useState } from "react";
import { Button } from "@/components/Button";
import { LuArrowLeft, LuLoaderCircle } from "react-icons/lu";

export function TabletopExitButton({
  label,
  title,
  onLeave,
}: {
  label: string;
  title: string;
  onLeave: () => void | Promise<void>;
}) {
  const [leaving, setLeaving] = useState(false);

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      title={title}
      aria-label={leaving ? "Voltando" : `Voltar para ${label.toLowerCase()}`}
      aria-busy={leaving}
      disabled={leaving}
      onClick={() => {
        if (leaving) return;
        setLeaving(true);
        void Promise.resolve(onLeave()).finally(() => setLeaving(false));
      }}
    >
      {leaving ? (
        <LuLoaderCircle className="animate-spin" size={15} />
      ) : (
        <LuArrowLeft size={15} />
      )}
      <span>{label}</span>
    </Button>
  );
}
