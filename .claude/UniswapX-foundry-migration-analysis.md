# UniswapX Foundry Migration Analysis

## foundry.toml Settings

### [profile.default]
| Setting | Value |
|---------|-------|
| `solc` | `"0.8.30"` |
| `src` | `'src'` |
| `out` | `'out'` |
| `libs` | `['lib']` |
| `no_match_path` | `"*/integration/*"` |
| `ffi` | `true` |
| `fs_permissions` | read-write: `./out`, read-write: `./lib/calibur/out/` |
| `optimizer` | `true` |
| `optimizer_runs` | `1000000` |
| `isolate` | commented out (Foundry bug #7277) |

### [profile.integration]
| Setting | Value |
|---------|-------|
| `match_path` | `"*/integration/*"` |
| `no_match_path` | `"override/default/*"` |

### [profile.lite.optimizer_details.yulDetails]
| Setting | Value |
|---------|-------|
| `stackAllocation` | `true` |
| `optimizerSteps` | `'xca'` |

## Remappings (remappings.txt)
```
@openzeppelin/contracts/=lib/calibur/lib/openzeppelin-contracts/contracts/
account-abstraction/=lib/calibur/lib/account-abstraction/contracts/
blocknumberish/=lib/blocknumberish/
ds-test/=lib/forge-std/lib/ds-test/src/
forge-gas-snapshot/=lib/forge-gas-snapshot/src/
forge-std/=lib/forge-std/src/
FreshCryptoLib/=lib/calibur/lib/webauthn-sol/lib/FreshCryptoLib/solidity/src/
openzeppelin-contracts/utils=lib/openzeppelin-contracts/contracts/utils
openzeppelin-contracts/security=lib/openzeppelin-contracts/contracts/security
openzeppelin-contracts/contracts/utils=lib/calibur/lib/openzeppelin-contracts/contracts/utils
permit2/=lib/permit2/
solady/=lib/calibur/lib/solady/src/
solarray/=lib/solarray/src/
solmate/=lib/solmate/
src/=src/
the-compact/=lib/Tribunal/lib/the-compact/
tribunal/=lib/Tribunal
webauthn-sol/=lib/calibur/lib/webauthn-sol/
```

Note: `forge-gas-snapshot/` remapping points to non-existent submodule — only used by nested lib submodules (permit2, Tribunal), not by project source or tests.

## Git Submodules (lib/)
- forge-std
- solmate
- openzeppelin-contracts
- permit2
- solarray
- calibur (complex with nested dependencies)
- blocknumberish
- Tribunal

## Source/Test/Script Directories
- **Source:** `src/` (reactors, lib, interfaces, lens, sample-executors, types, v4, external, base)
- **Test:** `test/` (648 `function test*` declarations, excludes integration/)
- **Integration tests:** `test/integration/` (2 files, 15 test functions, require RPC URL)
- **Scripts:** `script/` (9 deployment scripts)

## Inline Test Config (`forge-config:` comments)
Found in 6 test files:
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — 4 instances of `default.isolate = true` (**not supported inline by Hardhat 3.3.0** — causes HHE807 error; neutralized with `// HARDHAT-COMPAT:` prefix)
- `test/lib/NonLinearDutchDecayLib.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`
- `test/lib/MathExt.t.sol` — 4 instances of `default.allow_internal_expect_revert = true`
- `test/lib/DutchDecayLib.t.sol` — 4 instances of `default.allow_internal_expect_revert = true`
- `test/lib/Uint16Array.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`
- `test/lib/PriorityFeeLib.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`

Additionally, `lib/calibur/test/` files contain `forge-config: default.isolate` and `ci.isolate` directives, but these are not in the Hardhat test path (`./test`) and are not compiled/run.

## Absolute Imports
5 files with absolute imports (converted to relative or resolved via `src/=src/` remapping):
- `src/v4/hooks/dca/DCAHook.sol` — `import "lib/openzeppelin-contracts/..."`
- `test/v4/hooks/dca/FFISignDCAIntent.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALib_EIP712Compliance.t.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALibTest.t.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — `import "src/..."`

## Forge-dependent package.json Scripts
No Forge-dependent scripts in original `package.json`.

## zkSync-specific Profiles/Contracts
None found.

## Package Manager
**pnpm** (lockfile: `pnpm-lock.yaml`).
