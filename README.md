# recall-app

Recall（留着）安卓客户端：Expo SDK 54 / RN 0.81，**自带原生登录页**（不跳浏览器）。

- 安装包：<https://focus.beer/download/recall-app.apk>
- 后端：<https://recall-api.focus.beer>
- OTA：<https://updates.focus.beer/recall/manifest>
- 账号：Logto（手机号 + 短信验证码），与 focus.beer / 看财新 同一批账号

## 登录流程（保留自有 UI，用真实 Logto token）

```
App 自有登录页（手机号 + 验证码）
   │ POST /auth/sms/send        → recall-api 走 Logto Experience API 发码
   │ POST /auth/sms/verify      → 换 access/refresh token
   ▼
SecureStore 存 token → 之后所有请求带 Bearer，recall-api 用 JWKS 验签
```

后端为什么这么绕：App 里自建表单但要拿**真实 Logto 会话**（不能自签 JWT），
所以服务端照 Logto 自带登录页的顺序调一遍 Experience API：
`/oidc/auth`（拿交互会话 cookie）→ `PUT /api/experience` → `verification-code` → `verify` → `submit` → `/oidc/token`。
细节见 `recall-api/logto-flow.mjs`。

## 目录

| 文件 | 作用 |
|---|---|
| `App.tsx` | 启动恢复会话 → 乐观进入主界面 |
| `src/screens/AuthScreen.tsx` | 登录页（手机号 + 验证码 + 60s 重发倒计时） |
| `src/api.ts` | token 存取（SecureStore）+ 自动续期 + clips 接口 |
| `src/saveClip.ts` | 收录队列（离线补传） |
| `src/store.ts` | zustand 状态 |
| `src/screens/*` | 列表 / 详情 / 粘贴 / 分享 / 我的 |

## 发布（推 `master` 自动执行）

`.github/workflows/release.yml`：`expo prebuild` → 注入签名 → `assembleRelease`（arm64）
→ APK 传到 `/srv/stack/focus-website/download/recall-app.apk`
→ `expo export` → 传到 `/srv/updates/recall`（OTA）
→ 校验 `https://updates.focus.beer/recall/manifest`。

## 环境

- `app.json`：`scheme=recallapp`、`package=com.zning1003.recallapp`、
  `updates.url=https://updates.focus.beer/recall`、`runtimeVersion.policy=appVersion`
- 签名：复用 `/srv/keys/caixin-android/release.keystore`（同一开发者身份）
- 依赖：**已移除 `@supabase/supabase-js`**，数据全部走 recall-api

## 已知边界

- 未做 iOS（只有 Android 构建链路）
- 分享/剪贴板监听依赖原生模块（`expo-share-intent` 等），改原生配置必须发新 APK
- 首次登录的新手机号会走 Logto 的自动注册（用户名 = 手机号）
