import { defineConfig } from "hardhat/config";

const baseCompilerSettings = {
  optimizer: {
    enabled: true,
    runs: 1_000_000,
  },
};

export default defineConfig({
  solidity: {
    profiles: {
      default: {
        compilers: [
          {
            version: "0.8.30",
            settings: baseCompilerSettings,
          },
        ],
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
    sources: "./src",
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
