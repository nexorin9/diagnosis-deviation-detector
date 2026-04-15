/**
 * CLI build-model 命令
 * 从历史数据构建病组统计模型并保存到数据库
 */
import { Command } from 'commander';
import { loadRecords } from '../loaders/index.js';
import { DrgStatsCalculator } from '../stats/DrgStatsCalculator.js';
import { StatsDatabase } from '../database/StatsDatabase.js';

export function createBuildModelCommand(): Command {
  const command = new Command('build-model');

  command
    .description('从历史病案数据构建病组统计模型并保存到数据库')
    .requiredOption('-i, --input <file>', '历史病案数据文件路径（支持 CSV/Excel/JSON）')
    .requiredOption('-o, --output <file>', 'SQLite 数据库文件路径（用于保存模型）')
    .option('-v, --verbose', '显示详细输出', false)
    .action(async (options) => {
      const { input, output, verbose } = options;

      if (verbose) {
        console.error(`[build-model] 读取历史数据: ${input}`);
      }

      // 加载历史数据
      const records = await loadRecords(input);
      if (records.length === 0) {
        console.error('[build-model] 错误: 未能加载到任何记录，请检查文件格式');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[build-model] 加载了 ${records.length} 条历史记录`);
      }

      // 计算病组统计
      const statsMap = DrgStatsCalculator.calculateFromRecords(records);

      if (statsMap.size === 0) {
        console.error('[build-model] 错误: 未能计算任何病组统计（数据中可能缺少 drgCode）');
        process.exit(1);
      }

      if (verbose) {
        console.error(`[build-model] 计算了 ${statsMap.size} 个病组的统计信息`);
      }

      // 保存到数据库
      const db = new StatsDatabase(output);
      db.saveStats(statsMap);
      db.close();

      // 输出结果
      console.log(`病组模型构建成功！`);
      console.log(`- 输入记录数: ${records.length}`);
      console.log(`- 病组数量: ${statsMap.size}`);
      console.log(`- 数据库路径: ${output}`);

      // 显示病组统计摘要
      let totalSamples = 0;
      for (const stats of statsMap.values()) {
        totalSamples += stats.sampleCount;
      }
      console.log(`- 总样本量: ${totalSamples}`);
    });

  return command;
}