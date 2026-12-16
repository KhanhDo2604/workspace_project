/** @type {import("jest").Config} */
export default {
  preset: "ts-jest",
  testEnvironment: "node",
  clearMocks: true,
  testMatch: ["**/tests/**/*.test.ts"],
  setupFiles: ["<rootDir>/tests/setup-env.ts"],
  testTimeout: 20000,
  collectCoverageFrom: ["src/**/*.ts", "!src/index.ts"],
  moduleNameMapper: {
    "^jose$": "<rootDir>/tests/mocks/jose.ts",
    "^file-type$": "<rootDir>/tests/mocks/file-type.ts",
    "^\\.\\./firebase\\.js$": "<rootDir>/tests/mocks/firebase.ts",
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.test.json" }],
  },
};
