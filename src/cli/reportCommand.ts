/**
 * CLI report 命令
 * 生成 HTML 可视化报告
 */
import { Command } from 'commander';
import { existsSync, writeFileSync } from 'fs';
import { loadRecords } from '../loaders/index.js';
import { StatsDatabase } from '../database/StatsDatabase.js';
import DeviationDetector from '../engine/DeviationDetector.js';
import { HtmlReportGenerator } from '../reports/HtmlReportGenerator.js';

export function createReportCommand(): Command {
  const command = new Command('report');

  command
    .description('使用已有病组统计模型检测病案偏离度并生成 HTML 可视化报告')
    .requiredOption('-i, --input <file>', '待检测病案数据文件路径（支持 CSV/Excel/JSON）')
    .requiredOption('-d, --db <file>', 'SQLite 数据库文件路径（由 build-model 生成）')
    .requiredOption('-o, --output <file>', 'HTML 报告输出路径')
    .option('-v, --verbose', '显示详细输出', false)
    .option('--title <title>', '报告标题', '病案首页主要诊断偏离度检测报告')
    .action(async (options) => {
      const { input, db: dbPath, output, verbose, title } = options;

      // 检查数据库文件是否存在
      if (!existsSync(dbPath)) {
        console.error(`[report] 错误: 数据库文件不存在: ${dbPath}`);
        console.error('[report] 请先运行 build-model 命令构建病组统计模型');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[report] 加载病组统计模型: ${dbPath}`);
      }

      // 加载统计模型
      const database = new StatsDatabase(dbPath);
      const statsMap = database.loadStats();
      database.close();

      if (statsMap.size === 0) {
        console.error('[report] 错误: 数据库中没有病组统计数据，请先运行 build-model');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[report] 病组模型加载完成，共 ${statsMap.size} 个病组`);
        console.error(`[report] 加载待检测数据: ${input}`);
      }

      // 加载待检测数据
      const records = await loadRecords(input);
      if (records.length === 0) {
        console.error('[report] 错误: 待检测文件中没有有效记录，请检查文件格式');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[report] 加载了 ${records.length} 条待检测记录`);
      }

      // 执行检测
      const detector = new DeviationDetector();
      const outcomes = detector.detectWithStats(records, statsMap, { includeStats: true, verbose });
      const summary = detector.summarize(outcomes);

      // 生成 HTML 报告
      if (verbose) {
        console.error('[report] 正在生成 HTML 报告...');
      }

      const reportGenerator = new HtmlReportGenerator();
      const htmlContent = reportGenerator.generateReport(outcomes, statsMap, { title });

      // 写入 HTML 文件
      writeFileSync(output, htmlContent, 'utf-8');

      // 输出摘要信息
      console.log('');
      console.log('=== HTML 报告生成完成 ===');
      console.log(`报告路径: ${output}`);
      console.log('');
      console.log('检测摘要:');
      console.log(`  待检记录: ${summary.total} 条`);
      console.log(`  警告: ${summary.alert} 条 (${summary.alertRate.toFixed(1)}%)`);
      console.log(`  注意: ${summary.warning} 条 (${summary.warningRate.toFixed(1)}%)`);
      console.log(`  正常: ${summary.normal} 条 (${(summary.normal / summary.total * 100).toFixed(1)}%)`);
      console.log('');

      if (verbose) {
        console.error(`[report] 报告已生成: ${output}`);
        console.error(`[report] 文件大小: ${(Buffer.byteLength(htmlContent, 'utf8') / 1024).toFixed(2)} KB`);
      }
    });

  return command;
}