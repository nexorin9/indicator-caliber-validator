import inquirer from 'inquirer';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { RuleLoader, DataLoader } from './loaders';
import { FieldMapper } from './mappers';
import { CaliberDetector, ResultAggregator } from './engine';
import { HtmlReporter, CsvReporter } from './reporters';
import { DetectionReport } from './models';

/**
 * 交互式 CLI
 * 引导用户逐步输入参数
 */
export async function runInteractiveMode(): Promise<void> {
  console.log(chalk.bold.blue('\n=== 医疗指标口径歧义检测 - 交互模式 ===\n'));

  try {
    // 引导用户输入规则库路径
    const rulesAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'rulesPath',
        message: '请输入规则库路径：',
        default: 'rules/examples',
        validate: (input: string) => {
          if (!input.trim()) return '规则库路径不能为空';
          return true;
        }
      }
    ]);

    // 引导用户输入 HIS 数据文件路径
    const hisAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'hisDataPath',
        message: '请输入 HIS 数据文件路径：',
        validate: (input: string) => {
          if (!input.trim()) return 'HIS 数据文件路径不能为空';
          return true;
        }
      }
    ]);

    // 引导用户输入质控数据文件路径
    const qcAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'qcDataPath',
        message: '请输入质控系统数据文件路径：',
        validate: (input: string) => {
          if (!input.trim()) return '质控系统数据文件路径不能为空';
          return true;
        }
      }
    ]);

    // 引导用户选择输出格式
    const formatAnswer = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'formats',
        message: '请选择输出格式（可多选）：',
        choices: [
          { name: 'HTML 报告', value: 'html', checked: true },
          { name: 'CSV 报告', value: 'csv', checked: true },
          { name: 'JSON 结果', value: 'json', checked: false }
        ]
      }
    ]);

    // 引导用户输入输出目录
    const outputAnswer = await inquirer.prompt([
      {
        type: 'input',
        name: 'outputDir',
        message: '请输入输出目录：',
        default: 'output'
      }
    ]);

    // 确认开始检测
    const confirmAnswer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'start',
        message: '参数确认无误，开始检测？',
        default: true
      }
    ]);

    if (!confirmAnswer.start) {
      console.log(chalk.yellow('\n已取消检测。'));
      return;
    }

    // 执行检测
    await runDetection(
      rulesAnswer.rulesPath,
      hisAnswer.hisDataPath,
      qcAnswer.qcDataPath,
      outputAnswer.outputDir,
      formatAnswer.formats
    );

  } catch (error) {
    console.error(chalk.red(`\n错误: ${(error as Error).message}`));
    process.exit(1);
  }
}

/**
 * 执行检测
 */
async function runDetection(
  rulesPath: string,
  hisDataPath: string,
  qcDataPath: string,
  outputDir: string,
  formats: string[]
): Promise<void> {
  console.log(chalk.bold('\n开始检测...\n'));

  // 1. 加载规则
  process.stdout.write(chalk.blue('加载规则库... '));
  const ruleLoader = new RuleLoader();
  const rules = await ruleLoader.loadFromDirectory(rulesPath);
  console.log(chalk.green(`✓ 加载了 ${rules.length} 条规则`));

  // 2. 加载数据
  process.stdout.write(chalk.blue('加载 HIS 数据... '));
  const dataLoader = new DataLoader();
  const hisData = await dataLoader.loadFile(hisDataPath);
  console.log(chalk.green(`✓ HIS 数据: ${hisData.recordCount} 条记录`));

  process.stdout.write(chalk.blue('加载质控数据... '));
  const qcData = await dataLoader.loadFile(qcDataPath);
  console.log(chalk.green(`✓ 质控数据: ${qcData.recordCount} 条记录`));

  // 3. 字段映射
  process.stdout.write(chalk.blue('映射字段... '));
  const fieldMapper = new FieldMapper();
  const hisMapping = fieldMapper.mapFields(hisData, 'his');
  const qcMapping = fieldMapper.mapFields(qcData, 'qc');
  console.log(chalk.green(`✓ HIS 字段映射: ${hisMapping.mappedFields.size}/${hisData.headers.length}`));
  console.log(chalk.gray(`  质控字段映射: ${qcMapping.mappedFields.size}/${qcData.headers.length}`));

  // 4. 歧义检测
  process.stdout.write(chalk.blue('执行歧义检测... '));
  const detector = new CaliberDetector();
  const detectionResult = detector.detect(rules, hisData, qcData);
  console.log(chalk.green(`✓ 检测到 ${detectionResult.total_ambiguities} 个歧义`));
  console.log(chalk.gray(`  严重: ${detectionResult.critical_count}, 警告: ${detectionResult.warning_count}, 提示: ${detectionResult.hint_count}`));

  // 5. 汇总结果
  process.stdout.write(chalk.blue('汇总结果... '));
  const aggregator = new ResultAggregator();
  const report = aggregator.aggregate(detectionResult);
  console.log(chalk.green(`✓ 总体风险评分: ${report.overall_risk_score}`));

  // 6. 生成报告
  const outputPath = path.resolve(outputDir);
  if (!fs.existsSync(outputPath)) {
    fs.mkdirSync(outputPath, { recursive: true });
  }

  let htmlPath = '';
  let csvPath = '';
  let jsonPath = '';

  if (formats.includes('html')) {
    process.stdout.write(chalk.blue('生成 HTML 报告... '));
    const htmlReporter = new HtmlReporter(path.join(__dirname, '../templates/report-template.html'));
    htmlPath = path.join(outputPath, HtmlReporter.generateFileName());
    await htmlReporter.generate(report, htmlPath);
    console.log(chalk.green(`✓ HTML 报告已保存到: ${htmlPath}`));
  }

  if (formats.includes('csv')) {
    process.stdout.write(chalk.blue('生成 CSV 报告... '));
    const csvReporter = new CsvReporter();
    csvPath = path.join(outputPath, CsvReporter.generateFileName());
    await csvReporter.export(report, csvPath);
    console.log(chalk.green(`✓ CSV 报告已保存到: ${csvPath}`));
  }

  if (formats.includes('json')) {
    process.stdout.write(chalk.blue('生成 JSON 结果... '));
    jsonPath = path.join(outputPath, 'detection-result.json');
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(chalk.green(`✓ JSON 结果已保存到: ${jsonPath}`));
  }

  // 输出摘要
  console.log('');
  console.log(chalk.bold('检测完成!'));
  console.log(chalk.gray(`总歧义数: ${detectionResult.total_ambiguities}`));
  console.log(chalk.red(`严重: ${detectionResult.critical_count}`));
  console.log(chalk.yellow(`警告: ${detectionResult.warning_count}`));
  console.log(chalk.blue(`提示: ${detectionResult.hint_count}`));
  console.log(chalk.gray(`风险评分: ${report.overall_risk_score}/100`));

  if (detectionResult.total_ambiguities > 0) {
    console.log('');
    console.log(chalk.yellow('⚠ 发现口径歧义，请检查报告中的说明和建议。'));
  } else {
    console.log('');
    console.log(chalk.green('✓ 未发现明显口径歧义，数据一致性良好。'));
  }
}