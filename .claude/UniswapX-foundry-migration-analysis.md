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
ds-test/=lib/forge-std/lib/ds-test/src/
blocknumberish/=lib/blocknumberish/
forge-gas-snapshot/=lib/forge-gas-snapshot/src/
forge-std/=lib/forge-std/src/
openzeppelin-contracts/utils=lib/openzeppelin-contracts/contracts/utils
openzeppelin-contracts/security=lib/openzeppelin-contracts/contracts/security
openzeppelin-contracts/contracts/utils=lib/calibur/lib/openzeppelin-contracts/contracts/utils
permit2/=lib/permit2/
solmate/=lib/solmate/
tribunal/=lib/Tribunal
```

Note: `forge-gas-snapshot/` remapping points to non-existent submodule — only used by nested lib submodules (permit2, Tribunal), not by project source or tests.

## Git Submodules (lib/)
- forge-std
- solmate
- openzeppelin-contracts
- permit2
- solarray (not referenced in remappings, check if used)
- calibur
- blocknumberish
- Tribunal

## Source/Test/Script Directories
- **Source:** `src/` (reactors, lib, interfaces, lens, sample-executors, types, v4, external, base)
- **Test:** `test/` (35 .t.sol files, ~535 test functions, excludes integration/)
- **Integration tests:** `test/integration/` (2 files, require RPC URL)
- **Scripts:** `script/` (9 deployment scripts)

## Inline Test Config (`forge-config:` comments)
Found in 6 test files:
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — 4 instances of `default.isolate = true`
- `test/lib/NonLinearDutchDecayLib.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`
- `test/lib/MathExt.t.sol` — 4 instances of `default.allow_internal_expect_revert = true`
- `test/lib/DutchDecayLib.t.sol` — 4 instances of `default.allow_internal_expect_revert = true`
- `test/lib/Uint16Array.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`
- `test/lib/PriorityFeeLib.t.sol` — 2 instances of `default.allow_internal_expect_revert = true`

## Absolute Imports
5 files with absolute imports:
- `src/v4/hooks/dca/DCAHook.sol` — `import "lib/openzeppelin-contracts/..."`
- `test/v4/hooks/dca/FFISignDCAIntent.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALib_EIP712Compliance.t.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALibTest.t.sol` — `import "src/..."`
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — `import "src/..."`

## Forge-dependent package.json Scripts
No `package.json` exists — no Forge-dependent scripts.

## zkSync-specific Profiles/Contracts
None found.

## Package Manager
No lockfile exists. Using **pnpm** as default.
