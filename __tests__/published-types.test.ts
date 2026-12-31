import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(__dirname, "..");

const tsc = (...args: string[]) => {
  const { status, stdout } = spawnSync(
    process.execPath,
    [require.resolve("typescript/bin/tsc"), ...args],
    { cwd: rootDir, encoding: "utf8" }
  );
  return { status, stdout };
};

const success = { status: 0, stdout: "" };

describe("Published types", () => {
  let dir: string;

  beforeAll(() => {
    // inside node_modules so that "fastify" is resolved for the emitted files
    dir = fs.mkdtempSync(path.join(rootDir, "node_modules", ".types-test-"));
    expect(
      tsc("-p", "tsconfig.build.json", "--outDir", path.join(dir, "dist"))
    ).toEqual(success);
  }, 60_000);

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("importing the plugin should add lcache to the fastify instance", () => {
    const consumer = path.join(dir, "consumer.ts");
    fs.writeFileSync(
      consumer,
      `import fastify from "fastify";
      import lcache from "./dist";

      const app = fastify();
      app.register(lcache, { ttlInMinutes: 1 });
      export const value: string | undefined = app.lcache.get<string>("key");
      // @ts-expect-error key should be a string
      app.lcache.has(1);`
    );

    const result = tsc(
      consumer,
      ...["--noEmit", "--strict", "--esModuleInterop", "--skipLibCheck"],
      ...["--module", "commonjs", "--moduleResolution", "node"]
    );
    expect(result).toEqual(success);
  }, 60_000);

  it("emitted files should not contain unresolvable path aliases", () => {
    const dist = path.join(dir, "dist");
    const files = (
      fs.readdirSync(dist, { recursive: true }) as string[]
    ).filter((file) => /\.(js|ts)$/.test(file));

    expect(files).toContain("index.d.ts");
    expect(
      files.filter((file) =>
        fs.readFileSync(path.join(dist, file), "utf8").includes('"@/')
      )
    ).toEqual([]);
  });
});
