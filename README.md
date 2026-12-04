# 无鼓爵士伴奏

给爵士鼓手的练习搭档：用钢琴与贝斯演奏标准曲和弦，让你专心练鼓。界面为简体中文，运行时不需要联网。节拍器默认关闭；伴奏只使用钢琴和贝斯，不使用鼓组音色。

![曲库首页](docs/screenshots/b4-1440x900-playing.png)

## 安装和启动

需要 Node.js 和 npm。首次在项目目录运行：

```bash
npm install
npm run setup
npm run dev
```

然后用浏览器打开终端显示的本地地址。初始化会下载音色库和曲库数据，可能需要几分钟。Mac 用户也可以双击 `setup.command` 初始化。初始化完成后离线可用。

要为 Apple Silicon Mac 打包桌面应用：

```bash
npm run pack
```

应用位于 `dist-app/`。建议在 Mac 上打包以生成 macOS 图标；Linux 交叉打包不能替代在目标机器上的运行检查。应用未签名时，macOS 可能需要在系统设置中允许打开。

## 使用小抄

在左侧搜索中文名、英文名或作曲家，也可筛选难度、律动、速度、拍号和调性。点星号收藏；名曲默认置顶。选择歌曲后按播放，点和弦小节可从那里开始。

打开「练习设置」，可以调整遍数、循环范围、数拍、节拍器、音量、移调和独奏／对奏模式。空白段默认钢琴和贝斯都不演奏，也可选择轻声钢琴或只留贝斯。速度滑块可在播放中调整，改变的是演奏速度而非音高。

快捷键：空格播放／暂停；左右键切歌；上下键调整速度（按住 Shift 调整 5）；M 切换节拍器；L 切换无限循环；F 收藏。收藏、最近练过和每首歌的设置保存在本机。

## 数据与版权

初始化从 [JazzStandards](https://github.com/mikeoliphant/JazzStandards) 下载曲谱数据，并生成本地曲库。上游数据没有声明开源许可；原始数据和生成曲库不随本仓库发布。曲库使用和弦进行，不含录音，仅供个人练习；使用者应自行确认适用的版权规定。内置示范曲库另见 `data/builtin-starter.json`。

音色库 [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS) 在初始化时下载，不提交到仓库。第三方许可和来源见 [THIRD_PARTY.md](THIRD_PARTY.md)。

## 开发和致谢

`npm test` 运行纯逻辑测试；`node tools/render-check.mjs` 使用本机 Chrome 录制测试音频并生成截图。感谢 SpessaSynth、GeneralUser GS、Electron、JazzStandards 和所有贡献者。


## 萨克斯主旋律（head）

- 第 1 遍和最后一遍由次中音萨克斯（独立通道，GM 66）吹主旋律，中间遍是独奏/对奏；和弦谱每个小节标明「主旋律」「独奏」「你独奏」。
- 旋律数据只来自公开的公有领域乐谱集：[OpenEWLD](https://github.com/00sapo/OpenEWLD)（MusicXML，公有领域声明）和 [Freed Jazz](https://github.com/richardjs/freed-jazz)（美国公有领域爵士标准曲，MuseScore）。`npm run setup` 时下载到本机并与和弦谱对齐生成 `data/melodies.json`，**不随仓库发布**。对齐不可靠的曲子宁可舍弃。
- 当前能对齐的曲目数见 `data/melody-report.json`（约 87 首）。其余曲目在列表里标「无主旋律」，可选「即兴萨克斯」（算法按和弦生成，**不是原曲旋律**）。
- 有自己的谱子（MIDI/MusicXML）可点「导入主旋律」，只保存在本机。
- 乐曲的公有领域状况因国家而异，请自行确认；仅供个人练习。
