/**
 * CLI batch 命令
 * 批量处理多个输入文件，生成汇总报告
 */
import { Command } from 'commander';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join, basename } from 'path';
import { loadRecords } from '../loaders/index.js';
import { StatsDatabase } from '../database/StatsDatabase.js';
import DeviationDetector from '../engine/DeviationDetector.js';
import { RiskLevel } from '../models/DeviationResult.js';

interface BatchOptions {
  input: string;
  db: string;
  output?: string;
  verbose: boolean;
  color: boolean;
}

interface FileResult {
  filename: string;
  total: number;
  alert: number;
  warning: number;
  normal: number;
  alertRate: number;
  warningRate: number;
  outcomes: any[];
}

export function createBatchCommand(): Command {
  const command = new Command('batch');

  command
    .description('批量处理多个待检测文件，生成汇总偏离度报告')
    .requiredOption('-i, --input <dir>', '待检测病案数据文件所在目录（支持 CSV/Excel/JSON）')
    .requiredOption('-d, --db <file>', 'SQLite 数据库文件路径（由 build-model 生成）')
    .option('-o, --output <file>', '将汇总报告以 JSON 格式写入指定文件')
    .option('-v, --verbose', '显示详细输出', false)
    .option('--no-color', '禁用控制台颜色')
    .action(async (options) => {
      const batchOptions: BatchOptions = {
        input: options.input,
        db: options.db,
        output: options.output,
        verbose: options.verbose,
        color: options.color,
      };

      await runBatch(batchOptions);
    });

  return command;
}

