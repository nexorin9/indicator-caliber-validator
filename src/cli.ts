import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { RuleLoader, DataLoader } from './loaders';
import { FieldMapper } from './mappers';
import { CaliberDetector, ResultAggregator } from './engine';
import { HtmlReporter, CsvReporter } from './reporters';
import { DetectionReport } from './models';
import { ConfigLoader } from './config-loader';

/**
 * 生成 bash 补全脚本
 */
function generateBashCompletion(): string {
  return `#!/bin/bash
_indicator_caliber_validator()
{
  local cur prev opts
  COMPREPLY=()
  cur="\${COMP_WORDS[COMP_CWORD]}"
  prev="\${COMP_WORDS[COMP_CWORD-1]}"
  opts="--rules --his-data --qc-data --output --format --config --verbose --json --no-html --no-csv --help --version"
  if [[ \${cur} == -* ]] ; then
    COMPREPLY=( \$(compgen -W "\${opts}" -- \${cur}) )
  fi
}
complete -F _indicator_caliber_validator indicator-caliber-validator`;
}

/**
 * 生成 zsh 补全脚本
 */
function generateZshCompletion(): string {
  return `#compdef indicator-caliber-validator

_indicator_caliber_validator()
{
  local -a opts
  opts=(
    '--rules[规则库路径]'
    '--his-data[HIS数据文件路径]'
    '--qc-data[质控系统数据文件路径]'
    '--output[输出目录]'
    '--format[输出格式]'
    '--config[配置文件路径]'
    '--verbose[详细输出模式]'
    '--json[输出JSON格式结果]'
    '--no-html[不生成HTML报告]'
    '--no-csv[不生成CSV报告]'
    '--help[显示帮助]'
    '--version[显示版本]'
  )
  _describe 'options' opts
}

_indicator_caliber_validator`;
}

/**
 * CLI 入口
 */
