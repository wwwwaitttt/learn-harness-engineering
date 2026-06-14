# 会话交接

## 当前已验证

- 已阅读并遵循 `AGENTS.md`、`docs/ARCHITECTURE.md`、`feature_list.json`。
- 已确认项目是 Electron + React + TypeScript，数据流为 Renderer -> Preload IPC -> Main -> Services。
- 已确认待做功能来自 `feature_list.json`：
  - `document-import`
  - `document-detail`
  - `basic-persistence`
- 这轮没有跑 `npm install`、`npm run check`、`npm run build` 或应用手测。
- 当前工作区有用户/外部已有未跟踪文件 `init.sh`，本轮没有修改它。

## 本轮改动

- `src/shared/types.ts`
  - 新增 `DocumentDetailData`，用于从主进程返回文档元数据和正文内容。
  - 新增 IPC channel `OPEN_IMPORT_DIALOG`。
- `src/services/persistence-service.ts`
  - 将 `writeJson`、`writeText` 改成先写临时文件再 `renameSync` 的原子写入模式。
  - 新增 `deleteFile(relativePath)`，用于删除正文和 chunk 文件。
- `src/services/document-service.ts`
  - 导入时限制 `.txt`、`.md`。
  - 使用 doc id 生成存储副本文件名，避免同名导入覆盖。
  - 新增 `getDocumentDetail(id)`，返回 `{ document, content }`。
  - 删除文档时尝试清理原始副本、正文、chunks 和 `index-meta.json` 里的条目。
- `src/services/indexing-service.ts`
  - 单篇索引现在也会写 `index-meta.json`，否则 Q&A 读不到单篇索引结果。
  - 索引成功后写回文档状态 `indexed` 和 `chunks` 数。
  - 正文缺失时写回文档状态 `error`。
- `src/main/ipc-handlers.ts`
  - 新增 Electron `dialog.showOpenDialog` 导入入口，允许多选 `.txt`、`.md`。
  - `GET_DOCUMENT` 现在返回 `DocumentDetailData | null`。
  - `START_INDEXING`、`GET_INDEXING_STATUS` 现在返回 renderer 期望的 `AppStatus`。
  - 新增 `GET_STATUS` handler。
- `src/preload/preload.ts`
  - 暴露 `documents.openImportDialog()`。
- `src/renderer/types.d.ts`
  - 同步 preload API 类型：`openImportDialog()`，`documents.get()` 返回 `DocumentDetailData | null`。
- `src/renderer/App.tsx`
  - 启动时通过 `useEffect` 调用 `refreshDocuments()`，加载持久化文档列表。
  - `refreshDocuments()` 会同步当前选中文档状态，并返回刷新后的列表。
  - `handleImport()` 已改为接收 `string[]`，支持多文件导入，并导入后选中最后一个导入文档。
  - 给 `DocumentDetail` 传了 `onIndexed={refreshDocuments}`。

## 仍损坏或未验证

- 代码处于中途状态，预计当前 `npm run check` 会失败。
- `ImportPanel` 仍是旧接口：
  - 当前 props 是 `onImport: (filePath: string) => void`。
  - `App.tsx` 已改为传入 `(filePaths: string[]) => Promise<void>`。
  - 下一步必须改 `ImportPanel` 使用 `window.knowledgeBase.documents.openImportDialog()`，并调用 `onImport(filePaths)`。
- `DocumentDetail` 仍是旧接口：
  - 当前 props 里没有 `onIndexed`。
  - 仍有 TODO，尚未调用 `window.knowledgeBase.documents.get(document.id)` 读取正文。
  - `content` state 目前不会被设置，详情页正文不会显示。
  - 点击 `Index Document` 后未刷新父层文档状态；需要调用 `onIndexed`。
- `document-service.deleteDocument()` 里仍保留 `deleteFromDocuments(doc.filename)`，现在导入副本已改为 id-based 文件名，这行只用于兼容旧数据；可以保留，也可以后续整理。
- `main.ts` 中 `QaService` 仍用 `new QaService(persistence)`，内部会新建一个 `IndexingService`；因为都读同一持久化目录，当前可用，但可考虑传入同一个 `indexingService` 实例保持一致。
- 没有更新 `feature_list.json` 的状态；只有在功能实现并验证后再改。
- 没有启动 Electron 应用进行真实文件导入、详情页、重启持久化验证。

## 下一步最佳动作

- 最高优先级：完成 renderer 层的两个半成品组件。
- 具体顺序：
  - 改 `src/renderer/components/ImportPanel.tsx`：
    - props 改为 `onImport: (filePaths: string[]) => void | Promise<void>`。
    - 增加本地 `isImporting` / `error` 状态。
    - 按钮点击时调用 `window.knowledgeBase.documents.openImportDialog()`。
    - 如果返回非空路径数组，调用 `onImport(filePaths)`。
    - 可以保留 `<input type="file">` 作为 fallback，但 renderer 里不要依赖 `file.path`，因为浏览器 `File` 类型不保证该字段。
  - 改 `src/renderer/components/DocumentDetail.tsx`：
    - props 增加 `onIndexed?: () => void | Promise<void>`。
    - 在 `useEffect` 中并行/顺序加载：
      - `window.knowledgeBase.documents.get(document.id)` 读取正文和最新元数据。
      - `window.knowledgeBase.indexing.chunks(document.id)` 读取 chunks。
    - 将 `content` 设置为 detail.content，显示空内容状态。
    - 点击 index 时 `await window.knowledgeBase.indexing.start(document.id)`，再重新加载 detail/chunks，并调用 `onIndexed?.()`。
  - 检查 `App.tsx` 中 `handleImport` 类型和 `ImportPanel` props 是否一致。
  - 跑 `npm run check`，按 TypeScript 报错修。
  - 可选：跑 `npm run build`。
- 什么结果才算 passing：
  - `npm run check` 通过。
  - 应用启动后会自动显示上次导入的文档列表。
  - 点击导入能打开系统文件选择器，多选 `.txt`/`.md` 后列表刷新并选中导入文档。
  - 详情页显示文件名、导入时间、大小、状态、删除按钮、正文内容。
  - 删除后列表移除文档，正文/chunk/index metadata 清理。
  - 重启应用后导入文档仍存在。
- 这一步不要动：
  - 不要删除或改动未跟踪的 `init.sh`，除非用户明确要求。
  - 不要改架构边界：renderer 不应导入 `fs`、`path`、`electron`。
  - 不要更新 `feature_list.json` 为 `pass`，直到实际验证完成。

## 命令

- 启动命令：
  - `npm install`
  - `npm run dev`
- 验证命令：
  - `npm run check`
  - `npm run build`
- 定向调试命令：
  - `git diff -- src`
  - `npm run check -- --pretty false`
