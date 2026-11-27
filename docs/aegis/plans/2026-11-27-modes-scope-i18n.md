# 三模式、狙击镜倍率与中英文实施

依据：[需求与设计](../specs/2026-11-27-mode-identities-brief.md)、PRODUCT/DESIGN/UI_DESIGN、共享 ART_DIRECTION。用户已要求继续做完。

## 共同契约

- 模式：`tdm` 团队竞技；`bomb` 现有爆破及经济；`sniper` 指定目标与撤离。UI 使用规则快照，界面不能另算胜负。
- `MATCH.mission` 由比赛模块拥有：`stage` 为 `target`/`extract`，`targetId`、`targetName` 和 `extract:{x,z,r}` 表示真实目标和撤离区；玩家死亡/超时失败。
- `t(source, params)` 只负责显示翻译；`msg(source, params)` 保存延迟翻译的消息描述，供比赛横幅、原因、采购与调试结果使用。数据 ID/名字来源保持稳定。
- `I18N.locale` 为 `zh-CN` 或 `en`，英文目录通过 `Object.assign(I18N.en,{...})` 内嵌。缺失键保留中文便于发现；最终覆盖扫描和实际界面检查不得留下可见中文漏项。
- `SETTINGS.language`、`SETTINGS.scopeZoom` 使用现有设置键并归一化；倍率 2–12×/0.5，默认 4×。FOV 使用 `2*atan(tan(baseFov/2)/zoom)`，输入继续按实际 FOV 缩放。

## 所有权与执行

1. root：01 国际化核心、02 数据目录、04 倍率、05 设置与模式数据、90 输入；测试加载链、整合、构建、实际操作和文档。
2. match owner：61 比赛、62 调试、必要的新模式任务模块、02 比赛消息目录；gameplay/modes 测试。实现真实三模式胜负与任务及暂停、死亡、重开、采购边界。
3. AI owner：59/60 与必要专用模式策略；AI 测试。团队竞技积极分路，爆破任务优先级保持，隐蔽狙击按射界/遮蔽/暴露/线索行动。
4. UI owner：70 HUD、71 面板、shell、02 界面目录、ui-contract 测试。完整中英界面，模式说明/任务/倍率控制，与现有焦点、暂停与采购生命周期一致。

各 owner 不构建、不启动服务、不提交；root 统一消费。目录与规则接口由 root 保持一个有效版本。

## 测试与收口

TDD strict：模式状态机、任务/重生/经济、AI 信息与行为差异、倍率数学/边界/持久化、国际化插值和实时刷新。已有测试中的旧狙击团竞预期更新为本轮的明确新契约；旧爆破显式设置的行为仍须通过。

运行目标专项后运行 `node --test tools/*.test.cjs`。构建 `python3 tools/build.py` 并核对自包含、内联语法与许可。临时预览中检查中英菜单/设置/帮助/商店/战况/结算、三种实际模式、瞄准倍率与刷新持久化。关闭本轮 QA 和服务，保留可直接打开的 index.html。不开启其他游戏服务，不提交或推送。

ArchitectureReviewRequired: yes。新增所有者仅为显示翻译和倍率；模式状态仍归 61，AI 行动仍归 59/60。完成前检查真实 diff、相关契约与实际界面，记录剩余限制。
