import { normalizeTabletopDocument, type TabletopDocument } from "../model";
import {
  openDatabase,
  REMOTE_TABLETOP_STORE,
  requestResult,
  transactionCompletion,
} from "./database";

/**
 * Copia local das mesas da nuvem.
 *
 * O editor grava sempre aqui. A ida ate o servidor e uma decisao separada,
 * tomada pela sincronizacao, e nao um efeito de cada edicao: e assim que uma
 * sessao inteira de arrastar tokens acontece sem gerar trafego remoto.
 *
 * `dirty` marca que a copia local avancou em relacao ao servidor;
 * `baseRevision` guarda a revisao remota sobre a qual essas mudancas foram
 * feitas, que e o valor a enviar como `expectedRevision` na gravacao.
 */
export interface RemoteTabletopCache {
  id: string;
  document: TabletopDocument;
  baseRevision: number;
  dirty: boolean;
  updatedAt: string;
}

export async function readRemoteCache(
  id: string,
): Promise<RemoteTabletopCache | null> {
  const database = await openDatabase();
  const transaction = database.transaction(REMOTE_TABLETOP_STORE, "readonly");
  const row = await requestResult<RemoteTabletopCache | undefined>(
    transaction.objectStore(REMOTE_TABLETOP_STORE).get(id),
  );

  return row ? { ...row, document: normalizeTabletopDocument(row.document) } : null;
}

export async function writeRemoteCache(
  entry: RemoteTabletopCache,
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(REMOTE_TABLETOP_STORE, "readwrite");
  transaction.objectStore(REMOTE_TABLETOP_STORE).put(entry);
  await transactionCompletion(transaction);
}

/** Guarda o documento vindo do servidor como base limpa para novas edicoes. */
export async function cacheServerDocument(
  id: string,
  document: TabletopDocument,
  revision: number,
): Promise<RemoteTabletopCache> {
  const entry: RemoteTabletopCache = {
    id,
    document,
    baseRevision: revision,
    dirty: false,
    updatedAt: new Date().toISOString(),
  };

  await writeRemoteCache(entry);
  return entry;
}

/**
 * Registra uma edicao local. `baseRevision` nao muda: continua apontando para
 * a ultima revisao conhecida do servidor.
 */
export async function cacheLocalEdit(
  id: string,
  document: TabletopDocument,
): Promise<void> {
  const existing = await readRemoteCache(id);

  await writeRemoteCache({
    id,
    document,
    baseRevision: existing?.baseRevision ?? 0,
    dirty: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function listDirtyTabletopIds(): Promise<string[]> {
  const database = await openDatabase();
  const transaction = database.transaction(REMOTE_TABLETOP_STORE, "readonly");
  const rows = await requestResult<RemoteTabletopCache[]>(
    transaction.objectStore(REMOTE_TABLETOP_STORE).getAll(),
  );

  return rows.filter((row) => row.dirty).map((row) => row.id);
}

export async function dropRemoteCache(id: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(REMOTE_TABLETOP_STORE, "readwrite");
  transaction.objectStore(REMOTE_TABLETOP_STORE).delete(id);
  await transactionCompletion(transaction);
}
