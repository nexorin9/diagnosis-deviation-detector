/**
 * 偏离度检测主引擎
 * 整合病组统计计算器和偏离度计算器，提供完整检测流程
 */
import type { PatientRecord } from '../models/PatientRecord.js';
import type { DrgStats } from '../models/DrgStats.js';
import type { DeviationResult } from '../models/DeviationResult.js';
import { DrgStatsCalculator } from '../stats/DrgStatsCalculator.js';
import { DeviationCalculator } from './DeviationCalculator.js';

export { DeviationDetector };

/**
 * 偏离度检测结果（含统计上下文）
 */
export interface DetectionOutcome extends DeviationResult {
  /** 住院天数 */
  days: number;
  /** 住院费用 */
  cost: number;
  /** 病组统计（若有） */
  stats?: DrgStats;
}

/**
 * 检测配置选项
 */
export interface DetectionOptions {
  /** 是否返回详细统计信息 */
  includeStats?: boolean;
  /** 是否启用性能日志 */
  verbose?: boolean;
  /** 注意级别 Z-score 阈值（默认 1.0） */
  cautionThreshold?: number;
  /** 警告级别 Z-score 阈值（默认 2.0） */
  alertThreshold?: number;
}

/**
 * 偏离度检测主引擎
 * 整合病组统计计算器和偏离度计算器，提供完整检测流程
 */
class DeviationDetector {
  private statsCalculator: DrgStatsCalculator;
  private deviationCalculator: DeviationCalculator;

  constructor() {
    this.statsCalculator = new DrgStatsCalculator();
    this.deviationCalculator = new DeviationCalculator();
  }

  /**
   * 获取住院天数
   */
  private getDays(record: PatientRecord): number {
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.max(0, Math.ceil((record.dischargeDate.getTime() - record.admissionDate.getTime()) / msPerDay));
  }

  /**
   * 从历史记录构建病组统计模型
   */
  buildStats(historyRecords: PatientRecord[]): Map<string, DrgStats> {
    this.statsCalculator.addRecords(historyRecords);
    return this.statsCalculator.calculate();
  }

  /**
   * 使用已有统计模型检测偏离度
   */
  detectWithStats(
    inputRecords: PatientRecord[],
    statsMap: Map<string, DrgStats>,
    options: DetectionOptions = {}
  ): DetectionOutcome[] {
    const { includeStats = false, verbose = false, cautionThreshold, alertThreshold } = options;

    if (verbose) {
      console.log(`[DeviationDetector] 开始检测 ${inputRecords.length} 条记录...`);
      console.log(`[DeviationDetector] 病组统计模型包含 ${statsMap.size} 个病组`);
    }

    // 若指定了自定义阈值，使用新计算器实例
    const calculator = (cautionThreshold !== undefined || alertThreshold !== undefined)
      ? new DeviationCalculator({ cautionThreshold, alertThreshold })
      : this.deviationCalculator;

    const startTime = Date.now();
    const results = calculator.calculateBatch(inputRecords, statsMap);

    // 补充额外信息
    const outcomes: DetectionOutcome[] = results.map((result) => {
      const record = inputRecords.find((r) => r.patientId === result.patientId)!;
      const stats = statsMap.get(result.drgCode);

      const outcome: DetectionOutcome = {
        ...result,
        days: this.getDays(record),
        cost: record.totalCost,
      };

      if (includeStats && stats) {
        outcome.stats = stats;
      }

      return outcome;
    });

    const elapsed = Date.now() - startTime;

    if (verbose) {
      const alertCount = outcomes.filter((o) => o.riskLevel === 'alert').length;
      const warningCount = outcomes.filter((o) => o.riskLevel === 'warning').length;
      console.log(`[DeviationDetector] 检测完成，耗时 ${elapsed}ms`);
      console.log(`[DeviationDetector] 警告: ${alertCount}, 注意: ${warningCount}, 正常: ${outcomes.length - alertCount - warningCount}`);
    }

    return outcomes;
  }

  /**
   * 完整检测流程：自动从历史数据构建模型并检测
   * @param inputRecords 待检测的记录
   * @param historyRecords 历史记录（用于构建病组统计模型）
   */
  detect(
    inputRecords: PatientRecord[],
    historyRecords: PatientRecord[],
    options: DetectionOptions = {}
  ): DetectionOutcome[] {
    const { verbose = false } = options;

    if (verbose) {
      console.log(`[DeviationDetector] 构建病组统计模型 (历史记录: ${historyRecords.length} 条)...`);
    }

    const statsMap = this.buildStats(historyRecords);

    return this.detectWithStats(inputRecords, statsMap, options);
  }

  /**
   * 统计检测结果摘要
   */
  summarize(outcomes: DetectionOutcome[]): {
    total: number;
    alert: number;
    warning: number;
    normal: number;
    alertRate: number;
    warningRate: number;
  } {
    const alert = outcomes.filter((o) => o.riskLevel === 'alert').length;
    const warning = outcomes.filter((o) => o.riskLevel === 'warning').length;
    const normal = outcomes.filter((o) => o.riskLevel === 'normal').length;
    const total = outcomes.length;

    return {
      total,
      alert,
      warning,
      normal,
      alertRate: total > 0 ? (alert / total) * 100 : 0,
      warningRate: total > 0 ? (warning / total) * 100 : 0,
    };
  }
}

export default DeviationDetector;
