# 病案首页主要诊断偏离度实时预警系统

基于历史病案首页建立病组住院日/费用分布模型，新录入时实时计算偏离度，在提交前预警「该诊断可能不是主要诊断」。

## 功能特性

- **多格式数据加载**：支持 CSV、Excel、JSON 格式的病案数据
- **病组统计建模**：使用 Welford 算法计算病组住院日/费用分布
- **偏离度检测**：基于 Z-score 的偏离度实时计算
- **风险等级预警**：绿/黄/红三级风险提示
- **HTML 可视化报告**：ECharts 散点图 + 高风险记录表格
- **CLI 交互工具**：完整命令行工具，支持构建模型、检测、报告生成

## 技术栈

- Node.js / TypeScript
- better-sqlite3（数据持久化）
- xlsx（Excel 解析）
- commander（CLI）
- ECharts（可视化）

## 快速开始

```bash
# 安装依赖
npm install

# 生成示例数据
npm run generate-sample

# 构建病组统计模型
npm run build -- -i data/sample_history.csv -o stats.db

# 检测偏离度
npm run detect -- -i data/test_records.csv -d stats.db -o output.csv

# 生成 HTML 报告
npm run report -- -i data/test_records.csv -d stats.db -o report.html

# 查看病组统计
npm run stats -- -d stats.db
```

## 项目结构

```
diagnosis-deviation-detector/
├── src/
│   ├── cli/           # 命令行入口
│   ├── config/        # 配置管理
│   ├── database/      # SQLite 持久化
│   ├── engine/        # 偏离度检测引擎
│   ├── loaders/       # 多格式数据加载器
│   ├── models/        # 数据模型
│   ├── reports/       # 报告生成器
│   ├── stats/         # 统计计算器
│   ├── utils/         # 工具函数
│   └── validators/    # 数据验证器
├── scripts/           # 脚本
├── tests/             # 单元测试
└── data/              # 示例数据
```

## 使用场景

- **病案室**：主要诊断选择辅助判断
- **质控办**：病组费用/住院日异常监控
- **医保办**：DRG/DIP 结算前风险预警

## 详细使用说明

### 命令行接口

```bash
# 查看帮助
node dist/cli/index.js --help

# 查看子命令帮助
node dist/cli/index.js build-model --help
node dist/cli/index.js detect --help
node dist/cli/index.js report --help
node dist/cli/index.js stats --help
node dist/cli/index.js batch --help
node dist/cli/index.js import --help
node dist/cli/index.js interactive --help
```

### build-model - 构建病组统计模型

```bash
node dist/cli/index.js build-model -i <历史数据文件> -o <输出数据库路径> [-v]
```

**参数说明：**
- `-i, --input <path>`：历史病案数据文件路径（支持 .csv/.xlsx/.xls/.json）
- `-o, --output <path>`：输出 SQLite 数据库路径
- `-v, --verbose`：显示详细执行信息

**示例：**
```bash
# 从历史数据构建模型
node dist/cli/index.js build-model -i data/sample_history.csv -o stats.db -v
```

### detect - 检测偏离度

```bash
node dist/cli/index.js detect -i <待检测文件> -d <数据库> [-o <输出文件>] [--json] [--csv] [--no-color] [--caution-threshold <值>] [--alert-threshold <值>] [-v]
```

**参数说明：**
- `-i, --input <path>`：待检测的病案数据文件路径
- `-d, --database <path>`：病组统计模型数据库路径
- `-o, --output <path>`：JSON 报告输出路径（可选）
- `--json`：导出 JSON 格式结果
- `--csv`：导出 CSV 格式结果
- `--no-color`：禁用控制台颜色输出
- `--caution-threshold <value>`：注意级别 Z-score 阈值（默认 1.0）
- `--alert-threshold <value>`：警告级别 Z-score 阈值（默认 2.0）
- `-v, --verbose`：显示详细执行信息

**示例：**
```bash
# 基本检测
node dist/cli/index.js detect -i data/test_records.csv -d stats.db

# 自定义阈值并导出 JSON
node dist/cli/index.js detect -i data/test_records.csv -d stats.db -o result.json --json --caution-threshold 1.5 --alert-threshold 3.0

# 降低敏感度（减少警告数量）
node dist/cli/index.js detect -i data/test_records.csv -d stats.db --caution-threshold 2.0 --alert-threshold 4.0
```

### report - 生成 HTML 可视化报告

```bash
node dist/cli/index.js report -i <待检测文件> -d <数据库> [-o <输出文件>] [--title <标题>] [-v]
```

**参数说明：**
- `-i, --input <path>`：待检测的病案数据文件路径
- `-d, --database <path>`：病组统计模型数据库路径
- `-o, --output <path>`：输出 HTML 报告路径（默认 data/report.html）
- `--title <title>`：报告标题（默认"病案首页主要诊断偏离度检测报告"）
- `-v, --verbose`：显示详细执行信息

**示例：**
```bash
# 生成 HTML 报告
node dist/cli/index.js report -i data/test_records.csv -d stats.db -o data/my_report.html

# 自定义报告标题
node dist/cli/index.js report -i data/test_records.csv -d stats.db -o data/my_report.html --title "2024年1月病案偏离度检测报告"
```

### stats - 查看病组统计信息

```bash
node dist/cli/index.js stats -d <数据库> [-g <病组编码>] [--sort-by <字段>] [--desc] [--min-samples <数量>]
```

