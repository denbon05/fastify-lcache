import MapStorage from "@/models/MapStorage";

describe("MapStorage", () => {
  let storage: MapStorage;

  afterEach(() => {
    storage.destroy();
  });

  it("storage should keep data for specified time", async () => {
    const ttlInMs = 4_000;
    storage = new MapStorage({ ttlInMs });
    const key = "hi";
    const expectedValue = "world";
    storage.set(key, { payload: expectedValue });
    // wait less than TTL
    await new Promise((resolve) => {
      setTimeout(resolve, ttlInMs / 2);
    });

    const { payload: actualValue } = storage.get<string>(key);
    expect(actualValue).toEqual(expectedValue);
  });

  it("storage should remove data after TTL", async () => {
    const ttlInMs = 2_000;
    storage = new MapStorage({ ttlInMs });
    const key = "name";
    const expectedValue = "roberto";
    storage.set(key, { payload: expectedValue });
    // wait more than specified TTL
    await new Promise((resolve) => {
      setTimeout(resolve, ttlInMs + ttlInMs * 0.2);
    });

    const { payload: actualValue } = storage.get<string>(key);
    expect(actualValue).toBeUndefined();
  });

  describe("TTL eviction", () => {
    const ttlInMs = 1_000;

    beforeEach(() => {
      jest.useFakeTimers();
      storage = new MapStorage({ ttlInMs });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("overwriting a key should restart its TTL", () => {
      storage.set("key", { payload: "v1" });
      jest.advanceTimersByTime(600);
      storage.set("key", { payload: "v2" });

      jest.advanceTimersByTime(ttlInMs - 1);
      expect(storage.get("key").payload).toBe("v2");

      jest.advanceTimersByTime(1);
      expect(storage.has("key")).toBeFalsy();
    });

    it("key set again after reset should live for the full TTL", () => {
      storage.set("key", { payload: "v1" });
      jest.advanceTimersByTime(600);
      storage.reset("key");
      storage.set("key", { payload: "v2" });

      jest.advanceTimersByTime(ttlInMs - 1);
      expect(storage.has("key")).toBeTruthy();
    });

    it("keys set at the same millisecond should all expire", () => {
      const keys = ["a", "b", "c"];
      keys.forEach((key) => storage.set(key, { payload: key }));

      jest.advanceTimersByTime(ttlInMs);
      expect(keys.filter(storage.has)).toEqual([]);
    });

    it("keys should expire independently", () => {
      storage.set("a", { payload: "a" });
      jest.advanceTimersByTime(100);
      storage.set("b", { payload: "b" });

      jest.advanceTimersByTime(ttlInMs - 100);
      expect(storage.has("a")).toBeFalsy();
      expect(storage.has("b")).toBeTruthy();

      jest.advanceTimersByTime(100);
      expect(storage.has("b")).toBeFalsy();
    });

    it("destroy should not leave pending timers", () => {
      storage.set("a", { payload: "a" });
      storage.set("b", { payload: "b" });

      storage.destroy();
      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
