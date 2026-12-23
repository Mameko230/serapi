# 第三方词典声明（Dictionaries）

> 当前 Setup 内置一份简体中文常用词库，并在全新安装时提供 Tomoshi 全量日中词典可选组件；其他 StarDict 词典仍由用户自行安装。
>
> 用户词典目录：`%USERPROFILE%\.serapi\dictionaries\<词典名>\<词典名>.ifo`。

## 内置：Japanese-Chinese-thesaurus 日中常用词库（ja-zh-thesaurus）

- 来源：[lxl66566/Japanese-Chinese-thesaurus](https://github.com/lxl66566/Japanese-Chinese-thesaurus) v1.1，`final.json`
- 作者：lxl66566 及上游开源词库贡献者
- 许可：The Unlicense（公有领域，全文见 `dictionaries/ja-zh-thesaurus/LICENSE`）
- 文件：`dictionaries/ja-zh-thesaurus/ja-zh-thesaurus.json`（内容未修改，仅按发布文件名改名）；SHA-256 `f0172ed0b5fa4c1131a4237cb460ceccee0a848ae27d55350bd281da83d2df99`
- 安装位置：`resources/dictionaries/ja-zh-thesaurus/`；随安装包分发，用于常用词的第一优先简体中文释义。
- 声明与用途：`dictionaries/ja-zh-thesaurus/NOTICE.md`。

## 安装器可选：Tomoshi 全量日中词典（tomoshi）

- 来源：[Tomoshi Japanese Dictionary — Open Data Layer (2026-09-02)](https://doi.org/10.5281/zenodo.22672054)，Zenodo DOI `10.5281/zenodo.22672054`；上游导出 `exported_at=2026-09-09T18:02:26+0900`
- 作者 / 派生层：JMdict / KANJIDIC2 © EDRDG；中文释义等派生层 © Y1Z（Tomoshi）
- 许可：CC BY-SA 4.0（`entries`、`forms`、`zh_defs` 表）；完整逐表声明见 `LICENSE.md` 与 `NOTICE.md`
- 文件：`tomoshi.ifo` / `tomoshi.idx` / `tomoshi.dict.dz`（StarDict 3.0；217,538 词条、495,646 词形索引），来源与修改声明见 `installer-assets/tomoshi/README.md`
- 安装位置：全新安装的可选页勾选后复制到 `%USERPROFILE%\.serapi\dictionaries\tomoshi\`；更新安装或本机已有该词典时不显示该页，不覆盖已有词典。
- 修改声明：仅使用上述三表转换为 StarDict；词性标签转写为简短语法标签；未包含 Tomoshi 的其他表、例句、辨析卡片。派生数据继续适用 CC BY-SA 4.0。
- 品牌：Tomoshi 名称与标识不属 CC BY-SA 许可，仅用于说明数据来源，不代表 Serapi 获得其背书。

## 用户自行安装的 Wiktionary 词典（不内置）

以下三本 StarDict 不再随安装包分发；仍可自行放到 `%USERPROFILE%\.serapi\dictionaries\<词典名>\`。

## ウィクショナリー 日本語-日本語（ja-ja）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`ja-ja.ifo` / `ja-ja.idx` / `ja-ja.dict.dz` / `ja-ja.syn` / `ja-ja.css` / `res/`

## 維基詞典 日語-漢語（ja-zh）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`ja-zh.ifo` / `ja-zh.idx` / `ja-zh.dict.dz` / `ja-zh.syn` / `ja-zh.css` / `res/`

## ウィクショナリー 中国語-日本語（zh-ja）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`zh-ja.ifo` / `zh-ja.idx` / `zh-ja.dict.dz` / `zh-ja.syn` / `zh-ja.css` / `res/`

## 未内置

- Jitendex（`.mdx/.mdd`）未随 Serapi 打包；当前词典读取器不支持 MDict。
