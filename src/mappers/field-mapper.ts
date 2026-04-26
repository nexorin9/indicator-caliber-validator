import { FieldMappingConfig } from '../models';
import { LoadedData, DataRecord } from '../loaders';

/**
 * 字段映射器错误类
 */
export class FieldMapperError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FieldMapperError';
  }
}

/**
 * 字段映射结果
 */
export interface FieldMappingResult {
  success: boolean;
  mappedFields: Map<string, string>;  // 原始字段 -> 映射后字段
  unmappedFields: string[];           // 无法映射的字段
  confidence: number;                 // 映射置信度 (0-1)
}

/**
 * 数据源字段映射器
 * 将 HIS 数据字段映射到口径规则中的指标名称
 */
export class FieldMapper {
  private standardIndicators: string[];
  private hisToStandard: Map<string, string>;
  private qcToStandard: Map<string, string>;

  constructor(mappingConfig?: FieldMappingConfig) {
    this.hisToStandard = new Map();
    this.qcToStandard = new Map();

    if (mappingConfig) {
      this.standardIndicators = mappingConfig.standard_indicators || [];
      // 初始化 HIS 到标准字段的映射
      for (const [hisField, standardField] of Object.entries(mappingConfig.his_to_standard)) {
        this.hisToStandard.set(hisField, standardField);
      }
      // 初始化质控到标准字段的映射
      for (const [qcField, standardField] of Object.entries(mappingConfig.qc_to_standard)) {
        this.qcToStandard.set(qcField, standardField);
      }
    } else {
      // 默认标准指标列表
      this.standardIndicators = [
        '手术并发症次数',
        '手术总病例数',
        '院感例数',
        '出院总病例数',
        '再入院次数',
        '住院超30天例数',
        '手术病例数',
        '术后72h并发症数',
        '院感监测例数',
        '监测覆盖病例数',
        '7天再入院数',
        '在院病例数'
      ];

      // 默认 HIS 字段映射
      this.initDefaultMappings();
    }
  }

  /**
   * 初始化默认映射
   */
  private initDefaultMappings(): void {
    // HIS 字段映射
    const defaultHisMappings: Record<string, string> = {
      '手术并发症次数': '手术并发症次数',
      '手术并发症': '手术并发症次数',
      '并发症次数': '手术并发症次数',
      '手术总病例数': '手术总病例数',
      '总手术病例数': '手术总病例数',
      '院感例数': '院感例数',
      '医院感染': '院感例数',
      '感染例数': '院感例数',
      '出院总病例数': '出院总病例数',
      '出院病例数': '出院总病例数',
      '再入院次数': '再入院次数',
      '再入院': '再入院次数',
      '住院超30天例数': '住院超30天例数',
      '超30天例数': '住院超30天例数',
      '手术病例数': '手术病例数',
      '手术患者数': '手术病例数'
    };

    for (const [hisField, standardField] of Object.entries(defaultHisMappings)) {
      this.hisToStandard.set(hisField, standardField);
    }

    // 质控字段映射
    const defaultQcMappings: Record<string, string> = {
      '术后72h并发症数': '术后72h并发症数',
      '72h并发症': '术后72h并发症数',
      '手术总病例数': '手术总病例数',
      '院感监测例数': '院感监测例数',
      '监测感染例数': '院感监测例数',
      '监测覆盖病例数': '监测覆盖病例数',
      '7天再入院数': '7天再入院数',
      '再入院7天': '7天再入院数',
      '出院病例数': '出院病例数',
      '住院超30天数': '住院超30天数',
      '在院病例数': '在院病例数'
    };

    for (const [qcField, standardField] of Object.entries(defaultQcMappings)) {
      this.qcToStandard.set(qcField, standardField);
    }
  }

