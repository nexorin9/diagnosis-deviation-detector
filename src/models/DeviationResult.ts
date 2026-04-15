/**
 * 偏离度检测结果模型
 */
export interface DeviationResult {
  /** 患者唯一标识 */
  patientId: string;
  /** DRG病组编码 */
  drgCode: string;
  /** 住院日Z分数 */
  zScoreDays: number;
  /** 费用Z分数 */
  zScoreCost: number;
  /** 风险等级 */
  riskLevel: RiskLevel;
  /** 预警消息 */
  message: string;
}

/**
 * 风险等级枚举
 */
export enum RiskLevel {
  /** 正常 - Z分数绝对值 <= 1 */
  NORMAL = 'normal',
  /** 注意 - Z分数绝对值 > 1 且 <= 2 */
  WARNING = 'warning',
  /** 警告 - Z分数绝对值 > 2 */
  ALERT = 'alert',
}
