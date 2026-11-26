# 地图与武器扩充：续接意图

原始需求：增加多张地图（以 CS 式战术玩法为参考）和更多武器；允许两个子代理并行。只编辑 `fireline/`，不提交、不推送、不恢复或修改原提供方会话。

既定规格与计划：[规格](../../../superpowers/specs/2026-11-26-maps-weapons-design.md)、[计划](../../../superpowers/plans/2026-11-26-maps-weapons.md)。历史文件日期沿用，不将其误当当前系统日期。

结果：保留 `harbor`，增加原创 `saltcity`、`railyard`；增加 MP5/FAMAS/AUG/Scout 的数据、模型、商店与调试入口、射击/换弹/开镜和音效；单文件离线可玩。

基线：README、DESIGN、`05-data`、`25-theme`、`30-world`、`32-build`、`51-weapon`、`60-bots`、`61-match`、`62-debug`、`70-hud`、`90-main`、shell、现有 gameplay/UI 测试。

风险与兼容边界：MAP 是唯一可变地图状态；地图目录替代写死的 Harbor 路线与包点；切图清理地图根和灯光；旧设置默认 Harbor、旧武器 ID/快捷键/经济与重生保持。最大 12v12，保卫者包含玩家。

TDD Route：auto/strict。ArchitectureReviewRequired：yes。完成证据：CPU 回归、语法与构建，隔离可见 Chrome 的真实输入、各图画面/导航/C4与各枪射击/弹药/镜头；不以调试触发代替自然对局。

Owner：地图代理负责地图及选图 UI，武器代理负责数据/模型/音效；主线程在地图交付后串行改共享 UI，负责集成、浏览器、文档与最终验收。两代理不再分派。

停止状态：满足上述证据后交付；实现存在但证据不足则保留 needs-verification 并继续补证；实际外部依赖缺失时明确受影响工作与恢复条件。其他游戏不在本次任务内。
