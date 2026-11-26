# 火线调试与可配置对局 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 提供可见调试工具、1–12 人独立队伍设置、默认全员重生与有掩体意识的人机战斗。

**Architecture:** 复用按文件名拼接的原生 JS 和现有 UI；新增 `62-debug.js` 负责调试动作，配置归 `05-data.js`，角色/回合状态仍归原模块。`MATCH.rules` 在新比赛时快照人数和重生模式，避免暂停时改设置破坏正在进行的对局；调试开关即时生效。Node 内置 `node:test` + `vm` 检查真实逻辑，浏览器检查布局/输入/渲染。

**Tech Stack:** 原生 JS、three.js、DOM/CSS、Node node:test/vm、Python 构建、Chrome CDP。

---

## 文件职责与隔离

- `src/05-data.js`：新默认值、设置校验、`respawnsFor(who)` 判定。
- `src/30-world.js`：双方出生候选，不改变地图美术。
- `src/50-soldier.js`：实例容量容纳 23 bot 加碎块。
- `src/51-weapon.js`：无敌/无限备弹与复活时装备状态。
- `src/60-bots.js`：按人数生成、唯一名字、复位单人、分路/掩体/目标与反应。
- `src/61-match.js`：规则快照、重生计时、回合胜负兼容。
- 新 `src/62-debug.js`：所有调试动作与开关的统一门控。
- `src/shell.html`、`src/70-hud.js`：菜单设置、调试 UI、状态提示。
- `src/90-main.js`：F2/覆盖层输入互斥、调试状态输出。
- 新 `tools/gameplay.test.cjs`：加载真实源码的逻辑回归；`tools/browser-check.cjs`：浏览器 UI/输入验证。
- `README.md`、`DESIGN.md`：新规则与操作。

用户已批准实施；不额外等待执行方式选择。主线程承担共享游戏状态，独立 UI 工作可并行，失败即主线程接回。不建空 worktree：本子项目尚未跟踪，git worktree 不会包含它。禁止提交、推送或改动其他子项目。

### Task 1: 配置与队伍生成

- [ ] 写失败测试：缺字段默认 6v6/all，人数限制 1–12，非法枚举回退；1v1、6v6、12v12 生成总数/名字/出生点正确。

```js
assert.equal(SETTINGS_DEFAULT.respawnMode, 'all');
assert.equal(SETTINGS_DEFAULT.defSize, 6);
assert.equal(SETTINGS_DEFAULT.atkSize, 6);
SETTINGS.defSize = 12; SETTINGS.atkSize = 12;
initBots();
assert.equal(BOTS.length, 23);
assert.equal(new Set(BOTS.map(b => b.name)).size, 23);
```

- [ ] 运行 `node --test fireline/tools/gameplay.test.cjs`，确认对默认值/队伍规模断言失败。
- [ ] 修改数据配置、出生候选和 bot 初始化。设置字段为 `defSize`、`atkSize`、`respawnMode` (`all|player|off`)、`debugMode`。新增 `normalizeSettings(raw)`；所有载入和规则快照调用它。人数在新比赛时应用，旧设置合并默认值。

```js
MATCH.rules = normalizeSettings(SETTINGS);
initBots(); // 在 startMatch 内重建队伍，不能每回合抹掉统计
```

- [ ] 扩充批次容量，优先渲染存活角色，再填死亡碎块，避免多人碎块挤掉士兵。
- [ ] 跑测试与源码 `node --check`；仅保存本地，不提交。

### Task 2: 三态重生与回合兼容

- [ ] 写失败测试：`respawnsFor(PLAYER)`/bot 三态真值表；待重生不算全灭；3 秒重生只在 live/planted；暂停无推进；结束阶段不重生；携包死亡不复制 C4；复活保持统计和玩家装备。

```js
MATCH.rules.respawnMode = 'all';
PLAYER.alive = false;
for (const b of BOTS) b.alive = false;
checkRoundEnd();
assert.equal(MATCH.phase, 'live');
updateRespawns(3.1);
assert.equal(PLAYER.alive, true);
assert.ok(BOTS.every(b => b.alive));
```

