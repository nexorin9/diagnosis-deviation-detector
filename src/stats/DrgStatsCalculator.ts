/**
 * 病组统计计算器
 * 使用 Welford 在线算法计算每个病组的住院日和费用分布统计
 */
import type { PatientRecord } from '../models/PatientRecord.js';
import type { DrgStats } from '../models/DrgStats.js';

/**
 * Welford 算法状态
 */
interface WelfordState {
  count: number;
  meanDays: number;
  meanCost: number;
  m2Days: number;
  m2Cost: number;
}

/**
 * 病组统计计算器
 * 根据历史患者记录计算每个病组的统计数据（avgDays、stdDays、avgCost、stdCost、sampleCount）
 * 使用 Welford 在线算法计算均值和标准差，保证数值稳定性
 */
export class DrgStatsCalculator {
  private statsMap: Map<string, WelfordState>;

  constructor() {
    this.statsMap = new Map();
  }

  /**
   * 获取住院时长（天数）
   */
  private getDays(record: PatientRecord): number {
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.max(0, Math.ceil((record.dischargeDate.getTime() - record.admissionDate.getTime()) / msPerDay));
  }

  /**
   * 初始化或获取病组状态
   */
  private getOrCreateState(drgCode: string): WelfordState {
    let state = this.statsMap.get(drgCode);
    if (!state) {
      state = {
        count: 0,
        meanDays: 0,
        meanCost: 0,
        m2Days: 0,
        m2Cost: 0,
      };
      this.statsMap.set(drgCode, state);
    }
    return state;
  }

  /**
   * 使用 Welford 在线算法更新单个病组的统计状态
   * @param state 当前 Welford 状态
   * @param days 住院天数
   * @param cost 住院费用
   */
  private updateState(state: WelfordState, days: number, cost: number): void {
    state.count++;
    const deltaDays = days - state.meanDays;
    state.meanDays += deltaDays / state.count;
    const delta2Days = days - state.meanDays;
    state.m2Days += deltaDays * delta2Days;

    const deltaCost = cost - state.meanCost;
    state.meanCost += deltaCost / state.count;
    const delta2Cost = cost - state.meanCost;
    state.m2Cost += deltaCost * delta2Cost;
  }

  /**
   * 计算标准差（总体标准差）
   */
  private computeStdDev(m2: number, count: number): number {
    if (count < 2) {
      return 0;
    }
    return Math.sqrt(m2 / count);
  }

  /**
   * 添加单条记录到统计计算器（支持流式添加）
   */
  addRecord(record: PatientRecord): void {
    const state = this.getOrCreateState(record.drgCode);
    const days = this.getDays(record);
    this.updateState(state, days, record.totalCost);
  }

  /**
   * 批量添加记录
   */
  addRecords(records: PatientRecord[]): void {
    for (const record of records) {
      this.addRecord(record);
    }
  }

  /**
   * 计算所有病组的统计数据
   * @returns Map<drgCode, DrgStats>
   */
  calculate(): Map<string, DrgStats> {
    const result = new Map<string, DrgStats>();
    for (const [drgCode, state] of this.statsMap) {
      result.set(drgCode, {
        drgCode,
        avgDays: state.meanDays,
        stdDays: this.computeStdDev(state.m2Days, state.count),
        avgCost: state.meanCost,
        stdCost: this.computeStdDev(state.m2Cost, state.count),
        sampleCount: state.count,
      });
    }
    return result;
  }

  /**
   * 静态方法：从患者记录数组计算病组统计
   */
  static calculateFromRecords(records: PatientRecord[]): Map<string, DrgStats> {
    const calculator = new DrgStatsCalculator();
    calculator.addRecords(records);
    return calculator.calculate();
  }
}

export default DrgStatsCalculator;
