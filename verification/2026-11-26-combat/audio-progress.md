# 战斗声音空间感

## 目标与边界

在既有 WebAudio 内实现按事件声程的平滑距离衰减、左右与前后差异、真实墙体遮挡、室内短尾音和 wood / metal / stone / dirt 脚步。保留 15 款枪声的合成数据、现有 sfx 调用、主音量与 AI 听觉规则。音频只消费已发生的事件、相机和静态地图，不读取敌人隐蔽状态。

基线：`80-audio.js` 原有水平距离衰减，在 30m 硬切；`51-weapon.js`、`60-bots.js` 每次开火已只调用一次 sfx；`90-main.js` 依真实移动距离播放玩家脚步。`ART_DIRECTION.md` 要求材料来自实际场景。地面 `aSurf.x` 已记录材质层，屋顶/墙体已经登记于 `MAP.colliders`。

## 实施与验收计划

- TDD Route：strict。先在 `tools/audio-space.test.cjs` 验证声程/遮挡/前后/脚步材质及有效 WebAudio 调度参数的 RED，再修改 `src/80-audio.js`。
- 所有声音继续由 `sfx` 分发；各层共享每个事件的一条低通/声像输出。停声后断开一次性节点。
- `spatial(x,y,z,vol,name)` 按事件种类计算三维距离、平滑末端衰减、后方频谱和静态碰撞体阻隔。不得调用会改写 `HIT` 的战斗射线函数。
- `audioSurfaceAt(x,y,z)` 只对脚下静态 chunk 网格向下查询材质，避免逐地图表。`sfx('step',x,y+.1,z,{surface,vol})` 的 surface 可省略。
- 屋盖给出室内/室外短尾音差异，不加长混响或卷积引擎。既有枪声 profile 保留，脚步使用小范围随机音高/音量与噪声片段。
- 验证：`node --test fireline/tools/audio-space.test.cjs`；消费方兼容检查 `node --test fireline/tools/arsenal.test.cjs`。记录调度、数值与查询成本。

所有权：本任务只修改上述音频、测试与此记录。根任务负责 `90-main.js`、构建与真实浏览器试听；AI 负责人负责实际位移触发的 bot 脚步。

复杂度判断：音频文件约 160 行，是当前唯一声音 owner；保留合成声分发表，空间查询和每事件输出以少数局部函数加入。ArchitectureReviewRequired：yes（sfx 可选参数与共享空间输出），由父任务集成检查。旧 30m 统一截断随新衰减直接移除，不并存第二套空间音频。

## 证据

状态：音频切片代码与数值回归完成，根任务已在独立浏览器通过真实按钮解锁并确认 `AUDIO.ctx.state === 'running'`（根任务回报）。根任务继续检查原生声音节点与耳机/扬声器试听。本切片未进行实际试听，也未生成录音或离线波形文件。

- 初始 `node --test fireline/tools/audio-space.test.cjs`：8 项预期 RED，分别复现 30m 硬切、无前后频谱、无墙体遮挡、无室内差异、单一脚步、无地表查询、多层重复 panner、NaN 可进入 AudioParam。
- 最终 `node --test fireline/tools/audio-space.test.cjs`：10/10 PASS，退出码 0。增加 C4/本地提示分流与真实松林/剧院材质集成检查。
- `node --test --test-name-pattern='shot sounds|pellets consume once|equip, actual hitscan' fireline/tools/arsenal.test.cjs`：17/17 PASS，退出码 0；覆盖 15 款枪实际开火消费一发、声音调用、专用音色调度与霰弹一次声音事件。
- `node --check fireline/src/80-audio.js`：退出码 0。
- 音效 API 测试硬件逐项检查参数有限、指数衰减终点为正、停止时间晚于开始；每个世界枪声只分配一个立体声 panner，结束后断开所有一次性节点。硬件测试不等同真实浏览器或听感验收。

