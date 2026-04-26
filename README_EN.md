# Medical Quality Safety Indicator Calibration Self-Check and Ambiguity Early Warning System

Before the medical affairs department submits data to the health commission, automatically compare the alignment between HIS calibration, quality control system calibration, and health commission definitions. Identify "numbers filled in correctly but wrong calibration" ambiguity points and output an ambiguity list with modification suggestions.

## Core Features

- **Calibration Rule Library Management**: Supports YAML/JSON format indicator calibration definitions, covering common indicators such as surgical complications, healthcare-associated infection rates, and readmission rates
- **Multi-Source Data Support**: Supports CSV, JSON, and Excel format HIS data and quality control system data
- **Smart Field Mapping**: Automatically matches HIS data fields with indicator names in calibration rules
- **Ambiguity Detection Engine**: Detects value deviations, ambiguity types (over-reporting/under-reporting/calibration inversion), and severity scores
- **Visual Report Generation**: Generates sortable/filterable HTML reports and CSV export files

## Tech Stack

- Node.js / TypeScript
- External dependency-free HTML reports (pure HTML + CSS + inline JS)
- Supports CSV and JSON data formats

## Quick Start

```bash
# Install dependencies
npm install

# Compile TypeScript
npm run build

# Run CLI
npm run cli -- --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/
```

## Project Structure

```
indicator-caliber-validator/
├── data/              # Sample data
├── rules/             # Calibration rule library
├── src/               # Source code
├── templates/         # HTML report templates
├── .gitignore
└── README.md
```

## Usage Examples

```bash
# Full detection process
node dist/cli.js --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/

# Output JSON format results
node dist/cli.js --rules rules/examples --his-data data/his-sample-data.csv --qc-data data/qc-sample-data.csv --output output/ --json

# Using configuration file
node dist/cli.js --config config.default.json

# Interactive mode
npm run interactive

# View help
node dist/cli.js --help
```

## Configuration

The CLI supports batch parameter settings via configuration file:

```json
{
  "rules_path": "rules/examples",
  "his_data": "data/his-sample-data.csv",
  "qc_data": "data/qc-sample-data.csv",
  "output_dir": "output",
  "format": ["html", "csv"]
}
```

Using the configuration file:
```bash
node dist/cli.js --config config.default.json
```

Command line arguments override settings in the configuration file.

## Shell Completion Support

The CLI supports bash/zsh command line completion for improved user experience:

```bash
# bash completion (temporary, valid for current session)
source <(node dist/cli.js --completion-bash)

# zsh completion (temporary, valid for current session)
source <(node dist/cli.js --completion-zsh)

# Permanent (add to ~/.bashrc or ~/.zshrc)
# bash
node dist/cli.js --completion-bash >> ~/.bashrc

# zsh
node dist/cli.js --completion-zsh >> ~/.zshrc
```

## Ambiguity Severity Description

| Severity | Deviation Range | Description |
|----------|-----------------|-------------|
| Critical | >30% | Major data calibration differences, requires priority attention |
| Warning | 10-30% | Some calibration differences, recommend verification |
| Info | <10% | Minor differences, can be used as reference |

## FAQ

**Q: What to do when prompted "No indicator mapping for: XXX"?**
A: This means no corresponding field was found in the data file for the indicator in the rule library. Please check if the column names in the data file match the rules, or check the field mapping results in the logs.

**Q: How to add custom indicator rules?**
A: Create a new JSON file in the `rules/examples/` directory and define new indicators by referencing existing rule formats.

**Q: What data formats are supported?**
A: Currently supports CSV and JSON formats. JSON files need to be an array structure or an object containing `records`/`data` properties.

## Report Description

The generated visual report includes:
- **Summary Cards**: Total ambiguity count, severity distribution, risk score
- **Ambiguity Type Distribution Chart**: Bar chart drawn with Canvas
- **Ambiguity List Table**: Filterable by department, indicator, and severity; supports sorting
- **Export Function**: Export filtered results as CSV files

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
