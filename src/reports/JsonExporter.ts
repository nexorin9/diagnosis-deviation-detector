/**
 * JSON 报告导出器
 * 将偏离度检测结果导出为 JSON 格式，供接口调用
 */
import type { DetectionOutcome } from '../engine/DeviationDetector.js';
import { writeFileSync } from 'fs';

export { JsonExporter };

/**
 * JSON 导出器
 */
class JsonExporter {
  /**
   * 将检测结果导出为 JSON 文件
   * @param outcomes 检测结果数组
   * @param filepath 输出文件路径
   * @param metadata 额外的元数据
   */
  exportToJson(outcomes: DetectionOutcome[], filepath: string, metadata?: Record<string, unknown>): void {
    const data = {
      generatedAt: new Date().toISOString(),
      ...metadata,
      results: outcomes.map((o) => this.serializeOutcome(o)),
    };
    writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
  }

  /**
   * 将检测结果导出为 JSON 字符串
   */
  exportToJsonString(outcomes: DetectionOutcome[], metadata?: Record<string, unknown>): string {
    const data = {
      generatedAt: new Date().toISOString(),
      ...metadata,
      results: outcomes.map((o) => this.serializeOutcome(o)),
    };
    return JSON.stringify(data, null, 2);
  }

  /**
   * 将 DetectionOutcome 序列化为可 JSON 化的对象
   */
  private serializeOutcome(o: DetectionOutcome): Record<string, unknown> {
    return {
      patientId: o.patientId,
      drgCode: o.drgCode,
      days: o.days,
      cost: o.cost,
      zScoreDays: o.zScoreDays,
      zScoreCost: o.zScoreCost,
      riskLevel: o.riskLevel,
      riskLevelLabel: this.getRiskLabel(o.riskLevel),
      message: o.message,
      stats: o.stats ? {
        sampleCount: o.stats.sampleCount,
        avgDays: o.stats.avgDays,
        avgCost: o.stats.avgCost,
        stdDays: o.stats.stdDays,
        stdCost: o.stats.stdCost,
      } : null,
    };
  }

  /**
   * 获取风险等级标签
   */
  private getRiskLabel(riskLevel: string): string {
    switch (riskLevel) {
      case 'alert':
        return '警告';
      case 'warning':
        return '注意';
      case 'normal':
        return '正常';
      default:
        return riskLevel;
    }
  }
}

export default JsonExporter;