## 最终行为与调用契约

```js
// 调用者已经拥有的位移事件；surface 可省略，80 自动查询实际静态地面。
sfx('step', actor.x, actor.y + .1, actor.z, { vol: .75 });
// 需要明确材质时可传入 wood | metal | stone | dirt。
sfx('step', actor.x, actor.y + .1, actor.z, { surface: 'wood', vol: .75 });
// 独立查询参数为脚底高度；原有世界声音入口保持可用。
audioSurfaceAt(actor.x, actor.y, actor.z);
sfx(weapon.sound, actor.x, actor.y + 1, actor.z, { vol: 1 });
```

玩家 `90-main.js` 原有调用已经兼容。AI 负责人在 `botMove` 中按实际位移累积脚步；音频本身没有添加 AI 感知事件。`spatial(x,y,z,vol,name)` 仍保留前四参数，新增可选事件名只控制可听声程。15 款枪的所有原始合成时长、频率和增益系数保留。

- 1.8m 内不施加距离增益衰减，便于玩家自己的脚步、换弹、空仓和投掷保持清楚。
- 枪声声程为 50–120m（各枪分别设置），脚步 22m，爆炸 135m，C4 蜂鸣 36m，其余世界动作 18m。末段从声程的 62% 开始平滑退到 0；小于 0.0005 的最终事件增益不创建节点。
- 距离使用三维长度；左右由相机方向投影，正后方约降 16% 增益并明显削高频。被遮挡时继续收窄声像，避免墙后声音像清晰的方向标记。
- 真实碰撞盒之间的交叠/相接段合并后按穿过的厚度计算损失；细栏杆影响小于整面墙；每多一面分离墙体进一步衰减。音频线段检测不会触碰战斗 `HIT`。
- 室内由声音源和听者头上 8m 内、面积至少 2×2m 的碰撞屋盖估计。屋盖下的枪/爆炸/脚步只增加一条 45ms 延迟、55–110ms 衰减的低频尾音。
- 脚步使用实际静态几何的 `aSurf.x`：木层→wood，金属/锈蚀层→metal，泥土/茅草/布层→dirt，其他硬表面→stone。每步小幅变化音高（±5%）、音量（±7%）与噪声片段；金属增加一个较轻的短共鸣。
- `beep`、`plant`、`defuse` 走同一空间输出。`ui/buy/go/win/lose` 为本地提示，不因相机离开事件坐标而消失。

## 可复用数值

相机 `(0,1.6,0)`，yaw=0，M4 事件音量 1。增益是空间层乘数，尚未乘枪声各层系数及主音量。

| 条件 | 空间增益 | 低通截止 Hz |
| --- | ---: | ---: |
| 正前方 10m | 0.61920 | 14400 |
| 正后方 10m | 0.52012 | 4608 |
| 正前方 30m | 0.32103 | 10285.7 |
| 正前方 30.01m | 0.32095 | 10284.2 |
| 正前方 45m | 0.23585 | 8470.6 |
| 正前方 70m | 0.10237 | 6545.5 |
| 正前方 89.9m | 0.00000336 | 5542.7 |
| 正前方 10m、中间 0.38m 墙 | 0.18998 | 2785.3 |

使用真实 `ai-simulation.cjs` 地图 fixture 加载同一 `80-audio.js`：松林 `(-25,0,0)` 查询 wood，`(6,0,2)` 查询 dirt，屋内 `(-12,0,10)` 查询 stone；剧院舞台 `(-7,0,6)` 查询 wood/room=1，门外 `(0,0,25)` 为 stone/room=0。识别遵循当前网格，木墙房屋的混凝土地板仍为 stone。

## 成本与局限

同机 Node VM 热身 100 次后，对真实地图导航点执行 500 次脚下查询、2000 次空间计算；计时为 `Date.now()` 粗粒度平均，供成本量级判断：

