import { getSnapshot } from "../api/sync";
import type { TabletopDocument } from "../model";
import { normalizeTabletopDocument } from "../model";
import { clearSavedDocument, loadDocument, saveDocument } from "../storage";
import { cacheLocalEdit, cacheServerDocument, readRemoteCache } from "./remoteStore";

/**
 * De onde o editor le e para onde ele escreve.
 *
 * O `EditorApp` chamava `loadDocument`/`saveDocument` diretamente, o que
 * amarrava as suas quase tres mil linhas a uma unica forma de persistencia.
 * Trocando por esta interface, a mesma tela serve tanto a mesa local do modo
 * convidado quanto uma mesa da nuvem, sem que nada dentro dela mude.
 */
export interface TabletopStore {
  load: () => Promise<TabletopDocument | null>;
  save: (document: TabletopDocument) => Promise<void>;
  /**
   * Descarta o conteudo persistido.
   *
   * So a mesa local precisa disso, porque tambem grava em `localStorage`. Na
   * mesa da nuvem, a gravacao debounced que vem logo depois de criar uma mesa
   * vazia ja substitui o documento anterior.
   */
  clear?: () => Promise<void>;
}

/**
 * Mesa unica do modo convidado.
 *
 * E exatamente o armazenamento que o aplicativo sempre usou, na chave
 * `active`. Manter assim significa que quem ja usava o editor encontra a
 * propria mesa intacta ao entrar como convidado, sem nenhuma migracao.
 */
export const localTabletopStore: TabletopStore = {
  load: loadDocument,
  save: saveDocument,
  clear: clearSavedDocument,
};

/**
 * Mesa da nuvem.
 *
 * A leitura prefere o servidor, mas cai para a copia local quando a rede
 * falha ou quando ha edicoes locais ainda nao enviadas — nesse caso o
 * documento do servidor esta atrasado e sobrescreve-lo perderia trabalho.
 *
 * A escrita nunca vai direto para a rede: ela alimenta a copia local e marca a
 * mesa como pendente. Enviar de fato e responsabilidade da sincronizacao.
 */
export function createRemoteTabletopStore(tabletopId: string): TabletopStore {
  return {
    load: async () => {
      const cached = await readRemoteCache(tabletopId).catch(() => null);

      if (cached?.dirty) {
        return cached.document;
      }

      try {
        const remote = await getSnapshot(tabletopId);

        if (remote.snapshot === null || remote.snapshot === undefined) {
          // Mesa criada mas ainda sem nenhum snapshot gravado.
          return cached?.document ?? null;
        }

        const document = normalizeTabletopDocument(remote.snapshot);
        await cacheServerDocument(tabletopId, document, remote.revision);
        return document;
      } catch {
        return cached?.document ?? null;
      }
    },
    save: (document) => cacheLocalEdit(tabletopId, document),
  };
}
