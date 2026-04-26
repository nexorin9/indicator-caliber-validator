import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';

/**
 * 数据加载器错误类
 */
export class DataLoaderError extends Error {
  constructor(message: string, public file?: string) {
    super(message);
    this.name = 'DataLoaderError';
  }
}

/**
 * 数据记录类型
 */
export interface DataRecord {
  [key: string]: string | number | boolean | null;
}

/**
 * 加载的数据结果
 */
export interface LoadedData {
  records: DataRecord[];
  headers: string[];
  source: string;
  recordCount: number;
}

/**
 * 数据源加载器
 * 支持 CSV、JSON 格式的数据文件
 */
export class DataLoader {
  /**
   * 加载数据文件
   * @param filePath 文件路径
   */
  async loadFile(filePath: string): Promise<LoadedData> {
    const ext = path.extname(filePath).toLowerCase();

    if (!fs.existsSync(filePath)) {
      throw new DataLoaderError(`File not found: ${filePath}`, filePath);
    }

    const content = fs.readFileSync(filePath, 'utf8');

    try {
      let data: LoadedData;

      if (ext === '.csv') {
        data = this.parseCSV(content, filePath);
      } else if (ext === '.json') {
        data = this.parseJSON(content, filePath);
      } else {
        throw new DataLoaderError(`Unsupported file format: ${ext}`, filePath);
      }

      // 标准化字段名
      data.records = data.records.map(record => this.normalizeFields(record));

      return data;
    } catch (error) {
      if (error instanceof DataLoaderError) {
        throw error;
      }
      throw new DataLoaderError(
        `Failed to load data file ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 加载多个数据文件
   * @param filePaths 文件路径数组
   */
  async loadFiles(filePaths: string[]): Promise<LoadedData[]> {
    const results: LoadedData[] = [];

    for (const filePath of filePaths) {
      try {
        const data = await this.loadFile(filePath);
        results.push(data);
      } catch (error) {
        console.warn(`Failed to load ${filePath}: ${(error as Error).message}`);
      }
    }

    return results;
  }

  /**
   * 解析 CSV 格式
   */
  private parseCSV(content: string, filePath: string): LoadedData {
    try {
      const records = parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true
      }) as DataRecord[];

      const headers = records.length > 0 ? Object.keys(records[0]) : [];

      return {
        records,
        headers,
        source: filePath,
        recordCount: records.length
      };
    } catch (error) {
      throw new DataLoaderError(
        `Failed to parse CSV ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 解析 JSON 格式
   */
  private parseJSON(content: string, filePath: string): LoadedData {
    try {
      const data = JSON.parse(content);

      let records: DataRecord[];

      if (Array.isArray(data)) {
        records = data;
      } else if (data.records && Array.isArray(data.records)) {
        records = data.records;
      } else if (data.data && Array.isArray(data.data)) {
        records = data.data;
      } else if (data.departments && Array.isArray(data.departments)) {
        records = data.departments;
      } else {
        throw new DataLoaderError(
          `Invalid JSON structure in ${filePath}: expected array or object with records/data property`,
          filePath
        );
      }

      const headers = records.length > 0 ? Object.keys(records[0]) : [];

      return {
        records,
        headers,
        source: filePath,
        recordCount: records.length
      };
    } catch (error) {
      if (error instanceof DataLoaderError) {
        throw error;
      }
      throw new DataLoaderError(
        `Failed to parse JSON ${filePath}: ${(error as Error).message}`,
        filePath
      );
    }
  }

  /**
   * 标准化字段名
   * - 去除前后空格
   * - 统一编码
   * - 去除括号及其内容
   */
  private normalizeFields(record: DataRecord): DataRecord {
    const normalized: DataRecord = {};

    for (const [key, value] of Object.entries(record)) {
      const normalizedKey = this.normalizeFieldName(key);
      normalized[normalizedKey] = value;
    }

    return normalized;
  }

  /**
   * 标准化字段名
   */
  private normalizeFieldName(fieldName: string): string {
    return fieldName
      .trim()                           // 去除前后空格
      .replace(/\s+/g, '')              // 去除中间多余空格
      .replace(/[（(].*[）)]/g, '')     // 去除括号及其内容
      .replace(/[【\[].*[]】]/g, '');   // 去除方括号及其内容
  }

  /**
   * 验证必填字段
   */
  validateRequiredFields(data: LoadedData, requiredFields: string[]): string[] {
    const missingFields: string[] = [];

    for (const field of requiredFields) {
      const normalizedField = this.normalizeFieldName(field);
      if (!data.headers.some(h => this.normalizeFieldName(h) === normalizedField)) {
        missingFields.push(field);
      }
    }

    return missingFields;
  }
}