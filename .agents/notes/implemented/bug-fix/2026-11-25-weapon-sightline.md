# Agent Note: 按武器局部瞄具高度校准ADS

Status: implemented

## Problem

九把枪使用不同模型和缩放，但ADS统一移到 `[0,-0.135,-0.34]`。真实网格从相机中心发射射线，MP5和FAMAS在完整ADS时命中枪模。实景确认FAMAS提把支撑挡住目标，MP5前瞄具遮线；MP5后瞄具还使用封盖圆柱。ADS保留完整摆动与独立抬枪后坐，使画面瞄具与中央射线脱离。

## Decision

`WEAPONS` 每枪持有模型局部高度 `sightY`，`updateWeapon()` 更新ADS状态，`52-viewmodel-motion.js` 将高度乘 `vmScale` 后换算为相机Y偏移；统一前后距离由 `VIEW.adsZ` 提供。删除统一ADS三轴位置数组。knife/frag沿用腰射位置，不进入枪械ADS。

完整ADS收掉腰射sway/bob和独立枪模抬升；真实后坐继续改变玩家相机方向，枪模保留后移动作。既有命中射线、伤害、散布、弹匣、换弹与镜倍率不变，HUD准星位置不偏移。

MP5后照门用有通孔的环和支撑构建，FAMAS在提把上方增加开放的后照门。修改瞄具时必须同时核对局部眼线与模型缩放，不能只在屏幕上移动准星遮掩。

## Alternatives considered

- 把屏幕准星往上挪：能离开枪身，但会与相机中心命中射线分离，射击反馈错误。
- 所有枪统一降低：改动少，但MP5环形照门、FAMAS高提把和手枪高度不同，无法可靠对齐。
- 开镜时隐藏全部枪模：视野清楚，但会失去普通枪械的机械瞄准表现；只保留原有光学镜枪的隐藏规则。

## Consequences

新增枪需要提供按真实几何测得的 `sightY`。测试从真实Three/Soup网格检查9枪、5档ADS进度、静止/移动后坐共90组状态的中央射线；原MP5/FAMAS四组失败变为零。九枪实际浏览器腰射/ADS截图与状态记录见 `verification/2026-11-25-sightline/`。

现有[地图/武器笔记](../architecture/2026-11-25-map-catalog-arsenal.md)负责目录与武器注册，[UI与渲染笔记](../architecture/2026-11-25-ui-and-render-ownership.md)负责HUD与后期，均保留。现代扩充将只读模型姿态迁到52，51保持唯一战斗状态；15枪150组眼线沿用同一契约。相机震动只改变位置，视角方向始终跟随真实命中方向，不能额外偏转中央准星。
