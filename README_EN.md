# Diagnosis Deviation Detector — Real-Time Early Warning System for Front-Page Diagnosis Deviation

Builds length-of-stay and cost distribution models for diagnosis groups based on historical medical records, calculates deviation in real time as new records are entered, and warns "this diagnosis may not be the main diagnosis" before submission.

## Features

- **Multi-format data loading**: Supports CSV, Excel, and JSON medical record data
- **Diagnosis group statistical modeling**: Welford algorithm for computing LOS/cost distributions
- **Deviation detection**: Z-score based real-time deviation calculation
- **Risk level alerts**: Green/Yellow/Red three-tier risk indicators
- **HTML visualization reports**: ECharts scatter plots + high-risk record tables
- **CLI interactive tool**: Full-featured command-line tool supporting model building, detection, and report generation

## Tech Stack

- Node.js / TypeScript
- better-sqlite3 (data persistence)
- xlsx (Excel parsing)
- commander (CLI)
- ECharts (visualization)

## Quick Start

```bash
# Install dependencies
npm install

# Generate sample data
npm run generate-sample

# Build diagnosis group statistical model
npm run build -- -i data/sample_history.csv -o stats.db

# Detect deviations
npm run detect -- -i data/test_records.csv -d stats.db -o output.csv

# Generate HTML report
npm run report -- -i data/test_records.csv -d stats.db -o report.html

# View diagnosis group statistics
npm run stats -- -d stats.db
```

## Project Structure

```
diagnosis-deviation-detector/
├── src/
│   ├── cli/           # Command-line entry point
│   ├── config/        # Configuration management
│   ├── database/      # SQLite persistence
│   ├── engine/        # Deviation detection engine
│   ├── loaders/       # Multi-format data loaders
│   ├── models/        # Data models
│   ├── reports/       # Report generators
│   ├── stats/         # Statistical calculators
│   ├── utils/         # Utility functions
│   └── validators/    # Data validators
├── scripts/           # Scripts
├── tests/             # Unit tests
└── data/              # Sample data
```

## Use Cases

- **Medical Records Office**: Assisted judgment for main diagnosis selection
- **Quality Control Office**: Abnormal monitoring of DRG length-of-stay and costs
- **Medical Insurance Office**: Pre-settlement risk early warning for DRG/DIP

## Detailed Usage Guide

### Command-Line Interface

```bash
# View help
node dist/cli/index.js --help

# View subcommand help
node dist/cli/index.js build-model --help
node dist/cli/index.js detect --help
node dist/cli/index.js report --help
node dist/cli/index.js stats --help
node dist/cli/index.js batch --help
node dist/cli/index.js import --help
node dist/cli/index.js interactive --help
```

### build-model — Build Diagnosis Group Statistical Model

```bash
node dist/cli/index.js build-model -i <historical data file> -o <output database path> [-v]
```

**Parameters:**
- `-i, --input <path>`: Historical medical record data file path (supports .csv/.xlsx/.xls/.json)
- `-o, --output <path>`: Output SQLite database path
- `-v, --verbose`: Show detailed execution information

**Example:**
```bash
# Build model from historical data
node dist/cli/index.js build-model -i data/sample_history.csv -o stats.db -v
```

### detect — Detect Deviations

```bash
node dist/cli/index.js detect -i <file to detect> -d <database> [-o <output file>] [--json] [--csv] [--no-color] [--caution-threshold <value>] [--alert-threshold <value>] [-v]
```

**Parameters:**
- `-i, --input <path>`: Path to the medical record data file to detect
- `-d, --database <path>`: Diagnosis group statistical model database path
- `-o, --output <path>`: JSON report output path (optional)
- `--json`: Export results in JSON format
- `--csv`: Export results in CSV format
- `--no-color`: Disable console color output
- `--caution-threshold <value>`: Caution-level Z-score threshold (default 1.0)
- `--alert-threshold <value>`: Alert-level Z-score threshold (default 2.0)
- `-v, --verbose`: Show detailed execution information

**Example:**
```bash
# Basic detection
node dist/cli/index.js detect -i data/test_records.csv -d stats.db

# Custom thresholds and JSON export
node dist/cli/index.js detect -i data/test_records.csv -d stats.db -o result.json --json --caution-threshold 1.5 --alert-threshold 3.0

# Lower sensitivity (fewer alerts)
node dist/cli/index.js detect -i data/test_records.csv -d stats.db --caution-threshold 2.0 --alert-threshold 4.0
```

### report — Generate HTML Visualization Report

```bash
node dist/cli/index.js report -i <file to detect> -d <database> [-o <output file>] [--title <title>] [-v]
```

**Parameters:**
- `-i, --input <path>`: Path to the medical record data file to detect
- `-d, --database <path>`: Diagnosis group statistical model database path
- `-o, --output <path>`: Output HTML report path (default data/report.html)
- `--title <title>`: Report title (default "Medical Record Front-Page Diagnosis Deviation Detection Report")
- `-v, --verbose`: Show detailed execution information

**Example:**
```bash
# Generate HTML report
node dist/cli/index.js report -i data/test_records.csv -d stats.db -o data/my_report.html

# Custom report title
node dist/cli/index.js report -i data/test_records.csv -d stats.db -o data/my_report.html --title "January 2024 Medical Record Deviation Detection Report"
```

### stats — View Diagnosis Group Statistics

