/**
 * 歧义类型枚举
 */
export enum AmbiguityType {
  TIME_WINDOW = 'time_window',       // 时间窗口不一致
  DENOMINATOR = 'denominator',       // 分母统计口径不一致
  NUMERATOR = 'numerator',           // 分子定义不一致
  THRESHOLD = 'threshold',           // 阈值定义不一致
  INCLUSION = 'inclusion',           // 包含范围不一致
  EXCLUSION = 'exclusion',           // 排除范围不一致
  CALCULATION = 'calculation'        // 计算方式不一致
}

/**
 * 严重度等级
 */
export enum Severity {
  HINT = 'hint',           // 提示（偏离 <10%）
  WARNING = 'warning',      // 警告（偏离 10-30%）
  CRITICAL = 'critical'    // 严重（偏离 >30%）
}

/**
 * 歧义方向
 */
export enum DeviationDirection {
  HIGH = 'high',           // 高报
  LOW = 'low',             // 低报
  INVERTED = 'inverted'    // 口径倒置
}

/**
 * 口径规则定义
 */
export interface CaliberRule {
  indicator_name: string;        // 指标名称
  nhc_definition: string;        // 卫健委口径定义
  his_definition: string;        // HIS系统口径定义
  qc_definition: string;         // 质控系统口径定义
  ambiguity_type: AmbiguityType; // 歧义类型
  description: string;           // 歧义描述
  explanation?: string;          // 歧义解释说明
  severity?: Severity;           // 严重度
  his_deviation?: string;        // HIS口径可能的偏离方向
  qc_deviation?: string;         // 质控口径可能的偏离方向
}

/**
 * 规则库索引条目
 */
export interface RuleIndexEntry {
  file: string;                 // 规则文件名
  indicator_name: string;        // 指标名称
  ambiguity_type: AmbiguityType; // 歧义类型
  severity?: Severity;           // 严重度
}

/**
 * 规则库索引
 */
export interface RuleIndex {
  version: string;
  description: string;
  rules: RuleIndexEntry[];
}