# UniswapX — Hardhat 3 Migration Report

**Hardhat version installed:** `^3.2.0`
**Migration date:** 2026-03-24
**Foundry analysis:** [Foundry analysis](UniswapX-foundry-migration-analysis.md)

---

**Verdict:** 🟡 **Partial**

### Blockers

- 🚩 `vm.getCode` filesystem artifact loading — 29 tests failing across 2 contracts; Hardhat doesn't support loading pre-compiled artifacts from the filesystem
- 🚩 `vm.startBroadcast()` unsupported — 3 deploy test functions commented out

### Notable gaps (non-blocking, medium+ impact)

- 🚩 No `no_match_path` config equivalent — integration tests (15 functions) run and fail without `FOUNDRY_RPC_URL`
- 🟡 Inline `forge-config:` directives silently ignored — 18 instances across 6 test files

## 1. Test Count Comparison

| Metric | Count |
|--------|-------|
| `function test*` declarations in `.t.sol` (non-integration) | 535 |
| `function test*` in integration tests | 15 |
| Hardhat tests passing | 797 |
| Hardhat tests failing | 6 |
| Tests commented out (UnsupportedCheatcode) | 3 |

**Note:** Hardhat's passing count (797) exceeds the raw `function test*` grep count (535 non-integration) because Hardhat also counts fuzz test runs and parameterized test variants. The 6 failures break down as: 4 integration tests (missing `FOUNDRY_RPC_URL`), 2 `vm.getCode` artifact path failures (affecting 29 test functions total — setUp fails so all tests in those contracts fail, but Hardhat reports 1 failure per contract).

## 2. Feature Parity

### Gaps, bugs & partial support

| Feature | Parity | Impact | Workaround / Notes |
|---------|--------|--------|-------------------|
| `vm.getCode` (filesystem artifact loading) | 🚩 **Gap** | **High** — 29 tests failing across 2 contracts; CaliburEntry delegation tests untested | Hardhat/EDR's `vm.getCode` doesn't support loading artifacts directly from the filesystem (e.g., `vm.getCode("lib/calibur/out/CaliburEntry.sol/CaliburEntry.json")`). This is an interesting edge case: the contract lives in a git submodule (`lib/calibur/`) with its own compilation settings (`via_ir = true`), so it must be pre-compiled separately by Forge and loaded as a raw artifact. Hardhat only resolves `vm.getCode` against its own compilation artifacts, which don't include submodule-compiled contracts. No tracking issue found — consider filing one. |
| `vm.startBroadcast()` | 🚩 **Gap** | **Medium** — 3 deploy script test functions commented out; deploy workflow untested | No tracking issue found — consider filing one |
| `no_match_path` / test path filtering in config | 🚩 **Gap** | **Medium** — integration tests (15 functions) run unnecessarily and fail without RPC URL | Use CLI filtering: `npx hardhat test solidity --match-path "!**/integration/**"` |
| Inline test config (`forge-config:`) | 🟡 **Partial** | **Low** — 18 instances across 6 files silently ignored; `allow_internal_expect_revert` set globally as workaround, `isolate` directives have no effect | [#7355](https://github.com/NomicFoundation/hardhat/issues/7355) |
| Gas snapshots (`forge-gas-snapshot`) | 🚩 **Gap** | **Low** — only used by nested submodules (permit2), not by project tests directly | [#7769](https://github.com/NomicFoundation/hardhat/issues/7769) |

### Full parity

These features work equivalently in Hardhat 3:

- Solidity compilation (`forge build` → `npx hardhat compile`) — 63 source + 88 test files
- forge-std cheatcodes (`vm.*`) — general (vm.prank, vm.deal, vm.warp, vm.expectRevert, vm.addr, vm.sign, vm.label, vm.etch, vm.envString, etc.)
- Fuzz testing — runs and configuration
- `allowInternalExpectRevert` — global config equivalent
- FFI support (`ffi = true`)
- File system permissions (`fsPermissions`)
- Build profiles (`[profile.default]`, `[profile.lite]`)
- Remappings via `remappings.txt`
- Git submodule dependency resolution via remappings

**Features not used by this project:**

- Invariant testing — no invariant tests in the project
- Etherscan verification — no `[etherscan]` section in `foundry.toml`
- Deployment scripts (`forge script` / `.s.sol`) — scripts exist but Hardhat 3 doesn't support `vm.startBroadcast()`

## 3. Workarounds Applied

### Remappings additions
Added the following remappings to `remappings.txt` to resolve imports from nested submodules (calibur, Tribunal, webauthn-sol):

```
@openzeppelin/contracts/=lib/calibur/lib/openzeppelin-contracts/contracts/
account-abstraction/=lib/calibur/lib/account-abstraction/contracts/
FreshCryptoLib/=lib/calibur/lib/webauthn-sol/lib/FreshCryptoLib/solidity/src/
solady/=lib/calibur/lib/solady/src/
solarray/=lib/solarray/src/
the-compact/=lib/Tribunal/lib/the-compact/
webauthn-sol/=lib/calibur/lib/webauthn-sol/
```

**Root cause:** Forge's `libs = ["lib"]` with per-submodule `foundry.toml` auto-generates remappings for nested dependencies. In Hardhat 3, root `remappings.txt` applies to all project files (including `lib/` subdirectories) but doesn't auto-discover nested submodule dependencies. Each nested import path must be explicitly mapped.

**`@openzeppelin/contracts/` resolution:** Pointed to calibur's OZ copy (`lib/calibur/lib/openzeppelin-contracts/`) which is a newer version containing all contracts needed by both the project (SignatureChecker, IERC1271) and calibur (P256, MessageHashUtils). The project's own OZ copy at `lib/openzeppelin-contracts/` lacks newer contracts like P256.

### Absolute import conversion
Converted 5 files from absolute imports (`src/...`, `lib/...`) to relative imports:
- `src/v4/hooks/dca/DCAHook.sol` — `lib/openzeppelin-contracts/...` → remapping-based import
- `test/v4/hooks/dca/FFISignDCAIntent.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALib_EIP712Compliance.t.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALibTest.t.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — `src/...` → `../../../../src/...`

### Global `allowInternalExpectRevert`
Set `test.solidity.allowInternalExpectRevert: true` globally in `hardhat.config.ts` because Hardhat 3 doesn't support inline `forge-config:` directives. This covers the 12 test functions in 5 files that use `/// forge-config: default.allow_internal_expect_revert = true`.

### 3b. UnsupportedCheatcode errors

3 test functions commented out due to `UnsupportedCheatcode: startBroadcast()`:

| File | Function | Cheatcode |
|------|----------|-----------|
| `test/script/DeployDutch.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |
| `test/script/DeployExclusiveDutch.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |
| `test/script/DeployPriorityOrderReactor.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |

No tracking issue found for `vm.startBroadcast()` support — consider filing one.

## 4. Next Steps

1. **File upstream issue for `vm.getCode` filesystem artifact loading** — 29 tests blocked; Hardhat's `vm.getCode` only resolves against its own compilation artifacts and can't load pre-compiled JSON artifacts from disk. This is particularly relevant for submodule projects (like `lib/calibur/`) that require different compiler settings and are compiled separately.
2. **File upstream issue for `vm.startBroadcast()` support** — 3 deploy tests commented out; blocks deploy script testing workflow.
3. **Add integration test CLI filtering** — use `npx hardhat test solidity --match-path "!**/integration/**"` to exclude integration tests that require `FOUNDRY_RPC_URL`. Alternatively, set `FOUNDRY_RPC_URL` in the test environment.
