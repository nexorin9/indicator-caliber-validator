import * as fs from 'fs';
import * as path from 'path';

/**
 * 配置加载器错误类
 */
export class ConfigLoaderError extends Error {
  constructor(message: string, public file?: string) {
    super(message);
    this.name = 'ConfigLoaderError';
  }
}

/**
 * CLI 配置接口
 */
export interface CliConfig {
  rules_path?: string;
  his_data?: string;
  qc_data?: string;
  output_dir?: string;
  format?: string[];
  html_template?: string;
  verbose?: boolean;
  json?: boolean;
  no_html?: boolean;
  no_csv?: boolean;
}

/**
 * 配置加载器
 * 支持从 JSON 文件加载 CLI 配置
 */
export class ConfigLoader {
  /**
   * 加载配置文件
   * @param configPath 配置文件路径
   */
  load(configPath: string): CliConfig {
    if (!fs.existsSync(configPath)) {
      throw new ConfigLoaderError(`配置文件不存在: ${configPath}`, configPath);
    }

    try {
      const content = fs.readFileSync(configPath, 'utf8');
      const config = JSON.parse(content);

      // 验证配置
      this.validate(config);

      return config;
    } catch (error) {
      if (error instanceof ConfigLoaderError) {
        throw error;
      }
      throw new ConfigLoaderError(
        `无法解析配置文件 ${configPath}: ${(error as Error).message}`,
        configPath
      );
    }
  }

  /**
   * 验证配置
   */
  private validate(config: any): void {
    if (typeof config !== 'object' || config === null) {
      throw new ConfigLoaderError('配置文件格式错误：期望 JSON 对象');
    }
  }

  /**
   * 检查配置文件是否存在
   */
  exists(configPath: string): boolean {
    return fs.existsSync(configPath);
  }

  /**
   * 获取默认配置
   */
  getDefaultConfig(): CliConfig {
    return {
      output_dir: 'output',
      format: ['html', 'csv'],
      verbose: false,
      json: false,
      no_html: false,
      no_csv: false
    };
  }

  /**
   * 合并配置（命令行参数优先于配置文件）
   */
  merge(config: CliConfig, cliArgs: CliConfig): CliConfig {
    const merged = { ...config };

    for (const [key, value] of Object.entries(cliArgs)) {
      if (value !== undefined && value !== null) {
        (merged as any)[key] = value;
      }
    }

    return merged;
  }

  /**
   * 生成示例配置文件
   */
  generateExampleConfig(): string {
    const example: CliConfig = {
      rules_path: 'rules/examples',
      his_data: 'data/his-sample-data.csv',
      qc_data: 'data/qc-sample-data.csv',
      output_dir: 'output',
      format: ['html', 'csv']
    };

    return JSON.stringify(example, null, 2);
  }
}