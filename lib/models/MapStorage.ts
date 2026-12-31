import { MAX_TIMEOUT_MS } from "../constants";
import type {
  IStorage,
  IStorageOptions,
  Src,
  StoredData,
} from "../types/storage";

export default class Storage implements IStorage {
  private src: Src = new Map();

  private options: IStorageOptions;

  /** Eviction timer per cached key */
  private timers = new Map<string, NodeJS.Timeout>();

  /**
   * @param {IStorageOptions} options Init storage options
   */
  public constructor(options: IStorageOptions) {
    this.options = { ...options };
  }

  private remove = (key: string): void => {
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    this.src.delete(key);
  };

  /** Schedule removal of the key, in several steps if setTimeout can't wait that long */
  private scheduleRemoval = (key: string, delayInMs: number): void => {
    const timeoutInMs = Math.min(delayInMs, MAX_TIMEOUT_MS);
    const timer = setTimeout(() => {
      if (delayInMs > timeoutInMs) {
        this.scheduleRemoval(key, delayInMs - timeoutInMs);
      } else {
        this.remove(key);
      }
    }, timeoutInMs);
    // pending eviction should not keep the process alive
    this.timers.set(key, timer.unref());
  };

  public get = <T>(key: string): StoredData<T> => this.src.get(key) ?? {};

  public set = <T>(key: string, value: StoredData<T>): void => {
    // TTL is counted from the latest set
    clearTimeout(this.timers.get(key));
    this.src.set(key, value);
    this.scheduleRemoval(key, this.options.ttlInMs);
  };

  public has = (key: string): boolean => this.src.has(key);

  /** Remove value by specified key or keys.
   * @note Remove all cached values if argument not specified. */
  public reset = (key?: string | string[]): void => {
    if (typeof key === "string") {
      this.remove(key);
    } else if (Array.isArray(key)) {
      key.forEach(this.remove);
    } else {
      this.timers.forEach((timer) => clearTimeout(timer));
      this.timers.clear();
      this.src.clear();
    }
  };

  public destroy = (): void => this.reset();
}
