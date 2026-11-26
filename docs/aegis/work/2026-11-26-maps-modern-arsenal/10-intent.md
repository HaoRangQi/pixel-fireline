# 五图六枪完整扩充 - Intent

## TaskIntentDraft

- Requested outcome: 完成雪线BREN样板、首批3图4枪和第二批2图2枪及可玩构建与实景验收
- Goal: 完成雪线BREN样板、首批3图4枪和第二批2图2枪及可玩构建与实景验收
- Success evidence:
- none
- Stop condition: Stop when success evidence is satisfied or a blocker/risk requires pause.
- Non-goals:
- none
- Scope: 仅fireline及必要ART_DIRECTION结论；不提交推送；不干扰其他游戏
- Change kinds:
- feature
- Risk hints:
- none

## BaselineReadSetHint

- docs/aegis/plans/2026-11-26-maps-modern-arsenal.md
- ../ART_DIRECTION.md

## ImpactStatementDraft

- Compatibility boundary: Compatibility boundary not yet refined.
- Affected layers:
- none
- Owners:
- none
- Invariants:
- none
- Non-goals:
- none

These records are Method Pack drafts / hints, not authoritative runtime decisions.


# 地图与现代武器扩充实施

按已批准[计划](../../plans/2026-11-26-maps-modern-arsenal.md)完成5图6枪，精细建模、完整入口、可玩单文件与实际渲染验收。用户指定先雪线+BREN样板，再首批3图4枪与第二批2图2枪。

范围为fireline/与必要根ART_DIRECTION结论；不提交推送，不操作其他游戏或用户当前窗口。基线读取ART_DIRECTION、DESIGN、PRODUCT、UI_DESIGN及清晰度/AI/眼线报告。兼容旧三图九枪、经典1–9、作战1–4、旧设置、AI/C4/重生与清晰管线。

ArchitectureReviewRequired: yes。TDD Route: strict用于行为/契约/几何错误，纯模型外观由真实渲染验收。

Pre-Edit Complexity Check: 51原647行混合模型/战斗，迁模型到49和姿态到52；新地图各有独立33–37文件，32-expansion仅共用构件。MAPS/MAP/WEAPONS/PLAYER/UI唯一状态源保留。
