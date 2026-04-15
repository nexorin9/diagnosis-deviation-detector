import { PatientRecord } from '../models/index.js';

/**
 * 验证错误信息
 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * 单条记录验证结果
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

/**
 * 批量验证结果
 */
export interface BatchValidationResult {
  valid: PatientRecord[];
  invalid: { record: unknown; errors: ValidationError[] }[];
}

/**
 * 数据验证器
 * 验证患者记录的完整性、日期格式、数值范围
 * 对无效数据生成警告而非直接拒绝
 */
export class PatientRecordValidator {
  /**
   * 验证单条记录
   * @param record 原始记录（unknown 类型）
   * @returns 验证结果
   */
  validate(record: unknown): ValidationResult {
    const errors: ValidationError[] = [];

    if (!record || typeof record !== 'object') {
      errors.push({ field: 'record', message: '记录格式无效，必须为对象' });
      return { valid: false, errors };
    }

    const obj = record as Record<string, unknown>;

    // 验证 patientId - 必填，非空字符串
    const patientId = obj.patientId ?? obj['patient_id'] ?? obj['PatientId'];
    if (!patientId || String(patientId).trim() === '') {
      errors.push({ field: 'patientId', message: '患者编号为必填项' });
    }

    // 验证 admissionDate - 必填，有效日期
    const admissionDate = obj.admissionDate ?? obj['admission_date'] ?? obj['AdmissionDate'];
    if (!admissionDate) {
      errors.push({ field: 'admissionDate', message: '入院日期为必填项' });
    } else {
      const date = new Date(String(admissionDate));
      if (isNaN(date.getTime())) {
        errors.push({ field: 'admissionDate', message: '入院日期格式无效' });
      }
    }

    // 验证 dischargeDate - 必填，有效日期
    const dischargeDate = obj.dischargeDate ?? obj['discharge_date'] ?? obj['DischargeDate'];
    if (!dischargeDate) {
      errors.push({ field: 'dischargeDate', message: '出院日期为必填项' });
    } else {
      const date = new Date(String(dischargeDate));
      if (isNaN(date.getTime())) {
        errors.push({ field: 'dischargeDate', message: '出院日期格式无效' });
      }
    }

    // 验证日期逻辑：出院日期应 >= 入院日期
    if (admissionDate && dischargeDate) {
      const admission = new Date(String(admissionDate));
      const discharge = new Date(String(dischargeDate));
      if (!isNaN(admission.getTime()) && !isNaN(discharge.getTime())) {
        if (discharge < admission) {
          errors.push({ field: 'dischargeDate', message: '出院日期早于入院日期' });
        }
      }
    }

    // 验证 drgCode - 必填
    const drgCode = obj.drgCode ?? obj['drg_code'] ?? obj['DrgCode'];
    if (!drgCode || String(drgCode).trim() === '') {
      errors.push({ field: 'drgCode', message: '病组编码为必填项' });
    }

    // 验证 mainDiagnosis - 必填
    const mainDiagnosis = obj.mainDiagnosis ?? obj['main_diagnosis'] ?? obj['MainDiagnosis'];
    if (!mainDiagnosis || String(mainDiagnosis).trim() === '') {
      errors.push({ field: 'mainDiagnosis', message: '主要诊断为必填项' });
    }

    // 验证 totalCost - 必填，有效数值，非负
    const totalCost = obj.totalCost ?? obj['total_cost'] ?? obj['TotalCost'];
    if (totalCost === undefined || totalCost === null || totalCost === '') {
      errors.push({ field: 'totalCost', message: '总费用为必填项' });
    } else {
      const cost = Number(totalCost);
      if (isNaN(cost)) {
        errors.push({ field: 'totalCost', message: '总费用必须是有效数字' });
      } else if (cost < 0) {
        errors.push({ field: 'totalCost', message: '总费用不能为负数' });
      } else if (cost > 10000000) {
        errors.push({ field: 'totalCost', message: '总费用异常偏高（超过1000万），请确认' });
      }
    }

    // 验证 department - 必填
    const department = obj.department ?? obj['Department'];
    if (!department || String(department).trim() === '') {
      errors.push({ field: 'department', message: '科室为必填项' });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * 批量验证记录
   * @param records 原始记录数组
   * @returns 分离为有效和无效记录
   */
  validateBatch(records: unknown[]): BatchValidationResult {
    const valid: PatientRecord[] = [];
    const invalid: { record: unknown; errors: ValidationError[] }[] = [];

    for (const record of records) {
      const result = this.validate(record);
      if (result.valid) {
        // 转换为 PatientRecord 类型
        valid.push(createValidatedRecord(record));
      } else {
        invalid.push({ record, errors: result.errors });
      }
    }

    return { valid, invalid };
  }

  /**
   * 获取验证警告摘要
   * @param invalidRecords 无效记录数组
   * @returns 摘要信息
   */
  getWarningSummary(invalidRecords: { record: unknown; errors: ValidationError[] }[]): string {
    const total = invalidRecords.length;
    if (total === 0) return '';

    // 统计各字段错误频率
    const fieldCounts: Record<string, number> = {};
    for (const item of invalidRecords) {
      for (const error of item.errors) {
        fieldCounts[error.field] = (fieldCounts[error.field] || 0) + 1;
      }
    }

    const lines = [`共 ${total} 条记录存在数据问题：`];
    for (const [field, count] of Object.entries(fieldCounts)) {
      const fieldName = this.getFieldChineseName(field);
      lines.push(`  - ${fieldName}: ${count} 条`);
    }

    return lines.join('\n');
  }

  /**
   * 获取字段中文名称
   */
  private getFieldChineseName(field: string): string {
    const names: Record<string, string> = {
      patientId: '患者编号',
      admissionDate: '入院日期',
      dischargeDate: '出院日期',
      drgCode: '病组编码',
      mainDiagnosis: '主要诊断',
      totalCost: '总费用',
      department: '科室',
      record: '记录格式',
    };
    return names[field] || field;
  }
}

/**
 * 将验证通过的原始记录转换为 PatientRecord
 */
function createValidatedRecord(record: unknown): PatientRecord {
  const obj = record as Record<string, unknown>;

  // 处理日期
  const admissionDate = obj.admissionDate ?? obj['admission_date'] ?? obj['AdmissionDate'];
  const dischargeDate = obj.dischargeDate ?? obj['discharge_date'] ?? obj['DischargeDate'];

  return {
    patientId: String(obj.patientId ?? obj['patient_id'] ?? obj['PatientId'] ?? ''),
    admissionDate: new Date(String(admissionDate)),
    dischargeDate: new Date(String(dischargeDate)),
    drgCode: String(obj.drgCode ?? obj['drg_code'] ?? obj['DrgCode'] ?? ''),
    mainDiagnosis: String(obj.mainDiagnosis ?? obj['main_diagnosis'] ?? obj['MainDiagnosis'] ?? ''),
    totalCost: Number(obj.totalCost ?? obj['total_cost'] ?? obj['TotalCost'] ?? 0),
    department: String(obj.department ?? obj['Department'] ?? ''),
  };
}

// 导出便捷函数
export const validateRecord = (record: unknown): ValidationResult => {
  const validator = new PatientRecordValidator();
  return validator.validate(record);
};

export const validateBatch = (records: unknown[]): BatchValidationResult => {
  const validator = new PatientRecordValidator();
  return validator.validateBatch(records);
};