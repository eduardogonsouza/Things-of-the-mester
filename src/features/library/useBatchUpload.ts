import { useCallback, useState } from "react";
import { toast } from "sonner";
import { uploadAsset } from "../../api/assets";
import { ApiError } from "../../api/client";

const ACCEPTED = /^image\/(png|jpeg|webp|gif)$/i;

export interface BatchProgress {
  total: number;
  done: number;
  failed: number;
}

function nameFromFile(file: File): string {
  return file.name.replace(/\.[^.]+$/, "").slice(0, 160) || "Sem nome";
}

export function useBatchUpload(
  createItem: (input: { name: string; imageAssetId: string }) => Promise<unknown>,
) {
  const [progress, setProgress] = useState<BatchProgress | null>(null);

  const upload = useCallback(
    async (files: File[]) => {
      const images = files.filter((file) => ACCEPTED.test(file.type));
      const rejected = files.length - images.length;

      if (rejected > 0) {
        toast.error(
          rejected === files.length
            ? "Nenhum arquivo é uma imagem PNG, JPEG, WebP ou GIF."
            : `${rejected} arquivo(s) ignorado(s): só PNG, JPEG, WebP e GIF.`,
        );
      }

      if (images.length === 0) return;

      setProgress({ total: images.length, done: 0, failed: 0 });

      let done = 0;
      let failed = 0;

      for (const file of images) {
        try {
          const asset = await uploadAsset(file, file.name);
          await createItem({ name: nameFromFile(file), imageAssetId: asset.id });
          done += 1;
        } catch (error) {
          failed += 1;
          if (error instanceof ApiError && error.isRateLimited) {
            toast.error("Limite de envios atingido. Tente de novo em um minuto.");
            break;
          }
        }
        setProgress({ total: images.length, done, failed });
      }

      setProgress(null);

      if (done > 0) {
        toast.success(done === 1 ? "1 item adicionado." : `${done} itens adicionados.`);
      }
      if (failed > 0) {
        toast.error(failed === 1 ? "1 arquivo falhou." : `${failed} arquivos falharam.`);
      }
    },
    [createItem],
  );

  return { upload, progress };
}