| 地图 | 碰撞盒数 | 每次地表查询 ms | 每次空间计算 ms |
| --- | ---: | ---: | ---: |
| pinefall | 153 | 0.098 | 0.075 |
| redcurtain | 63 | 0.144 | 0.0485 |
| railyard | 31 | 0.144 | 0.0205 |

查询仅在可听事件发生时执行，不逐帧扫地图。脚步先用 chunk 的实际包围盒筛选后再向下射线；不会假定几何只位于拥有它的 chunk 格子。枪声每事件共享 1 个低通和 1 个 panner，源节点数仍为原有 2–5 个，室内最多多 1 个短尾音。脚步为 2 个源，金属或室内时增加 1 个源。

限制：遮挡采用已有 AABB，未做声波绕射；屋盖是轻量声学分类，屋檐与棚顶也可能产生短尾音。纯色层按硬地面归入 stone，因此纯色覆雪/地毯若需要独立脚感，应由地图制作时提供更明确材料或调用 surface 参数。没有屋盖碰撞的纯装饰顶不参与室内声。频谱变化可提供前后线索，但尚待真实耳机验证其可辨程度；这不是 HRTF 定位。Node 计时不替代浏览器帧时测量。

维护判断：`80-audio.js` 从约 175 行增至约 300 行，增加空间/地面查询和共享输出回收，仍是唯一音频 owner；移除旧 30m 硬切与每合成层单独声像路径。没有第二套玩法听觉数据或环境材质表。建议继续保留此边界，当前无需拆出音频引擎。

## 根任务最小浏览器验证

真实按钮解锁已由根任务完成。原生节点检查时暂停隔离页模拟，用相机正下方无遮挡近场触发一次 `sfx('m4',p.x,p.y,p.z)`：预期 2 个 BufferSource、1 个 Oscillator、1 个 StereoPanner，所有合成层共用空间低通；若 `spatial(p.x,p.y,p.z,1,'m4').room > 0`，多 1 个短尾音 BufferSource。约 0.25s 后该事件所有一次性节点应断开；`scout/awm` 自带延后的拉栓声，需要等到 0.8s 后检查。统计时应排除已经常驻的环境声，且不替换/吞掉源码的 `onended` 回收。

然后同一枪分别在前/后、左/右、30/45m、墙两侧触发；松林木栈道与泥地、剧院舞台与门外连续走动，确认材质和室内差异。检查控制台无 WebAudio 错误，暂停/继续与重新开局后无连续泄漏声。硬件调度与离线波形可以证明能出声；前后和材质是否可辨仍由真实试听确认。

下面的小段可在该隔离页面生成真实浏览器离线波形指标，执行后立即恢复游戏音频引用；只证明原生 WebAudio 能渲染有限、非零波形，听感仍需播放验收：

```js
(async () => {
  const saved = { ctx: AUDIO.ctx, master: AUDIO.master, noise: AUDIO.noise, unlocked: AUDIO.unlocked };
  const offline = new OfflineAudioContext(2, 57600, 48000);
  const master = offline.createGain(); master.gain.value = .7; master.connect(offline.destination);
  const noise = offline.createBuffer(1, 96000, 48000), samples = noise.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < samples.length; i++) samples[i] = previous = previous * .72 + (Math.random() * 2 - 1) * .28;
  try {
    Object.assign(AUDIO, { ctx: offline, master, noise, unlocked: true });
    const p = R.cam.position;
    sfx('m4', p.x + 4, p.y, p.z);
  } finally { Object.assign(AUDIO, saved); }
  const buffer = await offline.startRendering();
  return [0, 1].map(channel => {
    const data = buffer.getChannelData(channel);
    let energy = 0, peak = 0;
    for (const value of data) { energy += value * value; peak = Math.max(peak, Math.abs(value)); }
    return { channel, finite: data.every(Number.isFinite), peak, rms: Math.sqrt(energy / data.length) };
  });
})();
```
