---
title: 0.7 版新增内容（早期版本）
summary: 使用 ASCE 7 或 EN 1990 荷载组合对工字钢截面进行设计检查，并按 AISC 360 或 EN 1993-1-1 进行构件校核；钢结构模型的 USD 导出；用于 USD 的助手工具；带大小按钮的钢结构功能区；可自动收起的面板以及可移动的对话框。
keywords: 0.7 版新增内容, 早期版本, 发布说明, 更新日志, 更改, 0.7, 版本, 新功能, 设计检查, 钢结构设计, 利用率, 荷载组合, ASCE 7, EN 1990, AISC 360, EN 1993-1-1, 欧标, 国家附录, 屋面活荷载, 挠度限值, usd, usda, usdc, usdz, openusd, 助手, mcp, 钢结构功能区, 功能区, 拆分按钮, 单位, 紧凑, 面板, 对话框, 葡萄牙语
from: 1e25f25c
---

这是 DetailCraft 0.7 版相对于 0.6 版的变化。0.6 版的框架分析现在多了第二步：按设计规范校核钢构件。

## 新增

### 斜接节点（0.7.1）

- **两个工字钢以一定角度相交**，例如门式框架的转角或屋脊：同时选中两者，在 {{ui:Connect}} 组的 {{ui:More}} 菜单中选择 {{ui:Miter}}，两端将沿平分角的平面切割。在新的斜接对话框中，端板拼接和腹板加劲肋为复选框，其编号字段与你输入时实时绘制的节点示意图一一对应。斜接会随杆件移动而变化，并延伸到图纸、NC 文件（斜切）、IFC 和材料清单中。参见[斜接节点](topic:mitres)。

### 设计检查

