/**
 * CLI detect 命令
 * 使用已有病组统计模型检测新记录偏离度
 */
import { Command } from 'commander';
import { existsSync } from 'fs';
import { loadRecords } from '../loaders/index.js';
import { StatsDatabase } from '../database/StatsDatabase.js';
import DeviationDetector from '../engine/DeviationDetector.js';
import { RiskLevel } from '../models/DeviationResult.js';
import { CsvExporter } from '../reports/CsvExporter.js';
import { JsonExporter } from '../reports/JsonExporter.js';

/** 风险等级颜色（ANSI 控制台） */
const LEVEL_COLOR: Record<string, string> = {
  [RiskLevel.ALERT]: '\x1b[31m',   // 红
  [RiskLevel.WARNING]: '\x1b[33m', // 黄
  [RiskLevel.NORMAL]: '\x1b[32m',  // 绿
};
const RESET = '\x1b[0m';

export function createDetectCommand(): Command {
  const command = new Command('detect');

  command
    .description('使用已有病组统计模型检测待审病案的偏离度，并在控制台输出预警结果')
    .requiredOption('-i, --input <file>', '待检测病案数据文件路径（支持 CSV/Excel/JSON）')
    .requiredOption('-d, --db <file>', 'SQLite 数据库文件路径（由 build-model 生成）')
    .option('-o, --output <file>', '将结果以 JSON 格式写入指定文件')
    .option('--json <file>', '将结果以 JSON 格式写入指定文件（功能同 -o）')
    .option('--csv <file>', '将结果以 CSV 格式写入指定文件')
    .option('-v, --verbose', '显示详细输出', false)
    .option('--no-color', '禁用控制台颜色')
    .option('--caution-threshold <value>', '注意级别 Z-score 阈值（默认 1.0）', parseFloat)
    .option('--alert-threshold <value>', '警告级别 Z-score 阈值（默认 2.0）', parseFloat)
    .action(async (options) => {
      const { input, db: dbPath, output, json: jsonPath, csv: csvPath, verbose, color, cautionThreshold, alertThreshold } = options;

      // 检查数据库文件是否存在
      if (!existsSync(dbPath)) {
        console.error(`[detect] 错误: 数据库文件不存在: ${dbPath}`);
        console.error('[detect] 请先运行 build-model 命令构建病组统计模型');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[detect] 加载病组统计模型: ${dbPath}`);
      }

      // 加载统计模型
      const database = new StatsDatabase(dbPath);
      const statsMap = database.loadStats();
      database.close();

      if (statsMap.size === 0) {
        console.error('[detect] 错误: 数据库中没有病组统计数据，请先运行 build-model');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[detect] 病组模型加载完成，共 ${statsMap.size} 个病组`);
        console.error(`[detect] 加载待检测数据: ${input}`);
      }

      // 加载待检测数据
      const records = await loadRecords(input);
      if (records.length === 0) {
        console.error('[detect] 错误: 待检测文件中没有有效记录，请检查文件格式');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[detect] 加载了 ${records.length} 条待检测记录`);
      }

      // 执行检测
      const detector = new DeviationDetector();
      const detectOptions = { includeStats: true, verbose, cautionThreshold, alertThreshold };
      const outcomes = detector.detectWithStats(records, statsMap, detectOptions);
      const summary = detector.summarize(outcomes);

      // 控制台输出表头
      console.log('');
      console.log('=== 病案首页主要诊断偏离度检测结果 ===');
      console.log(`检测时间: ${new Date().toLocaleString('zh-CN')}`);
      console.log(`待检记录: ${summary.total} 条  |  警告: ${summary.alert} 条  |  注意: ${summary.warning} 条  |  正常: ${summary.normal} 条`);
      console.log('');

      // 逐条输出
      const colPatientId = '患者ID'.padEnd(12);
      const colDrg       = '病组'.padEnd(10);
      const colDays      = '住院日Z分'.padEnd(10);
      const colCost      = '费用Z分'.padEnd(10);
      const colLevel     = '风险等级'.padEnd(8);
      const colMsg       = '预警说明';
      console.log(`${colPatientId}${colDrg}${colDays}${colCost}${colLevel}${colMsg}`);
      console.log('-'.repeat(90));

      for (const outcome of outcomes) {
        const levelLabel =
          outcome.riskLevel === RiskLevel.ALERT   ? '【警告】' :
          outcome.riskLevel === RiskLevel.WARNING  ? '【注意】' : '  正常  ';

        const colorCode = color ? (LEVEL_COLOR[outcome.riskLevel] ?? '') : '';
        const reset     = color ? RESET : '';

        const row = [
          outcome.patientId.padEnd(12),
          outcome.drgCode.padEnd(10),
          outcome.zScoreDays.toFixed(2).padEnd(10),
          outcome.zScoreCost.toFixed(2).padEnd(10),
          `${colorCode}${levelLabel}${reset}`.padEnd(color ? 8 + colorCode.length + reset.length : 8),
          outcome.message,
        ].join('');

        console.log(row);
      }

      console.log('-'.repeat(90));
      console.log(`汇总: 总计 ${summary.total} 条  警告率 ${summary.alertRate.toFixed(1)}%  注意率 ${summary.warningRate.toFixed(1)}%`);
      console.log('');

      // 可选写入 JSON 文件
      const jsonExporter = new JsonExporter();
      const jsonMeta = {
        dbFile: dbPath,
        inputFile: input,
        summary,
      };

      if (output) {
        jsonExporter.exportToJson(outcomes, output, jsonMeta);
        console.log(`结果已写入: ${output}`);
      }

      if (jsonPath && jsonPath !== output) {
        jsonExporter.exportToJson(outcomes, jsonPath, jsonMeta);
        console.log(`JSON 报告已写入: ${jsonPath}`);
      }

      // 可选写入 CSV 文件
      if (csvPath) {
        const exporter = new CsvExporter();
        exporter.exportToCsv(outcomes, csvPath);
        console.log(`CSV 报告已写入: ${csvPath}`);
      }
    });

  return command;
}
