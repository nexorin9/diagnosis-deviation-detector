import { extname } from 'path';
import { CsvLoader } from './csvLoader.js';
import { ExcelLoader } from './excelLoader.js';
import { JsonLoader } from './jsonLoader.js';
import { PatientRecord } from '../models/index.js';
import { validateBatch, PatientRecordValidator } from '../validators/index.js';

/**
 * 支持的文件格式类型
 */
type LoaderType = 'csv' | 'excel' | 'json';

/**
 * 根据文件扩展名检测格式
 * @param filepath 文件路径
 * @returns 格式类型
 */
function detectFormat(filepath: string): LoaderType | null {
  const ext = extname(filepath).toLowerCase();
  switch (ext) {
    case '.csv':
      return 'csv';
    case '.xlsx':
    case '.xls':
    case '.xlsm':
      return 'excel';
    case '.json':
    case '.jsonl':
    case '.ndjson':
      return 'json';
    default:
      return null;
  }
}

/**
 * 统一数据加载器
 * 根据文件扩展名自动选择 CSV/Excel/JSON 加载器
 * 集成数据验证功能，对无效数据生成警告
 */
export class DataLoader {
  private csvLoader = new CsvLoader();
  private excelLoader = new ExcelLoader();
  private jsonLoader = new JsonLoader();
  private validator = new PatientRecordValidator();

  /**
   * 加载患者记录（自动识别文件格式）
   * @param filepath 文件路径
   * @returns 患者记录数组
   */
  async loadRecords(filepath: string): Promise<PatientRecord[]> {
    const format = detectFormat(filepath);

    if (!format) {
      throw new Error(
        `不支持的文件格式：${filepath}\n支持的格式：.csv, .xlsx, .xls, .xlsm, .json, .jsonl, .ndjson`
      );
    }

    let records: PatientRecord[];

    switch (format) {
      case 'csv':
        records = await this.csvLoader.readCsvFile(filepath);
        break;
      case 'excel':
        records = await this.excelLoader.readExcelFile(filepath);
        break;
      case 'json':
        records = await this.jsonLoader.readJsonFile(filepath);
        break;
    }

    // 验证数据完整性
    const validationResult = this.validator.validateBatch(records);

    // 对无效数据生成警告
    if (validationResult.invalid.length > 0) {
      const warning = this.validator.getWarningSummary(validationResult.invalid);
      console.warn(`[DataLoader] 数据验证警告:\n${warning}`);
      console.warn(`[DataLoader] 有效记录: ${validationResult.valid.length} 条，无效记录: ${validationResult.invalid.length} 条`);
    }

    return validationResult.valid;
  }

  /**
   * 获取支持的格式列表
   */
  static getSupportedFormats(): string[] {
    return ['.csv', '.xlsx', '.xls', '.xlsm', '.json', '.jsonl', '.ndjson'];
  }
}

// 导出便捷函数
export async function loadRecords(filepath: string): Promise<PatientRecord[]> {
  const loader = new DataLoader();
  return loader.loadRecords(filepath);
}
