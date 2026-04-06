# vm.getCode does not support loading artifacts from the filesystem

## Issue title
`vm.getCode` doesn't support loading pre-compiled artifacts directly from the filesystem

## Description
Hardhat/EDR's `vm.getCode` only resolves against Hardhat's own compilation artifacts. It does not support loading bytecode from Forge-style JSON artifact files on disk (e.g., `"lib/calibur/out/CaliburEntry.sol/CaliburEntry.json"`). This is an interesting edge case for projects with git submodules: the contract (`CaliburEntry`) lives in a submodule (`lib/calibur/`) with its own compilation settings (`via_ir = true`), so it must be pre-compiled separately by Forge and loaded as a raw artifact. Hardhat has no mechanism to consume these externally-compiled artifacts.

## Minimal Reproduction

### hardhat.config.ts
```typescript
import { defineConfig } from "hardhat/config";
export default defineConfig({
  solidity: {
    compilers: [{ version: "0.8.30", settings: { optimizer: { enabled: true, runs: 200 } } }],
  },
  paths: { sources: "./src", tests: "./test" },
  test: { solidity: { fsPermissions: { readFile: ["./out/Counter.sol/Counter.json"] } } },
});
```

### src/Counter.sol
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;
contract Counter {
    uint256 public count;
    function increment() external { count++; }
}
```

### test/GetCodeTest.t.sol
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;
import {Test} from "forge-std/Test.sol";
contract GetCodeTest is Test {
    function test_getCode_artifactPath() public {
        // This works in Forge but fails in Hardhat
        bytes memory code = vm.getCode("out/Counter.sol/Counter.json");
        assertGt(code.length, 0);
    }
}
```

### Steps to reproduce
1. `forge build` (generates `out/Counter.sol/Counter.json`)
2. `npx hardhat test solidity` → fails with "vm.getCode: no matching artifact found"

## Expected vs Actual

| | Forge | Hardhat/EDR |
|---|---|---|
| `vm.getCode("out/Counter.sol/Counter.json")` | Reads bytecode from JSON artifact file | "no matching artifact found" |
| `vm.getCode("Counter")` | Resolves from compilation cache | May work if contract is compiled by Hardhat |

## Affected tests in this project

| File | Contract | Function(s) |
|---|---|---|
| `test/native-input/ERC20ETHIntegration.t.sol` | `ERC20ETHIntegrationTest` | All (setUp fails) — 4 test functions |
| `test/v4/Reactor.t.sol` | `ReactorTest` | All (setUp fails) — 25 test functions |

### Failing call chain
1. Test `setUp()` calls `setUpDelegation()` (inherited from `test/native-input/DelegationHandler.sol:20`)
2. `setUpDelegation()` calls `vm.getCode("lib/calibur/out/CaliburEntry.sol/CaliburEntry.json")` (line 21)
3. EDR fails to resolve the artifact path

### Additional context
The contract `CaliburEntry` (from `lib/calibur/src/CaliburEntry.sol`) requires `via_ir = true` compilation per calibur's `foundry.toml` `compilation_restrictions`. It is not directly imported by any file — it is loaded via `vm.getCode` from a pre-compiled artifact. This pattern is common when deploying contracts that need different compiler settings than the test suite.

## Suggested fix direction
EDR could support resolving JSON artifact paths by:
1. Reading the JSON file from disk (respecting `fsPermissions`)
2. Extracting `bytecode.object` from the JSON structure
3. Returning the decoded bytecode

Alternatively, document a Hardhat-compatible way to achieve the same result (deploy a contract compiled with different settings).

## Workaround
**Not applied.** The test code is correct Forge-idiomatic code. Changing the `vm.getCode` argument to use Hardhat's artifact identifier format would break Forge compatibility and still wouldn't work because CaliburEntry isn't compiled by Hardhat (it requires viaIR and isn't imported).
