import {
  DetectionResult,
  DetectionReport,
  DeptSummary,
  IndicatorSummary,
  TypeSummary,
  CaliberMismatch,
  Severity
} from '../models';
import { AmbiguityType } from '../models/caliber-rule.model';

/**
 * 检测结果汇总器
 * 将所有歧义点汇总为 DetectionReport
 */
export class ResultAggregator {
  /**
   * 汇总检测结果
   * @param detectionResult 检测结果
   */
  aggregate(detectionResult: DetectionResult): DetectionReport {
    const deptSummaries = this.aggregateByDept(detectionResult.mismatches);
    const indicatorSummaries = this.aggregateByIndicator(detectionResult.mismatches);
    const typeSummaries = this.aggregateByType(detectionResult.mismatches);
    const overallRiskScore = this.calculateOverallRiskScore(detectionResult);

    return {
      detection_result: detectionResult,
      dept_summaries: deptSummaries,
      indicator_summaries: indicatorSummaries,
      type_summaries: typeSummaries,
      overall_risk_score: overallRiskScore,
      generated_at: new Date().toISOString()
    };
  }

  /**
   * 按科室维度汇总
   */
  private aggregateByDept(mismatches: CaliberMismatch[]): DeptSummary[] {
    const deptMap = new Map<string, DeptSummary>();

    for (const mismatch of mismatches) {
      const existing = deptMap.get(mismatch.dept);

      if (existing) {
        existing.ambiguity_count++;
        if (mismatch.severity === Severity.CRITICAL) existing.critical_count++;
        if (mismatch.severity === Severity.WARNING) existing.warning_count++;
        if (!existing.indicators.includes(mismatch.indicator_name)) {
          existing.indicators.push(mismatch.indicator_name);
        }
      } else {
        deptMap.set(mismatch.dept, {
          dept: mismatch.dept,
          ambiguity_count: 1,
          critical_count: mismatch.severity === Severity.CRITICAL ? 1 : 0,
          warning_count: mismatch.severity === Severity.WARNING ? 1 : 0,
          indicators: [mismatch.indicator_name]
        });
      }
    }

    return Array.from(deptMap.values()).sort((a, b) => b.ambiguity_count - a.ambiguity_count);
  }

  /**
   * 按指标维度汇总
   */
  private aggregateByIndicator(mismatches: CaliberMismatch[]): IndicatorSummary[] {
    const indicatorMap = new Map<string, IndicatorSummary>();

    for (const mismatch of mismatches) {
      const existing = indicatorMap.get(mismatch.indicator_name);

      if (existing) {
        existing.ambiguity_count++;
        if (mismatch.severity === Severity.CRITICAL) existing.critical_count++;
        if (!existing.depts.includes(mismatch.dept)) {
          existing.depts.push(mismatch.dept);
        }
        existing.avg_deviation_rate += mismatch.deviation_rate;
      } else {
        indicatorMap.set(mismatch.indicator_name, {
          indicator_name: mismatch.indicator_name,
          ambiguity_count: 1,
          critical_count: mismatch.severity === Severity.CRITICAL ? 1 : 0,
          depts: [mismatch.dept],
          avg_deviation_rate: mismatch.deviation_rate
        });
      }
    }

    // 计算平均值
    const summaries = Array.from(indicatorMap.values());
    for (const summary of summaries) {
      summary.avg_deviation_rate = summary.avg_deviation_rate / summary.ambiguity_count;
    }

    return summaries.sort((a, b) => b.ambiguity_count - a.ambiguity_count);
  }

  /**
   * 按歧义类型维度汇总
   */
  private aggregateByType(mismatches: CaliberMismatch[]): TypeSummary[] {
    const typeMap = new Map<AmbiguityType, TypeSummary>();

    for (const mismatch of mismatches) {
      const existing = typeMap.get(mismatch.ambiguity_type);

      if (existing) {
        existing.count++;
        if (!existing.indicators.includes(mismatch.indicator_name)) {
          existing.indicators.push(mismatch.indicator_name);
        }
        existing.avg_severity += this.getSeverityScore(mismatch.severity);
      } else {
        typeMap.set(mismatch.ambiguity_type, {
          ambiguity_type: mismatch.ambiguity_type,
          count: 1,
          indicators: [mismatch.indicator_name],
          avg_severity: this.getSeverityScore(mismatch.severity)
        });
      }
    }

    // 计算平均严重度
    const summaries = Array.from(typeMap.values());
    for (const summary of summaries) {
      summary.avg_severity = summary.avg_severity / summary.count;
    }

    return summaries.sort((a, b) => b.count - a.count);
  }

  /**
   * 获取严重度分数
   */
  private getSeverityScore(severity: Severity): number {
    switch (severity) {
      case Severity.CRITICAL: return 3;
      case Severity.WARNING: return 2;
      case Severity.HINT: return 1;
      default: return 0;
    }
  }

  /**
   * 计算总体风险评分
   */
  private calculateOverallRiskScore(detectionResult: DetectionResult): number {
    // 基础分数 100
    let score = 100;

    // 严重歧义每个扣 15 分
    score -= detectionResult.critical_count * 15;

    // 警告歧义每个扣 8 分
    score -= detectionResult.warning_count * 8;

    // 提示歧义每个扣 3 分
    score -= detectionResult.hint_count * 3;

    // 确保分数在 0-100 范围内
    return Math.max(0, Math.min(100, score));
  }
}