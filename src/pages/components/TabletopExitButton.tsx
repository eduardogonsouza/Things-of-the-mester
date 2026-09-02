import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, LoaderIcon } from "../../components/Icons";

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
      className="tabletop-exit-button"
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
        <LoaderIcon className="tabletop-exit-spinner" size={20} />
      ) : (
        <ArrowLeftIcon size={20} />
      )}
      <span>{label}</span>
    </Button>
  );
}
