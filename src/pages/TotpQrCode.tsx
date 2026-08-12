/**
 * Exibe o QR Code do autenticador.
 *
 * O SVG chega como texto vindo do Supabase, atraves do backend. Ele e
 * renderizado dentro de uma `<img>` com data URI, e nao injetado no DOM: SVG
 * inserido diretamente pode carregar script, enquanto o carregado como imagem
 * nao executa nada.
 */
function svgToDataUri(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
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
  return (
    <div className="flex flex-col items-center gap-4">
      <img
        src={svgToDataUri(qrCodeSvg)}
        alt="QR Code para registrar no aplicativo autenticador"
        className="size-48 rounded-md bg-white p-2"
      />

      <div className="w-full text-center">
        <p className="text-xs text-muted-foreground">
          Se nao puder escanear, informe esta chave manualmente:
        </p>
        <code className="mt-1 block break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">
          {secret}
        </code>
      </div>
    </div>
  );
}