async function runBatch(options: BatchOptions): Promise<void> {
  const { input: inputDir, db: dbPath, output, verbose, color } = options;

  // 检查数据库文件
  if (!existsSync(dbPath)) {
    console.error(`[batch] 错误: 数据库文件不存在: ${dbPath}`);
    console.error('[batch] 请先运行 build-model 命令构建病组统计模型');
    process.exit(1);
  }

  // 检查输入目录
  if (!existsSync(inputDir)) {
    console.error(`[batch] 错误: 输入目录不存在: ${inputDir}`);
    process.exit(1);
  }

  if (verbose) {
    console.error(`[batch] 加载病组统计模型: ${dbPath}`);
  }

  // 加载统计模型
  const database = new StatsDatabase(dbPath);
  const statsMap = database.loadStats();
  database.close();

  if (statsMap.size === 0) {
    console.error('[batch] 错误: 数据库中没有病组统计数据，请先运行 build-model');
    process.exit(1);
  }

  if (verbose) {
    console.error(`[batch] 病组模型加载完成，共 ${statsMap.size} 个病组`);
    console.error(`[batch] 扫描输入目录: ${inputDir}`);
  }

  // 扫描目录中的文件
  const SUPPORTED_EXTENSIONS = ['.csv', '.xlsx', '.xls', '.xlsm', '.json', '.jsonl', '.ndjson'];
  let files: string[] = [];

  try {
    const entries = readdirSync(inputDir, { withFileTypes: true });
    files = entries
      .filter((entry) => entry.isFile())
      .map((entry) => join(inputDir, entry.name))
      .filter((file) => {
        const ext = file.toLowerCase().slice(file.lastIndexOf('.'));
        return SUPPORTED_EXTENSIONS.includes(ext);
      });
  } catch (err) {
    console.error(`[batch] 错误: 无法读取输入目录: ${inputDir}`);
    process.exit(1);
  }

  if (files.length === 0) {
    console.error(`[batch] 错误: 目录中没有找到支持的病案数据文件（${SUPPORTED_EXTENSIONS.join(', ')}）`);
    process.exit(1);
  }

  if (verbose) {
    console.error(`[batch] 找到 ${files.length} 个待处理文件`);
  }

  // 批量处理
  const detector = new DeviationDetector();
  const results: FileResult[] = [];
  let totalRecords = 0;
  let totalAlert = 0;
  let totalWarning = 0;
  let totalNormal = 0;

  console.log('');
  console.log('=== 病案首页偏离度批量检测 ===');
  console.log(`检测时间: ${new Date().toLocaleString('zh-CN')}`);
  console.log(`数据库: ${dbPath}`);
  console.log(`输入目录: ${inputDir}`);
  console.log(`文件数量: ${files.length}`);
  console.log('');

  for (const file of files) {
    const filename = basename(file);

    if (verbose) {
      console.error(`[batch] 处理文件: ${filename}`);
    }

    try {
      const records = await loadRecords(file);

      if (records.length === 0) {
        if (verbose) {
          console.error(`[batch] 跳过空文件: ${filename}`);
        }
        continue;
      }

      const outcomes = detector.detectWithStats(records, statsMap, { includeStats: false, verbose: false });
      const summary = detector.summarize(outcomes);

      results.push({
        filename,
        total: summary.total,
        alert: summary.alert,
        warning: summary.warning,
        normal: summary.normal,
        alertRate: summary.alertRate,
        warningRate: summary.warningRate,
        outcomes: outcomes.map((o) => ({
          patientId: o.patientId,
          drgCode: o.drgCode,
          days: o.days,
          cost: o.cost,
          zScoreDays: o.zScoreDays,
          zScoreCost: o.zScoreCost,
          riskLevel: o.riskLevel,
          message: o.message,
        })),
      });

      totalRecords += summary.total;
      totalAlert += summary.alert;
      totalWarning += summary.warning;
      totalNormal += summary.normal;

      // 输出文件级摘要
      console.log(`[${filename}]`);
      console.log(`  记录: ${summary.total} 条  |  警告: ${summary.alert} 条  |  注意: ${summary.warning} 条  |  正常: ${summary.normal} 条`);
      console.log(`  警告率: ${summary.alertRate.toFixed(1)}%  |  注意率: ${summary.warningRate.toFixed(1)}%`);
      console.log('');
    } catch (err) {
      console.error(`[batch] 处理文件失败: ${filename}`);
      console.error(`  错误: ${err instanceof Error ? err.message : String(err)}`);
      console.log('');
    }
  }

  // 输出汇总
  console.log('-'.repeat(60));
  console.log('【汇总报告】');
  console.log(`  总文件数: ${results.length}`);
  console.log(`  总记录数: ${totalRecords} 条`);
  console.log(`  警告: ${totalAlert} 条 (${totalRecords > 0 ? ((totalAlert / totalRecords) * 100).toFixed(1) : '0.0'}%)`);
  console.log(`  注意: ${totalWarning} 条 (${totalRecords > 0 ? ((totalWarning / totalRecords) * 100).toFixed(1) : '0.0'}%)`);
  console.log(`  正常: ${totalNormal} 条 (${totalRecords > 0 ? ((totalNormal / totalRecords) * 100).toFixed(1) : '0.0'}%)`);
  console.log('-'.repeat(60));

  // 高风险文件排名
  if (results.length > 1) {
    console.log('');
    console.log('【高风险文件排名】（按警告率）');
    const ranked = [...results]
      .filter((r) => r.total > 0)
      .sort((a, b) => b.alertRate - a.alertRate)
      .slice(0, 5);

    for (let i = 0; i < ranked.length; i++) {
      console.log(`  ${i + 1}. ${ranked[i].filename} - 警告率 ${ranked[i].alertRate.toFixed(1)}%`);
    }
  }

  // 输出高风险记录
  const highRiskRecords: any[] = [];
  for (const result of results) {
    const alerts = result.outcomes.filter((o: any) => o.riskLevel === RiskLevel.ALERT);
    for (const alert of alerts) {
      highRiskRecords.push({
        file: result.filename,
        ...alert,
      });
    }
  }

  if (highRiskRecords.length > 0) {
    console.log('');
    console.log(`【警告级别记录】共 ${highRiskRecords.length} 条`);
    console.log('-'.repeat(90));
    console.log('患者ID      病组      住院日Z分  费用Z分  文件');
    console.log('-'.repeat(90));

    for (const record of highRiskRecords.slice(0, 20)) {
      const colorCode = color ? '\x1b[31m' : ''; // 红色
      const reset = color ? '\x1b[0m' : '';

      console.log(
        `${colorCode}${record.patientId.toString().padEnd(12)}${record.drgCode.padEnd(10)}` +
        `${record.zScoreDays.toFixed(2).padEnd(10)}${record.zScoreCost.toFixed(2).padEnd(10)}` +
        `${basename(record.file)}${reset}`
      );
    }

    if (highRiskRecords.length > 20) {
      console.log(`... 还有 ${highRiskRecords.length - 20} 条未显示`);
    }

    console.log('-'.repeat(90));
  }

  console.log('');

  // 写入汇总报告
  if (output) {
    const report = {
      generatedAt: new Date().toISOString(),
      dbFile: dbPath,
      inputDir,
      summary: {
        totalFiles: results.length,
        totalRecords,
        alert: totalAlert,
        warning: totalWarning,
        normal: totalNormal,
        alertRate: totalRecords > 0 ? (totalAlert / totalRecords) * 100 : 0,
        warningRate: totalRecords > 0 ? (totalWarning / totalRecords) * 100 : 0,
        normalRate: totalRecords > 0 ? (totalNormal / totalRecords) * 100 : 0,
      },
      fileResults: results.map((r) => ({
        filename: r.filename,
        total: r.total,
        alert: r.alert,
        warning: r.warning,
        normal: r.normal,
        alertRate: r.alertRate,
        warningRate: r.warningRate,
      })),
      highRiskRecords,
    };

    writeFileSync(output, JSON.stringify(report, null, 2), 'utf-8');
    console.log(`汇总报告已写入: ${output}`);
  }
}