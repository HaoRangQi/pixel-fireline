# 地图与武器扩充实施计划

## Goal

保留灰港和既有行为，增加两张原创可玩地图（含 CS 风格沙城双点图）与 MP5/FAMAS/AUG/Scout；保留 `fireline/index.html` 离线单文件发行方式。

## Architecture

地图使用唯一 descriptor/catalog 驱动 map state、场景根、导航、colliders、A/B、攻防位置和生成入口；新图选择作为设置持久化，启动时先读取设置再建地图。武器通过新 `06-arsenal.js` 扩展 `05-data.js` 的可变 `WEAPONS`/`SHOP`，模型和音频各归既有 owner。主线程在地图 UI 和武器 UI 两个独立变更完成后做串行 UI 集成。

## Tech Stack

原生 JavaScript、Three.js、Soup 程序化建模、Node `node:test`/VM、Python 构建、Chrome CDP。

## Baseline / Authority Refs

- `docs/superpowers/specs/2026-11-26-maps-weapons-design.md`
- `src/30-world.js`, `src/31-props.js`, `src/32-build.js`
- `src/60-bots.js`, `src/61-match.js`, `src/70-hud.js`, `src/90-main.js`
- `src/05-data.js`, `src/51-weapon.js`, `src/80-audio.js`
- `tools/gameplay.test.cjs`, `tools/ui-contract.test.cjs`, `tools/build.py`

## Compatibility Boundary

现有灰港 ID、默认 map `harbor`、所有旧武器 ID、现有经济/生命/C4 规则、localStorage 旧字段、单文件离线构建不变。新增地图只使用原创几何/资产；不导入 CS:GO 数据/资产。FAMAS 沿用普通全自动；不新增 shotgun/burst 机制。

## Verification

各 owner 先添加其独立失败测试，然后验证 RED→GREEN。集成后运行 `node --test tools/gameplay.test.cjs tools/ui-contract.test.cjs tools/maps.test.cjs tools/arsenal.test.cjs`、对全部 `src/*.js` 执行 `node --check`、`python3 tools/build.py`，再以隔离 Chrome/真实鼠标键盘输入和每图截图验收。

## Plan Pressure Test

- Owner / contract / retirement：地图 catalog 与既有 `MAP` 的单实例契约需统一；新增地图数据将替代 Harbor-only 路线/生成常量，不保留并行第二套地图状态。Weapon extension file 只扩充可变 WEAPONS/SHOP，避免 weapon agent 与 map agent 共享 `05-data.js`。
- Verification scope：每图地图契约 + 12v12生成 + 浏览器视图；每枪模型/配件/商店/射击/镜头 + 旧武器回归。
- Task executability：地图建设与武器建设可分属不同文件且无共享写入；HUD/shell 最终合并串行由主线程负责。
- Pressure result：proceed。

## Plan-Time Complexity Check

- Target files：地图需覆盖 `30-world.js`/`32-build.js`/`60-bots.js`/`61-match.js` 与场景清理，武器 `51-weapon.js` 目前约 560 行，HUD 约 510 行。
- Existing size / shape signals：地图模块采用大量 Harbor-specific builders；场景节点不全归 `MAP.group`；weapon models 逐ID注册。
- Owner fit：保留各现有 owner；新地图 catalog 放独立源码模块，新武器数据放 `06-arsenal.js`。
- Add-in-place risk：跨模块地图硬编码未被数据化将导致 C4/AI/HUD偏离；model registry遗漏会导致武器不可见。
- Better file boundary：地图 descriptor/catalog 与 geometry builder；武器配置 extension 与既有 model/audio owner。
- Recommendation：extract helper。

## Tasks

### 1. 地图 catalog、选择、重建（地图 owner）

Files: `src/05-data.js`, optional `src/26-map-data.js`, `src/25-theme.js`, `src/30-world.js`, `src/32-build.js`, `src/60-bots.js`, `src/61-match.js`, `src/70-hud.js`, `src/90-main.js`, `src/shell.html`, `tools/maps.test.cjs`.

Why: 让地图选择改变实际地图和战术路线，不仅改名字/背景。

Impact/Compatibility: 现有 map stays as `harbor`; single MAP object remains canonical; all map-owned scene nodes must be removable before rebuilding; bots/C4/radar consume selected data.

Verification: add tests proving each catalog entry has A/B, safe spawns, connected nav and correct map-specific AI data; browser switch between each map, start/restart, inspect screenshot and errors.

- [ ] Write failing map-contract tests for all catalog maps and map root replacement.
- [ ] Run `node --test tools/maps.test.cjs`, verify expected missing catalog/map-selection failure.
- [ ] Implement descriptor-driven state, original sand/two-lane map and contrasting rail/industrial map, scene cleanup/rebuild, persistence, selector and map-specific AI data.
- [ ] Re-run map tests, `node --check` on owned changed sources, and a browser inspection for each map.
- [ ] Hand back source/test evidence; do not commit.

### 2. Four firearms on current weapon contract (weapon owner)

Files: `src/06-arsenal.js`, `src/51-weapon.js`, `src/80-audio.js`, `tools/arsenal.test.cjs`.

Why: add meaningfully different weapons without multiplying core firing mechanics.

Impact/Compatibility: existing `WEAPONS`/`SHOP` remain canonical and mutable; IDs unique; no bot-only weapon enters player shop; no burst/pellet implementations.

Verification: tests assert data/price/slot/range/ammo completeness and models/audio registration; browser verifies each weapon model and scoped/bolt behavior.

- [ ] Write failing tests for MP5/FAMAS/AUG/Scout data and model/audio registrations.
- [ ] Run `node --test tools/arsenal.test.cjs`, verify missing new weapon IDs fail as expected.
- [ ] Add data-driven firearms with individual Soup models/muzzle transforms and sound cases.
- [ ] Re-run arsenal tests and changed source syntax checks.
- [ ] Hand back source/test evidence; do not commit.

### 3. UI integration and final acceptance (main owner, after both owners complete)

Files: `src/shell.html`, `src/70-hud.js`, `src/90-main.js`, tests, README/DESIGN, built `index.html`.

Why: expose selected maps and every new firearm through the actual game UI.

Impact/Compatibility: selector is map-owner code already present; extend debug weapon controls with four IDs, make scoped HUD data-driven, support keys 1–9 for shop entries while preserving current 1–5 mapping.

Verification: full Node suite, source syntax, build, real browser menu persistence/map switching, 12v12, shop/free debug purchases, all four models/aim/reload/fire, screenshots and browser errors.

- [ ] Check both agents’ outputs against spec and file ownership; resolve gaps before touching shared UI.
- [ ] Add new debug weapon buttons and data-driven scope/Shop keyboard support; update UI contracts.
- [ ] Run complete automated tests, syntax checks and builder.
- [ ] Operate each map and each weapon in isolated Chrome, inspect renders and console, test map/restart/data compatibility.
- [ ] Update README/DESIGN, leave all changes uncommitted/unpushed.

## Risks

Scene-owned light/sky/sea meshes currently span multiple parents; map switch cleanup must not detach renderer/audio/global scene lights. Bot attack routes are Harbor-specific; a map without valid role routes may strand the C4 carrier. More weapon controls can overflow small panels; inspect actual render, not only DOM tests. The map/world expansion increases geometry and CPU demand, especially 12v12.

## Retirement

Replace Harbor-only route/site constants with per-map descriptor values. Keep the original Harbor geometry/build path as the `harbor` descriptor builder. Retain current weapon dispatch; add model/audio registry entries without replacing existing gun handlers.
