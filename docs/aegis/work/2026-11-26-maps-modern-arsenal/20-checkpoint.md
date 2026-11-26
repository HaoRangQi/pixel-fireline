# 当前检查点：整合验收与提交前整理

2026-11-26。用户已在关闭旧进程后明确要求重新启动预览；当前应保留 `http://127.0.0.1:8194/` 的FIRELINE服务，不操作用户页面。旧“保持全部关闭”状态已被后续启动请求取代。

- 已完成：T0基线；雪线+BREN样板；批准的5图6枪；追加3野外图；11地图/18装备预览；准星设置和三列地图；狙击模式与AI策略；操控/声音/死亡复盘。
- 验证：全量308/308通过；15枪150组眼线；11图12v12实际浏览器每图177帧，均值16.66–16.67ms、p95≤17.6ms，地图根节点1，23bot均移动；真实键鼠与装填中断/取消通过。
- 视觉：原五图/六枪及野外15视点已实看；720/900高度、130%界面、地图滚动/采购缩略图/准星和死亡/平局已检查。README5张精选图已放docs/images。
- 当前：AI owner补充整局推进样本/最终交接；文档owner同步四份文档；提交前owner建立局部忽略规则/清单；root负责最终生产build与报告收口。
- 下一步：消费最后owner交接，最终构建并验证固定地址内容，核对提交候选和所有引用，关闭本次QA进程，保留8194。
- 范围：仅FIRELINE，不暂存、不提交、不推送，不动其他游戏。README按独立FIRELINE介绍。
- 证据入口：[统一验收](../../../../verification/2026-11-26-combat/REPORT.md)、[原计划](../../plans/2026-11-26-maps-modern-arsenal.md)、[战斗体验计划](../../plans/2026-11-26-combat-experience.md)。

角色与状态来源保持05–07/30/51/52/59–61/70–71/80/90原分工。实机听觉主观辨位尚无耳机听验结论；原生WebAudio波形与空间参数已验证。

## Checkpoint Update

- Current todo: 最终构建与提交前文件清单
- Active slice: 最终整合与提交前准备
- Completed todos:
- T0-T8地图枪械与追加模式/操控实现及308项回归
- Evidence refs:
- verification/2026-11-26-combat/REPORT.md
- Blocked on: none
- Next step: 最终生产构建，引用/提交清单检查，清理QA保留8194

## DriftCheckDraft

- Scope status: 用户追加三图/准星/AI/狙击/战斗体验和独立README/提交准备，均只FIRELINE
- Compatibility status: 旧地图枪械/经济/爆破/规则快照/清晰度契约回归通过
- Retirement status: 旧模型混合owner、统一回正、错位红屏、横向选图及声音硬切已退役
- New risk signals:
- none
- Advisory decision: continue
