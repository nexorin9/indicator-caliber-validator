/**
 * 指标定义
 */
export interface IndicatorDefinition {
  name: string;                  // 指标名称
  unit?: string;                 // 单位
  description?: string;           // 指标描述
  calculation_method?: string;   // 计算方式
}

/**
 * 数据源中的指标字段
 */
export interface IndicatorField {
  original_name: string;         // 原始字段名
  mapped_name: string;           // 映射后的指标名
  value: number;                 // 指标值
  source: 'his' | 'qc';          // 数据来源
  dept?: string;                 // 科室
  month?: string;                // 月份
}

/**
 * 指标映射配置
 */
export interface FieldMappingConfig {
  his_to_standard: Record<string, string>;  // HIS字段到标准字段的映射
  qc_to_standard: Record<string, string>;   // 质控字段到标准字段的映射
  standard_indicators: string[];            // 标准指标名称列表
}