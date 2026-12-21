# memoQ 任务列表 API 探索

只记录接口形状，不保存真实项目、文档、账号或正文。

## 页面路由

```text
我的任务 → 在线任务
/memoqweb/webpm/webtrans/online-tasks
```

注意：`/memoqweb/webpm/projects/active` 是项目管理，不是翻译任务列表。

## 已确认接口

### 在线任务列表

```http
POST /memoqweb/webpm/api/webtrans/online-tasks/ongoing
Content-Type: application/json
x-csrf-token: <页面 token>
x-requested-with: XMLHttpRequest
body: null
```

响应顶层：

```json
{
  "ongoingTaskInfos": [],
  "firstAcceptTasks": []
}
```

`ongoingTaskInfos` 条目字段：

```text
taskType
projectGuid
documentGuid
workflowStatus
workflowStatusDeadline
projectName
documentName
documentRelativePath
sourceLangCode
targetLangCode
userRole
userProgressInfo
size
taskStatuses
canDeliver
hasDiscussionTopics
hasAnalysisReports
```

`userProgressInfo` 内：

```text
characters
words
segments
isTranslator
isReviewer1
isReviewer2
```

注意：`translatorConfirmed` / `reviewer1Confirmed` / `reviewer2Confirmed`
已经是 **百分比 0..100**，不是词数/字数。不要再除以 `all`。

### 任务计数

```http
GET /memoqweb/webpm/api/webtrans/task-counts
```

字段：

```text
onlineTasksCount
viewsCount
packageTasksCount
```

### 账号

```http
GET /memoqweb/webpm/api/account/me
```

## 打开文档

从任务条目可直接构造现有工作区文档 URL：

```text
/memoqweb/editor/projects/<projectGuid>/docs/<documentGuid>
```

不需要经过项目 active 管理页。

## 实施建议

### Phase 1（当前）

顶部“切换文档”替换当前 Engine tab，打开：

```text
/memoqweb/webpm/webtrans/online-tasks
```

用户选在线任务后，现有 `engine-document-opened` 自动回工作区。

### Phase 2（已落 dev）

Engine bridge 新增只读 `onlineTasksReq`：

1. 从 Engine 页面读取 CSRF token；
2. 用同源 `fetch` 调 `POST /webpm/api/webtrans/online-tasks/ongoing`，body `null`；
3. bridge 内直接裁剪为任务摘要：`projectGuid`、`documentGuid`、`projectName`、`documentName`、语言、进度、角色；
4. workspace 用 `#taskPickerOverlay` 按 `projectGuid` 折叠分组展示，并显示 TR/R1/R2 的 confirmed words 进度；选中后由 `projectGuid/documentGuid` 构造文档 URL，调用 `loadEngine(documentUrl, {show:false})`；
5. 不把 CSRF token、Cookie 或原始任务响应带进 workspace 日志。

任务数据只在当前弹窗内存中存在；关闭即清空，不写日志、不上传。唯一持久化的是“上次展开项目”的不可逆哈希，不含项目名、文档名、GUID 或任务计数。
