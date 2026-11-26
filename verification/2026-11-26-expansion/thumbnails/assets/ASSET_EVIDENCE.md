# 装备图片生成与验收

18 项实际游戏模型已生成 600×360 WebP，包括 15 把枪、匕首、破片手雷与护甲加头盔。运行时入口为 `src/48-equipment-previews.js` 的 `UI_EQUIPMENT_SHOTS[id]`；只含静态数据，不实例化渲染器，也不读写战斗状态。

生成命令：

```sh
node fireline/tools/equipment-previews.cjs
node --test fireline/tools/equipment-previews.test.cjs
```

工具使用独立临时页面、全新 headless Chrome profile 和默认 CDP 端口 9539；端口占用时直接报错，可通过 `FIRELINE_PREVIEW_CDP_PORT` 选择空闲端口。退出只回收自己启动的浏览器与临时目录。无需 HTTP 服务或网络资源。模型变更后重新运行以上命令即可更新图集。

图片保留原始几何、顶点颜色与 `litMaterial('viewmodel')` 的程序材质，在统一中性底色和侧前 3/4 正交镜头下渲染。模型主体适配到画面宽度 84%、高度 66% 以内；匕首提高俯角以露出刀刃面。全部图片的可见像素边界由真实 Canvas 解码逐图测得，详见 `manifest.json`。

旧枪在生成上下文中停用 `vmHand`，并移除原厂模型里两处额外手掌/袖子语句；现代枪移除 `handL`、`handR` 和初始不可见的备件组。源模型文件没有改动。护甲图由 `50-soldier.js` 的背心、弹匣袋、肩垫和头盔原始语句提取组合，排除了身体、面部、衣服、背包。提取锚点或旧模型语句变化时工具会报错，避免悄悄使用旧图形。

验证结果：

- 新覆盖测试先失败于缺少资源，生成后 **2/2 通过**：18 项玩家/商店 ID 全覆盖；数据为完整 WebP RIFF；模块仅声明静态图片。
- 独立 Chromium 对 **18/18** 图片执行 `Image.decode()`，均为 600×360；逐图检查真实内容像素、四边留白以及中央裁切区域。
- 已实看 `contact-sheet.png` 全部 18 图，完整枪身、弹匣/弹链盒、枪托与瞄具可辨，没有人物手部或袖子。
- 18 张 WebP 共 **140,222 bytes**；内嵌 JS **187,850 bytes**，即单文件构建增加约 **183.4 KiB**。
- 采购页面的 1280×720、1440×900 与 UI 130% 交互/排版验收由上游 UI owner 完成；本目录记录图像本身的证据。

`contact-sheet.png` 为统一实际渲染联系表，单图以各自装备 ID 命名。`manifest.json` 记录每张图的模型三角形数量、解码尺寸、内容像素边界和字节数。
