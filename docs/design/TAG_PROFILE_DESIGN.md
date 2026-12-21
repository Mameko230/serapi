# Tag Profile 地基

日期：2026-11-29  
状态：地基已落地，编辑器 UI/QA 接线待做。

## 分层

```text
内置默认 Tag Profile（只读、版本化）
        ↓ 项目覆盖/追加
项目 Tag Profile（只存 diff，不复制整份默认）
```

项目 profile 的规则优先于内置规则，因此：

- 项目可以覆盖某个内置规则；
- 项目可以禁用内置规则；
- 项目可以追加自己的 sprite/item/variable 规则；
- 默认规则升级后，未被覆盖的项目自动获得新默认，不会留下旧快照。

## 数据

```js
{
  version: 1,
  projectKey: "https://server|project-guid",
  rules: [{
    id: "builtin:variable:rxt" | "project:custom",
    category: "newline|color|sprite|item|variable|placeholder|style|hidden",
    pattern: "mq:rxt",
    close: "",
    label: "占位变量",
    icon: "",
    color: "",
    priority: 0,
    enabled: true,
    countForLimit: false,
    qaExempt: true,
    limits: { maxChars: null, maxLines: null }
  }],
  deleted: ["builtin:..."],
  updatedAt: 0
}
```

约束：

- 内置规则只读；
- 项目覆盖按 `id` 替换内置规则，不重复出现；
- `deleted` 禁用内置；
- 项目自定义规则先于内置规则匹配；
- 同层按 `priority` 降序，再按顺序；
- 未命中任何规则的 Tag 归为 `unknown`，默认不计字数、不参与 QA。

## 项目 key

从 Engine 当前 URL 解析：

```text
/memoqweb/editor/projects/<project>/docs/<doc>
→ <origin>|<project>
```

这样不同服务器上的同名 GUID 不会串配置；换文档但同项目会继承项目规则。

## 已接线

- 2026-11-29：workspace 启动/Engine bridge-ready 时按项目 key 加载 profile；
- `tagRuleFor()` 先按项目语义规则分类，再回退旧 `serapi:tagRules`；
- 未命中的 Tag 不隐藏，继续显示 `tagValueOf(token)` 的实际值供译员确认；
- 命中 placeholder/color/sprite/item 的 Tag 也保留实际值；
- sprite/item 已有独立胶囊样式，图标资源接线待做。

## 后续接线

1. 设置浮层加入“Tag 方案”：默认规则只读、项目覆盖/新建/禁用、恢复默认；
2. `tagRuleFor()` 改为先用 `SerapiTagProfile.classifyToken()`，旧 `serapi:tagRules` 做一次性迁移；
3. Enter → newline：视觉换行写回源段同类型换行 tag；
4. QA 字数/行数：从项目 profile 取占位 Tag 的 `limits/countForLimit/qaExempt`，接 `bridge/lint.js` 的 lineLimit/rowLimit/maxLines；
5. sprite/item 图标渲染；
6. 迁移/导出项目 profile。
