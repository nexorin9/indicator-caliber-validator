import { AmbiguityType, Severity, DeviationDirection } from './caliber-rule.model';

/**
 * 检测到的单个歧义点
 */
export interface CaliberMismatch {
  indicator_name: string;              // 指标名称
  dept: string;                        // 科室
  month: string;                       // 月份
  ambiguity_type: AmbiguityType;       // 歧义类型
  his_value: number;                   // HIS数值
  qc_value: number;                    // 质控数值
  nhc_value?: number;                  // 卫健委参考值（如果有）
  deviation: DeviationDirection;       // 偏离方向
  deviation_rate: number;             // 偏离率（百分比）
  severity: Severity;                  // 严重度
  explanation: string;                // 歧义解释
  suggestion?: string;                 // 修改建议
}

/**
 * 检测结果
 */
export interface DetectionResult {
  total_ambiguities: number;           // 总歧义数
  critical_count: number;              // 严重歧义数
  warning_count: number;               // 警告歧义数
  hint_count: number;                 // 提示歧义数
  mismatches: CaliberMismatch[];       // 歧义明细
  detected_at: string;                // 检测时间
}

/**
 * 按科室维度汇总
 */
export interface DeptSummary {
  dept: string;
  ambiguity_count: number;
  critical_count: number;
  warning_count: number;
  indicators: string[];
}

/**
 * 按指标维度汇总
 */
export interface IndicatorSummary {
  indicator_name: string;
  ambiguity_count: number;
  critical_count: number;
  depts: string[];
  avg_deviation_rate: number;
}

/**
 * 按歧义类型维度汇总
 */
export interface TypeSummary {
  ambiguity_type: AmbiguityType;
  count: number;
  indicators: string[];
  avg_severity: number;
}

/**
 * 检测报告
 */
export interface DetectionReport {
  detection_result: DetectionResult;
  dept_summaries: DeptSummary[];
  indicator_summaries: IndicatorSummary[];
  type_summaries: TypeSummary[];
  overall_risk_score: number;          // 总体风险评分（0-100）
  generated_at: string;               // 报告生成时间
}