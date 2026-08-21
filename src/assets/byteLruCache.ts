export interface ByteLruEntry<T> {
  value: T;
  bytes: number;
  pinned: boolean;
  dispose?: (value: T) => void;
}

export class ByteLruCache<T> {
  readonly #entries = new Map<string, ByteLruEntry<T>>();
  #maxBytes: number;
  #bytes = 0;

  constructor(maxBytes: number) {
    this.#maxBytes = Math.max(0, Math.floor(maxBytes));
  }

  get bytes(): number {
    return this.#bytes;
  }

  get maxBytes(): number {
    return this.#maxBytes;
  }

  get size(): number {
    return this.#entries.size;
  }

  has(key: string): boolean {
    return this.#entries.has(key);
  }

  peek(key: string): ByteLruEntry<T> | undefined {
    return this.#entries.get(key);
  }

  get(key: string): ByteLruEntry<T> | undefined {
    const entry = this.#entries.get(key);
    if (!entry) {
      return undefined;
    }
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return entry;
  }

  set(key: string, entry: ByteLruEntry<T>): void {
    const existing = this.#entries.get(key);
    if (existing) {
      this.#entries.delete(key);
      this.#bytes -= existing.bytes;
      if (existing.value !== entry.value) {
        existing.dispose?.(existing.value);
      }
    }

    const normalized: ByteLruEntry<T> = {
      ...entry,
      bytes: Math.max(0, Math.floor(entry.bytes)),
    };
    this.#entries.set(key, normalized);
    this.#bytes += normalized.bytes;
    this.evict();
  }

  pin(key: string, pinned = true): void {
    const entry = this.#entries.get(key);
    if (!entry) {
      return;
    }
    entry.pinned = pinned;
    if (!pinned) {
      this.evict();
    }
  }

  resize(maxBytes: number): void {
    this.#maxBytes = Math.max(0, Math.floor(maxBytes));
    this.evict();
  }

  delete(key: string): boolean {
    const entry = this.#entries.get(key);
    if (!entry) {
      return false;
    }
    this.#entries.delete(key);
    this.#bytes -= entry.bytes;
    entry.dispose?.(entry.value);
    return true;
  }

  clear(includePinned = true): void {
    for (const [key, entry] of this.#entries) {
      if (includePinned || !entry.pinned) {
        this.#entries.delete(key);
        this.#bytes -= entry.bytes;
        entry.dispose?.(entry.value);
      }
    }
  }

  private evict(): void {
    if (this.#bytes <= this.#maxBytes) {
      return;
    }
    for (const [key, entry] of this.#entries) {
      if (entry.pinned) {
        continue;
      }
      this.#entries.delete(key);
      this.#bytes -= entry.bytes;
      entry.dispose?.(entry.value);
      if (this.#bytes <= this.#maxBytes) {
        break;
      }
    }
  }
}
