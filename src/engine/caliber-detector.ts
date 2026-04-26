import {
  CaliberRule,
  CaliberMismatch,
  DetectionResult,
  AmbiguityType,
  Severity,
  DeviationDirection
} from '../models';
import { LoadedData } from '../loaders';
import { FieldMapper } from '../mappers';

/**
 * 歧义检测引擎
 * 核心检测逻辑：比对同一指标在 HIS 数据和质控系统数据中的数值，计算偏离度，判断歧义类型
 */
export class CaliberDetector {
  private fieldMapper: FieldMapper;

  // 指标名称映射（用于匹配规则中的指标和数据中的字段）
  private indicatorMapping: Map<string, { hisField: string; qcField: string }> = new Map();

  constructor() {
    this.fieldMapper = new FieldMapper();
    this.initIndicatorMapping();
  }

  /**
   * 初始化指标名称映射
   */
  private initIndicatorMapping(): void {
    // 手术并发症
    this.indicatorMapping.set('手术并发症发生率', {
      hisField: '手术并发症次数',
      qcField: '术后72h并发症数'
    });

    // 院感发生率
    this.indicatorMapping.set('医院感染发生率', {
      hisField: '院感例数',
      qcField: '院感监测例数'
    });

    // 非计划再入院率
    this.indicatorMapping.set('非计划再入院率', {
      hisField: '再入院次数',
      qcField: '7天再入院数'
    });

    // 住院超30天病例率
    this.indicatorMapping.set('住院超30天病例率', {
      hisField: '住院超30天例数',
      qcField: '住院超30天数'
    });

    // 手术占比
    this.indicatorMapping.set('手术占比', {
      hisField: '手术病例数',
      qcField: '手术总病例数'
    });
  }

  /**
   * 检测歧义
   * @param rules 口径规则列表
   * @param hisData HIS数据
   * @param qcData 质控数据
   */
  detect(rules: CaliberRule[], hisData: LoadedData, qcData: LoadedData): DetectionResult {
    const mismatches: CaliberMismatch[] = [];

    // 遍历每条规则，检测歧义
    for (const rule of rules) {
      const mapping = this.indicatorMapping.get(rule.indicator_name);

      if (!mapping) {
        console.warn(`No indicator mapping for: ${rule.indicator_name}`);
        continue;
      }

      // 从 HIS 数据中提取该指标
      const hisRecords = this.extractIndicatorData(hisData, mapping.hisField);
      // 从质控数据中提取该指标
      const qcRecords = this.extractIndicatorData(qcData, mapping.qcField);

      // 比对每条记录（带错误处理）
      for (const hisRecord of hisRecords) {
        try {
          const dept = hisRecord['科室'] as string || hisRecord['dept'] as string;
          const month = hisRecord['月份'] as string || hisRecord['month'] as string;

          // 在质控数据中查找对应的科室和月份
          const qcRecord = qcRecords.find(r =>
            (r['科室'] as string || r['dept'] as string) === dept &&
            (r['月份'] as string || r['month'] as string) === month
          );

          if (qcRecord) {
            const hisValue = this.parseNumber(hisRecord[mapping.hisField]);
            const qcValue = this.parseNumber(qcRecord[mapping.qcField]);

            if (!isNaN(hisValue) && !isNaN(qcValue) && qcValue !== 0) {
              // 计算偏离度
              const deviationRate = Math.abs(hisValue - qcValue) / qcValue;

              // 判断偏离方向
              const deviation = hisValue > qcValue
                ? DeviationDirection.HIGH
                : hisValue < qcValue
                  ? DeviationDirection.LOW
                  : DeviationDirection.INVERTED;

              // 判断严重度
              const severity = this.calculateSeverity(deviationRate);

              // 如果偏离度超过阈值，记录歧义
              if (deviationRate >= 0.05) { // 5% 偏离阈值
                const mismatch: CaliberMismatch = {
                  indicator_name: rule.indicator_name,
                  dept,
                  month,
                  ambiguity_type: rule.ambiguity_type || AmbiguityType.CALCULATION,
                  his_value: hisValue,
                  qc_value: qcValue,
                  deviation,
                  deviation_rate: deviationRate * 100,
                  severity,
                  explanation: rule.explanation || rule.description,
                  suggestion: this.generateSuggestion(rule, deviation, hisValue, qcValue)
                };

                mismatches.push(mismatch);
              }
            }
          }
        } catch (error) {
          // 单条记录处理错误不影响整体流程，跳过该记录
        }
      }
    }

    // 汇总结果
    return this.aggregateResults(mismatches);
  }

  /**
   * 从数据中提取指标数据
   */
  private extractIndicatorData(data: LoadedData, fieldName: string): any[] {
    return data.records.filter(record => record[fieldName] !== undefined && record[fieldName] !== null);
  }

  /**
   * 解析数值
   */
  private parseNumber(value: any): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value.replace(/,/g, ''));
      return isNaN(parsed) ? NaN : parsed;
    }
    return NaN;
  }

  /**
   * 计算严重度
   */
  private calculateSeverity(deviationRate: number): Severity {
    if (deviationRate >= 0.3) {
      return Severity.CRITICAL;
    } else if (deviationRate >= 0.1) {
      return Severity.WARNING;
    } else {
      return Severity.HINT;
    }
  }

  /**
   * 生成修改建议
   */
  private generateSuggestion(rule: CaliberRule, deviation: DeviationDirection, hisValue: number, qcValue: number): string {
    const indicator = rule.indicator_name;
    const deviationPercent = Math.abs(hisValue - qcValue) / qcValue * 100;

    let suggestion = `【${indicator}】数据存在歧义：HIS数据${hisValue}例，质控数据${qcValue}例，偏离${deviationPercent.toFixed(1)}%。`;

    if (rule.his_deviation && deviation === DeviationDirection.HIGH) {
      suggestion += ` ${rule.his_deviation}。`;
    } else if (rule.qc_deviation && deviation === DeviationDirection.LOW) {
      suggestion += ` ${rule.qc_deviation}。`;
    }

    suggestion += ` 建议核对${indicator}的统计口径定义，确认是否需要调整数据采集逻辑。`;

    return suggestion;
  }

  /**
   * 汇总检测结果
   */
  private aggregateResults(mismatches: CaliberMismatch[]): DetectionResult {
    const criticalCount = mismatches.filter(m => m.severity === Severity.CRITICAL).length;
    const warningCount = mismatches.filter(m => m.severity === Severity.WARNING).length;
    const hintCount = mismatches.filter(m => m.severity === Severity.HINT).length;

    return {
      total_ambiguities: mismatches.length,
      critical_count: criticalCount,
      warning_count: warningCount,
      hint_count: hintCount,
      mismatches,
      detected_at: new Date().toISOString()
    };
  }

  /**
   * 获取指标映射
   */
  getIndicatorMapping(): Map<string, { hisField: string; qcField: string }> {
    return this.indicatorMapping;
  }

  /**
   * 设置指标映射
   */
  setIndicatorMapping(mapping: Map<string, { hisField: string; qcField: string }>): void {
    this.indicatorMapping = mapping;
  }
}