/**
 * 病组统计数据模型
 * 表示某个病组的统计分布特征
 */
export interface DrgStats {
  /** DRG病组编码 */
  drgCode: string;
  /** 平均住院日 */
  avgDays: number;
  /** 住院日标准差 */
  stdDays: number;
  /** 平均费用 */
  avgCost: number;
  /** 费用标准差 */
  stdCost: number;
  /** 样本数量 */
  sampleCount: number;
}