- **规范中的荷载组合。** 在 {{ui:Analysis}} 选项卡中，新的 {{ui:Design checks}} 区块有一个 {{ui:Design code}}：ASCE 7 + AISC 360（美国，LRFD）或 EN 1990 + EN 1993-1-1（欧标）。为每个荷载工况指定其类型（恒载、活载、新增的屋面活载、雪载、风载、地震作用），点击 {{ui:Make combinations}}，DetailCraft 会写出规范中对你的工况的强度和正常使用极限状态组合。你自己输入的组合会保留。参见[生成组合](topic:design-checks#make-the-combinations)。
- **欧标国家附录取值。** 对于欧标，系数默认为推荐值；{{ui:National Annex values}} 允许你输入你所在国家的取值，并保存在模型中。参见[生成组合](topic:design-checks#make-the-combinations)。
- **校核构件。** {{ui:Check members}} 会对每个钢工字截面进行检查：受拉、考虑屈曲的受压、考虑侧扭屈曲的受弯、受剪、压弯组合，以及按你设定的 {{ui:Deflection limit}} 进行的挠度检查。表格会显示每个构件的利用率、起控制作用的检查及其组合，并且构件会在模型上按颜色显示（蓝、绿、赭、红，未校核为灰色）。参见[校核构件](topic:design-checks#check-the-members)。
- **报告中。** {{ui:Report (PDF)}} 和 {{ui:Report (CSV)}} 会添加规范版本、设置、按构件的利用率以及所用的每条条文。参见[报告](topic:design-checks#the-report)。
- **在工程师审核之前的辅助工具。** 它仅使用一阶内力。管材、角钢、槽钢、焊接截面以及细长或 4 类截面将显示“未校核”，并附上原因；扭转、连接和混凝土不做校核。参见[未校核的内容](topic:design-checks#what-is-not-checked)。

### USD

- **将钢结构模型导出为 USD。** {{ui:Output}} 组中的 {{ui:USD}} 会将模型写为 {{ui:Text (.usda)}}、{{ui:Binary (.usdc)}} 或 {{ui:Package (.usdz)}}，用于渲染程序和场景装配：每个组件包含其零件，每个零件为沿其长度延伸的截面并切割了切角，并且每个都带有其零件编号、截面、钢级、长度和重量。螺栓孔、螺栓、焊缝和基础不包含在 USD 网格中。参见[将钢结构模型导出为 USD](topic:usd)。

### AI 助手

- **为助手提供 USD。** 你自己的助手通过 CadCraft Studio 连接后，可以将模型导出为 USD（`usd_export`），并在 Studio 中将其写入你允许的文件夹。参见[助手可以请求的内容](topic:use-with-ai-assistants#what-an-assistant-can-ask-for)。

## 变更

- **钢结构功能区**采用大按钮和小按钮：在 {{ui:Modeling}} › {{ui:Members}} 中，大按钮 {{ui:Beam}} 位于小按钮 {{ui:Column}}、{{ui:Brace}} 和 {{ui:Plate}} 旁边；在 {{ui:Detailing}} › {{ui:Connections}} 中，大按钮 {{ui:End plates}}，{{ui:Splice}} 和 {{ui:Gusset}} 共用一个拆分按钮；在 {{ui:Edit}} › {{ui:Clipboard}} 中，大按钮 {{ui:Paste}}，{{ui:Paste in place}} 和 {{ui:Duplicate}} 位于该组的箭头之后。{{ui:Fabrication}} › {{ui:Exchange}} 中，{{ui:Export USD}} 位于 IFC 旁边。其他菜单样式保持不变。参见[菜单、按键与鼠标](topic:menus-keys-and-mouse#the-three-styles)。
- [分析框架](topic:frame-analysis) 现在指向设计检查，其组合可以按规范生成。

## 所有应用

- **单位。** {{ui:Settings}} › {{ui:General}} › {{ui:Units}} 分别为长度、面积、体积、角度和坡度提供一个列表，列出单位定义给出的确切尺寸（美国测量英尺是其自己的单位）。关闭你从不使用的单位，它们就会离开单位列表；标星的单位会成为新工作的默认单位。文件始终保留其自身的单位。DetailCraft 自己的输入框暂不随列表变化：其长度仍以毫米输入。参见[单位、输入值与单位列表](common:unit-lists)。
- **更紧凑的布局和自动收起的面板。** {{ui:Settings}} › {{ui:General}} › {{ui:Layout density}} › {{ui:Compact}} 可在屏幕上容纳更多内容（触摸屏和手机保留大按钮）。每个侧面板都有一个细标题栏：拖动它即可停靠或浮动面板，将其放到另一面板的标题栏上可与之共用一个框架并以选项卡显示，固定它则可滑向边缘收起，或隐藏后从边缘重新调出。参见[调整面板布局](common:arrange-panels#make-the-layout-denser)。
- **对话框可移动。** 拖动对话框的标题栏，可将其移出绘图区域；它会回到你离开时的位置。双击标题栏可使其重新居中。参见[移动对话框](common:arrange-panels#move-a-dialog)。
- **AI 助手实用示例。** 十个供你自己的助手使用的实际请求（整理图纸、打印图纸集、检查图纸、向模型提问、汇总算量、尝试零件变体……），每个都附带其调用的工具和所需权限，并由我们的测试重新执行。应用本身不包含 AI。参见[AI 助手实用示例](common:assistants-recipes)。
- **语言。** **Português (Portugal)** 在 {{ui:Settings}} › {{ui:General}} › {{ui:Language}} 中是新增的。它、**Português (Brasil)**、**Español (México)** 和 **Bahasa Indonesia** 现在拥有应用的全部文字，但都是尚未经母语者审校的草稿。帮助主题仍为英文。
- **CadCraft Studio** 现在会说明更新检查失败的原因（尚无适用于你系统的文件、无网络、签名错误），而不是只显示“完成”；并且在有更新版本之前，不会再次显示你已关闭的“新增功能”卡片。

## 本版本尚未包含

- **0.7 版未进行代码签名。** 签名以及 Microsoft Store 安装包已推迟到 0.8 版，因为证书验证尚未完成。请在 getcadcraft.com/download 中核对每个文件旁边的 SHA-256 值。在 Windows 上，如果 SmartScreen 阻止安装程序，请选择 {{ui:更多信息}}，然后选择 {{ui:仍要运行}}。在 Mac 上，首次运行时，请右键点击 CadCraft Studio 并选择 {{ui:Open}}。CadCraft Studio 尚未在应用商店中上架，也尚无 iPad 或 iPhone 版本。
- {{ui:Units}} 中的角度和坡度列表会被保存，但目前没有任何输入框读取它们。
- **设计检查尚未经工程师审核。** 我们的测试将其与印刷的表格数值和手算公式进行了比较，尚未与设计指南的算例进行比较。在审核之前，它们只是辅助工具：请手动校核重要的构件。
- 设计检查使用一阶内力（不含二阶效应），并且只检查工字钢截面。尚未实现：管材、角钢、槽钢、焊接截面、（AISC）细长或（欧标）4 类截面的受弯、扭转、与受弯组合的剪切屈曲、连接、疲劳、防火、抗震构造以及混凝土。受压的细长构件会不做受压检查，且构件会显示“通过，部分校核”。
- 框架分析仍为一阶线性分析，尚未有工程师在实际工程中试用。
- 螺栓孔、螺栓、焊缝和基础不包含在 USD 导出中。

其余内容见[尚未实现的功能](topic:not-built-yet)。
