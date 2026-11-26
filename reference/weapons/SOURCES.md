# FIRELINE 现代武器外观参考

采集与逐图视读：2026-11-26。用途：原创程序模型的外形、材料分区、观察角度与手部位置参考；照片不打包进发行游戏。来源署名和原始 URL 随文档保留；照片与 PDF 是本地研究缓存，不纳入版本控制或发行包。表中的文件名供核对本地缓存，链接指向原始来源。HTTP成功不等同于已视读。下文只把已使用 `view_image` 看到的图写为视觉证据。大于2048像素的原图仅等比缩小，未补绘、重构或生成细节。

## BREN 3 (`bren3`) — 可供制作

**锁定配置：CZ BREN 3 5.56×45 NATO、16.5英寸枪管、黑色、折叠伸缩托、标准微弯弹匣、立起机械瞄具，无额外光学镜/消声器/榴弹发射器。** 三张官方产品图是同一 J065273 配置，不能与 BREN 2/2 MS 混用。官方产品页：https://www.czfirearms.com/mle-products/select-fire-rifles/series-bren-3/cz-bren-3-556-16 。旧 `czub.cz/en/firearms-and-products-product/cz-bren-3` 本次返回首页，未用作型号证据。

尺寸锚点来自该型号官方属性：枪管 `420 ± 1 mm`；折叠/展开至完全伸长全长 `709 / 903–973 ± 10 mm`；不含弹匣质量 `3.4 ± 0.05 kg`。仅用于建立轮廓比例，游戏数值仍取计划。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-left.png](https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_16_5_5_56x45_J065273_black_L_0ad140e0c2.png) | https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_16_5_5_56x45_J065273_black_L_0ad140e0c2.png | 左侧完整轮廓。细长护木约占上部枪身一半；顶轨连续；长条拉柄槽；弹匣井加强筋、微弯弹匣、护圈内部空隙；铰链和伸缩托垫分离。 |
| [02-right.png](https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_5_56x45_J065273_black_P_e3b0dcfb8c.png) | https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_5_56x45_J065273_black_P_e3b0dcfb8c.png | 右侧完整轮廓。抛壳口在弹匣井上方，外侧长拉柄轨道；机匣肩部折面；枪托铰链圆柱；机械瞄具前后基座。 |
| [03-front-quarter.png](https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_5_56x45_J065273_black_3_D_97512fc552.png) | https://czubpimstorage.blob.core.windows.net/strapi-pim/assets/CZ_Bren_3_5_56x45_J065273_black_3_D_97512fc552.png | 左前斜视。护木有真实壁厚，三排开口可看到内管；前端切面和开放叉形枪口；前准星护翼、后照门两翼；导轨齿有端面厚度。 |
| [04-controls-stock.jpg](https://czubstrapiwebsitestorage.blob.core.windows.net/strapi-global/assets/JVC_1724_web_b18b8584ca.jpg) | https://czubstrapiwebsitestorage.blob.core.windows.net/strapi-global/assets/JVC_1724_web_b18b8584ca.jpg | 官方野外近景，FDE+光学镜/榴弹配置。只参考机匣控制件、托伸长后的连接、弹匣井与握把材料分区，不搬入其附件或护木长度。 |
| [05-handling-family.jpg](https://czubstrapiwebsitestorage.blob.core.windows.net/strapi-global/assets/JVC_1468_f60c35995e.jpg) | https://czubstrapiwebsitestorage.blob.core.windows.net/strapi-global/assets/JVC_1468_f60c35995e.jpg | 官方BREN 3系列的短管/消声器实持照片。只参考右手握把、左手护木、托底靠肩的关系，不用它确定16.5英寸模型长度或附件。 |

制作判断：优先保留槽壁、枪管与护木间隙、斜切下机匣、弹匣井唇口、枪托关节和瞄具真实开口；小标字和不可读螺钉不承担识别。正常FPS视角需独立验证照门中心通视。参考03可观察前后瞄具立起轮廓，但没有与射手眼线完全重合的后向近摄，因此孔径不能当作照片测量值。

## APC9 PRO (`apc9`) — 双导杆伸缩托配置

**锁定黑色 APC9 PRO 标准短上机匣、直B&T弹匣、原厂 BT-20394 双导杆伸缩托、机械瞄具；无额外光学镜。** 机匣证据来自 [B&T APC9 PRO官方页](https://bt-ag.ch/en/product/bt-weapons/bt-apc/bt-apc9-10-40-45-pro/apc9-pro/) 的现行BT-361891。该页装的是MBT骨架折叠托，因此01–03仅作为机匣、弹匣、枪口与折叠瞄具结构参考。双导杆托来自 [B&T Parts BT-20394完整原厂托](https://bt-parts.com/bt-20394-telescopic-stock-complete-for-apc9-40-45-includes-buffer/)，该页明确写兼容APC9 PRO、APC40 PRO、APC45 PRO；备件目录位于 `APC 9 PRO family / stocks / BT-20394`。游戏配置按该原厂配件组合，不将MBT外形误记为双导杆托。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-official-side.png](https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-001-1536x864.png) | https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-001-1536x864.png | 右侧完整产品图。方机匣、长侧拉柄槽、小抛壳口、细直弹匣、护圈与握把；护木顶三槽、侧短导轨与短三凸耳枪口。MBT托和光学镜不采用。 |
| [02-official-angle.png](https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-002-1536x864.png) | https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-002-1536x864.png | 左侧完整产品图。左右侧的高度和轮廓关系、弹匣井下唇、控制件、握把角度；机械瞄具折叠，不能据此量出立起后的孔径。 |
| [03-official-detail.png](https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-003-1536x864.png) | https://bt-ag.ch/wp-content/uploads/sites/3/2026/08/BT-361891-fig-Rev02-003-1536x864.png | 前上斜视。机匣顶面有平缓斜切、顶轨齿厚与前端切面、前后折叠瞄具基座；三凸耳枪口内部有凹入。 |
| [04-bt20394-stock.webp](https://cdn11.bigcommerce.com/s-mxwxlka5sw/images/stencil/original/products/117/391/telescopic-stock-1071x640__83264.1702090764.png?c=1) | https://cdn11.bigcommerce.com/s-mxwxlka5sw/images/stencil/original/products/117/391/telescopic-stock-1071x640__83264.1702090764.png?c=1 | BT-20394完整原厂伸缩托侧照。两根扁平细轨在侧视重叠，带分段外形；独立后底座、窄竖直托垫与连接块。响应实际Content-Type保存为WebP。 |
| [05-bt20394-rods.png](https://cdn11.bigcommerce.com/s-mxwxlka5sw/images/stencil/2048x2048/products/117/614/CA17CC3E-B1F1-4CE3-9002-F670FEE56B6E__46780.1702090764.png?c=1) | https://cdn11.bigcommerce.com/s-mxwxlka5sw/images/stencil/2048x2048/products/117/614/CA17CC3E-B1F1-4CE3-9002-F670FEE56B6E__46780.1702090764.png?c=1 | 同一BT-20394产品页的公开零件图。清楚分别标记左/右guide rod、buttplate、stock base；用于确认两条扁轨和托垫空间关系，非真实照片，不作为精确制造尺寸。 |

制作判断：方正上机匣仍有截面折角；弹匣厚度明显小于机匣；导杆从机匣两侧延伸，托垫独立。来源没有提供该组合的完整尺度图，模型按短机匣与直匣比例制作；前后机械瞄具立起通视由游戏实际ADS几何检查闭合。产品图中的光学镜不进入普通ADS配置。

## G28 (`g28`) — 官方 G28E2 配套

**锁定沙色 G28E2 标准配置：长护木、精密可调托腮枪托、20发外形弹匣、长主光学镜与顶附小红点、消声筒、竖握把、收拢两脚架。** 四图来自同一HK产品页，未混用G28 Patrol短护木或G28Z民用版。官方当前页面：https://www.heckler-koch.com/en/Products/Military%20and%20Law%20Enforcement/Designated%20marksman%20rifles/G28 。旧 `/Precision%20rifles/G28` 返回404，不列为可用来源。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-official-left.webp](https://www.heckler-koch.com/_assets/thumbnail/1306/product-stage/webp) | https://www.heckler-koch.com/_assets/thumbnail/1306/product-stage/webp | 官方左侧完整轮廓。大口径主镜、两个实厚镜环、镜架下空隙，镜前上方小红点；护木分段护片；折起两脚架；托腮和托底分层。 |
| [02-front-field.jpg](https://www.heckler-koch.com/Actionbilder/G28/558/image-thumb__558__highlight/G28%20Sniper%2006@2x.27b2d7c0.jpg) | https://www.heckler-koch.com/Actionbilder/G28/558/image-thumb__558__highlight/G28%20Sniper%2006@2x.27b2d7c0.jpg | 左前斜视实持。镜前口、外翻镜盖、内凹蜂巢防反光片，前后镜环高度、枪身与镜筒之间的空间；竖握把和前支架位置。 |
| [03-front-right.jpg](https://www.heckler-koch.com/Actionbilder/G28/G28%20Sniper%2003.jpg) | https://www.heckler-koch.com/Actionbilder/G28/G28%20Sniper%2003.jpg | 右前斜视。大主镜前口与顶红点口清楚；镜架侧面支座、护木侧盖与顶轨分离；消声筒和枪身的轴线关系。 |
| [04-rear-top-handling.jpg](https://www.heckler-koch.com/Actionbilder/G28/G28%20Sniper%2002.jpg) | https://www.heckler-koch.com/Actionbilder/G28/G28%20Sniper%2002.jpg | 后上方持枪视角。眼距、托腮、后镜口/镜盖、右手握把和左手前持位置；背景植物遮住部分下机匣，不能从此图量出弹匣井内形。 |

制作判断：半自动DMR外观按同一配套保留长短层次；镜片内凹、镜环有厚度、镜架下有空隙。02/03中防反光蜂巢是镜前附件，游戏镜内通视与计划FOV32°优先，不能用实心圆盘封口。照片没有给出可靠标尺；比例取01，绝对尺寸不从透视照片推算。

## 1301 Tactical Mod.2 (`beretta1301`) — Chisel Stock版本

**锁定 Beretta 1301 Tactical Mod.2 Chisel Stock：FDE机身与护木、黑色Chisel骨架折叠托、独立托腮/肩垫、下管弹仓、原机械ghost ring瞄具。** 型号证据是 John B. Snow 于2024-08-28发表的 [Outdoor Life实测](https://www.outdoorlife.com/guns/beretta-1301-tactical-mod-2-review/)，标题和规格明确为 `1301 Tactical Mod 2 Chisel Stock`。评测装有后加红点；游戏按计划使用机械瞄具，移除该红点及其上翘支架，枪托保留此版本，避免混用标准聚合物托。01/03/04/05照片作者 Natalie Krebs。

评测给出的本配置比例锚点：枪管18英寸、全长约38英寸（随托长变化）；7+1现实容量与游戏8发总装填初值相容，但游戏仍按计划的抽象弹药状态。厂商现行产品页和手册页本次返回拦截内容（HTTP200但只有212/947字节），未把这些页算作已阅读。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-side.jpg](https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-08.jpg?quality=85&w=1600) | https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-08.jpg?quality=85&w=1600 | 右侧完整外观。机匣上弧下直、长护木在枪管下方；上管与下管前端分开，由环箍连接；独立Chisel骨架托、托腮、肩垫与握把。 |
| [02-manual-loading-port.png](https://www.berettaweb.com/Munuals/Beretta-USA-1301-Semiauto-Manual.pdf#page=14) | https://www.berettaweb.com/Munuals/Beretta-USA-1301-Semiauto-Manual.pdf#page=14 | Beretta SEMIAUTO UQAN3953 rev3手册PDF第14页（印刷页12）整页截图。FIGURE4上方正好是Chisel托的1301 Tactical；左下图清楚显示护圈前方的机匣底装填口/carrier、右侧抛壳口与拉柄。属于手册内外观标注图，不冒充Mod.2评测照片。 |
| [03-sights.jpg](https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-19_sights.jpg?quality=85&w=1600) | https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-19_sights.jpg?quality=85&w=1600 | 前后机械瞄具近照：ghost ring有独立圆孔、两边厚保护翼；前准星是中柱加向外张开的双护翼。红点是可拆附件，普通ADS不采用。 |
| [04-front-tubes.jpg](https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-17.jpg?quality=85&w=1600) | https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-17.jpg?quality=85&w=1600 | 前端双管近照。上管、黑色下管弹仓、侧面环箍厚度、吊环口、前瞄具下镂空、护木侧M-LOK和纹理分区。 |
| [05-loading-handling.jpg](https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-21.jpg?quality=85&w=1600) | https://www.outdoorlife.com/wp-content/uploads/2024/08/TacticalEdits_LR-21.jpg?quality=85&w=1600 | 实际握把近照。右手与护圈的关系，拉柄圆头、细长后槽和右侧抛壳口、机匣下方按钮；左手伸向前护木，装填口位置取02。 |

公开手册通过 [Berettaweb手册索引](https://www.berettaweb.com/Munuals/Manuals.htm) 取得，PDF内印有Beretta名称、1301 Tactical型号和文档号。截图保留整页及型号标签；全72页12MB原件不驻留项目，只保存需要的外观页。该手册覆盖多个Beretta半自动型号，02只引用明确标作1301 Tactical的FIGURE4，未把A300图当作1301。逐发装填时游戏弹药进入底口，抛壳口仍留在右侧；两者不能共用一个表面贴片。

## EVOLYS (`evolys`) — 5.56版本与侧面供弹

**锁定 FN EVOLYS 5.56×45：沙色机匣、黑色伸缩骨架托/托腮、前护热片、机械瞄具、收拢两脚架、侧供弹盖与下挂软弹箱。** 官方型号页：https://fnherstal.com/en/defence/portable-weapons/fn-evolys-556/ 。01–04的机匣标记和产品页均支持5.56型号；同页的05照片机匣实际写7.62×51，明确作为家族供弹关系参考，不用于5.56管长、护木长、弹链或弹箱尺寸。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-official-side.png](https://fnherstal.com/app/uploads/FN-EVOLYS-5.56-studio-001.png) | https://fnherstal.com/app/uploads/FN-EVOLYS-5.56-studio-001.png | 右侧完整无两脚架产品图。三角镂空护木、黑护热片、圆柱枪管与灰色前端座；贯通顶轨与立起瞄具；长条侧槽和骨架托。 |
| [02-official-field.jpg](https://fnherstal.com/app/uploads/STM7473-2-scaled.jpg) | https://fnherstal.com/app/uploads/STM7473-2-scaled.jpg | 右侧完整带展开两脚架产品图。前支架铰链、手持区与前管关系；前后机械瞄具基座与侧轮廓。游戏中支架取收拢状态。 |
| [03-official-field.jpg](https://fnherstal.com/app/uploads/STM7472-2-scaled.jpg) | https://fnherstal.com/app/uploads/STM7472-2-scaled.jpg | 左侧完整产品图。黑色外凸供弹机构位于机匣左面，盖壳下方有供弹导引空间；顶轨贯通；侧盖和主机匣不能合成一块平面。 |
| [04-stock-extended.jpg](https://fnherstal.com/app/uploads/STM7386-scaled.jpg) | https://fnherstal.com/app/uploads/STM7386-scaled.jpg | 右侧枪托完全伸展状态。托管、托腮、肩垫和骨架三角开口的层次；用于与02缩短托对照。 |
| [05-family-762-feed.jpg](https://fnherstal.com/app/uploads/MGL8371-scaled.jpg) | https://fnherstal.com/app/uploads/MGL8371-scaled.jpg | 官方家族照片，实际为7.62×51。只支持弹链从下挂软包向左侧供弹口上行、侧盖的体量和弹箱挂接位置。此图有光学镜/竖握把，5.56游戏配置不搬入这些附件。 |

制作判断：盖在左侧，顶导轨维持固定贯通；传统机枪的整段顶盖翻起会破坏此型号识别。外露链条与布包作为少量合并几何，动作跟随供弹表现。当前图片可确定闭合盖、链条入口和侧盖轮廓，缺少5.56开盖状态及正后眼线近照；开盖转轴/角度和孔径不是照片测量结论。几何尺寸沿5.56的01/03定比例，不借用05的7.62长管。

## MRAD (`mrad`) — 标准折叠托版本

**锁定标准 MRAD：沙色机身、金属长枪管/制退器、折叠骨架托、独立黑托腮板、10发短弹匣、黑色长主镜与两环镜架。** 选标准可换管/折叠托型，不用SMR固定托、MRAD ELR或2025碳纤维管型的比例。官方页面：https://barrett.net/products/firearms/mrad-standard/ 。外形尺寸采用官方手册标准 `.338 LM / 26 in` 一行作比例锚点：枪管660mm、全长1257mm、折叠长1057mm；这些是选定现实配置，游戏伤害/倍率/循环仍按计划。

| 本地图片 | 来源URL | 视读可支持的建模特征 |
| --- | --- | --- |
| [01-official-side.png](https://barrett.net/wp-content/uploads/2020/10/mrad-mk.png) | https://barrett.net/wp-content/uploads/2020/10/mrad-mk.png | 官方页面引用的标准长管MRAD右侧图。球形栓柄位于握把上方；短弹匣/长护木/长外露管；托腮、铰链与肩垫有真实空隙。未装主镜，镜具用02。 |
| [02-official-field.jpg](https://barrett.net/wp-content/uploads/2025/03/barrett_net-MRAD-Gallery-3.jpg) | https://barrett.net/wp-content/uploads/2025/03/barrett_net-MRAD-Gallery-3.jpg | 官方右后近景持枪照片。球形栓柄、抛壳口、双镜环夹箍与镜架高度、镜筒前后直径变化；手部、护圈、弹匣井、枪托空隙均可见。 |
| [03-manual-configurations.png](https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=6) | https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=6 | 官方手册PDF第6页（印刷页5）完整页截图；上FIGURE1是标准MRAD，展示折叠托、可调托腮与肩垫；下FIGURE2是SMR，明确不作为选定托型。 |
| [04-manual-bolt-magazine.png](https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=9) | https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=9 | 官方手册PDF第9页（印刷页8）完整页截图；FIGURE5–7支持外观分件：短弹匣独立、栓柄独立、弹匣井在护圈前。仅将其作为游戏可动件位置依据。 |
| [05-manual-stock.png](https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=19) | https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf#page=19 | 官方手册PDF第19页（印刷页18）完整页截图；FIGURE24/25清楚展示托腮板、独立调节钮、肩垫厚度、铰链与折叠后的空隙。 |

公开手册原件见 [MRAD 官方手册](https://barrett.net/wp-content/uploads/2021/06/18697-MRAD-Operators-Manual_8.5x5.5-ALL_REVA.pdf)，本地缓存名为 `mrad/official-manual.pdf`，上述截图使用PyMuPDF按页栅格化，未改图或补绘。02的镜盖关闭，未获得该镜具正后透镜近摄；模型应按共享美术指南制作真实镜口，并以实际ADS通视验收。

## 覆盖、限制与制作交接

| 型号 | 实看并保留的图 | 侧面与轮廓 | 前后瞄具/镜具 | 供弹与握持 | 仍需游戏验收或未取得的实物角度 |
| --- | ---: | --- | --- | --- | --- |
| BREN 3 | 5 | 同一16.5英寸样枪左右侧 | 立起瞄具侧面+前斜视 | 弹匣井/护圈/系列实持 | 缺完全沿眼线的后照门近摄；孔径由真实ADS检查 |
| APC9 PRO | 5 | 官方左右侧、前斜视；原厂双导杆托两图 | 前后折叠瞄具基座可见 | 直匣、井口、握把外形 | 缺双导杆托装枪实持照、立起机械瞄具的正后近照；原厂型号兼容已明确 |
| G28 | 4 | 官方G28E2配套侧面 | 镜前口/镜盖/镜环与后上持枪视角 | 弹匣/握持可见 | 照片多有蜂巢与镜盖，游戏主镜必须另验真实通视 |
| 1301 Mod.2 | 5 | Chisel版本侧面 | 前后机械瞄具清晰近照 | 实持+手册底口照片 | 没有本配置单颗装填动作连续帧；动作需实景中段检查 |
| EVOLYS 5.56 | 5 | 4张5.56左右/伸缩托图 | 立起瞄具侧面可见 | 闭合侧盖；7.62家族照片支持链/包关系 | 缺5.56开盖和后照门正后近照；7.62图不提供5.56尺寸 |
| MRAD | 5 | 标准折叠托侧面+手册图 | 双镜环/镜筒近景 | 实持、栓柄/弹匣/托腮示意 | 缺选定光学镜开启后正后透镜近摄；游戏通视另验 |

所有保留图片已逐张使用 `view_image` 查看，29张图共六目录；MRAD保留1份公开手册原件便于核对页码。图片外形证据不替代实际FPS观察距离、ADS中心射线、射击/换弹中间帧与切枪复位验证。已将BREN优先图、APC原厂双导杆、G28E2配套、1301 Chisel/底口、EVOLYS侧盖及7.62区别、MRAD标准托/镜架交给模型owner。

本轮访问失败的来源不作为证据：CZ旧产品地址返回首页；HK旧Precision rifles路径404（已采用新Designated marksman rifles路径）；Beretta现行页面为拦截页；Pew Pew Tactical评测403；猜测的若干旧评测/手册地址404。只在表格中列出实际下载且已视读的图，不把搜索结果、403页、空气枪图或相近代际图作为选定型号。
