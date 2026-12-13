# 糯米小狗 3D 桌面文件转换器（Mochi Puppy 3D File Converter）

一只运行在 Windows 桌面上的**透明、无边框、置顶 3D 软萌糯米小狗**桌面宠物兼离线文件格式转换挂件，基于 **Electron + Three.js + [Filee](https://github.com/KnifeLemon/Filee)** 构建。

把任意图片、PDF、文档、音频或视频直接拖到小狗身上，它就会张嘴“吃下”、腮帮子嚼嚼嚼，随后欢呼起跳把转换好的文件吐回原目录！平时待机时它还会自己起身双腿小跑兜圈圈，陪你摸头互动。

---

## 核心特性

- **原汁原味 3D 磨砂黏土手办质感**：原创建模的 3D 糯米团子小狗（`assets/puppy.glb`），内置 **9 套骨骼/分件动画**：
  - 转换流程：`idle`（待机呼吸）、`waiting`（张嘴期待投喂）、`chewing`（嚼嚼嚼 + 星光粒子）、`success`（起跳欢呼 + 3D 发光文件飞出）、`error`（蚊香眼晕乎 + 吐舌冒烟）
  - 日常互动：`walk`（双腿直立小跑）、`pet`（摸头眯眼蹭蹭 + 3D 爱心）、`poke`（戳肚皮 Q 弹惊跳 + 3D 音符）、`spin`（360° 空中转圈圈）
- **完全离线极速文件转换**：
  - 由开源离线转换引擎 **[Filee](https://github.com/KnifeLemon/Filee)**（MIT License）驱动，纯本地运行、无需上传云端；
  - 常见格式秒弹选择气泡，支持图片（PNG/JPG/WEBP/GIF/ICO/AVIF/HEIC/SVG…）、PDF、文档（DOCX/MD/HTML/TXT/EPUB…）、音视频等数十种格式互转；
  - 同名文件自动防覆盖（安全追加 `_1`、`_2`），转换成功后点击底部提示条可直接定位输出文件。
- **丰富的桌面宠物互动**：
  - **摸摸头 / 捏耳朵**：单击头部/耳朵或鼠标在头上轻轻来回滑动，连点 3 次触发爱心连击彩蛋；
  - **戳肚皮 / 握手捏肉垫**：单击身体触发 Q 弹挠痒痒，单击前后爪有不同互动反应；
  - **转圈圈特技**：双击小狗或单击小尾巴触发 360° 开心回旋跳；
  - **待机自主小跑**：每隔几秒会自己站起来双腿哒哒哒跑动兜圈，拖入文件或互动时立刻礼让归位。
- **贴心桌面挂件体验**：
  - 像素级 3D 射线检测鼠标穿透，空白区域完全不遮挡桌面点击；
  - 支持自由拖拽记住位置、右键预设尺寸与 `Ctrl + 滚轮` 无级缩放（高 DPI 安全不漂移）；
  - 支持右键一键「创建桌面快捷方式」（自带 3D 小狗图标）与「开机自动启动」。

---

## 快速使用

### 方式一：直接下载离线便携版（推荐普通用户）
1. 前往 GitHub Releases 下载 `糯米小狗转换器-Windows离线便携版.zip`；
2. 解压后**保持整个文件夹完整**，双击里面的 `糯米小狗转换器.exe` 即可离线运行（无需安装 Node.js 或其他依赖）；
3. 右键小狗可选择「创建桌面快捷方式」或调整大小与待机走动开关。

### 方式二：从源码本地运行（开发者）
**环境要求**：Windows 10/11、Node.js 18+、已安装开源转换工具 [Filee](https://github.com/KnifeLemon/Filee)（确保 `filee-cli.exe` 在默认安装目录或系统 `PATH` 中）。

```powershell
git clone <你的仓库地址>
cd puppy-pet
npm install
npm start
```

> 提示：若 Windows PowerShell 默认禁止执行 `npm.ps1`，可使用 `npm.cmd install` 和 `npm.cmd start`。

### 构建离线便携发布包
在本地已安装 Electron 依赖和 Filee 的环境下，可直接运行打包脚本将应用封装为 `resources/app.asar` 并自动附带全部合规许可证文件：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
.\node_modules\electron\dist\electron.exe .\scripts\build-portable.js
```

---

## 目录结构

```text
puppy-pet/
├── main.js                   # Electron 主进程（透明置顶窗口、鼠标穿透、右键菜单、安全调用 filee-cli）
├── preload.js                # contextBridge IPC 桥接（含 Electron 32+ webUtils.getPathForFile）
├── index.html                # 渲染页面结构与本地 importmap
├── style.css                 # 磨砂手办风气泡、台词与状态提示样式
├── renderer.js               # Three.js 场景、9 动画状态机、3D 粒子、部位点击互动与自主漫步
├── assets/
│   ├── puppy.glb             # 原创 3D 糯米小狗模型及 9 套动画轨道
│   ├── puppy-icon.ico        # Windows 多分辨率应用与快捷方式图标
│   └── puppy-icon.png        # 512×512 透明底高清小狗图标源图
├── scripts/
│   └── build-portable.js     # 离线便携包构建脚本（ASAR 封装 + 引擎裁剪 + 开源许可证归档）
├── LICENSE                   # 本项目 MIT 许可证
└── THIRD-PARTY-NOTICES.md    # 第三方开源组件版权声明与致谢
```

---

## 开源致谢与许可证

- 本项目原创代码与 3D 模型基于 **[MIT License](./LICENSE)** 开源。
- 离线文件格式转换能力由开源项目 **[Filee (`KnifeLemon/Filee`)](https://github.com/KnifeLemon/Filee)**（MIT License）提供；
- 桌面容器与 3D 渲染分别基于 **[Electron](https://github.com/electron/electron)**（MIT License）和 **[Three.js](https://github.com/mrdoob/three.js)**（MIT License）。
- 所有第三方开源项目及其子组件的完整版权声明与许可证文本请详见 **[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md)**。
