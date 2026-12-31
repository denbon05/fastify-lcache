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

    it("reset by array should clear timers of the removed keys only", () => {
      ["a", "b", "c"].forEach((key) => storage.set(key, { payload: key }));

      storage.reset(["a", "b"]);
      expect(jest.getTimerCount()).toBe(1);
      expect(storage.has("c")).toBeTruthy();
    });

    it("pending eviction should not keep the process alive", () => {
      const setTimeoutSpy = jest.spyOn(global, "setTimeout");
      storage.set("key", { payload: "value" });

      const timer: NodeJS.Timeout = setTimeoutSpy.mock.results[0].value;
      setTimeoutSpy.mockRestore();
      expect(timer.hasRef()).toBe(false);
    });

    it("destroy should not leave pending timers", () => {
      storage.set("a", { payload: "a" });
      storage.set("b", { payload: "b" });

      storage.destroy();
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  describe("TTL above the setTimeout limit (~24.8 days)", () => {
    const dayInMs = 24 * 60 * 60 * 1_000;

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("data should be kept for the full TTL", () => {
      storage = new MapStorage({ ttlInMs: 60 * dayInMs });
      storage.set("key", { payload: "value" });

      jest.advanceTimersByTime(60 * dayInMs - 1);
      expect(storage.has("key")).toBeTruthy();

      jest.advanceTimersByTime(1);
      expect(storage.has("key")).toBeFalsy();
    });

    it("overwriting a key should restart its TTL", () => {
      storage = new MapStorage({ ttlInMs: 30 * dayInMs });
      storage.set("key", { payload: "v1" });
      jest.advanceTimersByTime(29 * dayInMs);
      storage.set("key", { payload: "v2" });

      jest.advanceTimersByTime(30 * dayInMs - 1);
      expect(storage.has("key")).toBeTruthy();

      jest.advanceTimersByTime(1);
      expect(storage.has("key")).toBeFalsy();
    });

    it("infinite TTL should keep data until reset", () => {
      storage = new MapStorage({ ttlInMs: Infinity });
      storage.set("key", { payload: "value" });

      jest.advanceTimersByTime(365 * dayInMs);
      expect(storage.has("key")).toBeTruthy();

      storage.reset("key");
      expect(storage.has("key")).toBeFalsy();
      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
