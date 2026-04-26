import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';

/**
 * 示例数据生成脚本
 * 根据用户输入的参数生成包含特定歧义点的模拟数据
 */

interface GenerateOptions {
  deptCount: number;       // 科室数量
  monthCount: number;      // 月份数量
  ambiguityRate: number;   // 歧义注入比例 (0-1)
  outputDir: string;       // 输出目录
}

/**
 * 生成示例数据
 */
function generateSampleData(options: GenerateOptions): void {
  const { deptCount, monthCount, ambiguityRate, outputDir } = options;

  // 确保输出目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 生成科室列表
  const departments = generateDepartments(deptCount);

  // 生成月份数据
  const months = generateMonths(monthCount);

  // 生成 HIS 数据
  const hisData = generateHisData(departments, months, ambiguityRate, 'his');
  const hisCsvPath = path.join(outputDir, 'his-sample-data.csv');
  fs.writeFileSync(hisCsvPath, stringify(hisData, { header: true }), 'utf8');
  console.log(`✓ HIS 数据已生成: ${hisCsvPath}`);

  // 生成质控数据
  const qcData = generateHisData(departments, months, ambiguityRate, 'qc');
  const qcCsvPath = path.join(outputDir, 'qc-sample-data.csv');
  fs.writeFileSync(qcCsvPath, stringify(qcData, { header: true }), 'utf8');
  console.log(`✓ 质控数据已生成: ${qcCsvPath}`);

  // 生成 JSON 格式
  const hisJsonPath = path.join(outputDir, 'his-sample-data.json');
  fs.writeFileSync(hisJsonPath, JSON.stringify(hisData, null, 2), 'utf8');
  console.log(`✓ HIS JSON 数据已生成: ${hisJsonPath}`);

  const qcJsonPath = path.join(outputDir, 'qc-sample-data.json');
  fs.writeFileSync(qcJsonPath, JSON.stringify(qcData, null, 2), 'utf8');
  console.log(`✓ 质控 JSON 数据已生成: ${qcJsonPath}`);

  // 输出汇总
  console.log('');
  console.log('数据生成完成！');
  console.log(`科室数: ${deptCount}`);
  console.log(`月份数: ${monthCount}`);
  console.log(`歧义注入率: ${(ambiguityRate * 100).toFixed(0)}%`);
  console.log(`总记录数(HIS): ${hisData.length}`);
  console.log(`总记录数(质控): ${qcData.length}`);
}

/**
 * 生成科室列表
 */
function generateDepartments(count: number): string[] {
  const baseNames = [
    '心外科', '神经外科', '骨科', '普外科', '泌尿外科',
    '胸外科', '重症医学科', '妇科', '产科', '儿科',
    '新生儿科', '呼吸内科', '消化内科', '心内科', '肾内科',
    '内分泌科', '血液科', '肿瘤科', '感染科', '皮肤科'
  ];

  const departments: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i < baseNames.length) {
      departments.push(baseNames[i]);
    } else {
      departments.push(`其他科室${i - baseNames.length + 1}`);
    }
  }
  return departments;
}

/**
 * 生成月份列表
 */
function generateMonths(count: number): string[] {
  const months: string[] = [];
  const currentYear = new Date().getFullYear();

  for (let i = 0; i < count; i++) {
    const month = ((i % 12) + 1).toString().padStart(2, '0');
    months.push(`${currentYear}-${month}`);
  }
  return months;
}

/**
 * 生成 HIS 或质控数据
 */
function generateHisData(
  departments: string[],
  months: string[],
  ambiguityRate: number,
  source: 'his' | 'qc'
): any[] {
  const data: any[] = [];

  for (const dept of departments) {
    for (const month of months) {
      const record = generateRecord(dept, month, ambiguityRate, source);
      data.push(record);
    }
  }

  return data;
}

/**
 * 生成单条记录
 */
function generateRecord(
  dept: string,
  month: string,
  ambiguityRate: number,
  source: 'his' | 'qc'
): any {
  // 基础数据
  const baseRecord: any = {
    '科室': dept,
    '月份': month,
  };

  // 根据数据源决定是否注入歧义
  const injectAmbiguity = Math.random() < ambiguityRate;

  if (source === 'his') {
    // HIS 数据字段
    baseRecord['手术并发症次数'] = randomInt(5, 15);
    baseRecord['手术总病例数'] = randomInt(80, 200);
    baseRecord['院感例数'] = randomInt(2, 10);
    baseRecord['出院总病例数'] = randomInt(80, 180);
    baseRecord['再入院次数'] = randomInt(1, 8);
    baseRecord['住院超30天例数'] = randomInt(1, 5);
    baseRecord['手术病例数'] = randomInt(50, 120);
    baseRecord['平均住院天数'] = (Math.random() * 10 + 5).toFixed(1);
    baseRecord['药品金额'] = randomInt(100000, 500000);
    baseRecord['耗材金额'] = randomInt(150000, 450000);
    baseRecord['住院总费用'] = randomInt(500000, 1500000);
    baseRecord['非计划再入院次数'] = randomInt(1, 6);
  } else {
    // 质控数据字段
    baseRecord['术后72h并发症数'] = injectAmbiguity
      ? randomInt(3, 12)  // 可能与HIS不一致
      : randomInt(4, 14);
    baseRecord['手术总病例数'] = randomInt(80, 200);
    baseRecord['院感监测例数'] = randomInt(2, 12);
    baseRecord['监测覆盖病例数'] = randomInt(80, 200);
    baseRecord['7天再入院数'] = randomInt(1, 6);
    baseRecord['出院病例数'] = randomInt(80, 180);
    baseRecord['住院超30天数'] = randomInt(1, 5);
    baseRecord['在院病例数'] = randomInt(80, 200);
    baseRecord['平均住院天数'] = (Math.random() * 10 + 5).toFixed(1);
    baseRecord['药品费'] = randomInt(100000, 500000);
    baseRecord['耗材费'] = randomInt(150000, 450000);
    baseRecord['住院总费用'] = randomInt(500000, 1500000);
    baseRecord['非计划再入院次数'] = randomInt(1, 6);
  }

  return baseRecord;
}

/**
 * 生成随机整数
 */
function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// CLI 入口
function main() {
  const args = process.argv.slice(2);

  let deptCount = 10;
  let monthCount = 3;
  let ambiguityRate = 0.3;
  let outputDir = 'data';

  // 解析命令行参数
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--depts' && i + 1 < args.length) {
      deptCount = parseInt(args[i + 1], 10);
    } else if (args[i] === '--months' && i + 1 < args.length) {
      monthCount = parseInt(args[i + 1], 10);
    } else if (args[i] === '--ambiguity' && i + 1 < args.length) {
      ambiguityRate = parseFloat(args[i + 1]);
    } else if (args[i] === '--output' && i + 1 < args.length) {
      outputDir = args[i + 1];
    } else if (args[i] === '--help') {
      console.log(`
示例数据生成脚本

用法: ts-node generate-sample-data.ts [选项]

选项:
  --depts <数量>     科室数量 (默认: 10)
  --months <数量>    月份数量 (默认: 3)
  --ambiguity <比例> 歧义注入比例 0-1 (默认: 0.3)
  --output <目录>    输出目录 (默认: data)
  --help             显示帮助

示例:
  ts-node scripts/generate-sample-data.ts --depts 15 --months 6 --ambiguity 0.4
      `);
      process.exit(0);
    }
  }

  console.log('开始生成示例数据...');
  console.log('');

  generateSampleData({
    deptCount,
    monthCount,
    ambiguityRate,
    outputDir
  });
}

main();