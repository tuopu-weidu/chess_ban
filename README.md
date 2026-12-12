# File Eight

离线双人国际象棋桌面应用。支持点击和拖放、合法落点、四种升变、翻转视角、认输、协议和棋与 PGN 导出。关闭应用前请导出需要保留的对局。

## 本地开发

使用 Node.js 24、npm、Python 3.11+（命令为 python）、curl 和 tar。

```sh
npm ci
npm test
npm run dev
```

React 和 TypeScript 负责棋盘。src/Piece.tsx 定义六种 SVG 轮廓。src/game.ts 在 chess.js 的合法走法之上处理终局和申请和棋。npm run build 执行类型检查和 Vite 构建。

## 桌面构建

运行 npm run pack。首次通过 npmmirror 下载 Electron 并对照同源 npm 包的 SHA-256 清单校验，后续复用 .cache。产物位于 release。请在目标平台解压完整压缩包。

| 平台 | 压缩包 | 入口 |
| --- | --- | --- |
| Windows x64 | FileEight-win32-x64.zip | FileEight.exe，保留同目录依赖 |
| macOS Apple Silicon | FileEight-darwin-arm64.zip | File Eight.app，建议用系统归档实用工具解压 |
| Ubuntu x64 | FileEight-linux-x64.zip | ./FileEight，需要桌面环境和 Electron 系统库 |

Windows 上打包后运行 node scripts/smoke.mjs 检查成品。macOS 和 Ubuntu 仍需原生启动验证。预览构建没有发行签名或 Apple 公证，系统可能阻止打开。正式发布前需完成签名和平台测试。

## 规则范围

三次重复和连续 50 回合无吃子或动兵可以申请和棋，包括凭预定走法申请。五次重复和连续 75 回合自动和棋，最后一步将死优先。死局采用 chess.js 的子力不足判定，未覆盖所有封锁死局。无计时、触子必动或裁判处罚。议和由同机双方确认。
