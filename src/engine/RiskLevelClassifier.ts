/**
 * 风险等级判定器
 * 根据 Z-score 绝对值判定风险等级，生成预警消息和颜色标识
 */
import type { PatientRecord } from '../models/PatientRecord.js';
import { RiskLevel } from '../models/DeviationResult.js';

export { RiskLevel };

export interface RiskLevelResult {
  /** 风险等级 */
  level: string;
  /** 颜色标识（用于 UI 显示） */
  color: string;
  /** 预警消息 */
  message: string;
}

export interface RiskLevelClassifierConfig {
  /** 注意级别 Z-score 阈值（默认 1.0） */
  cautionThreshold?: number;
  /** 警告级别 Z-score 阈值（默认 2.0） */
  alertThreshold?: number;
}

const DEFAULT_CAUTION = 1.0;
const DEFAULT_ALERT = 2.0;

/**
 * 根据 Z-score 绝对值判定风险等级
 * |Z| <= cautionThreshold: 正常(green)
 * cautionThreshold < |Z| <= alertThreshold: 注意(yellow)
 * |Z| > alertThreshold: 警告(red)
 */
export function classify(zDays: number, zCost: number, config?: RiskLevelClassifierConfig): RiskLevelResult {
  const cautionThreshold = config?.cautionThreshold ?? DEFAULT_CAUTION;
  const alertThreshold = config?.alertThreshold ?? DEFAULT_ALERT;

  const absZDays = Math.abs(zDays);
  const absZCost = Math.abs(zCost);
  const maxAbsZ = Math.max(absZDays, absZCost);

  if (maxAbsZ <= cautionThreshold) {
    return { level: 'normal', color: '#52c41a', message: '正常' };
  } else if (maxAbsZ <= alertThreshold) {
    return { level: 'warning', color: '#faad14', message: '注意' };
  } else {
    return { level: 'alert', color: '#ff4d4f', message: '警告' };
  }
}

/**
 * 获取住院时长（天数）
 */
function getDays(record: PatientRecord): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.max(0, Math.ceil((record.dischargeDate.getTime() - record.admissionDate.getTime()) / msPerDay));
}

/**
 * 生成预警消息
 */
export function generateMessage(record: PatientRecord, zDays: number, zCost: number, config?: RiskLevelClassifierConfig): string {
  const cautionThreshold = config?.cautionThreshold ?? DEFAULT_CAUTION;
  const alertThreshold = config?.alertThreshold ?? DEFAULT_ALERT;

  const days = getDays(record);
  const absZDays = Math.abs(zDays);
  const absZCost = Math.abs(zCost);

  const parts: string[] = [];

  // 住院日偏离
  if (absZDays > alertThreshold) {
    if (zDays > 0) {
      parts.push(`住院日过长（${days}天）`);
    } else {
      parts.push(`住院日过短（${days}天）`);
    }
  } else if (absZDays > cautionThreshold) {
    if (zDays > 0) {
      parts.push(`住院日偏长（${days}天）`);
    } else {
      parts.push(`住院日偏短（${days}天）`);
    }
  }

  // 费用偏离
  if (absZCost > alertThreshold) {
    if (zCost > 0) {
      parts.push(`费用偏高（${record.totalCost.toFixed(2)}元）`);
    } else {
      parts.push(`费用偏低（${record.totalCost.toFixed(2)}元）`);
    }
  } else if (absZCost > cautionThreshold) {
    if (zCost > 0) {
      parts.push(`费用偏高（${record.totalCost.toFixed(2)}元）`);
    } else {
      parts.push(`费用偏低（${record.totalCost.toFixed(2)}元）`);
    }
  }

  if (parts.length === 0) {
    return '无明显偏离';
  }

  return parts.join('；');
}

export default { classify, generateMessage, RiskLevel };
