# Pawprint GitGraph

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

Pawprint GitGraph 在 Orca 右侧栏用猫爪和圆角分支绘制当前工作区的 Git 提交历史。支持本地 Git 仓库以及通过 Git 创建的关联工作树。

![Pawprint GitGraph 显示示例合并提交和更改的文件](docs/research/pawprint-gitgraph/desktop.webp)

## 安装

1. 使用 Orca 1.4.306 或更高版本，并确保运行 Orca 的电脑已安装 Git。
2. 在 Orca 中打开“设置 → 插件”，在 Orca 社区插件市场搜索 **Pawprint GitGraph**，选择 `yuipan0611` 发布的条目。如果市场还在编入索引，请选择“从 Git URL 安装”，粘贴 [v0.1.0 发布地址](https://github.com/yuipan0611/pawprint-gitgraph/releases/tag/v0.1.0)。
3. 查看 Orca 的授权提示。插件使用隔离面板和受信任的 Node.js 工作进程。Orca 的 `workspace:read` 权限用于识别当前工作区，Git 会使用你的账户权限运行。确认信任发布者与这些权限后再批准。

也可以通过 CLI 安装。Orca 会显示绑定所选版本指纹的批准命令。

```sh
orca plugin install yuipan0611.pawprint-gitgraph
# 市场仍在编入索引时可以从 GitHub 安装
orca plugin install yuipan0611/pawprint-gitgraph@v0.1.0
```

## 打开和使用

1. 在 Orca 中选择本地 Git 工作区，点击右侧栏的猫爪图标打开 **Pawprint GitGraph**，也可运行 `orca plugin open yuipan0611.pawprint-gitgraph --panel gitgraph`。
2. 通过“分支”切换显示范围。“自动”显示当前分支和它跟踪的上游。“所有分支”包括本地分支、远程跟踪分支和标签，也可以选择单个引用。“定位当前提交”会滚动到当前检出的提交。
3. 点击提交可查看提交说明和更改的文件。合并提交的文件更改以第一个父提交为比较基准。点击猫爪可高亮分支。点击“加载更早的提交”，在最新记录下方加载下一页。
4. “Fetch・获取”更新已配置的远程记录。“Pull・拉取”只允许快进，并要求工作树干净。“Push・推送”要求 Git 配置的推送目标与跟踪的分支一致，只更新该分支。“刷新图表”重新读取本地 Git 历史。在工具栏按钮上悬停或用 Tab 聚焦即可查看说明。

面板使用 Orca 的界面语言，并按 Git 原文显示作者、引用、提交说明和文件名。可以独立于 Pawprint Board 和 MCP 使用。

[来源与许可证](NOTICE.md) · [验收记录](docs/research/pawprint-gitgraph/README.md) · [报告问题](https://github.com/yuipan0611/pawprint-gitgraph/issues)
