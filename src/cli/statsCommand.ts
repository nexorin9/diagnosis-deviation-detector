/**
 * CLI stats 命令
 * 查看数据库中已保存的病组统计信息
 */
import { Command } from 'commander';
import { existsSync } from 'fs';
import { StatsDatabase } from '../database/StatsDatabase.js';
import type { DrgStats } from '../models/index.js';

export function createStatsCommand(): Command {
  const command = new Command('stats');

  command
    .description('查看数据库中已保存的病组统计信息（均值、标准差、样本量）')
    .requiredOption('-d, --db <file>', 'SQLite 数据库文件路径（由 build-model 生成）')
    .option('-g, --group <code>', '查看指定病组（如不指定则显示所有）')
    .option('--sort-by <field>', '排序字段：code | samples | avg-days | avg-cost（默认 code）', 'code')
    .option('--desc', '降序排列', false)
    .option('--min-samples <n>', '仅显示样本量 >= n 的病组', '0')
    .action((options) => {
      const { db: dbPath, group, sortBy, desc, minSamples } = options;
      const minSampleCount = parseInt(minSamples, 10);

      // 检查数据库文件是否存在
      if (!existsSync(dbPath)) {
        console.error(`[stats] 错误: 数据库文件不存在: ${dbPath}`);
        console.error('[stats] 请先运行 build-model 命令构建病组统计模型');
        process.exit(1);
      }

      const database = new StatsDatabase(dbPath);
      const statsMap = database.loadStats();
      database.close();

      if (statsMap.size === 0) {
        console.log('[stats] 数据库中暂无病组统计数据，请先运行 build-model');
        return;
      }

      // 筛选
      let entries: DrgStats[] = Array.from(statsMap.values());

      if (group) {
        entries = entries.filter((e) => e.drgCode === group);
        if (entries.length === 0) {
          console.log(`[stats] 未找到病组: ${group}`);
          return;
        }
      }

      if (minSampleCount > 0) {
        entries = entries.filter((e) => e.sampleCount >= minSampleCount);
      }

      // 排序
      const sortMap: Record<string, (a: DrgStats, b: DrgStats) => number> = {
        code:      (a, b) => a.drgCode.localeCompare(b.drgCode),
        samples:   (a, b) => a.sampleCount - b.sampleCount,
        'avg-days': (a, b) => a.avgDays - b.avgDays,
        'avg-cost': (a, b) => a.avgCost - b.avgCost,
      };
      const sorter = sortMap[sortBy] ?? sortMap['code'];
      entries.sort((a, b) => desc ? -sorter(a, b) : sorter(a, b));

      // 表格输出
      const LINE = '-'.repeat(90);
      console.log('');
      console.log('=== 病组统计模型摘要 ===');
      console.log(`数据库: ${dbPath}`);
      console.log(`病组数: ${statsMap.size}  |  显示: ${entries.length} 条`);
      console.log('');

      const h1 = '病组编码'.padEnd(14);
      const h2 = '样本量'.padEnd(8);
      const h3 = '均值住院日'.padEnd(12);
      const h4 = '标准差(日)'.padEnd(12);
      const h5 = '均值费用(元)'.padEnd(14);
      const h6 = '标准差(费用)'.padEnd(14);
      console.log(`${h1}${h2}${h3}${h4}${h5}${h6}`);
      console.log(LINE);

      for (const s of entries) {
        const c1 = s.drgCode.padEnd(14);
        const c2 = String(s.sampleCount).padEnd(8);
        const c3 = s.avgDays.toFixed(2).padEnd(12);
        const c4 = s.stdDays.toFixed(2).padEnd(12);
        const c5 = s.avgCost.toFixed(2).padEnd(14);
        const c6 = s.stdCost.toFixed(2).padEnd(14);
        console.log(`${c1}${c2}${c3}${c4}${c5}${c6}`);
      }

      console.log(LINE);
      console.log(`共 ${entries.length} 个病组`);
      console.log('');
    });

  return command;
}