**参数说明：**
- `-d, --database <path>`：病组统计模型数据库路径
- `-g, --group <code>`：指定病组编码（可选）
- `--sort-by <field>`：排序字段（code/samples/avg-days/avg-cost），默认按 code
- `--desc`：降序排列
- `--min-samples <count>`：过滤最小样本量

**示例：**
```bash
# 查看所有病组统计
node dist/cli/index.js stats -d stats.db

# 按样本量降序排列
node dist/cli/index.js stats -d stats.db --sort-by samples --desc

# 只显示样本量 >= 10 的病组
node dist/cli/index.js stats -d stats.db --min-samples 10
```

### batch - 批量处理

```bash
node dist/cli/index.js batch -i <输入目录> -d <数据库> [-o <汇总报告路径>] [--no-color] [-v]
```

**参数说明：**
- `-i, --input <path>`：输入目录路径
- `-d, --database <path>`：病组统计模型数据库路径
- `-o, --output <path>`：汇总报告输出路径（可选）
- `--no-color`：禁用控制台颜色输出
- `-v, --verbose`：显示详细执行信息

**示例：**
```bash
# 批量处理目录中的所有数据文件
node dist/cli/index.js batch -i data/batch_input/ -d stats.db -o data/batch_summary.json
```

### import - 增量导入数据

```bash
node dist/cli/index.js import -i <输入文件> -d <数据库> [-v]
```

**参数说明：**
- `-i, --input <path>`：待导入的病案数据文件路径
- `-d, --database <path>`：目标数据库路径
- `-v, --verbose`：显示详细执行信息

**示例：**
```bash
# 增量导入新数据
node dist/cli/index.js import -i data/new_records.csv -d stats.db -v
```

### interactive - 交互式检测

```bash
node dist/cli/index.js interactive [--db <数据库>] [--no-color]
```

**参数说明：**
- `--db <path>`：病组统计模型数据库路径（默认 test_model.db）
- `--no-color`：禁用控制台颜色输出

**示例：**
```bash
# 进入交互模式
node dist/cli/index.js interactive --db stats.db
```

### 配置文件说明

系统支持通过 `.env` 文件或环境变量进行配置。

**.env.example 配置项：**

```bash
# 偏离度阈值配置
CAUTION_THRESHOLD=1.0    # 注意级别 Z-score 阈值
ALERT_THRESHOLD=2.0     # 警告级别 Z-score 阈值

# 数据库配置
DB_PATH=stats.db        # SQLite 数据库路径

# 日志配置
LOG_LEVEL=info          # 日志级别（debug/info/warn/error）
LOG_DIR=logs           # 日志目录

# 数据验证配置
MIN_SAMPLES=5           # 病组最小样本量
```

### 数据格式说明

**CSV 格式：**
```csv
patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-05,GC15,肺炎,5000,内科
```

**Excel 格式：**
- 支持 .xlsx、.xls、.xlsm 格式
- 第一行为列名（支持中英文列名别名）
- 列名别名映射：
  - 患者编号/病人编号 → patientId
  - 入院日期 → admissionDate
  - 出院日期 → dischargeDate
  - 病组编码/DRG编码/DRG病组 → drgCode
  - 主要诊断/主诊断 → mainDiagnosis
  - 总费用/住院总费用 → totalCost
  - 科室/住院科室 → department

**JSON 格式：**
- 支持 JSON 数组格式：`[{"patientId": "...", ...}, ...]`
- 支持 JSON Lines 格式（每行一个 JSON 对象）

### 风险等级说明

系统使用 Z-score（标准分数）判定偏离度：

| Z-score 绝对值 | 风险等级 | 颜色 | 说明 |
|--------------|---------|------|------|
| |Z| ≤ 1.0 | 正常/绿色 | 无明显偏离 |
| 1.0 < |Z| ≤ 2.0 | 注意/黄色 | 住院日或费用偏长/偏高 |
| |Z| > 2.0 | 警告/红色 | 住院日或费用明显异常 |

**预警消息示例：**
- `住院日过长（14天，超出均值7.1天约3.9个标准差）`
- `费用偏低（2500.00元，低于均值9237.38元约2.8个标准差）`
- `住院日过短（3天，低于均值9.7天约2.2个标准差）；费用偏高（28000.00元，超出均值15356.02元约3.3个标准差）`

### 性能说明

- **小文件处理**（≤5000行）：直接全量读取，内存友好
- **大文件处理**（>5000行）：自动使用流式处理，避免内存峰值
- **统计计算**：使用 Welford 在线算法，支持流式数据输入
- **检测性能**：约 1000-5000 条/秒（取决于硬件配置）

### 常见问题

**Q: 提示"不支持的文件格式"**
A: 确保文件扩展名为 .csv、.xlsx、.xls、.xlsm、.json、.jsonl 或 .ndjson

**Q: 提示"病组统计数据为空"**
A: 请先使用 `build-model` 命令从历史数据构建病组统计模型

**Q: 偏离度结果全为正常**
A: 可能原因：(1) 测试数据与历史数据病组分布一致；(2) 阈值设置过低；(3) 历史数据样本量不足

**Q: 如何调整检测敏感度？**
A: 使用 `--caution-threshold` 和 `--alert-threshold` 参数调整阈值。例如：`--caution-threshold 0.5 --alert-threshold 1.5` 提高敏感度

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
