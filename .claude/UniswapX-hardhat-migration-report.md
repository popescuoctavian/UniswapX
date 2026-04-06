# UniswapX — Hardhat 3 Migration Report

**Hardhat version installed:** `^3.3.0`
**Migration date:** 2026-04-06
**Foundry analysis:** [Foundry analysis](UniswapX-foundry-migration-analysis.md)

---

**Verdict:** 🟡 **Partial**

### Blockers

- 🚩 `Deployment scripting` — `vm.startBroadcast()` unsupported; 3 deploy test functions commented out

### Notable gaps (non-blocking, medium+ impact)

- 🚩 `Test path filtering` — no `no_match_path` config equivalent; integration tests require `FOUNDRY_RPC_URL` env var
- 🟡 `vm.getCode` filesystem artifact loading — workaround applied (calibur sources added to Hardhat compilation with per-file `viaIR` overrides)
- 🟡 `Inline test config` — `forge-config: default.isolate` not supported inline (HHE807 error in 3.3.0); 4 instances neutralized

## 1. Test Count Comparison

| Metric | Count |
|--------|-------|
| `function test*` declarations in `.t.sol` (non-integration) | 648 |
| `function test*` in integration tests | 15 |
| Hardhat tests passing (with `FOUNDRY_RPC_URL` set) | 840 |
| Hardhat tests failing | 0 |
| Tests commented out (UnsupportedCheatcode) | 3 |

**Note:** Hardhat's passing count (840) exceeds the raw `function test*` grep count (663 total) because Hardhat counts fuzz test runs and parameterized test variants. All 840 tests pass when `FOUNDRY_RPC_URL` is set. Without it, 4 integration tests fail with `vm.envString: environment variable "FOUNDRY_RPC_URL" not found`.

## 2. Feature Parity

### Gaps, bugs & partial support

