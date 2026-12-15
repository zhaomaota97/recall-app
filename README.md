<p align="center">
  <img src="https://raw.githubusercontent.com/zhaomaota97/focus-infra/main/docs/assets/banner-recall-app.png" alt="recall-app" width="100%" />
</p>

# recall-app

<p align="center">
  <b>Android 剪藏客户端：复制、分享、一键收，其余交给云端</b><br/>
  <sub>React Native 0.81 · Expo SDK 54 · TypeScript 5.8 · Hermes · expo-updates</sub>
</p>

<p align="center">
  <a href="https://github.com/zhaomaota97/recall-app/actions/workflows/release.yml"><img alt="ci" src="https://github.com/zhaomaota97/recall-app/actions/workflows/release.yml/badge.svg?branch=master" /></a>
  <a href="https://github.com/zhaomaota97/recall-app/commits/master"><img alt="last commit" src="https://img.shields.io/github/last-commit/zhaomaota97/recall-app?color=3da639" /></a>
  <img alt="stack" src="https://img.shields.io/badge/stack-React%20Native-1f3a5f" />
  <img alt="license" src="https://img.shields.io/badge/license-MIT-3da639" />
  <img alt="deploy" src="https://img.shields.io/badge/deploy-Gradle%20%2B%20OTA-2496ed" />
  <a href="https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md"><img alt="ecosystem" src="https://img.shields.io/badge/eco-Focus%20Suite-6f42c1" /></a>
  <a href="https://github.com/zhaomaota97/recall-app/stargazers"><img alt="stars" src="https://img.shields.io/github/stars/zhaomaota97/recall-app?style=social" /></a>
</p>

> **本仓库是 [Focus 生态](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md) 的一部分**：
> 统一账号（focus-auth）· 统一部署（focus-infra）· 统一分发（OSS + CDN）· 统一 AI 能力（focus-llm）。
>
> 📚 生态总览 → [ECOSYSTEM.md](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md)

---

## 目录

