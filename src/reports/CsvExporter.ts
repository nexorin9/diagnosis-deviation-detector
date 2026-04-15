/**
 * CSV 报告导出器
 * 将偏离度检测结果导出为 CSV 格式，供医院信息系统二次处理
 */
import type { DetectionOutcome } from '../engine/DeviationDetector.js';
import { writeFileSync } from 'fs';

export { CsvExporter };

/**
 * CSV 导出器
 */
class CsvExporter {
  /**
   * 将检测结果导出为 CSV 文件
   * @param outcomes 检测结果数组
   * @param filepath 输出文件路径
   */
  exportToCsv(outcomes: DetectionOutcome[], filepath: string): void {
    // CSV 表头
    const headers = [
      '患者ID',
      'DRG编码',
      '住院天数',
      '住院费用',
      '住院日Z分数',
      '费用Z分数',
      '风险等级',
      '预警说明',
      '历史样本数',
      '病组平均住院日',
      '病组平均费用',
    ];

    // CSV 行数据
    const rows = outcomes.map((o) => {
      const fields = [
        this.escapeCsvField(o.patientId),
        this.escapeCsvField(o.drgCode),
        o.days.toString(),
        o.cost.toFixed(2),
        o.zScoreDays.toFixed(4),
        o.zScoreCost.toFixed(4),
        this.getRiskLabel(o.riskLevel),
        this.escapeCsvField(o.message),
        o.stats?.sampleCount?.toString() ?? '',
        o.stats?.avgDays?.toFixed(2) ?? '',
        o.stats?.avgCost?.toFixed(2) ?? '',
      ];
      return fields.join(',');
    });

    // 组装完整 CSV 内容
    const csvContent = [headers.join(','), ...rows].join('\n');

    writeFileSync(filepath, csvContent, 'utf-8');
  }

  /**
   * 将检测结果导出为 CSV 字符串（供调用方自行处理）
   */
  exportToCsvString(outcomes: DetectionOutcome[]): string {
    const headers = [
      '患者ID',
      'DRG编码',
      '住院天数',
      '住院费用',
      '住院日Z分数',
      '费用Z分数',
      '风险等级',
      '预警说明',
      '历史样本数',
      '病组平均住院日',
      '病组平均费用',
    ];

    const rows = outcomes.map((o) => {
      const fields = [
        this.escapeCsvField(o.patientId),
        this.escapeCsvField(o.drgCode),
        o.days.toString(),
        o.cost.toFixed(2),
        o.zScoreDays.toFixed(4),
        o.zScoreCost.toFixed(4),
        this.getRiskLabel(o.riskLevel),
        this.escapeCsvField(o.message),
        o.stats?.sampleCount?.toString() ?? '',
        o.stats?.avgDays?.toFixed(2) ?? '',
        o.stats?.avgCost?.toFixed(2) ?? '',
      ];
      return fields.join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }

  /**
   * 转义 CSV 字段（处理含逗号、引号、空格的内容）
   */
  private escapeCsvField(value: string): string {
    // 如果字段包含逗号、引号或换行符，需要用双引号包裹
    if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes(' ')) {
      // 双引号转义：双引号替换为两个双引号
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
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

export default CsvExporter;