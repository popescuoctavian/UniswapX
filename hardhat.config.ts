import { defineConfig } from "hardhat/config";
import { globSync } from "fs";
import { join, relative, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const baseCompilerSettings = {
  optimizer: {
    enabled: true,
    runs: 1_000_000,
  },
};

// calibur requires viaIR to compile; generate per-file overrides since
// enabling viaIR globally causes "stack too deep" in test contracts.
const caliburSettings = { ...baseCompilerSettings, viaIR: true };
const caliburOverrides = Object.fromEntries(
  globSync(join(__dirname, "lib/calibur/src/**/*.sol")).map((abs: string) => {
    const rel = relative(__dirname, abs);
    // CaliburEntry.sol requires exact solc 0.8.29
    const version = rel.endsWith("CaliburEntry.sol") ? "0.8.29" : "0.8.30";
    return [rel, { version: version as "0.8.29" | "0.8.30", settings: caliburSettings }];
  })
);

export default defineConfig({
  solidity: {
    profiles: {
      default: {
        compilers: [
          {
            version: "0.8.30",
            settings:baseCompilerSettings,
          },
          {
            version: "0.8.29",
            settings: baseCompilerSettings,
          }
        ],
        overrides: caliburOverrides,
      },
      lite: {
        compilers: [
          {
            version: "0.8.30",
            settings: {
              optimizer: {
                ...baseCompilerSettings.optimizer,
                details: {
                  yulDetails: {
                    stackAllocation: true,
                    optimizerSteps: "xca",
                  },
                },
              },
            },
          },
        ],
      },
    },
  },

  paths: {
    sources: ["./src", "./lib/calibur/src"],
    tests: "./test",
  },

  test: {
    solidity: {
      ffi: true,
      // ! Used as default to support tests that add use it as an inline-config
      allowInternalExpectRevert: true,
      fsPermissions: {
        dangerouslyReadWriteDirectory: ["./out", "./lib/calibur/out/"],
      },
      // TODO: Foundry's no_match_path = "*/integration/*" excludes integration tests
      // from the default profile. Hardhat 3 does not support path-based test filtering
      // in config. Integration tests require FOUNDRY_RPC_URL env var.
    },
  },

  // TODO: Foundry's [profile.integration] with match_path = "*/integration/*" has no
  // direct Hardhat equivalent. Use CLI filtering: npx hardhat test solidity --match-path "**/integration/**"
});