async function main() {
  const program = new Command();

  program
    .name('indicator-caliber-validator')
    .description('医疗质量安全指标口径自检与歧义预警系统')
    .version('1.0.0')
    .enablePositionalOptions()
    .passThroughOptions()
    .option('-r, --rules <path>', '规则库路径')
    .option('--his-data <path>', 'HIS数据文件路径')
    .option('--qc-data <path>', '质控系统数据文件路径')
    .option('-o, --output <dir>', '输出目录', 'output')
    .option('-f, --format <format>', '输出格式', 'html')
    .option('--html-template <path>', 'HTML报告模板路径',
      path.join(__dirname, '../templates/report-template.html'))
    .option('-c, --config <path>', '配置文件路径')
    .option('-v, --verbose', '详细输出模式')
    .option('--json', '输出 JSON 格式结果')
    .option('--no-html', '不生成 HTML 报告')
    .option('--no-csv', '不生成 CSV 报告');

  // Add completion hint to help
  program.on('--help', () => {
    console.log('');
    console.log(chalk.gray('Shell 补全支持:'));
    console.log(chalk.gray('  bash: source <(indicator-caliber-validator --completion-bash)'));
    console.log(chalk.gray('  zsh: source <(indicator-caliber-validator --completion-zsh)'));
    console.log('');
  });

  // Handle completion requests
  if (process.argv.includes('--completion-bash')) {
    console.log(generateBashCompletion());
    process.exit(0);
  }

  if (process.argv.includes('--completion-zsh')) {
    console.log(generateZshCompletion());
    process.exit(0);
  }

  program.parse(process.argv);

  const options = program.opts();

  try {
    // 加载配置文件（如果指定）
    let rulesPath = options.rules;
    let hisDataPath = options.hisData;
    let qcDataPath = options.qcData;
    let outputDir = options.output;

    if (options.config) {
      const configLoader = new ConfigLoader();
      const config = configLoader.load(options.config);
      console.log(chalk.gray('已加载配置文件: ') + chalk.white(options.config));
      console.log('');

      // 配置文件中的值作为默认值
      rulesPath = config.rules_path || rulesPath;
      hisDataPath = config.his_data || hisDataPath;
      qcDataPath = config.qc_data || qcDataPath;
      outputDir = config.output_dir || outputDir;
    }

    // 验证必需参数
    if (!rulesPath) {
      console.error(chalk.red('错误: 必须指定规则库路径（--rules）或在配置文件中设置'));
      console.error(chalk.gray('使用 --config 指定配置文件，或使用 --rules --his-data --qc-data 直接指定'));
      process.exit(1);
    }
    if (!hisDataPath) {
      console.error(chalk.red('错误: 必须指定HIS数据文件路径（--his-data）或在配置文件中设置'));
      console.error(chalk.gray('使用 --config 指定配置文件，或使用 --rules --his-data --qc-data 直接指定'));
      process.exit(1);
    }
    if (!qcDataPath) {
      console.error(chalk.red('错误: 必须指定质控系统数据文件路径（--qc-data）或在配置文件中设置'));
      console.error(chalk.gray('使用 --config 指定配置文件，或使用 --rules --his-data --qc-data 直接指定'));
      process.exit(1);
    }

    console.log(chalk.bold('开始指标口径歧义检测...'));

    // 显示参数摘要
    console.log(chalk.gray('  规则库: ') + chalk.white(rulesPath));
    console.log(chalk.gray('  HIS数据: ') + chalk.white(hisDataPath));
    console.log(chalk.gray('  质控数据: ') + chalk.white(qcDataPath));
    console.log(chalk.gray('  输出目录: ') + chalk.white(outputDir));
    console.log('');

    // 颜色和格式化
    const STEP_OK = chalk.green('✓');
    const STEP_LABEL = chalk.cyan;

    // 步骤跟踪
    let step = 0;
    const totalSteps = 5;

    const nextStep = (label: string) => {
      step++;
      const pct = Math.min(Math.round((step / totalSteps) * 100), 100);
      const filledCount = Math.min(Math.round(pct / 5), 20);
      const emptyCount = Math.max(20 - filledCount, 0);
      const bar = '█'.repeat(filledCount) + '░'.repeat(emptyCount);
      process.stdout.write(`\r${STEP_LABEL('[')} ${bar} ${STEP_LABEL(']')} ${chalk.yellow(pct.toString().padStart(3))}% ${chalk.gray(label)}`);
      if (step >= totalSteps) {
        console.log('');
      }
    };

    // 1. 加载规则
    const ruleLoader = new RuleLoader();
    const rules = await ruleLoader.loadFromDirectory(rulesPath);
    nextStep('已加载 ' + rules.length + ' 条规则');
    console.log('');
    console.log(STEP_OK + ' ' + chalk.white('加载规则库完成'));

    // 2. 加载数据
    const dataLoader = new DataLoader();
    const hisData = await dataLoader.loadFile(hisDataPath);
    nextStep('已加载 ' + hisData.recordCount + ' 条HIS记录');
    console.log(STEP_OK + ' ' + chalk.white('加载 HIS 数据完成'));

    const qcData = await dataLoader.loadFile(qcDataPath);
    nextStep('已加载 ' + qcData.recordCount + ' 条质控记录');
    console.log(STEP_OK + ' ' + chalk.white('加载质控数据完成'));

    // 3. 字段映射
    const fieldMapper = new FieldMapper();
    const hisMapping = fieldMapper.mapFields(hisData, 'his');
    const qcMapping = fieldMapper.mapFields(qcData, 'qc');
    nextStep('已映射 ' + hisMapping.mappedFields.size + ' 个HIS字段');
    console.log(STEP_OK + ' ' + chalk.white('字段映射完成'));

    // 4. 歧义检测
    const detector = new CaliberDetector();
    const detectionResult = detector.detect(rules, hisData, qcData);
    console.log('');
    nextStep('检测到 ' + detectionResult.total_ambiguities + ' 个歧义');
    console.log(STEP_OK + ' ' + chalk.white('歧义检测完成'));

    // 5. 汇总结果
    const aggregator = new ResultAggregator();
    const report = aggregator.aggregate(detectionResult);
    nextStep('汇总完成');
    console.log(STEP_OK + ' ' + chalk.white('结果汇总完成'));

    // 6. 生成报告
    const resolvedOutputDir = path.resolve(outputDir);
    if (!fs.existsSync(resolvedOutputDir)) {
      fs.mkdirSync(resolvedOutputDir, { recursive: true });
    }

    if (options.json) {
      const jsonPath = path.join(resolvedOutputDir, 'detection-result.json');
      fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
      if (options.verbose) console.log(chalk.green('✓ JSON 结果已保存到: ' + jsonPath));
    }

    if (!options.noHtml) {
      if (options.verbose) process.stdout.write(chalk.blue('生成 HTML 报告... '));
      const htmlReporter = new HtmlReporter(options.htmlTemplate);
      const htmlPath = path.join(resolvedOutputDir, HtmlReporter.generateFileName());
      await htmlReporter.generate(report, htmlPath);
      if (options.verbose) console.log(chalk.green('✓ HTML 报告已保存到: ' + htmlPath));
    }

    if (!options.noCsv) {
      if (options.verbose) process.stdout.write(chalk.blue('生成 CSV 报告... '));
      const csvReporter = new CsvReporter();
      const csvPath = path.join(resolvedOutputDir, CsvReporter.generateFileName());
      await csvReporter.export(report, csvPath);
      if (options.verbose) console.log(chalk.green('✓ CSV 报告已保存到: ' + csvPath));
    }

    // 输出摘要
    console.log('');
    console.log(chalk.bold('检测完成!'));
    console.log(chalk.gray('总歧义数: ' + detectionResult.total_ambiguities));
    console.log(chalk.red('严重: ' + detectionResult.critical_count));
    console.log(chalk.yellow('警告: ' + detectionResult.warning_count));
    console.log(chalk.blue('提示: ' + detectionResult.hint_count));
    console.log(chalk.gray('风险评分: ' + report.overall_risk_score + '/100'));

    if (detectionResult.total_ambiguities > 0) {
      console.log('');
      console.log(chalk.yellow('⚠ 发现口径歧义，请检查报告中的说明和建议。'));
    } else {
      console.log('');
      console.log(chalk.green('✓ 未发现明显口径歧义，数据一致性良好。'));
    }

  } catch (error) {
    console.error(chalk.red('错误: ' + (error as Error).message));
    if (options.verbose) {
      console.error(chalk.gray((error as Error).stack || ''));
    }
    process.exit(1);
  }
}

// 导出以便测试
export { main };

// 运行主函数
main().catch(error => {
  console.error(chalk.red('Fatal error: ' + error.message));
  process.exit(1);
});