  /**
   * 映射数据字段
   * @param data 加载的数据
   * @param source 数据来源 ('his' | 'qc')
   */
  mapFields(data: LoadedData, source: 'his' | 'qc'): FieldMappingResult {
    const mapping = source === 'his' ? this.hisToStandard : this.qcToStandard;
    const mappedFields = new Map<string, string>();
    const unmappedFields: string[] = [];

    for (const header of data.headers) {
      const normalizedHeader = this.normalizeFieldName(header);

      // 先尝试精确映射
      let mapped = mapping.get(header) || mapping.get(normalizedHeader);

      // 如果没有精确匹配，尝试自动匹配
      if (!mapped) {
        mapped = this.fuzzyMatch(header, Array.from(mapping.keys()));
      }

      if (mapped) {
        mappedFields.set(header, mapped);
      } else {
        // 检查是否可以直接映射为标准指标名
        const standardMatch = this.matchToStandard(header);
        if (standardMatch) {
          mappedFields.set(header, standardMatch);
        } else {
          unmappedFields.push(header);
        }
      }
    }

    const confidence = data.headers.length > 0
      ? (data.headers.length - unmappedFields.length) / data.headers.length
      : 0;

    return {
      success: unmappedFields.length === 0,
      mappedFields,
      unmappedFields,
      confidence
    };
  }

  /**
   * 映射数据记录
   * @param records 原始数据记录
   * @param fieldMapping 字段映射关系
   */
  mapRecords(records: DataRecord[], fieldMapping: Map<string, string>): DataRecord[] {
    return records.map(record => {
      const mappedRecord: DataRecord = {};

      for (const [originalField, value] of Object.entries(record)) {
        const mappedField = fieldMapping.get(originalField);
        if (mappedField) {
          mappedRecord[mappedField] = value;
        } else {
          // 保留未映射的字段
          mappedRecord[originalField] = value;
        }
      }

      return mappedRecord;
    });
  }

  /**
   * 模糊匹配字段名
   */
  private fuzzyMatch(fieldName: string, candidates: string[]): string | undefined {
    const normalized = this.normalizeFieldName(fieldName);

    // 精确匹配标准化后的字段名
    for (const candidate of candidates) {
      if (this.normalizeFieldName(candidate) === normalized) {
        return this.hisToStandard.get(candidate) || this.qcToStandard.get(candidate);
      }
    }

    // 部分匹配
    for (const candidate of candidates) {
      const candNormalized = this.normalizeFieldName(candidate);
      if (normalized.includes(candNormalized) || candNormalized.includes(normalized)) {
        return this.hisToStandard.get(candidate) || this.qcToStandard.get(candidate);
      }
    }

    // 关键词匹配
    const keywords = this.extractKeywords(fieldName);
    for (const candidate of candidates) {
      const candKeywords = this.extractKeywords(candidate);
      const overlap = keywords.filter(k => candKeywords.includes(k));
      if (overlap.length >= Math.min(keywords.length, candKeywords.length) * 0.6) {
        return this.hisToStandard.get(candidate) || this.qcToStandard.get(candidate);
      }
    }

    return undefined;
  }

  /**
   * 标准化字段名
   */
  private normalizeFieldName(fieldName: string): string {
    return fieldName
      .trim()
      .replace(/\s+/g, '')
      .replace(/[（(].*[）)]/g, '')
      .replace(/[【\[].*[]】]/g, '');
  }

  /**
   * 提取关键词
   */
  private extractKeywords(fieldName: string): string[] {
    return fieldName
      .replace(/[（(].*[）)]/g, '')
      .replace(/[【\[].*[]】]/g, '')
      .split(/[\s,_，。]+/)
      .filter(k => k.length > 0);
  }

  /**
   * 匹配到标准指标
   */
  private matchToStandard(fieldName: string): string | undefined {
    const normalized = this.normalizeFieldName(fieldName);

    for (const indicator of this.standardIndicators) {
      if (this.normalizeFieldName(indicator) === normalized) {
        return indicator;
      }
    }

    return undefined;
  }

  /**
   * 获取字段映射配置
   */
  getMappingConfig(): FieldMappingConfig {
    return {
      his_to_standard: Object.fromEntries(this.hisToStandard),
      qc_to_standard: Object.fromEntries(this.qcToStandard),
      standard_indicators: this.standardIndicators
    };
  }
}