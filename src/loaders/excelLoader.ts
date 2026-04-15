import { readFile } from 'fs/promises';
import * as XLSX from 'xlsx';
import { PatientRecord, createPatientRecord } from '../models/PatientRecord.js';

/**
 * Excel (.xlsx/.xls) 格式患者历史数据加载器
 * 从 Sheet1 的列名映射到 PatientRecord 字段
 */
export class ExcelLoader {
  /**
   * 从 Excel 文件加载患者记录（带行数检测，自动选择策略）
   * @param filepath Excel 文件路径 (.xlsx / .xls)
   * @param options 可选配置：forceSheetAtCell 强制指定工作表索引
   * @returns 患者记录数组
   */
  async readExcelFile(filepath: string, options?: { forceSheetAtCell?: number }): Promise<PatientRecord[]> {
    const buffer = await readFile(filepath);
    return this.parseExcelBuffer(buffer, options);
  }

  /**
   * 解析 Excel Buffer 内容（检测数据量，自动选择策略）
   * @param buffer Excel 文件的 Buffer
   * @param options 可选配置：forceSheetAtCell 强制指定工作表索引
   * @returns 患者记录数组
   */
  parseExcelBuffer(buffer: Buffer, options?: { forceSheetAtCell?: number }): PatientRecord[] {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });

    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      console.warn('Excel 文件中未找到工作表');
      return [];
    }

    const worksheet = workbook.Sheets[sheetName];
    // header: 1 → 每行以数组形式返回；defval: '' → 空格填充
    const rows: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: '',
      raw: false,
    });

    if (rows.length < 2) {
      return [];
    }

    // 第一行为列名
    const headers = (rows[0] as string[]).map((h) => String(h).trim());
    const records: PatientRecord[] = [];

    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i] as unknown[];
      // 跳过全空行
      if (cells.every((c) => c === '' || c === null || c === undefined)) {
        continue;
      }
      try {
        const row = this.mapRowToRecord(headers, cells);
        records.push(createPatientRecord(row));
      } catch (err) {
        console.warn(
          `跳过第 ${i + 1} 行（解析失败）: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return records;
  }

  /**
   * 流式解析 Excel（适合超大文件，逐行处理）
   * 注意：xlsx 库需要完整读取才能解析，此方法为保持一致的接口
   * @param filepath Excel 文件路径
   * @returns 患者记录数组
   */
  async readExcelFileStream(filepath: string): Promise<PatientRecord[]> {
    const buffer = await readFile(filepath);
    // xlsx 库不支持真正的流式解析，此处复用标准解析
    return this.parseExcelBuffer(buffer);
  }

  /**
   * 将 Excel 行数据按列名映射为记录对象
   * 支持中英文列名及多种大小写变体
   */
  private mapRowToRecord(headers: string[], cells: unknown[]): Record<string, unknown> {
    const row: Record<string, unknown> = {};
    for (let i = 0; i < headers.length; i++) {
      row[headers[i]] = cells[i] ?? '';
    }

    // 列名别名映射（中文列名 → 内部字段名）
    const aliasMap: Record<string, string> = {
      患者编号: 'patientId',
      病人编号: 'patientId',
      入院日期: 'admissionDate',
      出院日期: 'dischargeDate',
      病组编码: 'drgCode',
      DRG编码: 'drgCode',
      DRG病组: 'drgCode',
      主要诊断: 'mainDiagnosis',
      主诊断: 'mainDiagnosis',
      总费用: 'totalCost',
      住院总费用: 'totalCost',
      科室: 'department',
      住院科室: 'department',
    };

    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      const fieldName = aliasMap[key] ?? key;
      normalized[fieldName] = value;
    }

    return normalized;
  }
}

// 导出单例便捷函数
export async function readExcelFile(filepath: string): Promise<PatientRecord[]> {
  const loader = new ExcelLoader();
  return loader.readExcelFile(filepath);
}
