/**
 * 歧义点验证脚本
 * 用于回归测试，验证检测结果是否与预期歧义点匹配
 */

import * as fs from 'fs';
import * as path from 'path';

interface ExpectedAmbiguity {
  indicator: string;
  dept: string;
  month: string;
  type: string;
  his_value: number;
  qc_value: number;
  expected_deviation_rate: number;
  severity: string;
}

interface AmbiguityData {
  version: string;
  description: string;
  total_expected_ambiguities: number;
  ambiguities: ExpectedAmbiguity[];
}

interface DetectionResult {
  total_ambiguities: number;
  critical_count: number;
  warning_count: number;
  hint_count: number;
  mismatches: Array<{
    indicator_name: string;
    dept: string;
    month: string;
    his_value: number;
    qc_value: number;
    deviation_rate: number;
    severity: string;
  }>;
}

/**
 * 验证歧义检测结果
 */
function verifyAmbiguities(
  expectedFile: string,
  actualResultFile: string
): { passed: boolean; message: string; details: any } {
  // 加载预期歧义点
  const expectedData: AmbiguityData = JSON.parse(
    fs.readFileSync(expectedFile, 'utf8')
  );

  // 加载实际检测结果
  const actualData: DetectionResult = JSON.parse(
    fs.readFileSync(actualResultFile, 'utf8')
  );

  const results = {
    expected: expectedData.total_expected_ambiguities,
    actual: actualData.total_ambiguities,
    matched: 0,
    missing: [] as string[],
    extra: [] as string[]
  };

  // 验证总数
  const totalMatch = expectedData.total_expected_ambiguities === actualData.total_ambiguities;

  // 逐个验证歧义点
  for (const expected of expectedData.ambiguities) {
    const key = `${expected.indicator}-${expected.dept}-${expected.month}`;
    const actual = actualData.mismatches.find(
      m =>
        m.indicator_name === expected.indicator &&
        m.dept === expected.dept &&
        m.month === expected.month
    );

    if (actual) {
      // 验证偏离度
      const rateDiff = Math.abs(actual.deviation_rate - expected.expected_deviation_rate);
      if (rateDiff < 1) {
        // 允许 1% 的误差
        results.matched++;
      } else {
        results.missing.push(
          `${key}: 偏离度不匹配 (预期: ${expected.expected_deviation_rate}%, 实际: ${actual.deviation_rate}%)`
        );
      }
    } else {
      results.missing.push(`${key}: 未找到匹配歧义点`);
    }
  }

  // 检查假阳性
  for (const actual of actualData.mismatches) {
    const key = `${actual.indicator_name}-${actual.dept}-${actual.month}`;
    const expected = expectedData.ambiguities.find(
      e =>
        e.indicator === actual.indicator_name &&
        e.dept === actual.dept &&
        e.month === actual.month
    );
    if (!expected) {
      results.extra.push(`${key}: 意外检测到的歧义点`);
    }
  }

  const passed = totalMatch && results.matched === expectedData.total_expected_ambiguities;
  const message = passed
    ? `✓ 验证通过：预期 ${results.expected} 个歧义，实际检测到 ${results.actual} 个，全部匹配`
    : `✗ 验证失败：预期 ${results.expected} 个歧义，实际检测到 ${results.actual} 个，匹配 ${results.matched} 个`;

  return {
    passed,
    message,
    details: results
  };
}

// 如果直接运行此脚本
if (require.main === module) {
  const expectedFile = path.join(__dirname, '../data/expected-ambiguities.json');
  const actualResultFile = path.join(__dirname, '../output/detection-result.json');

  console.log('开始验证歧义点...\n');

  const result = verifyAmbiguities(expectedFile, actualResultFile);
  console.log(result.message);

  if (!result.passed) {
    console.log('\n详细结果:');
    console.log(JSON.stringify(result.details, null, 2));
    process.exit(1);
  }
}

export { verifyAmbiguities };