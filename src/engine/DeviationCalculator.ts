/**
 * 偏离度计算引擎
 * 根据病组统计数据计算单条记录的偏离度（Z-score）
 */
import type { PatientRecord } from '../models/PatientRecord.js';
import type { DrgStats } from '../models/DrgStats.js';
import type { DeviationResult } from '../models/DeviationResult.js';
import { RiskLevel } from '../models/DeviationResult.js';

/**
 * 偏离度计算器配置
 */
export interface DeviationCalculatorConfig {
  /** 注意级别 Z-score 阈值（默认 1.0） */
  cautionThreshold?: number;
  /** 警告级别 Z-score 阈值（默认 2.0） */
  alertThreshold?: number;
}

const DEFAULT_CAUTION = 1.0;
const DEFAULT_ALERT = 2.0;

/**
 * 偏离度计算器
 * 根据病组统计数据计算单条记录的偏离度
 */
export class DeviationCalculator {
  private cautionThreshold: number;
  private alertThreshold: number;

  constructor(config: DeviationCalculatorConfig = {}) {
    this.cautionThreshold = config.cautionThreshold ?? DEFAULT_CAUTION;
    this.alertThreshold = config.alertThreshold ?? DEFAULT_ALERT;
  }

  /**
   * 计算 Z-score
   * @param value 当前值
   * @param avg 平均值
   * @param std 标准差
   * @returns Z分数；若 std 为 0 则返回 0
   */
  calculateZScore(value: number, avg: number, std: number): number {
    if (std === 0 || !isFinite(std)) {
      return 0;
    }
    return (value - avg) / std;
  }

  /**
   * 获取住院时长（天数）
   */
  private getDays(record: PatientRecord): number {
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.max(0, Math.ceil((record.dischargeDate.getTime() - record.admissionDate.getTime()) / msPerDay));
  }

  /**
   * 根据 Z-score 计算风险等级
   * |Z| <= cautionThreshold: 正常(normal)
   * cautionThreshold < |Z| <= alertThreshold: 注意(warning)
   * |Z| > alertThreshold: 警告(alert)
   */
  classifyRisk(zDays: number, zCost: number): RiskLevel {
    const absZDays = Math.abs(zDays);
    const absZCost = Math.abs(zCost);
    const maxAbsZ = Math.max(absZDays, absZCost);

    if (maxAbsZ <= this.cautionThreshold) {
      return RiskLevel.NORMAL;
    } else if (maxAbsZ <= this.alertThreshold) {
      return RiskLevel.WARNING;
    } else {
      return RiskLevel.ALERT;
    }
  }

  /**
   * 生成预警消息（使用当前配置的阈值）
   */
  generateMessage(record: PatientRecord, zDays: number, zCost: number, stats: DrgStats): string {
    const days = this.getDays(record);
    const absZDays = Math.abs(zDays);
    const absZCost = Math.abs(zCost);

    const parts: string[] = [];

    // 住院日偏离（使用配置的就医阈值）
    if (absZDays > this.alertThreshold) {
      if (zDays > 0) {
        parts.push(`住院日过长（${days}天，超出均值${stats.avgDays.toFixed(1)}天约${zDays.toFixed(1)}个标准差）`);
      } else {
        parts.push(`住院日过短（${days}天，低于均值${stats.avgDays.toFixed(1)}天约${Math.abs(zDays).toFixed(1)}个标准差）`);
      }
    } else if (absZDays > this.cautionThreshold) {
      if (zDays > 0) {
        parts.push(`住院日偏长（${days}天）`);
      } else {
        parts.push(`住院日偏短（${days}天）`);
      }
    }

    // 费用偏离（使用配置的就医阈值）
    if (absZCost > this.alertThreshold) {
      if (zCost > 0) {
        parts.push(`费用偏高（${record.totalCost.toFixed(2)}元，超出均值${stats.avgCost.toFixed(2)}元约${zCost.toFixed(1)}个标准差）`);
      } else {
        parts.push(`费用偏低（${record.totalCost.toFixed(2)}元，低于均值${stats.avgCost.toFixed(2)}元约${Math.abs(zCost).toFixed(1)}个标准差）`);
      }
    } else if (absZCost > this.cautionThreshold) {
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

  /**
   * 计算单条记录的偏离度
   */
  calculateSingle(record: PatientRecord, statsMap: Map<string, DrgStats>): DeviationResult {
    const stats = statsMap.get(record.drgCode);

    // 若该病组无统计数据，按样本不足处理
    if (!stats) {
      return {
        patientId: record.patientId,
        drgCode: record.drgCode,
        zScoreDays: 0,
        zScoreCost: 0,
        riskLevel: RiskLevel.NORMAL,
        message: `病组 ${record.drgCode} 无历史统计数据，无法计算偏离度`,
      };
    }

    const days = this.getDays(record);
    const zDays = this.calculateZScore(days, stats.avgDays, stats.stdDays);
    const zCost = this.calculateZScore(record.totalCost, stats.avgCost, stats.stdCost);
    const riskLevel = this.classifyRisk(zDays, zCost);
    const message = this.generateMessage(record, zDays, zCost, stats);

    return {
      patientId: record.patientId,
      drgCode: record.drgCode,
      zScoreDays: Number(zDays.toFixed(4)),
      zScoreCost: Number(zCost.toFixed(4)),
      riskLevel,
      message,
    };
  }

  /**
   * 批量计算偏离度
   */
  calculateBatch(records: PatientRecord[], statsMap: Map<string, DrgStats>): DeviationResult[] {
    return records.map((record) => this.calculateSingle(record, statsMap));
  }
}

export default DeviationCalculator;
