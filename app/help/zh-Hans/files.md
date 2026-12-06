---
title: 打开、保存与导出文件
summary: DetailCraft 的模型文件、它写出的每种导出、文件的保存位置，以及不同浏览器和连接方式的差异。
keywords: 打开, 保存, 导出, 下载, 文件, json, ifc, nc1, dstv, csv, pdf, zip, 格式, 导入
from: f3d41ad6
---

DetailCraft 有一个自己的文件，即模型，以及五种导出。每次保存和每次导出都是一次下载。不会上传任何内容，也不会保存在服务器上。

## 模型文件

{{ui:File}} 组中的 {{ui:Close}} 会关闭当前打开的模型；若有未保存的更改，会先询问。随后会以一个新模型（轴网 1–3 × A–B，两个标高）取代它。

DetailCraft 模型保存为 `<name>.detailcraft`（旧版本保存为 `<name>.detailcraft.json`；这些文件同样可以打开，内容相同），其中 `<name>` 是 {{ui:Model}} 面板中的模型名称。它包含轴网、标高、杆件（及其孔和切角）、连接及其设置、基础以及你的自定义截面。

零件、编号、螺栓、焊缝和钢筋不会被存储：DetailCraft 每次打开时都会从模型重新计算它们。因此模型文件很小。

### 保存

1. 在 {{ui:Model}} 面板顶部的 {{ui:Name}} 输入框中输入名称。
2. 选择 {{ui:File}} 组中的 {{ui:Save}}，或按 {{key:Mod+S}}。
3. 浏览器下载 `<name>.detailcraft`。状态栏显示“已保存…（已下载）”，浏览器标签页标题开头的圆点消失。

每次保存都是一次新的下载。浏览器不会覆盖你打开的文件；根据其设置，它会在名称后加上编号，例如 `Frame (1).detailcraft`，或询问保存位置。如需保留自己的版本，请给下载的文件重命名。

:::chromium
Chrome 和 Edge 会保存到“下载”文件夹，除非在浏览器的下载设置中开启了**下载前询问每个文件的保存位置**。如果你希望每次都选择文件夹和文件名，请开启此选项。
:::

:::firefox
Firefox 会保存到“下载”文件夹；如果其设置中开启了**始终询问保存文件的位置**，则每次都会询问。
:::

:::safari
Safari 会保存到“下载”文件夹。要更改文件夹，请打开**Safari、设置、通用、文件下载位置**。
:::

### 打开

1. 选择 {{ui:File}} 组中的 {{ui:Open}}，或按 {{key:Mod+O}}。
2. 选择一个 `.detailcraft` 文件（或旧版 `.detailcraft.json`）。

或者将 {{pick:mac=访达|windows=文件资源管理器|linux=你的文件管理器}} 中的文件拖到视图上并放下。拖动时，视图会显示“拖放 DetailCraft 模型以打开”。

如果当前打开的模型有未保存的更改，DetailCraft 会先询问：{{ui:Cancel}}、{{ui:Discard changes}} 或 {{ui:Save first}}。

DetailCraft 在使用文件之前会检查其每个字段。无法使用的内容会被忽略，状态栏会说明原因，例如“2 个杆件无效，已忽略。”由较新版本 DetailCraft 保存的模型会被拒绝并显示提示信息，而不会半对半错地打开。

### 可打开的内容

