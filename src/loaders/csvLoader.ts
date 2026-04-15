import { createReadStream } from 'fs';
import { readFile } from 'fs/promises';
import { createInterface } from 'readline';
import { PatientRecord, createPatientRecord } from '../models/PatientRecord.js';

/**
 * CSV格式患者历史数据加载器
 * 按列索引映射：0→patientId, 1→admissionDate, 2→dischargeDate, 3→drgCode, 4→mainDiagnosis, 5→totalCost, 6→department
 */
export class CsvLoader {
  /**
   * 从CSV文件加载患者记录（自动选择流式或全量）
   * @param filepath CSV文件路径
   * @param options 可选配置：streamThreshold 大文件行数阈值（默认5000）
   * @returns 患者记录数组
   */
  async readCsvFile(filepath: string, options?: { streamThreshold?: number }): Promise<PatientRecord[]> {
    const { streamThreshold = 5000 } = options ?? {};
    const content = await readFile(filepath, 'utf-8');
    const lineCount = content.split(/\r?\n/).length;

    // 大文件使用流式处理，避免内存峰值
    if (lineCount > streamThreshold) {
      return this.readCsvFileStream(filepath);
    }
    // 小文件直接复用已读取的 content，避免重复 I/O
    return this.parseCsvContent(content);
  }

  /**
   * 流式读取CSV文件（逐行处理，内存友好）
   * @param filepath CSV文件路径
   * @returns 患者记录数组
   */
  private async readCsvFileStream(filepath: string): Promise<PatientRecord[]> {
    const records: PatientRecord[] = [];
    const fileStream = createReadStream(filepath, { encoding: 'utf-8' });
    const rl = createInterface({ input: fileStream, crlfDelay: Infinity });

    let isFirstLine = true;
    let lineIndex = 0;

    for await (const line of rl) {
      lineIndex++;
      if (isFirstLine) {
        isFirstLine = false;
        continue; // 跳过表头
      }

      const trimmed = line.trim();
      if (!trimmed) continue;

      try {
        const values = this.parseLine(line);
        const row = this.mapToRecord(values);
        records.push(createPatientRecord(row));
      } catch (err) {
        console.warn(`跳过第 ${lineIndex} 行（解析失败）: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return records;
  }

  /**
   * 解析CSV内容
   * @param content CSV字符串内容
   * @returns 患者记录数组
   */
  parseCsvContent(content: string): PatientRecord[] {
    const lines = content.trim().split(/\r?\n/);

    if (lines.length < 2) {
      return [];
    }

    // 跳过表头，第一行为数据
    const dataLines = lines.slice(1);
    const records: PatientRecord[] = [];

    for (let i = 0; i < dataLines.length; i++) {
      const line = dataLines[i].trim();
      if (!line) continue;

      try {
        const values = this.parseLine(line);
        const row = this.mapToRecord(values);
        records.push(createPatientRecord(row));
      } catch (err) {
        // 跳过解析失败的行，记录警告
        console.warn(`跳过第 ${i + 2} 行（解析失败）: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return records;
  }

  /**
   * 解析单行CSV，处理引号包围的值
   * @param line 原始行
   * @returns 值数组
   */
  private parseLine(line: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const nextChar = line[i + 1];

      if (inQuotes) {
        if (char === '"' && nextChar === '"') {
          // 转义的双引号
          current += '"';
          i++;
        } else if (char === '"') {
          // 结束引号
          inQuotes = false;
        } else {
          current += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',') {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
    }

    // 最后一个字段
    values.push(current.trim());
    return values;
  }

  /**
   * 将列索引映射到记录对象
   * 0→patientId, 1→admissionDate, 2→dischargeDate, 3→drgCode, 4→mainDiagnosis, 5→totalCost, 6→department
   */
  private mapToRecord(values: string[]): Record<string, unknown> {
    return {
      patientId: values[0] ?? '',
      admissionDate: values[1] ?? '',
      dischargeDate: values[2] ?? '',
      drgCode: values[3] ?? '',
      mainDiagnosis: values[4] ?? '',
      totalCost: values[5] ?? '0',
      department: values[6] ?? '',
    };
  }
}

// 导出单例便捷函数
export async function readCsvFile(filepath: string): Promise<PatientRecord[]> {
  const loader = new CsvLoader();
  return loader.readCsvFile(filepath);
}
