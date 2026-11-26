# 枪身遮挡准星修复

2026-11-25开始，11-26完成。使用调试模式逐枪切换，复现并修复MP5/FAMAS的完整ADS中央遮挡，同时校准全部九把枪的眼线。调试免费取用与快捷切枪保留。

## 复现与修复

所有枪原先共用 `VIEW.ads=[0,-.135,-.34]`，实际瞄具高度与模型比例各不相同。FAMAS提把局部高度超过0.24m，缩放后仍高于这个统一眼线；MP5前瞄具也挡住中央射线。

- FAMAS：[原画面](famas-ads-before.png) → [校准后](famas-ads-after.png)
- MP5：[原画面](mp5-ads-before.png) → [校准后](mp5-ads-after.png)

![FAMAS校准后](famas-ads-after.png)

每把枪提供局部眼线高度 `sightY`，乘实际 `vmScale` 后对齐相机；删除统一Y位置。MP5后照门改为通孔，FAMAS增加开放后照门。ADS时腰射摆动/走路晃动收敛，后坐由相机体现，枪模后移避免二次抬升盖住视线。镜内倍率、命中射线与武器数值保持。

## 实际浏览器逐枪检查

盐城同一相机 `(-21,1.62,15)`、yaw/pitch=0、1280×800，使用真实游戏材质、模型与姿态更新。调试冻结人机/计时，仅用于固定背景。每次切枪/瞄准后等待插值稳定；没有改动生产准星位置。

| 枪械 | 腰射 | 右键瞄准 | 中央视线 |
| --- | --- | --- | --- |
| USP | [图](pistol-hip-after.png) | [图](pistol-ads-after.png) | 清楚 |
| 沙鹰 | [图](deagle-hip-after.png) | [图](deagle-ads-after.png) | 清楚 |
| M4A1 | [图](m4-hip-after.png) | [图](m4-ads-after.png) | 清楚 |
| AK-47 | [图](ak-hip-after.png) | [图](ak-ads-after.png) | 清楚 |
| MP5 | [图](mp5-hip-after.png) | [图](mp5-ads-after.png) | 透过照门 |
| FAMAS | [图](famas-hip-after.png) | [图](famas-ads-after.png) | 提把上方开放 |
| AUG | [图](aug-hip-after.png) | [图](aug-ads-after.png) | 镜内清楚，FOV36° |
| Scout | [图](scout-hip-after.png) | [图](scout-ads-after.png) | 镜内清楚，FOV26° |
| AWM | [图](awm-hip-after.png) | [图](awm-ads-after.png) | 镜内清楚，FOV20° |

[18组实际状态](actual-gun-states.json)均无可见枪模遮挡中央射线。机械瞄具仍占据下方视野；不把瞄具本身从画面删除。

## 回归

新增真实几何检查，覆盖九枪×5档ADS（0/25/50/75/100%）×静止或移动/后坐状态。修复前MP5/FAMAS四组失败，修复后90组无中央射线遮挡。光学镜完全开启后的枪模按现有规则隐藏。

`node --test tools/arsenal.test.cjs tools/ui-contract.test.cjs`：62/62通过，包括实际hitscan伤害、枪口挂点、弹药、换弹、倍率恢复、连续调试采购、手雷准星与菜单输入契约。浏览器无运行/着色器错误。

源码改动限武器参数与视角姿态/相关瞄具，生产index重新构建。临时QA访问钩子只用于隔离候选，不进入生产。