其自身的模型文件（`.detailcraft`，或旧版 `.json`，最大 50 MB）以及 IFC 文件（`.ifc`，IFC2X3 或 IFC4，最大 200 MB）。打开或通过 {{ui:Import IFC}} 导入的 IFC 文件会成为一个新模型，包含其梁、柱、杆件、钢板、轴网和标高，孔和切角已切入其中，其螺栓则作为独立螺栓；报告会列出被忽略的内容。参见 [IFC 导出](topic:ifc-export#import)。它暂不能打开 DWG、DXF 或其他详图软件的模型；尝试打开时会显示“DetailCraft 只能打开自身的模型（.detailcraft 或旧版 .detailcraft.json）和 IFC 文件（.ifc）。”

## 未保存的工作、最近文件、桌面应用

- 模型中有尚未保存的更改时，DetailCraft 会在此浏览器中保留一份副本。如果在保存前标签页或浏览器停止运行，下次打开 DetailCraft 时会询问**恢复未保存的内容？**：你可以恢复该副本，或放弃它。参见[恢复未保存的内容](common:recover)。
- 如果浏览器允许 DetailCraft 再次打开模型，你最近打开过的模型会列在起始屏幕上；点击其中一个即可重新打开。
- 在桌面应用中，{{ui:Save}} 会将模型写回你打开的文件（在浏览器中则是下载一份副本）；双击 DetailCraft 模型或 IFC 文件会在 DetailCraft 中打开它。

## 导出

所有导出都使用模型名称。在 {{ui:Output}} 组中选择它们。

| 按钮 | 文件 | 内容 |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC4：标高、轴网、每个钢构件作为截面拉伸体（带其孔和切角）、组件、螺栓和锚栓、基础以及每根钢筋。参见[导出 IFC](topic:ifc-export)。 |
| {{ui:NC files}} | `<name> NC.zip` | 每个零件编号一个 DSTV `.nc1` 文件。参见[将 NC 文件发送到加工车间](topic:nc-export)。 |
| {{ui:BOM}} | `<name> BOM.csv` | 一个文件中的三张表：零件、组件，以及螺栓和锚栓。参见[编号与材料清单](topic:marks-and-bom)。 |
| {{ui:Bending}} | `<name> bending schedule.csv` | 基础中每个钢筋编号。参见[基础与钢筋](topic:footings-and-rebar)。 |
| {{ui:Shop drawing}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` 为每个零件编号包含一张图纸；{{ui:Download this sheet}} 下载当前显示的那一张（除非你选择了其他尺寸，否则为 A3）。参见[制作加工详图](topic:shop-drawings)。 |
| {{ui:Drawings}} | `<name> drawings.pdf`、`<name> <sheet>.pdf`；`<name> <sheet>.dwg` 或 `.dxf`，多个文件打包在 `<name> drawings DWG.zip`（或 `DXF.zip`）中 | 按你选择的图纸尺寸绘制的平面图、立面图和组装图；DWG 和 DXF 为原尺寸，纸面上 1 单位 = 1 mm。参见[总体布置图与组装图](topic:drawings)。 |

### 关于 CSV 文件的说明

- 文件以字节顺序标记（BOM）开头，以便电子表格程序正确读取带重音的字符。
- 以 `=`、`+`、`-` 或 `@` 开头（且不是纯数字）的单元格会加上前导撇号，这样电子表格就不会将其作为公式运行。
- 长度以毫米计，重量以千克计。

### 关于 PDF 的说明

PDF 中的文字使用标准 Helvetica 字体。它没有的字符（西欧字符集之外的）会打印为“?”，状态栏会告诉你数量。

## 单位

DetailCraft 全程使用毫米：轴网、标高、坐标、截面、孔以及所有导出。截面名称保留其公布的形式（W12x50 是美国标准代号，尽管其尺寸以毫米显示）。目前尚无英制输入。

## 联机与离线

打开、保存和导出都在你的浏览器中完成，因此只要 DetailCraft 已加载，无论是否联网，它们的表现都相同。

要在之后无网络连接时使用 DetailCraft，请在联网时，于应用栏中选择 {{ui:Save for offline}}。按钮会计数（“正在保存 3 / 20”），然后显示 {{ui:Offline ready}}。保存后的副本包括 3D 图形库（约 2.6 MB）和本帮助，因此保存完成后，3D 视图、所有导出和帮助都可离线使用。详情，以及仍需联网的功能：[离线工作](common:offline)。

:::offline
你处于离线状态。如果应用栏显示 {{ui:Offline ready}}，打开、保存和导出照常工作。如果没有，请保持此标签页打开，在恢复联网之前不要刷新它，并立即保存你的模型。
:::

云端保存暂不可用，桌面版也尚未发布。请像备份其他工作文件一样备份你的 `.detailcraft` 文件。更多信息见[你的文件存放在哪里](common:your-files)。

## 未保存的工作

DetailCraft 仅将模型保存在打开的标签页中。如果你在有未保存的更改时关闭或刷新标签页，浏览器会询问是否离开页面；提示文字由浏览器自行提供。请经常用 {{key:Mod+S}} 保存。
