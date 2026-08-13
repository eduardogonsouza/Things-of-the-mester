import React, { useRef } from "react";
import { Button } from "@/components/ui/button";

export function NotesPanel({
  sceneName,
  notes = "",
  onChange,
  className,
}: {
  sceneName: string;
  notes?: string;
  onChange: (notes: string) => void;
  className?: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertFormatting = (prefix: string, suffix: string = "") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const current = el.value;
    const selected = current.slice(start, end);
    const replacement = `${prefix}${selected || "texto"}${suffix}`;
    const nextVal = current.slice(0, start) + replacement + current.slice(end);
    onChange(nextVal);

    setTimeout(() => {
      el.focus();
      el.setSelectionRange(
        start + prefix.length,
        start + prefix.length + (selected ? selected.length : 5)
      );
    }, 50);
  };

  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0;

  return (
    <div className={`notes-panel ${className || ""}`}>
      <div className="px-4 py-3 border-b border-border bg-card">
        <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
          NOTAS DO MESTRE
        </span>
        <h3 className="m-0 text-xs font-semibold text-foreground">
          Cena: {sceneName || "Sem título"}
        </h3>
      </div>

      <div className="notes-toolbar">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => insertFormatting("### ")}
          title="Título"
          className="text-xs font-bold"
        >
          H3
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => insertFormatting("**", "**")}
          title="Negrito"
          className="text-xs font-bold"
        >
          B
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => insertFormatting("- ")}
          title="Lista"
          className="text-xs"
        >
          • Lista
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => insertFormatting("> 🔒 Segredo: ")}
          title="Segredo do Mestre"
          className="text-xs text-primary"
        >
          🔒 Segredo
        </Button>
      </div>

      <textarea
        ref={textareaRef}
        className="notes-editor-textarea flex-1 bg-transparent p-4 outline-none border-none resize-none text-xs text-foreground font-sans leading-relaxed"
        placeholder="Escreva anotações secretas, ganchos de aventura, armadilhas e NPCs para esta cena..."
        value={notes}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Notas do mestre para a cena"
      />

      <div className="px-4 py-2 border-t border-border bg-card/60 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{wordCount} palavras</span>
        <span>{notes.length} caracteres</span>
      </div>
    </div>
  );
}
