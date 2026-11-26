# UI 收尾验收 · 2026-11-25

仅使用独立8192/9492，未操作用户8191/9491与8194/9494。生产index由主线程统一构建。

## 交付

- `src/shell.html`：修复手雷和秒数重复；记分板只高亮玩家本人；队名配色选择器对齐实际th。
- `src/27-map-previews.js`：3张游戏渲染实景JPEG，总331682字节，以data URL内联。`71-panels.js`移除空图片退路。
- `tools/ui-contract.test.cjs`：新增三图离线预览覆盖，先失败再通过；27/27通过。

## 真实CDP输入

- 1280×720默认主菜单scrollHeight=clientHeight=720，开始按钮可见。铁栈选择刷新后保留。
- 设置调到130%；帮助→Esc返回设置，focus=settingsHelp；再Esc返回来源。截图settings-130-final.png。
- 普通采购数字3与5：Deagle和手雷，现金1200→200；再次买M4资金不足且余额200。九项同屏，准备12秒，无重复。截图normal-purchase-final.png。
- 暂停→记分板→Esc：scoreOpen=false、paused=true、focus=pauseScore。截图score-player-emphasis-final.png。
- 调试通过设置开关，F2重开本回合，数字6→7→8→9连续领取；现金保持200，最后Scout10/50，反馈“调试免费”。截图debug-purchase-final.png。
- 该headless环境拒绝指针锁，显示lockFailed=true和准确控制提示。未以脚本伪造锁鼠/鼠标瞄准通过。

## 图片与布局

- 最终菜单4个img均完整解码，图源1280×713。截图menu-final-1280.png、menu-final-2560.png。
- 菜单实测1440×900、1920×1080、2560×1080均scrollHeight=clientHeight，开始按钮处于视窗内；1440×900/DPR2同样无溢出且图片完整。读数ui-final-layout.json。
- 实看菜单、130%设置、普通与免费采购、记分板截图：文字和主要操作可读，只有本人高亮；设置内部滚动、页脚返回入口可达。
- 地图截图是隔离诊断相机渲染，隐藏HUD/武器/角色用于菜单素材；不算实际游玩验收。相机：灰港[-23,13,28]→[1,1,-3]；盐城[-22,15,27]→[0,1,-4]；铁栈[-23,13,27]→[1,1,-4]，FOV65。

## 真实边界

本子任务没有新增实测1v12/12v1/12v12全重生组合、C4接近/中断、空仓、死亡/复活与鼠标开镜；相关自动契约仍通过，既有证据由主线程整合。最终渲染与AI由主线程所有。截图临时诊断HTML已删除，不进入生产构建。
