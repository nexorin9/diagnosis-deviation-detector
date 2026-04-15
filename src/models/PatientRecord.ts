/**
 * 患者记录模型
 * 表示单条病案首页记录
 */
export interface PatientRecord {
  /** 患者唯一标识 */
  patientId: string;
  /** 入院日期 */
  admissionDate: Date;
  /** 出院日期 */
  dischargeDate: Date;
  /** DRG病组编码 */
  drgCode: string;
  /** 主要诊断 */
  mainDiagnosis: string;
  /** 总费用 */
  totalCost: number;
  /** 科室 */
  department: string;
}

/**
 * 从 CSV/Excel/JSON 行数据创建 PatientRecord
 * @param row 原始行数据对象
 */
export function createPatientRecord(row: Record<string, unknown>): PatientRecord {
  return {
    patientId: String(row.patientId ?? row['patient_id'] ?? row['PatientId'] ?? ''),
    admissionDate: new Date(String(row.admissionDate ?? row['admission_date'] ?? row['AdmissionDate'] ?? '')),
    dischargeDate: new Date(String(row.dischargeDate ?? row['discharge_date'] ?? row['DischargeDate'] ?? '')),
    drgCode: String(row.drgCode ?? row['drg_code'] ?? row['DrgCode'] ?? ''),
    mainDiagnosis: String(row.mainDiagnosis ?? row['main_diagnosis'] ?? row['MainDiagnosis'] ?? ''),
    totalCost: Number(row.totalCost ?? row['total_cost'] ?? row['TotalCost'] ?? 0),
    department: String(row.department ?? row['Department'] ?? ''),
  };
}
