# Database

## 技术栈
- **数据库**：Supabase (PostgreSQL)
- **扩展**：`vector`（语义搜索）、`pg_trgm`（关键词模糊搜索）

---

## 表结构

### `clips`
用户存储的知识片段。

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | `uuid` | 主键，自动生成 |
| `user_id` | `uuid` | 关联 `auth.users(id)`，用户删除时级联删除 |
| `raw_text` | `text` | 用户粘贴的原始文本 |
| `parsed` | `jsonb` | AI 解析结果（标题、摘要、关键词等） |
| `embedding` | `vector(1536)` | 语义向量，用于相似度搜索 |
| `created_at` | `timestamptz` | 创建时间，默认当前时间 |

---

## 索引

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `clips_keywords_trgm` | `parsed->>'keywords'` | GIN + pg_trgm | 关键词模糊搜索 |
| `clips_embedding_idx` | `embedding` | IVFFlat + cosine | 语义相似度搜索 |

---

## 安全策略（RLS）

`clips` 表已开启 Row Level Security。

**策略：用户只能操作自己的数据**
- 作用范围：`FOR ALL`（SELECT / INSERT / UPDATE / DELETE）
- 规则：`auth.uid() = user_id`

---

## 认证

- 使用 Supabase 内置 Auth
- 开启 **Email + Password** 登录
- 开启 **Confirm email**（注册后需邮箱验证）
