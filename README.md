<h1 align="center">造境集</h1>

<p align="center"><strong>读一段故事，经营一家店，也可以亲手改写它们。</strong><br>
中文 · 离线 · 无需编程 · Windows 64 位</p>

<p align="center">
  <a href="https://github.com/Gandi4/Zaojing/releases/download/v1.0.1/Zaojing-1.0.1-win-x64.exe"><strong>↓ 下载 Windows 便携版 1.0.1</strong></a>　·　
  <a href="https://github.com/Gandi4/Zaojing/releases/latest">发行说明</a>　·　
  <a href="#花店故事">写故事</a>　·　
  <a href="#海街面包房">做经营游戏</a>
</p>

![在首页点帮我选，可以读故事、经营面包房、逛早集或体验县城人生](docs/screenshots/choose.png)

**第一次打开**　把下载的 EXE 放进一个可写的文件夹，双击运行。点 **帮我选** 就能看到上面的四种玩法。无需注册账号，也不用安装开发工具。

| 想从哪里开始 | 在首页点这里 |
| --- | --- |
| 玩到第一个选择 | **接着玩示例**，决定要不要在末班车站再等小晴十分钟 |
| 接手一家开了五天的店 | **更多进度 → 小满的账本**，从第六天早上继续经营 |
| 做第一个作品 | **创作中心 → 跟着示例写**，从一封信和两个选项开始 |

新用户有 **7 部示例作品、2 份示例存档、1 份可编辑的改写本**。升级后已有个人进度，可以在首页点「添加示例存档和改写本」。

## 花店故事

> 花店关了十年，今晚却亮着灯。柜台上的信请你做个选择。你会摇响铜铃，还是把花送到桥上？

以下画面均截自造境集 1.0.1。点击图片可查看大图。

<table>
<tr><th width="50%">玩家看到的选择</th><th width="50%">作者写下的分支</th></tr>
<tr>
<td valign="top"><a href="docs/screenshots/story.png"><img src="docs/screenshots/story.png" alt="雪夜花店游玩界面，左侧是插画与来信，右侧是摇铃和送花两个选项"></a></td>
<td valign="top"><a href="docs/screenshots/writer.png"><img src="docs/screenshots/writer.png" alt="轻松写作界面，左侧填写正文和选项去向，右侧实时预览相同段落"></a></td>
</tr>
</table>

**玩一遍**　点「帮我选 → 看看《只在雪夜开门的花店》→ 新开一局」。读完开场，点「下一句」，选择你想做的事。忘记信里写了什么，可以点「历史」。

**改一句**　打开「创作中心 → 跟着示例写」，点「2 · 柜台上的信」。

1. 把「轻轻摇响铜铃」改成「闭上眼，摇一下铃」。右侧的按钮会跟着变。
2. 看选项下面的「选择后前往」。点右侧刚改过的按钮，就能跳到「再坐一会儿」继续写。
3. 想多写一种结局，点「＋ 新选项和后续段落」。写好后点 **从头试玩**，按玩家的顺序走一遍。

## 海街面包房

<table>
<tr><th width="50%">卖出第一个面包</th><th width="50%">给自己的小店定价</th></tr>
<tr>
<td valign="top"><a href="docs/screenshots/sale.png"><img src="docs/screenshots/sale.png" alt="海街第一炉第一天九点半，卖出面包后现金为 5 元，还剩一份面粉"></a></td>
<td valign="top"><a href="docs/screenshots/baker.png"><img src="docs/screenshots/baker.png" alt="开店模板，左侧设置原料、售价和目标，右侧显示进货后的余额"></a></td>
</tr>
</table>

**做第一笔生意**　首页点「开一家面包房 → 新开一局 → 返回店铺」。先点「揉面烘烤」，再点「卖面包」。现在手里有 **5 元和 1 份面粉**。花 2 元补货，还是先烤第二个面包？攒够 16 元就能达成目标。

**换个定价试试**　打开「创作中心 → 跟着示例开店」。保持进货价 2 元，把售价从 5 元改成 6 元。右边会显示每卖一个再补货，余下的钱从 3 元变成 4 元。点 **生成我的开店草稿**，就能接着改行动、插画和目标。

## 把作品交给朋友

1. **试玩**　先在草稿里试一遍。试玩进度和正式游玩进度分开保存。
2. **发布到本机**　点「发布」生成作品版本。想再改时，可以从作品详情复制一份草稿。
3. **分享**　在自己的作品详情选「导出分享包」，把 JSON 文件发给朋友。对方在首页点「导入作品」即可。分享包可能包含上传的背景和人物图片，发送前请检查内容和使用权限。


## 更新、备份与卸载

- 使用便携版时，个人作品、草稿和进度存放在 EXE 旁边的 **造境集数据** 文件夹。不要把它提交到 GitHub。
- 从体验版升级前，先关闭程序，完整复制该文件夹到其他位置。将新程序放在原程序所在目录，保留原数据目录名称。不要同时运行两个版本。
- 如果换了电脑，请在程序关闭时一并迁移数据文件夹。作品分享包不能代替存档备份。
- 如果首页突然没有旧作品，先检查 EXE 旁是否是原来的数据目录。请勿用新建的空目录覆盖原件。
- 只删除 EXE 会保留本机数据。回收站里的创作草稿保留 30 天。

<details>
<summary><strong>开发者指南 · 从源码运行与打包</strong></summary>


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

</details>

## 文件校验与反馈

[发行页](https://github.com/Gandi4/Zaojing/releases/tag/v1.0.1) 提供程序和 SHA256SUMS.txt。可用以下命令核对下载文件与发布页上的 SHA-256 是否一致。

```powershell
Get-FileHash .\Zaojing-1.0.1-win-x64.exe -Algorithm SHA256
```

遇到问题时，请在 [Issues](https://github.com/Gandi4/Zaojing/issues) 写明软件版本、Windows 版本、操作步骤、预期结果和实际表现。截图请遮去个人信息，无需公开整个数据目录。

## 依赖与素材

项目 package.json 标注 ISC。桌面运行时使用 [Electron](https://github.com/electron/electron)，打包使用 [electron-builder](https://github.com/electron-userland/electron-builder)。[SortableJS](https://github.com/SortableJS/Sortable) 采用 MIT 许可，授权声明保留在 systems/sortable.min.js 文件头。部分场景插画由生成式 AI 辅助制作。用户作品及第三方素材的权利归各自权利人。
