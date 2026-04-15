import { readFile } from 'fs/promises';
import { PatientRecord, createPatientRecord } from '../models/PatientRecord.js';

/**
 * JSON 格式患者历史数据加载器
 * 支持两种格式：
 * 1. JSON 数组格式：[{"patientId": "...", ...}, ...]
 * 2. JSON Lines 格式：每行一个 JSON 对象 {"patientId": "..."}\n{"patientId": "..."}
 */
export class JsonLoader {
  /**
   * 从 JSON 文件加载患者记录
   * @param filepath JSON 文件路径
   * @returns 患者记录数组
   */
  async readJsonFile(filepath: string): Promise<PatientRecord[]> {
    const content = await readFile(filepath, 'utf-8');
    return this.parseJsonContent(content);
  }

  /**
   * 解析 JSON 内容
   * @param content JSON 字符串内容
   * @returns 患者记录数组
   */
  parseJsonContent(content: string): PatientRecord[] {
    const trimmed = content.trim();

    if (!trimmed) {
      return [];
    }

    // 判断是 JSON Lines 还是 JSON 数组
    if (trimmed.startsWith('[')) {
      return this.parseJsonArray(trimmed);
    } else {
      return this.parseJsonLines(trimmed);
    }
  }

  /**
   * 解析 JSON 数组格式
   */
  private parseJsonArray(content: string): PatientRecord[] {
    try {
      const data = JSON.parse(content);
      if (!Array.isArray(data)) {
        console.warn('JSON 内容不是数组格式');
        return [];
      }

      const records: PatientRecord[] = [];
      for (let i = 0; i < data.length; i++) {
        try {
          const row = this.normalizeRecord(data[i]);
          records.push(createPatientRecord(row));
        } catch (err) {
          console.warn(
            `跳过第 ${i + 1} 条记录（解析失败）: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
      return records;
    } catch (err) {
      console.warn(`JSON 数组解析失败: ${err instanceof Error ? err.message : String(err)}`);
      return [];
    }
  }

  /**
   * 解析 JSON Lines 格式（每行一个 JSON 对象）
   */
  private parseJsonLines(content: string): PatientRecord[] {
    const lines = content.split(/\r?\n/).filter((line) => line.trim());
    const records: PatientRecord[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      try {
        const data = JSON.parse(line);
        const row = this.normalizeRecord(data);
        records.push(createPatientRecord(row));
      } catch (err) {
        console.warn(
          `跳过第 ${i + 1} 行（JSON Lines 解析失败）: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return records;
  }

  /**
   * 规范化记录字段名（支持中英文列名及多种大小写变体）
   */
  private normalizeRecord(data: unknown): Record<string, unknown> {
    if (typeof data !== 'object' || data === null) {
      throw new Error('JSON 对象格式无效');
    }

    const obj = data as Record<string, unknown>;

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
    for (const [key, value] of Object.entries(obj)) {
      const fieldName = aliasMap[key] ?? key;
      normalized[fieldName] = value;
    }

    return normalized;
  }
}

// 导出单例便捷函数
export async function readJsonFile(filepath: string): Promise<PatientRecord[]> {
  const loader = new JsonLoader();
  return loader.readJsonFile(filepath);
}
