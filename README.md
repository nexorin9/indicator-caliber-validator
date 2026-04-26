# 医疗质量安全指标口径自检与歧义预警系统

在医务科向卫健委提交数据前，自动比对 HIS 口径、质控系统口径与卫健委口径定义的匹配度，识别"数字填对了但口径填错"的歧义点，输出歧义清单和修改建议。

## 核心功能

- **口径规则库管理**：支持 YAML/JSON 格式的指标口径定义，涵盖手术并发症、院感发生率、再入院率等常见指标
- **多数据源支持**：支持 CSV、JSON、Excel 格式的 HIS 数据和质控系统数据
- **智能字段映射**：自动匹配 HIS 数据字段与口径规则中的指标名称
- **歧义检测引擎**：检测数值偏离、歧义类型（高报/低报/口径倒置）和严重度评分
- **可视化报告**：生成 HTML 报告（可排序/筛选）和 CSV 导出文件

## 技术栈

- Node.js / TypeScript
- 无外部依赖的 HTML 报告（纯 HTML + CSS + 内联 JS）
- 支持 CSV、JSON 数据格式

## 快速开始

```bash
# 安装依赖
npm install

# 编译 TypeScript
npm run build

# 运行 CLI
npm run cli -- --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/
```

## 项目结构

```
indicator-caliber-validator/
├── data/              # 示例数据
├── rules/             # 口径规则库
├── src/               # 源代码
├── templates/         # HTML 报告模板
├── .gitignore
└── README.md
```

## 使用示例

```bash
# 完整检测流程
node dist/cli.js --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/

# 输出 JSON 格式结果
node dist/cli.js --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/ --json

# 使用配置文件
node dist/cli.js --config config.default.json

# 交互式模式
npm run interactive

# 查看帮助
node dist/cli.js --help
```

## 配置说明

CLI 支持通过配置文件批量设置参数：

```json
{
  "rules_path": "rules/examples",
  "his_data": "data/his-sample-data.csv",
  "qc_data": "data/qc-sample-data.csv",
  "output_dir": "output",
  "format": ["html", "csv"]
}
```

使用配置文件：
```bash
node dist/cli.js --config config.default.json
```

命令行参数会覆盖配置文件中的设置。

## Shell 补全支持

CLI 支持 bash/zsh 命令行补全，提升使用体验：

```bash
# bash 补全（临时生效，当前会话有效）
source <(node dist/cli.js --completion-bash)

# zsh 补全（临时生效，当前会话有效）
source <(node dist/cli.js --completion-zsh)

# 永久生效（添加到 ~/.bashrc 或 ~/.zshrc）
# bash
node dist/cli.js --completion-bash >> ~/.bashrc

# zsh
node dist/cli.js --completion-zsh >> ~/.zshrc
```

## 歧义严重度说明

| 严重度 | 偏离范围 | 说明 |
|--------|----------|------|
| 严重 | >30% | 数据口径存在重大差异，需要重点关注 |
| 警告 | 10-30% | 存在一定口径差异，建议核对 |
| 提示 | <10% | 轻微差异，可作为参考 |

## 常见问题

**Q: 提示 "No indicator mapping for: XXX" 怎么办？**
A: 这表示规则库中的指标在数据文件中没有找到对应字段。请检查数据文件的列名是否与规则匹配，或查看日志中的字段映射结果。

**Q: 如何添加自定义指标规则？**
A: 在 `rules/examples/` 目录下创建新的 JSON 文件，参考现有规则的格式定义新指标。

**Q: 支持哪些数据格式？**
A: 目前支持 CSV 和 JSON 格式。JSON 文件需要是数组结构或包含 `records`/`data` 属性的对象。

## 报告说明

生成的可视化报告包含：
- **摘要卡片**：总歧义数、严重度分布、风险评分
- **歧义类型分布图**：Canvas 绘制的柱状图
- **歧义清单表格**：可按科室、指标、严重度筛选，支持排序
- **导出功能**：可将筛选结果导出为 CSV 文件

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |