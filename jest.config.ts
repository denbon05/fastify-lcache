import type { JestConfigWithTsJest } from "ts-jest";

const jestConfig: JestConfigWithTsJest = {
  rootDir: ".",
  testEnvironment: "node",
  transform: {
    "^.+\\.ts?$": "ts-jest",
    // cookie@2 (via fastify -> light-my-request) is ESM-only; compile it to CJS for Jest
    "/node_modules/cookie/.+\\.js$": [
      "ts-jest",
      { tsconfig: { allowJs: true, module: "commonjs" } },
    ],
  },
  transformIgnorePatterns: ["/node_modules/(?!cookie/)"],
  moduleFileExtensions: ["js", "ts", "d.ts"],
  testRegex: ".*\\.test\\.ts$",
  modulePathIgnorePatterns: ["<rootDir>/__tests__/helpers/"],
  moduleNameMapper: {
    "@/(.*)": "<rootDir>/lib/$1",
  },
};

export default jestConfig;