- [ ] 跑测试观察缺少重生/全灭错误失败。
- [ ] 实施 `respawnsFor(who)`、`updateRespawns(dt)` 与单人复位：计时用 `respawnT`，出生安全点依地图/占位选择；玩家保留武器弹药和现金，bot 标准满弹。死亡回调仅记一次统计并按模式安排队列。
- [ ] `checkRoundEnd` 对有重生资格的阵营不判暂时全灭；C4 爆炸先结束回合再做伤害，防止重入胜负。新回合重置队列，旧模式保留全灭流程。
- [ ] 跑三态测试、C4/重开测试，保存本地。

### Task 3: 调试与 UI

- [ ] 写失败测试：`debugAction` 关闭时无副作用；装备、补给、复活、重开、live 与 C4 入口正确；god/infiniteAmmo/freezeBots/freezeTimer 关掉即失效；无限备弹仍消耗弹匣和需要换弹。

```js
SETTINGS.debugMode = false;
assert.equal(debugAction('supply').ok, false);
SETTINGS.debugMode = true;
assert.equal(debugAction('supply').ok, true);
assert.equal(PLAYER.hp, GAME.playerHp);
```

- [ ] 运行失败测试，然后新增 `62-debug.js` 的 `DEBUG` 和门控动作；`debugAction(action, value)` 返回 `{ok,msg}`。武器动作 `weapon` + id；资源 `supply`；开关 `god|infiniteAmmo|freezeBots|freezeTimer`；流程 `respawn|round|live|plant|defuse|explode`。`setDebugMode(on)` 关闭时清空所有开关。
- [ ] UI 接入双方人数、预设、三态重生、调试开关（主菜单+暂停）；调试面板按现有风格分装备/开关/流程。打开面板冻结世界并退出鼠标锁定；关闭后恢复打开前暂停状态，避免点击面板开火。F2/Esc 可关闭，面板禁用动作有可读提示。
- [ ] 调整 HUD 重生倒计时、重生规则/人数提示和无限备弹显示；记分板可滚动容纳 24 人；保存与迁移值通过校验函数。
- [ ] 跑逻辑测试，浏览器后续验证全部 DOM 按钮与键盘状态。

### Task 4: bot 战斗与推进

- [ ] 写失败测试：首次看到/切换目标只触发一次反应延迟，不每帧重复重置；重装在无目标时继续；人数扩大后岗位/职责不同；受击进入撤向附近掩体状态；交战中尊重距离与队友目标评分。

```js
b.target = null; b.alertT = 0;
botThink(b, 0.1);
const react = b.reactT;
botThink(b, 0.1);
assert.ok(b.reactT < react);
```

- [ ] 观察断言失败；调整 `60-bots.js`：感知按 staggered think 周期、有效目标引用校验；移除玩家0.85优先级；队友集火轻微惩罚，不阻止近距离自卫；受击/换弹按导航选遮挡掩体，移动时有意换位；后续看到目标不重新无限延迟。守点分配从现有岗位轮转，进攻用左右长道/中路 waypoint 与短错峰出发，携包者/捡包者/拆包者保持任务优先。
- [ ] 保持 100HP，不增加木桩血量；使用统一 `WEAPONS.botRifle` 配置适度放慢射击，保留难度差别。人数较多时避免每帧每人全图搜索。
- [ ] 跑回归与检查，保存本地。

### Task 5: 构建、浏览器验证和文档

- [ ] 运行 `node --test fireline/tools/gameplay.test.cjs` 和所有源码语法检查。
- [ ] `python3 fireline/tools/build.py` 构建；浏览器由主线程独占，先核对端口再启动。
- [ ] 浏览器通过真实鼠标/键盘操作：菜单设置6v6/12v12/不对称、开局、F2、装备/补给/开关、恢复、移动/开火/换弹、暂停/重开；三种重生规则分别测试，记录逻辑测试注入与真实输入的边界。
- [ ] 在真实时间观察默认对局 C4 与重生、最多23bot渲染与控制台；截图不代替功能验证。若发现bug，先补失败回归再修复。
- [ ] 同步 `README.md`、`DESIGN.md`、设计规格状态；写简洁 Agent Note 解释无限重生与全灭的契约，运行笔记结构校验。
- [ ] 用执行日志、测试数量与截图向用户报告；准确说明未做的长时间/三轮验收，不声称旧任务已通过。无提交/推送。
