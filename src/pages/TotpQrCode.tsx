function toImageSrc(svgOrDataUri: string): string {
  if (svgOrDataUri.startsWith("data:")) {
    return svgOrDataUri;
  }

  const bytes = new TextEncoder().encode(svgOrDataUri);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function TotpQrCode({
  qrCodeSvg,
  secret,
}: {
  qrCodeSvg: string;
  secret: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col items-center gap-4">
      <img
        src={toImageSrc(qrCodeSvg)}
        alt="QR Code para registrar no aplicativo autenticador"
        className="size-48 rounded-md bg-white p-2"
      />

      <div className="w-full text-center">
        <p className="text-xs text-muted-foreground">
          Se não puder escanear, informe esta chave manualmente:
        </p>
        <code className="mt-1 block break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">
          {secret}
        </code>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="mt-2"
          onClick={() => {
            void navigator.clipboard.writeText(secret).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2_000);
            });
          }}
        >
          {copied ? "Chave copiada" : "Copiar chave manual"}
        </Button>
      </div>
    </div>
  );
}
import { useState } from "react";
import { Button } from "@/components/ui/button";
