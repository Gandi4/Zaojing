# 造境集

**Windows x64 · 1.0.1 · 中文离线创作与游玩**

想写一个有两个结局的故事，或开一家能自己定价的面包房？造境集把编写、试玩和正式游玩放在同一款桌面软件里。创作不需要写代码。

![造境集原创插画](systems/portal.png)

首次打开就有 7 部示例作品、1 份可编辑的花店改写本和 2 份示例存档。可以从雨夜车站的选择接着读，也可以打开「最近游玩」，从《小满的账本》第六天开始经营。已有作品的用户可在首页点「添加示例存档和改写本」。

## 先玩五分钟

1. [点击下载 Windows 便携版](https://github.com/Gandi4/Zaojing/releases/download/v1.0.1/Zaojing-1.0.1-win-x64.exe)  `Zaojing-1.0.1-win-x64.exe`。源码 ZIP 供开发使用。
2. 把 EXE 单独放进一个可写的文件夹，例如 `D:\Games\Zaojing`，双击启动。无需安装 Node.js 或注册账号。
3. 点 **帮我选**，挑一种玩法。按 F11 切换全屏，Esc 退出全屏。

| 想体验什么 | 推荐作品 | 第一步 |
| --- | --- | --- |
| 插画故事 | 只在雪夜开门的花店 | 看完柜台上的信，决定怎么回应 |
| 开店经营 | 海街第一炉 | 先烤面包，再卖给街坊，记得留钱进货 |
| 剧情加经营 | 赶早集 | 在早市找小满，留意回家前要办的事 |
| 县城人生 | 盛夏未满 | 安排一天的生活，观察选择的影响 |

## 做自己的作品

**写故事**　打开「创作中心 → 跟着示例写」。改一句正文，选择本段插画。点预览中的选项可跳到对应段落。用「从头试玩」检查条件、数值和结局。

**开一家店**　选择「跟着示例开店」。填写初始面粉、进货价、售价和目标，查看每次补货后的余额。生成草稿后，在「行动」里改配图和配方，在「目标」里设置通关条件。

**发布与修改**　发布会生成本机作品版本。想改已经做好的作品，可以在详情页复制出草稿再试玩。正式游玩进度与试玩分开。

**分享**　在自己的作品详情页选择「导出分享包」，把生成的 JSON 交给朋友。对方从首页点「导入作品」。分享包可能含有你上传的背景和人物图片，发送前请检查内容和使用权限。建议双方使用相同版本。

<details>
<summary>查看《海街第一炉》的四幅场景插画</summary>

![清晨店铺、窗前揉面、面包出炉和渔港晚灯](systems/tide.png)

</details>

## 更新、备份与卸载

- 使用便携版时，个人作品、草稿和进度存放在 EXE 旁边的 **造境集数据** 文件夹。不要把它提交到 GitHub。
- 从体验版升级前，先关闭程序，完整复制该文件夹到其他位置。将新程序放在原程序所在目录，保留原数据目录名称。不要同时运行两个版本。
- 如果换了电脑，请在程序关闭时一并迁移数据文件夹。作品分享包不能代替存档备份。
- 如果首页突然没有旧作品，先检查 EXE 旁是否是原来的数据目录。请勿用新建的空目录覆盖原件。
- 只删除 EXE 会保留本机数据。回收站里的创作草稿保留 30 天。

## 从源码运行

在 Windows x64 上安装 Node.js 22.12 或更新的兼容 LTS 版本及 npm。在包含 package.json 的目录中运行以下命令。首次安装需要联网下载依赖和 Electron。

```powershell
npm ci
npm start
```

开发模式使用 `.cache/dev-profile`。运行 `npm run build` 生成 Windows 便携程序，输出到 `dist/release/`。自动化用例入口是 `npm test`，部分界面用例需要 Microsoft Edge。请在独立副本里执行。

| 文件 | 用途 |
| --- | --- |
| desktop.js、index.html | 桌面窗口、数据路径与页面入口 |
| systems/atelier.js | 作品库、编辑器、试玩与导入导出 |
| systems/loom.js | 对话、条件、经营结算与进度规则 |
| systems/studio.css | 创作与阅读界面 |
| systems/ | 场景资源、人生模拟与其他玩法 |

## 发行状态与反馈

[发行页](https://github.com/Gandi4/Zaojing/releases/tag/v1.0.1) 提供程序和 SHA256SUMS.txt。可用以下命令核对下载文件与发布页上的 SHA-256 是否一致。

```powershell
Get-FileHash .\Zaojing-1.0.1-win-x64.exe -Algorithm SHA256
```

遇到问题时，请在 [Issues](https://github.com/Gandi4/Zaojing/issues) 写明软件版本、Windows 版本、操作步骤、预期结果和实际表现。截图请遮去个人信息，无需公开整个数据目录。

## 依赖与素材

项目 package.json 标注 ISC。桌面运行时使用 [Electron](https://github.com/electron/electron)，打包使用 [electron-builder](https://github.com/electron-userland/electron-builder)。[SortableJS](https://github.com/SortableJS/Sortable) 采用 MIT 许可，授权声明保留在 systems/sortable.min.js 文件头。部分场景插画由生成式 AI 辅助制作。用户作品及第三方素材的权利归各自权利人。
