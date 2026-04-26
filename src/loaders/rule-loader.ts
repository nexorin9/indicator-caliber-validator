import * as fs from 'fs';
import * as path from 'path';
import YAML from 'yaml';
import { CaliberRule, RuleIndex, AmbiguityType, Severity } from '../models';

/**
 * 规则加载器错误类
 */
export class RuleLoaderError extends Error {
  constructor(message: string, public file?: string) {
    super(message);
    this.name = 'RuleLoaderError';
  }
}

/**
 * 规则加载器
 * 支持从 YAML 和 JSON 文件加载口径规则
 */
export class RuleLoader {
  private loadedRules: Map<string, CaliberRule> = new Map();
  private ruleIndex: RuleIndex | null = null;

  /**
   * 加载规则文件
   * @param filePath 规则文件路径
   */
  async loadFile(filePath: string): Promise<CaliberRule[]> {
    let content: string;
    const ext = path.extname(filePath).toLowerCase();
    try {
      content = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      throw new RuleLoaderError(
        `Failed to read rule file ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }

    try {
      let rules: CaliberRule[];

      if (ext === '.yaml' || ext === '.yml') {
        rules = this.parseYAML(content, filePath);
      } else if (ext === '.json') {
        rules = this.parseJSON(content, filePath);
      } else {
        throw new RuleLoaderError(`Unsupported file format: ${ext}`, filePath);
      }

      // 校验规则
      rules.forEach(rule => this.validateRule(rule));

      // 存储已加载的规则
      rules.forEach(rule => {
        this.loadedRules.set(`${rule.indicator_name}`, rule);
      });

      return rules;
    } catch (error) {
      if (error instanceof RuleLoaderError) {
        throw error;
      }
      throw new RuleLoaderError(
        `Failed to load rule file ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 从目录加载所有规则
   * @param dirPath 规则目录路径
   */
  async loadFromDirectory(dirPath: string): Promise<CaliberRule[]> {
    const allRules: CaliberRule[] = [];

    // 首先尝试加载 index.json
    const indexPath = path.join(dirPath, 'index.json');
    if (fs.existsSync(indexPath)) {
      const indexContent = fs.readFileSync(indexPath, 'utf8');
      this.ruleIndex = JSON.parse(indexContent);

      // 根据索引加载规则文件
      if (this.ruleIndex?.rules) {
        for (const entry of this.ruleIndex.rules) {
          const rulePath = path.join(dirPath, entry.file);
          if (fs.existsSync(rulePath)) {
            const rules = await this.loadFile(rulePath);
            allRules.push(...rules);
          } else {
            console.warn(`Rule file not found: ${rulePath}`);
          }
        }
      }
    } else {
      // 没有索引文件，加载目录下所有 yaml/json 文件
      if (!fs.existsSync(dirPath)) {
        // 目录不存在，返回空规则列表
        return [];
      }
      const files = fs.readdirSync(dirPath);
      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stat = fs.statSync(filePath);

        if (stat.isFile() && /\.(ya?ml|json)$/i.test(file)) {
          try {
            const rules = await this.loadFile(filePath);
            allRules.push(...rules);
          } catch (error) {
            console.warn(`Failed to load ${file}: ${(error as Error).message}`);
          }
        }
      }
    }

    return allRules;
  }

  /**
   * 获取已加载的规则
   */
  getLoadedRules(): CaliberRule[] {
    return Array.from(this.loadedRules.values());
  }

  /**
   * 根据指标名称获取规则
   */
  getRuleByIndicator(indicatorName: string): CaliberRule | undefined {
    return this.loadedRules.get(indicatorName);
  }

  /**
   * 解析 YAML 格式
   */
  private parseYAML(content: string, filePath: string): CaliberRule[] {
    try {
      const data = YAML.parse(content);

      // 如果是数组，直接返回
      if (Array.isArray(data)) {
        return data.map(item => this.normalizeRule(item));
      }

      // 如果是单个规则对象
      if (data.indicator_name) {
        return [this.normalizeRule(data)];
      }

      throw new RuleLoaderError(`Invalid YAML structure in ${filePath}`, filePath);
    } catch (error) {
      if (error instanceof RuleLoaderError) {
        throw error;
      }
      throw new RuleLoaderError(
        `Failed to parse YAML ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 解析 JSON 格式
   */
  private parseJSON(content: string, filePath: string): CaliberRule[] {
    try {
      const data = JSON.parse(content);

      // 如果是数组，直接返回
      if (Array.isArray(data)) {
        return data.map(item => this.normalizeRule(item));
      }

      // 如果是单个规则对象
      if (data.indicator_name) {
        return [this.normalizeRule(data)];
      }

      // 如果是规则库索引，返回空（索引由 loadFromDirectory 处理）
      if (data.version && data.rules) {
        return [];
      }

      throw new RuleLoaderError(`Invalid JSON structure in ${filePath}`, filePath);
    } catch (error) {
      if (error instanceof RuleLoaderError) {
        throw error;
      }
      throw new RuleLoaderError(
        `Failed to parse JSON ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 标准化规则对象
   */
  private normalizeRule(data: any): CaliberRule {
    return {
      indicator_name: data.indicator_name || '',
      nhc_definition: data.nhc_definition || '',
      his_definition: data.his_definition || '',
      qc_definition: data.qc_definition || '',
      ambiguity_type: this.parseAmbiguityType(data.ambiguity_type),
      description: data.description || '',
      explanation: data.explanation,
      severity: this.parseSeverity(data.severity),
      his_deviation: data.his_deviation,
      qc_deviation: data.qc_deviation
    };
  }

  /**
   * 校验规则
   */
  private validateRule(rule: CaliberRule): void {
    const errors: string[] = [];

    if (!rule.indicator_name) {
      errors.push('indicator_name is required');
    }
    if (!rule.nhc_definition) {
      errors.push('nhc_definition is required');
    }
    if (!rule.his_definition) {
      errors.push('his_definition is required');
    }
    if (!rule.qc_definition) {
      errors.push('qc_definition is required');
    }
    if (!rule.ambiguity_type) {
      errors.push('ambiguity_type is required');
    }
    if (!rule.description) {
      errors.push('description is required');
    }

    // 校验 ambiguity_type 枚举值
    const validTypes = Object.values(AmbiguityType);
    if (rule.ambiguity_type && !validTypes.includes(rule.ambiguity_type)) {
      errors.push(`Invalid ambiguity_type: ${rule.ambiguity_type}`);
    }

    if (errors.length > 0) {
      throw new RuleLoaderError(
        `Invalid rule "${rule.indicator_name}": ${errors.join(', ')}`
      );
    }
  }

  /**
   * 解析歧义类型
   */
  private parseAmbiguityType(value: string): AmbiguityType {
    if (!value) return AmbiguityType.CALCULATION;

    const normalized = value.toLowerCase().trim();
    const typeMap: Record<string, AmbiguityType> = {
      'time_window': AmbiguityType.TIME_WINDOW,
      'denominator': AmbiguityType.DENOMINATOR,
      'numerator': AmbiguityType.NUMERATOR,
      'threshold': AmbiguityType.THRESHOLD,
      'inclusion': AmbiguityType.INCLUSION,
      'exclusion': AmbiguityType.EXCLUSION,
      'calculation': AmbiguityType.CALCULATION
    };

    return typeMap[normalized] || AmbiguityType.CALCULATION;
  }

  /**
   * 解析严重度
   */
  private parseSeverity(value: string): Severity | undefined {
    if (!value) return undefined;

    const normalized = value.toLowerCase().trim();
    const severityMap: Record<string, Severity> = {
      'hint': Severity.HINT,
      'warning': Severity.WARNING,
      'critical': Severity.CRITICAL
    };

    return severityMap[normalized];
  }
}