- [产品形态](#产品形态)
- [特性](#特性)
- [生态位](#-生态位)
- [架构](#架构)
- [屏幕结构](#屏幕结构)
- [技术栈](#技术栈)
- [目录结构](#目录结构)
- [快速开始](#快速开始)
- [登录与会话](#登录与会话)
- [OTA 热更新](#ota-热更新)
- [发版流水线](#发版流水线)
- [环境与配置](#环境与配置)
- [排障 FAQ](#排障-faq)
- [许可与声明](#许可与声明)

---

## 产品形态

「收藏」类应用最容易失败的地方不是功能，而是**入口太深**。这个 App 把入口铺到了系统层：

| 入口 | 触发方式 | 行为 |
|---|---|---|
| 分享 | 在任意应用里选中文字/链接 → 分享到「留着」 | 直接入库，Toast 提示后自动退出（Android） |
| 快捷方式 | 长按桌面图标 → 「存一条」 | 读剪贴板 → 入库 → 1.2 秒后退出 |
| 剪贴板监听 | 切回前台发现剪贴板有新内容 | 跳到「记一条」页并把内容带入 |
| 手动输入 | 打开 App 直接写 | 提交后进离线队列 |

四种入口最终都汇到同一个函数：`saveClipCore(tempId, rawText)`。

---

## 特性

- **原生表单登录，不跳浏览器**两个 tab：手机验证码 / 账号密码。后端（recall-api）用 Logto Experience API 代为完成授权码流程，App 只拿 `accessToken` / `refreshToken`，不嵌 WebView、不跳 Custom Tab。
- **token 全放 SecureStore**四个键：access token、refresh token、过期时间、用户名。内存里再缓存一份，避免每次请求都读 Keychain。
- **401 自动续期，续期失败即登出**请求前按 `exp - 60s` 预判续期；收到 401 再强制续期一次并重放**同一个请求**；两次都失败就清空会话、回登录页并提示 —— 不会停在「看起来登录着、其实什么都请求不了」的界面。
- **离线优先的收录队列**队列（`tempId` / 原文 / 状态）持久化进 SecureStore。App 被杀后下次启动先恢复列表缓存、再续传上次没传完的条目；`error` 状态的不自动重试，留给用户手动点。
- **幂等键**客户端把 `tempId` 作为 `idempotencyKey` 透传，为「已经存成功但清理前被杀」的重发场景预留去重能力。
- **列表缓存 + 静默刷新**进列表页先用缓存渲染（`stale-while-revalidate`），后台再拉一次；下拉刷新与全屏 loading 分开处理，切换 tab 不会闪白。
- **系统级集成** `expo-share-intent`（分享接收）、`expo-quick-actions`（桌面快捷方式）、`expo-clipboard`（剪贴板）、`expo-media-library` + `react-native-view-shot`（把卡片导出成图片分享）。
- **热更新** `expo-updates` 指向自建 `updates.focus.beer`，`checkAutomatically: ON_LOAD`，启动时后台检查、下载完立即 reload，用户不需要去下载页。
- **TypeScript + zustand**三个 store（clips / pending / clipboard）各自独立，跨屏共享靠 store 而不是 prop drilling。

---

## 🧭 生态位

整套系统长这样（本仓库用 **粗体** 标出）：

```mermaid
flowchart LR
    C["<b>recall-app</b><br/>Android · Expo"] --> T["Traefik<br/>focus-infra"]
    T --> R["recall-api"]
    T --> A["focus-auth<br/>统一账号"]
    T --> U["focus-updates<br/>OTA"]
    C -. OTA 检查 .-> U
    U --> O["OSS + CDN"]
    R --> L["focus-llm<br/>AI 网关"]
    R --> D["focus-db<br/>PostgreSQL"]
```

| 仓库 | 职责 | 与本仓库的关系 |
|---|---|---|
| [focus-auth](https://github.com/zhaomaota97/focus-auth) | 统一账号（Logto + 短信桥） | **间接依赖**：登录由 recall-api 调它的 Experience API 完成，App 不直接接触 Logto 端点 |
| [focus-db](https://github.com/zhaomaota97/focus-db) | 共享 PostgreSQL | 无直接依赖（数据全部经 recall-api） |
| [focus-infra](https://github.com/zhaomaota97/focus-infra) | Traefik 边缘 + 可复用部署流水线 | **间接依赖**：Traefik 承载 `recall-api` / `updates` 等域名；APK 不走它的镜像流水线 |
| [focus-updates](https://github.com/zhaomaota97/focus-updates) | 自建 OTA 更新服务 | **依赖**：`app.json` 的 `updates.url` 指向它，JS 热更新从它取 manifest |
| [focus-llm](https://github.com/zhaomaota97/focus-llm) | 统一 LLM 网关 + 积分计费 | 无直接调用：解析由 recall-api 请求，App 只收结果 |
| [caixin-app](https://github.com/zhaomaota97/caixin-app) | 看财新 App 阅读器 | 同类客户端：共用发版范式（Gradle 签名 → OSS/CDN → version.json） |
| [caixin-web](https://github.com/zhaomaota97/caixin-web) | 看财新 Web 阅读器 + API | 无直接依赖 |
| [recall-api](https://github.com/zhaomaota97/recall-api) | Recall 后端 | **依赖**：登录代理、条目增删查的全部接口 |
| [recall-web](https://github.com/zhaomaota97/recall-web) | Recall 网页端 | 兄弟客户端：同一套账号与数据 |
| [recall-app](https://github.com/zhaomaota97/recall-app) | Recall App | **本仓库** |
| [voucherledger](https://github.com/zhaomaota97/voucherledger) | 账账包（代账工作台） | 无直接依赖 |
| [focus-website](https://github.com/zhaomaota97/focus-website) | 官网 / 导航 / 下载页 | **被依赖**：APK 与 `recall-version.json` 落在它的 download 目录，下载页读取展示 |

> 完整架构图、四条主线（账号 / 部署 / 分发 / AI）见 [ECOSYSTEM.md](https://github.com/zhaomaota97/focus-infra/blob/main/docs/ECOSYSTEM.md)。

---

## 架构

### 一次「分享进来」的处理链

```mermaid
sequenceDiagram
    participant OS as 其他 App
    participant A as recall-app
    participant S as SecureStore
    participant R as recall-api

    OS->>A: 分享文本 / 链接（expo-share-intent）
    A->>A: useShareIntent 取 text ?? webUrl
    A->>S: 写入 lastProcessedText（防重复提示）
    A->>S: 队列 addPending(tempId, text)
    A->>A: setScreen('paste')，Toast「已开始处理」
    A->>R: POST /clips { text, idempotencyKey }
    R-->>A: { clip }
    A->>S: 队列移除 + clips 缓存置顶
    A->>OS: 1.2s 后 BackHandler.exitApp()
```

1.2 秒的等待是刻意的：既让 TLS 握手与发包完成，又让用户看到「已开始处理」的反馈。

### 会话与续期

```mermaid
stateDiagram-v2
    [*] --> 启动
    启动 --> 读缓存: initCache / initPending
    读缓存 --> 有token: loadSession()
    有token --> 主界面: resumePendingSaves()
    读缓存 --> 登录页: 无 token
    登录页 --> 主界面: 验证码 / 密码登录成功
    主界面 --> 续期: exp - 60s 内
    续期 --> 主界面: 成功
    续期 --> 登录页: 失败 / 401 且重放失败
    主界面 --> 登录页: 主动退出（logout 清 4 个键）
```

关键设计：**启动时不阻塞**。缓存恢复、会话加载、OTA 检查、剪贴板初始化各自 `try/catch`，任何一步失败都不影响进入主界面 —— 这正是「有内容但底部 tab 消失」这类中间态的解药。

---

## 屏幕结构

没有引入 React Navigation：`App.tsx` 用一个 `screen` 状态直接 `switch` 渲染，底部 tab 由 `BottomNav` 驱动。对 5 个屏幕的线性应用来说，这比导航库更省心。

| screen | 文件 | 职责 |
|---|---|---|
| `auth` | `src/screens/AuthScreen.tsx` | 登录页，验证码 / 账号密码双 tab，回填上次手机号，60 秒发送冷却 |
| `paste` | `src/screens/PasteScreen.tsx` | 默认落地页：剪贴板内容卡片（动画滑入）+ 手动输入 + 最近条目 |
| `list` | `src/screens/ListScreen.tsx` | 列表 + 搜索 + 下拉刷新 + 静默刷新 + 删除确认 + 失败重试 |
| `detail` | `src/screens/DetailScreen.tsx` | 详情，可打开 `ShareModal` 导出成图片分享 |
| `me` | `src/screens/MeScreen.tsx` | 当前账号与退出登录 |
| （弹层） | `src/screens/ShareModal.tsx` | `ViewShot` 截图 → MediaLibrary 保存 / 系统分享，支持下拉关闭 |

`SafeAreaView` **只在最外层处理一次**：各屏幕内部不再各自套一层，否则切换 tab 时新页面重新测量安全区，整屏会抖一下。

---

## 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 运行时 | Expo SDK 54 / RN 0.81 / React 19 | Hermes 引擎，新架构默认开启 |
| 语言 | TypeScript 5.8 | 严格模式，`types.ts` 里定义 `Clip` / `PendingClip` 等 |
| 状态 | zustand 5 | 三个 store，均带持久化副作用 |
| 存储 | `expo-secure-store` | 会话、队列、列表缓存、剪贴板记忆全在此 |
| 系统集成 | share-intent / quick-actions / clipboard / media-library / sharing | 入口即功能 |
| 网络 | 原生 `fetch` | 自写 `req()` 封装，含续期与 401 重放 |
| 更新 | `expo-updates` | 自建 OTA 服务，protocol 1 |
| 构建 | Gradle（prebuild 生成） | 只在 CI 里构建 APK，仓库不提交 `android/` |

---

## 目录结构

```
recall-app/
├── App.tsx                    # 启动编排、share/quick-action/clipboard/OTA 四类副作用、屏幕分发
├── index.ts                   # registerRootComponent
├── app.json                   # scheme / package / runtimeVersion / updates.url / 原生插件
├── eas.json                   # EAS 构建档位（本地流水线不用 EAS 云）
├── tsconfig.json
├── babel.config.js
├── src/
│   ├── api.ts                 # SecureStore 会话、续期、401 重放、业务接口
│   ├── store.ts               # zustand：pending / clips 缓存 / clipboard
│   ├── saveClip.ts            # saveClipCore + resumePendingSaves（离线补传）
│   ├── lastLogin.ts            # 记住上次手机号 / 账号
│   ├── types.ts               # Clip / ParsedClip / PendingClip / ScreenType
│   ├── styles.ts              # THEME 与共享样式
│   ├── components/
│   │   ├── BottomNav.tsx      # 记录 / 查阅 / 我
│   │   └── Toast.tsx          # 全局轻提示（可点击跳转）
│   └── screens/               # auth / paste / list / detail / me / share
├── scripts/
│   ├── bump-version.js        # versionName=1.0.<run>、versionCode=<run>、runtimeVersion 固定
│   └── publish_cdn.py         # APK 与 OTA 文件推 OSS，旧包只保留 3 个
├── assets/                    # 图标与 splash
├── .github/workflows/
│   └── release.yml            # prebuild → 签名 → APK → OTA → 上传 → 校验
├── Database.md / 需求文档.md / 开发清单.md / 产品文档.md
└── .gitignore
```

`android/`、`ios/` 由 `expo prebuild` 在 CI 现生成，不进版本库。

---

## 快速开始

前置：Node.js ≥ 22、Android Studio（含 SDK 与 JDK 17）、一台真机或模拟器。

```bash
npm install --legacy-peer-deps

# 开发模式（Metro）
npx expo start
# 按 a 打开 Android；或 npx expo run:android 走原生构建
```

注意：**分享接收、快捷方式、剪贴板这些能力依赖原生模块与 `app.json` 里的插件配置**。用 Expo Go 起不来，必须 `expo prebuild` + 原生构建。改这些配置之后需要重新出 APK，OTA 只能更新 JS 层。

后端地址写死在 `src/api.ts` 的 `BASE`（`https://recall-api.focus.beer`），本地联调时直接改这一行并重启 Metro。

---

## 登录与会话

### 两种登录方式

| 方式 | App 调用 | 后端行为 |
|---|---|---|
| 手机验证码 | `POST /auth/sms/send` → `POST /auth/sms/verify` | 走 Logto Experience API 发码/验码，新号自动注册 |
| 账号密码 | `POST /auth/password/login` | 走 Logto `verification/password` + `identification` + `submit` |

两者返回同一份结构：`{accessToken, refreshToken, expiresIn, username}`。App 端 `setSession()` 一次写齐四个 SecureStore 键。

### 续期策略

```ts
// 请求前：过期前 60 秒就续期
if (!force && _exp && Date.now() < _exp - 60_000) return true;

// 请求后：401 → 强制续期一次 → 重放同一个请求
if (res.status === 401 && auth) {
  const ok = await refreshIfNeeded(true);
  if (ok) res = await raw(path, opts, auth);
  else { await logout(); _unauthorizedHandler?.(); }
}
```

`_unauthorizedHandler` 由 `App.tsx` 注册：清 `user`、切回 `auth` 屏、Toast「登录已过期，请重新登录」。这样「401 但界面看着已登录」的状态在代码层面就不可能出现。

### 登录页的小细节

- 记住上次手机号 / 账号（`lastLogin.ts`），下次自动回填；
- 发送验证码后进入 60 秒倒计时，按钮禁用；
- 密码框有显示/隐藏切换；
- 手机号在客户端先做 `/^1\d{10}$/` 校验，避免无意义的请求；
- 错误信息直接用后端返回的中文（后端已把 Logto 英文错误翻译过一轮）。

---

## OTA 热更新

```mermaid
flowchart LR
    A["App 启动<br/>!__DEV__"] --> B["Updates.checkForUpdateAsync()"]
    B --> C{"isAvailable?"}
    C -->|否| D["正常使用"]
    C -->|是| E["fetchUpdateAsync()<br/>Toast「正在下载新版本…」"]
    E --> F["Updates.reloadAsync()"]
    F --> G["新 JS 包生效<br/>（原生部分不变）"]
    B -. manifest 请求 .-> U["updates.focus.beer/recall"]
    U --> O["OSS / CDN<br/>/ota/recall/*"]
```

配置（`app.json`）：

```json
{
  "runtimeVersion": "1",
  "updates": {
    "url": "https://updates.focus.beer/recall",
    "enabled": true,
    "checkAutomatically": "ON_LOAD",
    "fallbackToCacheTimeout": 0
  }
}
```

三个约束要理解清楚：

1. **`runtimeVersion` 是兼容边界**。它固定为 `"1"`，不随 `versionName` 变化，所以每次发版 JS 都能落到老安装包上；一旦原生能力（新增/升级原生模块、改 `app.json` 插件）不兼容，必须把 `runtimeVersion` 提到 `"2"` 并重新出 APK。
2. **`fallbackToCacheTimeout: 0`** 表示不阻塞启动等更新，直接用本地缓存，更新在后台完成。
3. **OTA 只换 JS**。改了 Android 权限、原生模块、scheme，OTA 无能为力，必须走新 APK。

---

## 发版流水线

推 `master` 自动执行（`**.md`、`docs/**`、`.github/**` 变更会跳过）：

```mermaid
flowchart TB
    P["push master"] --> V["bump-version.js<br/>versionName=1.0.N / versionCode=N"]
    V --> PRE["expo prebuild --clean<br/>生成 android/"]
    PRE --> SIGN["注入签名配置<br/>keystore ← Secret(base64)"]
    SIGN --> APK["gradlew assembleRelease<br/>arm64-v8a only"]
    APK --> CHK1{"APK > 5MB？<br/>含 APK Sig Block 42？"}
    CHK1 -->|否| FAIL["失败，流水线红"]
    CHK1 -->|是| EXP["expo export → ota-dist<br/>tar 成 ota.tgz"]
    EXP --> CHK2{"Hermes 魔术数<br/>c61fbc03？"}
    CHK2 -->|否| FAIL
    CHK2 -->|是| UP["scp 到下载目录<br/>.tmp → mv → 软链"]
    UP --> OSS["publish_cdn.py → OSS<br/>（未配 secrets 则跳过）"]
    UP --> OTA["scp ota.tgz 到 /srv/updates/recall"]
    OTA --> VER["curl manifest 校验 200"]
    UP --> VER
```

关键步骤与实际踩过的坑：

| 步骤 | 做法 | 为什么 |
|---|---|---|
| 版本号 | `versionName = <major>.<minor>.<GITHUB_RUN_NUMBER>`，`versionCode = run number` | 单调自增，不看本地；`runtimeVersion` 保持不变 |
| 签名 | `secrets.ANDROID_KEYSTORE_BASE64` → `android/app/release.keystore`，再用 Python 脚本把 `signingConfigs.release` 注入 `build.gradle` | Expo 模板默认只有 debug 签名；脚本会检查 `signingConfigs {` 是否存在，模板变了就立刻报错而不是静默出未签名包 |
| 只编 arm64 | `-PreactNativeArchitectures=arm64-v8a` | 原生编译时间砍半；目标设备几乎全是 arm64 |
| APK 校验 | 体积 > 5 MB + `grep "APK Sig Block 42"` + `unzip -l` | 缺 v2/v3 签名块的包装不上，报「解析软件包出现问题」 |
| OTA 校验 | 找 `*.hbc`、校验字节码魔术数 `c61fbc03`、体积 > 500 KB | 防止导出空包/非 Hermes 包推上去导致全量用户白屏 |
| 发布原子性 | 先写 `.recall-app-v<N>.apk.tmp`，再 `mv`，再 `ln -sfn recall-app.apk` | 半截文件被下载是最难查的线上问题 |
| 版本清单 | 同一次 SSH 里写 `recall-version.json`（versionName / versionCode / size / sha256 / builtAt / url） | 下载页不用扫描文件系统就能展示版本与校验值 |
| 清理 | ECS 保留最近 3 个 APK，OSS 侧由 `publish_cdn.py` 同样保留 3 个 | 磁盘与对象存储都不会无限增长 |
| 上传产物 | `actions/upload-artifact` 保留 14 天 | 出问题能直接下到当次 APK |

流水线不使用 EAS 云构建：`eas.json` 只保留本地开发用的档位，签名、打包、上传全在 GitHub Actions 的 Ubuntu runner 上完成。

---

## 环境与配置

这是客户端仓库，没有 `.env`；配置分三处：

| 位置 | 内容 | 说明 |
|---|---|---|
| `app.json` | `scheme`、`package`、`version`、`runtimeVersion`、`updates.url`、原生插件 | 改动会影响原生层，必须重新出包 |
| `src/api.ts` | `BASE` 后端地址 | 本地联调时改这一行 |
| GitHub Secrets | `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEY_ALIAS`、`ANDROID_STORE_PASSWORD`、`ANDROID_KEY_PASSWORD`、`DEPLOY_SSH_KEY`、`DEPLOY_HOST`、`DEPLOY_USER`、`CDN_BASE`、`OSS_*` | 仓库里不出现任何明文 |

依赖版本锁定在 `package-lock.json`，CI 用 `npm ci --legacy-peer-deps` 保证可复现。

---

## 排障 FAQ

<details>
<summary><b>分享进来的内容没入库</b></summary>

按顺序看：`useShareIntent` 是否拿到 `hasShareIntent`（原生插件配置是否生效）、用户是否已登录（`isLoggedIn()` 为假时只入队不发请求）、以及 `POST /clips` 是否 401（token 过期时会走续期，续期失败会退回登录页）。Toast 里通常会显示具体原因。
</details>

<details>
<summary><b>快捷方式「存一条」点完 App 一闪就退</b></summary>

这是设计行为：Android 上读完剪贴板、发出请求后 `setTimeout(..., 1200)` 调 `BackHandler.exitApp()`，让用户不用手动返回。如果希望看到结果，用底部的「记一条」入口。
</details>

<details>
<summary><b>启动后一直停在某个页面 / 底部 tab 消失</b></summary>

启动编排里每一步都包了 `try/catch`，理论上不会卡死。若真出现，优先怀疑`loadSession()` 抛错后 `setScreen('auth')` 没执行 —— 检查是否有未捕获的 Promise 异常。底部 tab 的显示条件是 `screen !== 'auth' && !== 'detail'`，与 `user` 是否为空**无关**，这是为了避免「登录态异常导致 tab 凭空消失」。
</details>

<details>
<summary><b>OTA 提示有新版本，但打开还是旧界面</b></summary>

三种可能：① 下载完成但 `reloadAsync` 前被杀，下次进入会再检查；② 新包的 `runtimeVersion` 与安装包不一致，manifest 会拒绝；③ 改的是原生代码 —— OTA 只更新 JS/资源，原生变更必须发新 APK。
</details>

<details>
<summary><b>流水线在「注入签名配置」失败</b></summary>

脚本里有显式断言：`build.gradle` 里找不到 `signingConfigs {` 就直接 `SystemExit`。这是升级 Expo SDK 后模板结构变动的最早报警点。手动检查 `expo prebuild` 生成的`android/app/build.gradle` 结构，再调整脚本里的替换锚点。
</details>

<details>
<summary><b>APK 能构建但安装时提示「解析软件包出现问题」</b></summary>

签名不完整。流水线已经用 `APK Sig Block 42` 做了卡口；本地复现时用`apksigner verify --print-certs app-release.apk` 确认 v2/v3 签名块存在。
</details>

### 已知边界

- 只做 Android：`app.json` 里 iOS 仅保留基础配置，没有 iOS 构建/签名链路；
- 没有导航库：屏幕切换靠 `screen` 状态，系统返回键行为需要逐个屏幕自行接管；
- 删除是硬删除，没有回收站；
- 搜索是服务端 `ILIKE` 子串匹配，没有本地全文索引；
- 队列持久化用 SecureStore 存 JSON，条目很多时序列化开销会显现（当前单用户量级无感）；
- `expo prebuild` 生成的 `android/` 不入库，意味着**每次发版都是干净构建**，本地调试原生改动需要自己保留。

---

## 许可与声明

- 代码以 MIT 许可发布，可自由参考与二次开发。
- 仓库内**不含**任何密钥、签名文件、服务器地址；keystore 与部署信息只存在于 GitHub Secrets。
- 示例手机号、账号、条目内容均为占位或脱敏数据。
- 本项目为个人自托管实践，非商业产品；分发给第三方前请自行评估应用商店与合规要求。

---

## 🔗 生态导航

<table>
  <tr>
    <td align="center" width="25%"><b>账号</b><br/><a href="https://github.com/zhaomaota97/focus-auth">focus-auth</a></td>
    <td align="center" width="25%"><b>数据</b><br/><a href="https://github.com/zhaomaota97/focus-db">focus-db</a></td>
    <td align="center" width="25%"><b>部署</b><br/><a href="https://github.com/zhaomaota97/focus-infra">focus-infra</a></td>
    <td align="center" width="25%"><b>OTA</b><br/><a href="https://github.com/zhaomaota97/focus-updates">focus-updates</a></td>
  </tr>
  <tr>
    <td align="center"><b>AI 网关</b><br/><a href="https://github.com/zhaomaota97/focus-llm">focus-llm</a></td>
    <td align="center"><b>阅读器 App</b><br/><a href="https://github.com/zhaomaota97/caixin-app">caixin-app</a></td>
    <td align="center"><b>阅读器 Web</b><br/><a href="https://github.com/zhaomaota97/caixin-web">caixin-web</a></td>
    <td align="center"><b>官网</b><br/><a href="https://github.com/zhaomaota97/focus-website">focus-website</a></td>
  </tr>
  <tr>
    <td align="center"><b>Recall API</b><br/><a href="https://github.com/zhaomaota97/recall-api">recall-api</a></td>
    <td align="center"><b>Recall Web</b><br/><a href="https://github.com/zhaomaota97/recall-web">recall-web</a></td>
    <td align="center"><b>Recall App</b><br/><a href="https://github.com/zhaomaota97/recall-app">recall-app</a></td>
    <td align="center"><b>账账包</b><br/><a href="https://github.com/zhaomaota97/voucherledger">voucherledger</a></td>
  </tr>
</table>

<p align="center"><sub>Focus Suite · 自托管 · 统一账号 · 统一部署</sub></p>
