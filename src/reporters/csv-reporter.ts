import * as fs from 'fs';
import * as path from 'path';
import { DetectionReport, CaliberMismatch } from '../models';

/**
 * CSV 报告导出器
 * 将歧义明细清单导出为 CSV 文件
 */
export class CsvReporter {
  /**
   * 导出 CSV 报告
   * @param report 检测报告
   * @param outputPath 输出文件路径
   */
  async export(report: DetectionReport, outputPath: string): Promise<void> {
    const rows = this.generateRows(report.detection_result.mismatches);
    const csvContent = this.generateCSVContent(rows);

    // 确保输出目录存在
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 写入文件（UTF-8 BOM 用于 Excel 打开）
    const BOM = '\uFEFF';
    fs.writeFileSync(outputPath, BOM + csvContent, 'utf8');
  }

  /**
   * 生成行数据
   */
  private generateRows(mismatches: CaliberMismatch[]): string[][] {
    const headers = [
      '指标名称',
      '科室',
      '月份',
      '歧义类型',
      'HIS数值',
      '质控数值',
      '偏离度(%)',
      '偏离方向',
      '严重度',
      '说明',
      '修改建议'
    ];

    const rows = [headers];

    for (const mismatch of mismatches) {
      rows.push([
        mismatch.indicator_name,
        mismatch.dept,
        mismatch.month,
        this.getAmbiguityTypeLabel(mismatch.ambiguity_type),
        mismatch.his_value.toString(),
        mismatch.qc_value.toString(),
        mismatch.deviation_rate.toFixed(2),
        mismatch.deviation,
        this.getSeverityLabel(mismatch.severity),
        mismatch.explanation || '',
        mismatch.suggestion || ''
      ]);
    }

    return rows;
  }

  /**
   * 生成 CSV 内容
   */
  private generateCSVContent(rows: string[][]): string {
    return rows.map(row =>
      row.map(cell => `"${(cell || '').replace(/"/g, '""')}"`).join(',')
    ).join('\n');
  }

  /**
   * 获取严重度标签
   */
  private getSeverityLabel(severity: string): string {
    const labels: Record<string, string> = {
      critical: '严重',
      warning: '警告',
      hint: '提示'
    };
    return labels[severity] || severity;
  }

  /**
   * 获取歧义类型标签
   */
  private getAmbiguityTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      time_window: '时间窗口',
      denominator: '分母',
      numerator: '分子',
      threshold: '阈值',
      inclusion: '包含范围',
      exclusion: '排除范围',
      calculation: '计算方式'
    };
    return labels[type] || type;
  }

  /**
   * 生成报告文件名
   */
  static generateFileName(): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    return `歧义检测明细_${dateStr}.csv`;
  }
}