```bash
node dist/cli/index.js stats -d <database> [-g <diagnosis group code>] [--sort-by <field>] [--desc] [--min-samples <count>]
```

**Parameters:**
- `-d, --database <path>`: Diagnosis group statistical model database path
- `-g, --group <code>`: Specify diagnosis group code (optional)
- `--sort-by <field>`: Sort field (code/samples/avg-days/avg-cost), default by code
- `--desc`: Sort in descending order
- `--min-samples <count>`: Filter minimum sample count

**Example:**
```bash
# View all diagnosis group statistics
node dist/cli/index.js stats -d stats.db

# Sort by sample count descending
node dist/cli/index.js stats -d stats.db --sort-by samples --desc

# Show only diagnosis groups with sample count >= 10
node dist/cli/index.js stats -d stats.db --min-samples 10
```

### batch — Batch Processing

```bash
node dist/cli/index.js batch -i <input directory> -d <database> [-o <summary report path>] [--no-color] [-v]
```

**Parameters:**
- `-i, --input <path>`: Input directory path
- `-d, --database <path>`: Diagnosis group statistical model database path
- `-o, --output <path>`: Summary report output path (optional)
- `--no-color`: Disable console color output
- `-v, --verbose`: Show detailed execution information

**Example:**
```bash
# Batch process all data files in a directory
node dist/cli/index.js batch -i data/batch_input/ -d stats.db -o data/batch_summary.json
```

### import — Incremental Data Import

```bash
node dist/cli/index.js import -i <input file> -d <database> [-v]
```

**Parameters:**
- `-i, --input <path>`: Path to the medical record data file to import
- `-d, --database <path>`: Target database path
- `-v, --verbose`: Show detailed execution information

**Example:**
```bash
# Incrementally import new data
node dist/cli/index.js import -i data/new_records.csv -d stats.db -v
```

### interactive — Interactive Detection

```bash
node dist/cli/index.js interactive [--db <database>] [--no-color]
```

**Parameters:**
- `--db <path>`: Diagnosis group statistical model database path (default test_model.db)
- `--no-color`: Disable console color output

**Example:**
```bash
# Enter interactive mode
node dist/cli/index.js interactive --db stats.db
```

### Configuration File

The system supports configuration via `.env` file or environment variables.

**.env.example configuration items:**

```bash
# Deviation threshold configuration
CAUTION_THRESHOLD=1.0    # Caution-level Z-score threshold
ALERT_THRESHOLD=2.0     # Alert-level Z-score threshold

# Database configuration
DB_PATH=stats.db        # SQLite database path

# Log configuration
LOG_LEVEL=info          # Log level (debug/info/warn/error)
LOG_DIR=logs           # Log directory

# Data validation configuration
MIN_SAMPLES=5           # Minimum sample count per diagnosis group
```

### Data Format

**CSV format:**
```csv
patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-05,GC15,肺炎,5000,内科
```

**Excel format:**
- Supports .xlsx, .xls, .xlsm formats
- First row is column headers (supports Chinese and English column name aliases)
- Column name alias mapping:
  - 患者编号/病人编号 → patientId
  - 入院日期 → admissionDate
  - 出院日期 → dischargeDate
  - 病组编码/DRG编码/DRG病组 → drgCode
  - 主要诊断/主诊断 → mainDiagnosis
  - 总费用/住院总费用 → totalCost
  - 科室/住院科室 → department

**JSON format:**
- Supports JSON array format: `[{"patientId": "...", ...}, ...]`
- Supports JSON Lines format (one JSON object per line)

### Risk Level Guide

The system uses Z-score (standard score) to determine deviation:

| |Z-score| | Risk Level | Color | Description |
|              |------|---------|------|
| |Z| ≤ 1.0 | Normal/Green | No significant deviation |
| 1.0 < |Z| ≤ 2.0 | Caution/Yellow | LOS or cost slightly elevated |
| |Z| > 2.0 | Alert/Red | LOS or cost significantly abnormal |

**Alert message examples:**
- `LOS too long (14 days, ~3.9 standard deviations above mean of 7.1 days)`
- `Cost too low (2500.00, ~2.8 standard deviations below mean of 9237.38)`
- `LOS too short (3 days, ~2.2 standard deviations below mean of 9.7 days); Cost too high (28000.00, ~3.3 standard deviations above mean of 15356.02)`

### Performance Notes

- **Small file processing** (≤5000 rows): Direct full read, memory friendly
- **Large file processing** (>5000 rows): Automatic streaming to avoid memory spikes
- **Statistical calculation**: Welford online algorithm, supports streaming data input
- **Detection performance**: ~1000-5000 records/second (depending on hardware)

### FAQ

**Q: Getting "Unsupported file format"**
A: Ensure the file extension is .csv, .xlsx, .xls, .xlsm, .json, .jsonl, or .ndjson

**Q: Getting "Diagnosis group statistics are empty"**
A: Please first use the `build-model` command to build the diagnosis group statistical model from historical data

**Q: All deviation results are normal**
A: Possible reasons: (1) Test data has the same diagnosis group distribution as historical data; (2) Threshold set too low; (3) Insufficient historical data samples

**Q: How to adjust detection sensitivity?**
A: Use `--caution-threshold` and `--alert-threshold` parameters. Example: `--caution-threshold 0.5 --alert-threshold 1.5` increases sensitivity

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
