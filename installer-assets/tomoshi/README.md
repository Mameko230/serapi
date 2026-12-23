# Tomoshi 全量日中词典（安装器可选组件）

- 来源数据集：[Tomoshi Japanese Dictionary — Open Data Layer (2026-09-02)](https://doi.org/10.5281/zenodo.22672054)，Zenodo DOI `10.5281/zenodo.22672054`
- 上游原始文件：`tomoshi-dict-open.db.zst`（86 MB 压缩 / 650 MB SQLite），导出元数据 `exported_at=2026-09-09T18:02:26+0900`，`export_version=2`
- 许可：CC BY-SA 4.0（数据表 `entries`、`forms`、`zh_defs`）；完整逐表来源见同目录 `LICENSE.md` 与 `NOTICE.md`
- 署名：JMdict / KANJIDIC2 © Electronic Dictionary Research and Development Group (EDRDG)；中文释义等派生层 © Y1Z（Tomoshi）
- 上游品牌名 “Tomoshi” 仅用于说明数据来源，不表示 Serapi 获得 Tomoshi 背书；品牌标识不在 CC BY-SA 许可内。

## 本安装包中的转换（修改声明）

仅使用开放数据层中的 `entries`、`forms`、`zh_defs`（`locale=zh-CN`）三表，转换为 StarDict 3.0：

- 保留 217,538 个词条、495,646 个词形索引；
- 将每个词条的简体中文义项按顺序写入释义；词性标签转为简短的日文/中文语法标签（如 `一段・他动`）；
- **未包含**上游的其他表（`jpn_defs`、`kanji`、`kanji_strokes`、`kanji_gloss`、`cn_contrast`、`word_relations_analysis`、`verb_pairs*`、`vocab_jlpt`、`freq_rank`、`kanji_words`、`zh_variant_note` 等），也未包含例句、读音音频、词义辨析卡片。数据子集更小，便于安装器按需复制；
- 上游 `entries` 已移除例句；本转换没有再向任何外部服务发送数据，只使用上述 Zenodo 导出文件。

转换是派生的 CC BY-SA 4.0 数据，再分发时继续适用 CC BY-SA 4.0；完整署名与修改说明见 `NOTICE.md` 与 `LICENSE.md`。

## 文件（SHA-256）

- `tomoshi.ifo`：`cb64a789899dd7157510d87bb7cbfd4e0792b4b84bd8bf9861ba1e28a9606b6a`
- `tomoshi.idx`：`9118a2b46297a7f4fa40efc249d11e3951cda69299d7471c916971bdc426fe73`
- `tomoshi.dict.dz`：`6c8ec4d8988e6229ad5400c4c136ff68ad5c87d460f0720806e0b40d4ff0c7bf`

安装后可放在 `%USERPROFILE%\.serapi\dictionaries\tomoshi\`；也可由用户自行删除，不影响常用词库。


