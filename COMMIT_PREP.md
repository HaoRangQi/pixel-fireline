# FIRELINE 提交准备

2026-11-27 更新：本次提交包含三模式任务、2–12×狙击镜倍率和中英文切换，证据见 [本轮报告](verification/2026-11-27-modes-i18n/REPORT.md)。用户已明确要求关闭相关进程及遗留，并提交到现有远程仓库。

2026-11-26 首次交付范围：11 图、15 枪、爆破/狙击、准星和装备预览、操控/AI/声音/死亡复盘，以及四天气、日间/夜战、手电和每图双入口高台。最新证据见 [最终报告](verification/2026-11-26-environment/REPORT.md)。交付收口后，用户追加授权关闭相关进程并完成提交推送；本文件列明独立仓库的提交与分发边界。

## 提交范围以 FIRELINE 目录为根

当前目录已初始化独立 Git 仓库，分支为 `main`，`origin` 为 `https://github.com/HaoRangQi/pixel-fireline.git`。首次接入时远端为空；本次提交只包含下列 FIRELINE 内容，不将上层工作区的其他游戏混入仓库。后续提交前先查看实际暂存清单。

| 应保留 | 用途 |
| --- | --- |
| `src/` 全部源码与 `shell.html` | 唯一开发源；包括 `29-environment.js` 和 `39-vertical-routes.js` |
| `index.html` | 当前源码生成的正式离线单文件 |
| `vendor/` 三个文件 | Three.js 及两份原始 MIT 许可证 |
| `LICENSE`、`LICENSING.md` | 项目许可和第三方边界 |
| `README.md`、`PRODUCT.md`、`DESIGN.md`、`UI_DESIGN.md`、本文件 | 玩家、产品、维护与交付说明 |
| `tools/` 源脚本和全部 `*.test.cjs` | 构建、预览、可复现检查及截图工具；不含缓存和 `shots/` |
| `docs/`、`.agents/notes/` | 精选实机图片、设计计划、决策与工作证据 |
| `reference/weapons/SOURCES.md` | 枪械建模来源索引 |
| `verification/` 报告、测试文本与必要 JSON | 基线、几何、行为、性能和最终构建证据；截图按 `.gitignore` 精选保留 |
| `.gitignore` | 排除本机缓存、研究下载、原始捕获和临时候选 |

`verification/2026-11-26-expansion/old-model-baseline.json` 是 `modern-models.test.cjs` 的实际输入，必须保留。`src/27-map-previews.js`、`src/48-equipment-previews.js` 是内嵌运行资源，不能因为包含图片数据而排除。README 的五张图片均位于 `docs/images/`；环境报告引用的精选截图已单独放行。

## 留在本机的内容

`.DS_Store`、`__pycache__/`、`tools/shots/`、浏览器 profile、原始 `browser.jsonl`、过程视频/音频、大批过程截图、`candidate.html`、`index-before-final.html`、恢复快照位置和进程文件均不提交。厂商照片、手册 PDF 只作研究缓存；不进入游戏、默认源码提交或离线分发。

本轮验收包含 `native-input.json` 的两次跳跃尝试；二者最终都回到高台，不能当作跳离高台落地通过。该项按用户要求延后，不阻塞本轮文档与构建交付。

## 提交前核对

在 FIRELINE 目录中执行：

```bash
python3 tools/build.py
node --test tools/*.test.cjs
```

检查 `git status --short`、`git diff --cached --stat` 和 `git diff --cached --name-only`，确认源码、vendor、基线 JSON、正式单文件、许可和文档齐全，没有研究下载、QA 候选、私人存档或其他游戏文件。

当前三模式版本的 [完整回归](verification/2026-11-27-modes-i18n/tests.txt) **350/350 通过**；最后布局修改后的 [UI 与构建检查](verification/2026-11-27-modes-i18n/layout-checks.txt) **51/51 通过**。提交前再次确认正式单文件与当前源码重建逐字一致，2,554,845 字节；本次关停与提交准备没有修改游戏源码，这些验证仍适用。

2026-11-26 天气夜战版本已有 **335/335 全量通过**记录：[完整输出](verification/2026-11-26-environment/final-tests-green.txt)。正式构建另核对源码重建一致性、内嵌许可、8194 的 HTTP 实体与实际浏览器开局，结果见 [production-check.json](verification/2026-11-26-environment/production-check.json)。

首次推送前重新运行完整检查，**335/335 通过**，见 [推送前回归](verification/2026-11-26-environment/prepush-tests.txt)。运行资源、许可证和测试基线均纳入独立仓库；厂商研究下载、临时构建和进程状态继续留在本机。

## 分发与恢复

离线游玩分发 `index.html` 即可，许可文本已内嵌。源码分发保留 `LICENSE`、`LICENSING.md` 和 `vendor/` 原许可，不将第三方 MIT 部分改为项目非商业许可。参考素材的处理沿用 [许可说明](LICENSING.md)。

预览使用 `python3 tools/serve.py --port 8194`，地址为 **http://127.0.0.1:8194/**，禁用页面缓存。服务直接读取正式 `index.html`，已有服务无须为新构建重启。旧单文件恢复副本位于本机 `verification/2026-11-26-environment/index-before-final.html`；它不进入提交，正常情况下应从已保存源码重新构建。

按用户最后要求，本次推送前已关闭正式预览和遗留验收进程；游戏服务保持关闭，后续需要游玩时再手动启动上述命令。跳离高台落地确认仍按原安排延后。