| Feature | Parity | Impact | Workaround / Notes |
|---------|--------|--------|-------------------|
| `Deployment scripting` | 🚩 **Gap** | **Medium** — 3 deploy script test functions commented out; deploy workflow untested | `vm.startBroadcast()` not supported by Hardhat/EDR. No tracking issue found — consider filing one |
| `Test path filtering` | 🚩 **Gap** | **Medium** — integration tests (15 functions) run by default and fail without `FOUNDRY_RPC_URL` | Use CLI filtering: `npx hardhat test solidity --match-path "!**/integration/**"`, or set `FOUNDRY_RPC_URL` |
| `vm.getCode` (filesystem artifact loading) | 🟡 **Partial** | **Medium** — calibur sources added to Hardhat's `sources` path with per-file `viaIR` overrides | Hardhat's `vm.getCode` only resolves against its own compilation artifacts, not pre-compiled JSON from disk. [Local bug report](bugs/vm-getCode-artifact-path.md) (not yet filed upstream). Workaround: added `lib/calibur/src` to `paths.sources` with `globSync`-generated per-file overrides enabling `viaIR` for calibur files |
| `Inline test config` | 🟡 **Partial** | **Low** — `forge-config: default.isolate` causes HHE807 error; 4 instances in `DCALibGasTest.t.sol` neutralized | `allow_internal_expect_revert` and `fuzz.runs` work natively. `isolate` not supported inline — see [edr#1349](https://github.com/NomicFoundation/edr/issues/1349). Workaround: changed `///` to `// HARDHAT-COMPAT:` prefix to prevent Hardhat parsing |
| `Fuzz/invariant profile overrides` | 🟡 **Partial** | **Low** — Foundry's `[profile.integration]` only controls test path filtering, not compiler/fuzz settings | Build profiles only cover compiler settings; test settings (`match_path`, `no_match_path`) have no config equivalent |

### Full parity

These features work equivalently in Hardhat 3:

- Solidity compilation (`forge build` → `npx hardhat compile`)
- forge-std cheatcodes (`vm.*`) — general (vm.prank, vm.deal, vm.warp, vm.expectRevert, vm.addr, vm.sign, vm.label, vm.etch, vm.envString, vm.snapshotGasLastCall, etc.)
- Gas snapshots (`forge-gas-snapshot`) — `.gas-snapshot` generated
- Fuzz testing — runs and configuration
- FFI support (`ffi = true`)
- File system permissions (`fsPermissions`)
- Build profiles (`[profile.default]`, `[profile.lite]`)
- Remappings via `remappings.txt`
- Git submodule dependency resolution via remappings

**Features not used by this project:**

- Invariant testing — no invariant tests in the project
- Etherscan verification — no `[etherscan]` section in `foundry.toml`
- `Code coverage` — no `forge coverage` script; Hardhat 3 has built-in `--coverage` support
- `Gas reports` — no `gas_reports` config in `foundry.toml`
- `ABI binding generation` — not used
- `Built-in formatter` — no `[fmt]` section in `foundry.toml`

## 3. Workarounds Applied

### Remappings additions
Added 7 remappings to `remappings.txt` to resolve imports from nested submodules (calibur, Tribunal, webauthn-sol):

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
Converted 5 files from absolute imports (`src/...`, `lib/...`) to relative imports, plus added `src/=src/` remapping:
- `src/v4/hooks/dca/DCAHook.sol` — `lib/openzeppelin-contracts/...` → remapping-based import
- `test/v4/hooks/dca/FFISignDCAIntent.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALib_EIP712Compliance.t.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALibTest.t.sol` — `src/...` → `../../../../src/...`
- `test/v4/hooks/dca/DCALibGasTest.t.sol` — `src/...` → `../../../../src/...`

### viaIR per-file compilation for calibur
CaliburEntry.sol and other calibur sources require `viaIR = true`, but enabling it globally causes stack-too-deep errors in test contracts. Workaround: added `lib/calibur/src` to `paths.sources` and used `globSync` in `hardhat.config.ts` to generate per-file overrides enabling `viaIR` only for calibur files. CaliburEntry.sol is pinned to solc `0.8.29`; all other calibur files use `0.8.30`.

### Inline isolate directives neutralized
Changed 4 `/// forge-config: default.isolate = true` directives in `test/v4/hooks/dca/DCALibGasTest.t.sol` to `// HARDHAT-COMPAT: forge-config: default.isolate = true (not supported inline by Hardhat 3, see edr#1349)`. This prevents Hardhat from parsing them as inline config (which causes HHE807 error in 3.3.0) while preserving the intent as documentation. Note: this changes the `///` NatSpec prefix to a `//` regular comment, so Forge also no longer parses these as inline config.

### 3b. UnsupportedCheatcode errors

3 test functions commented out due to `UnsupportedCheatcode: startBroadcast()`:

| File | Function | Cheatcode |
|------|----------|-----------|
| `test/script/DeployDutch.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |
| `test/script/DeployExclusiveDutch.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |
| `test/script/DeployPriorityOrderReactor.t.sol` | `testDeploy()` | `vm.startBroadcast()` (via `deployer.run()`) |

No tracking issue found for `vm.startBroadcast()` support — consider filing one.

## 4. Next Steps

1. **File upstream issue for `vm.startBroadcast()` support** — 3 deploy tests commented out; blocks deploy script testing workflow. Consider filing on [NomicFoundation/hardhat](https://github.com/NomicFoundation/hardhat/issues) or [NomicFoundation/edr](https://github.com/NomicFoundation/edr/issues).
2. **Add integration test CLI filtering** — use `npx hardhat test solidity --match-path "!**/integration/**"` to exclude integration tests when `FOUNDRY_RPC_URL` is not set.
3. **File upstream issue for `vm.getCode` filesystem artifact loading** — [local bug report](bugs/vm-getCode-artifact-path.md) documents the limitation; workaround is applied but adds complexity to the config.
