# recall-app

Recall（留着）安卓客户端：Expo SDK 54 / RN 0.81，**原生登录页**（不跳浏览器、不嵌 WebView）。

- 下载页：<https://focus.beer/app/recall/>（显示版本号 + 发布时间）
- 稳定别名：<https://focus.beer/download/recall-app.apk>
- 后端：<https://recall-api.focus.beer>
- OTA：<https://updates.focus.beer/recall/manifest>（bundle 走 `cdn.focus.beer/ota/recall/…`）
- 账号：Logto（与 focus.beer / 看财新 同一批账号）

## 登录

两个 tab，和 Web 端 Logto 一致：

| 方式 | 走哪 |
|---|---|
| 手机验证码 | `POST /auth/sms/send` → `POST /auth/sms/verify` |
| 账号密码 | `POST /auth/password/login` |

两个接口都在 `recall-api` 里，由它调 Logto Experience API（`logto-flow.mjs`）：

```
/oidc/auth（prompt=consent，必须）→ PUT /api/experience
  → verification/password 或 verification-code
  → identification（提交 verificationId）
  → submit → redirectTo
  → 跟随重定向（可能经过 /consent → /api/interaction/consent 自动通过）
  → code → /oidc/token
```

要点：

- 必须带 `prompt=consent`，否则 Logto 不给 `offline_access` → 没有 refresh token → 一小时掉登录
- 手机号规整成 **`86` + 11 位**（Logto `primary_phone` 的格式）
- access token 是不透明 token，API 侧 JWT 走 JWKS、不透明 token 走 `/oidc/me`（缓存 5 分钟）
- 登录页记住上次的**手机号 / 账号**（SecureStore），密码框有「显示 / 隐藏」

## 会话与过期处理

- token 存 SecureStore；refresh token 30 天，自动续期
- 401 且续期失败 → `api.onUnauthorized()` → App 清会话、回登录页、提示「登录已过期，请重新登录」
- `lastLogin.ts` 只负责记住输入过的手机号/账号，和 token 分开存

## 目录

| 文件 | 作用 |
|---|---|
| `App.tsx` | 启动恢复会话 + 底部 tab + 全局 toast/过期处理 |
| `src/screens/AuthScreen.tsx` | 登录页（验证码 / 账号密码 双 tab） |
| `src/api.ts` | token 存取（SecureStore）+ 自动续期 + clips 接口 + `onUnauthorized` |
| `src/lastLogin.ts` | 记住上次手机号 / 账号 |
| `src/saveClip.ts` | 收录队列（离线补传） |
| `src/store.ts` | zustand 状态 |
| `src/components/BottomNav.tsx` | 底部 tab（记录 / 查阅 / 我） |
| `src/screens/*` | 列表 / 详情 / 粘贴 / 分享 / 我的 |

**安全区只在 `App.tsx` 顶层 `SafeAreaView` 处理一次**，各屏幕内部不要再套 `SafeAreaView`——
否则切 tab 时新页面重新测量安全区，会整屏抖一下。

## 发布（推 `master` 自动执行）

`.github/workflows/release.yml`：

1. `npm ci` → `scripts/bump-version.js`（`versionName = 1.0.<构建号>`，`versionCode = 构建号`，`runtimeVersion = "1"`）
2. `expo prebuild` → 注入签名（复用 `/srv/keys/caixin-android/release.keystore`）→ `assembleRelease`（arm64）
3. 校验大小/ZIP/`apksigner verify`
4. APK 以 **`recall-app-v<N>.apk`** 发布（先 `.tmp` 再 `mv`），`recall-app.apk` 为符号链接，
   同时写 `recall-version.json`
5. `expo export` → 校验 Hermes 魔数 → 上传 OTA 到 `/srv/updates/recall`

## 环境

- `app.json`：`scheme=recallapp`、`package=com.zning1003.recallapp`、
  `updates.url=https://updates.focus.beer/recall`、`runtimeVersion="1"`
- 依赖：无 Supabase；数据全部走 recall-api

## 已知边界

- 未做 iOS（只有 Android 构建链路）
- 分享/剪贴板监听依赖原生模块（`expo-share-intent` 等），改原生配置必须发新 APK
- 搜索目前是 `ILIKE` 子串匹配（需求池 R-44：加 pg_trgm）
- 删除是硬删除，没有回收站（需求池待办）
