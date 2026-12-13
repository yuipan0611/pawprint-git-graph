# Pawprint GitGraph

![Pawprint GitGraph 在 Orca 侧栏显示分支和合并提交详情](assets/merge-demo.webp)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Pawprint GitGraph 在 Orca 右侧栏用猫爪和圆角分支绘制当前工作区的 Git 提交历史。支持本地 Git 仓库以及通过 Git 创建的关联工作树。

## 操作演示

点击猫爪高亮分支，再选择「Merge the illustration notes」，查看合并提交的完整消息和新增的两个文件。

![Pawprint GitGraph 显示示例合并提交和更改的文件](docs/research/pawprint-gitgraph/branch-and-merge-demo.gif)

在 Chromium 中使用插件面板、公开的 Field Notes 示例和模拟 Orca 主机录制。

## 安装

1. 使用 Orca 1.4.306 或更高版本，并确保运行 Orca 的电脑已安装 Git。
2. 在 Orca 中打开“设置 → 插件”，在 Orca 社区插件市场搜索 **Pawprint GitGraph**，选择 `yuipan0611` 发布的条目。如果市场还在编入索引，请选择“从 Git URL 安装”，粘贴 [v0.1.1 发布地址](https://github.com/yuipan0611/pawprint-git-graph/releases/tag/v0.1.1)。
3. 查看 Orca 的授权提示。插件使用隔离面板和受信任的 Node.js 工作进程。Orca 的 `workspace:read` 权限用于识别当前工作区，Git 会使用你的账户权限运行。确认信任发布者与这些权限后再批准。

也可以通过 CLI 安装。Orca 会显示绑定所选版本指纹的批准命令。

如果安装过 v0.1.0，请按下方命令安装新 ID。Orca 会将新版作为另一个插件，可停用旧条目，让侧栏只保留一个猫爪图标。

```sh
orca plugin install yuipan0611.pawprint-git-graph
# 市场仍在编入索引时可以从 GitHub 安装
orca plugin install yuipan0611/pawprint-git-graph@v0.1.1
```

## 打开和使用

1. 在 Orca 中选择本地 Git 工作区，点击右侧栏的猫爪图标打开 **Pawprint GitGraph**，也可运行 `orca plugin open yuipan0611.pawprint-git-graph --panel gitgraph`。
2. 通过“分支”切换显示范围。“自动”显示当前分支和它跟踪的上游。“所有分支”包括本地分支、远程跟踪分支和标签，也可以选择单个引用。“定位当前提交”会滚动到当前检出的提交。
3. 点击提交可查看提交说明和更改的文件。合并提交的文件更改以第一个父提交为比较基准。点击猫爪可高亮分支。点击“加载更早的提交”，在最新记录下方加载下一页。
4. “Fetch・获取”更新已配置的远程记录。“Pull・拉取”只允许快进，并要求工作树干净。“Push・推送”要求 Git 配置的推送目标与跟踪的分支一致，只更新该分支。“刷新图表”重新读取本地 Git 历史。在工具栏按钮上悬停或用 Tab 聚焦即可查看说明。

面板使用 Orca 的界面语言，并按 Git 原文显示作者、引用、提交说明和文件名。

### 开发版本的工作区操作

选中提交，点击 **从此提交创建分支**，再输入工作区名称。Orca 会从此提交创建并打开新工作树，当前工作树的未提交更改会留在原处。如果同一项目的另一个工作区已检出该提交上的本地分支，点击分支名称旁的 **打开工作区** 即可前往。

这两项操作使用 Orca 的 `workspace:create` 和 `workspace:write` 权限。Orca 根据工作区名称和项目设置生成新分支名称。

## 浅色模式与猫爪设计

![Pawprint GitGraph 浅色模式，显示合并提交和两个更改的文件](docs/research/pawprint-gitgraph/light-mode.webp)

浅色预览和上方的深色演示使用同一条 Field Notes 合并提交，由插件面板搭配模拟 Orca 主机在 Chromium 中截取。

### 早期花色与分支设计

原稿用橘虎斑、灰虎斑、黑猫、白猫、奶牛猫和三花六款猫爪区分分支。图的下半部分展示了如何在相隔较远的分支重复使用花色。

![六种猫爪花色原稿和八条分支的 Git 示例](docs/design/pawprint-gitgraph/cat-paw-coat-study.webp)

![猫爪分支的直线与平缓曲线早期对比图](docs/design/pawprint-gitgraph/branch-shape-study.webp)

[六种花色在白色、暖纸色和深色背景下的渲染对比](docs/design/pawprint-gitgraph/coat-review.webp) · [Pawprint Board 原始设计资料](https://github.com/yuipan0611/pawprint-board/tree/af4090fc6366b6b911e72847d95b7da1c031020a/docs/design/pawprint-board)

[来源与许可证](NOTICE.md) · [验收记录](docs/research/pawprint-gitgraph/README.md) · [报告问题](https://github.com/yuipan0611/pawprint-git-graph/issues)
