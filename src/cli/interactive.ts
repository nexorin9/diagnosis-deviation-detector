/**
 * CLI 交互模式
 * 通过问答形式输入单条病案信息，实时返回偏离度预警
 */
import { Command } from 'commander';
import inquirer from 'inquirer';
import { existsSync } from 'fs';
import { StatsDatabase } from '../database/StatsDatabase.js';
import DeviationDetector from '../engine/DeviationDetector.js';
import { RiskLevel } from '../models/DeviationResult.js';
import { createPatientRecord, PatientRecord } from '../models/PatientRecord.js';

const LEVEL_COLOR: Record<string, string> = {
  [RiskLevel.ALERT]: '\x1b[31m',
  [RiskLevel.WARNING]: '\x1b[33m',
  [RiskLevel.NORMAL]: '\x1b[32m',
};
const RESET = '\x1b[0m';

/**
 * 交互式问答收集病案信息
 */
async function collectRecord(): Promise<PatientRecord> {
  const { patientId } = await inquirer.prompt([
    {
      type: 'input',
      name: 'patientId',
      message: '患者ID:',
      validate: (v) => (v.trim().length > 0 ? true : '患者ID不能为空'),
    },
  ]);

  const { admissionDateStr } = await inquirer.prompt([
    {
      type: 'input',
      name: 'admissionDateStr',
      message: '入院日期 (YYYY-MM-DD):',
      validate: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? true : '请输入正确格式 YYYY-MM-DD'),
    },
  ]);

  const { dischargeDateStr } = await inquirer.prompt([
    {
      type: 'input',
      name: 'dischargeDateStr',
      message: '出院日期 (YYYY-MM-DD):',
      validate: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? true : '请输入正确格式 YYYY-MM-DD'),
    },
  ]);

  const { drgCode } = await inquirer.prompt([
    {
      type: 'input',
      name: 'drgCode',
      message: 'DRG病组编码:',
      validate: (v) => (v.trim().length > 0 ? true : '病组编码不能为空'),
    },
  ]);

  const { mainDiagnosis } = await inquirer.prompt([
    {
      type: 'input',
      name: 'mainDiagnosis',
      message: '主要诊断:',
      validate: (v) => (v.trim().length > 0 ? true : '主要诊断不能为空'),
    },
  ]);

  const { totalCostStr } = await inquirer.prompt([
    {
      type: 'input',
      name: 'totalCostStr',
      message: '总费用 (元):',
      validate: (v) => (!isNaN(Number(v)) && Number(v) >= 0 ? true : '请输入有效数字'),
    },
  ]);

  const { department } = await inquirer.prompt([
    {
      type: 'input',
      name: 'department',
      message: '科室:',
      validate: (v) => (v.trim().length > 0 ? true : '科室不能为空'),
    },
  ]);

  return createPatientRecord({
    patientId,
    admissionDate: admissionDateStr,
    dischargeDate: dischargeDateStr,
    drgCode,
    mainDiagnosis,
    totalCost: totalCostStr,
    department,
  });
}

/**
 * 打印单条检测结果
 */
function printResult(record: PatientRecord, outcome: ReturnType<DeviationDetector['detectWithStats']>[0], color: boolean): void {
  const levelLabel =
    outcome.riskLevel === RiskLevel.ALERT  ? '【警告】' :
    outcome.riskLevel === RiskLevel.WARNING ? '【注意】' : '  正常  ';

  const colorCode = color ? (LEVEL_COLOR[outcome.riskLevel] ?? '') : '';
  const reset     = color ? RESET : '';

  console.log('');
  console.log('=== 偏离度检测结果 ===');
  console.log(`患者ID: ${record.patientId}`);
  console.log(`病组: ${record.drgCode}`);
  console.log(`住院日: ${outcome.days} 天 (Z = ${outcome.zScoreDays.toFixed(2)})`);
  console.log(`总费用: ${record.totalCost} 元 (Z = ${outcome.zScoreCost.toFixed(2)})`);
  console.log(`风险等级: ${colorCode}${levelLabel}${reset}`);
  console.log(`预警说明: ${outcome.message}`);
  console.log('');
}

/**
 * 继续检测还是退出
 */
async function askContinue(): Promise<boolean> {
  const { again } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'again',
      message: '是否继续检测下一条病案?',
      default: true,
    },
  ]);
  return again;
}

export function createInteractiveCommand(): Command {
  const command = new Command('interactive');
  command
    .description('交互式偏离度检测 - 逐条输入病案信息并实时返回预警')
    .option('-d, --db <file>', 'SQLite 数据库文件路径（由 build-model 生成）', 'test_model.db')
    .option('--no-color', '禁用控制台颜色')
    .action(async (options) => {
      const dbPath = options.db as string;
      const color  = options.color !== false;

      // 检查数据库
      if (!existsSync(dbPath)) {
        console.error(`[interactive] 错误: 数据库文件不存在: ${dbPath}`);
        console.error('[interactive] 请先运行 build-model 命令构建病组统计模型');
        process.exit(1);
      }

      const database = new StatsDatabase(dbPath);
      const statsMap = database.loadStats();
      database.close();

      if (statsMap.size === 0) {
        console.error('[interactive] 错误: 数据库中没有病组统计数据，请先运行 build-model');
        process.exit(1);
      }

      console.log('');
      console.log('=== 病案首页主要诊断偏离度实时预警系统 ===');
      console.log(`已加载 ${statsMap.size} 个病组的统计模型`);
      console.log('按 Ctrl+C 可随时退出\n');

      const detector = new DeviationDetector();

      // eslint-disable-next-line no-constant-condition
      while (true) {
        try {
          const record = await collectRecord();
          const outcomes = detector.detectWithStats([record], statsMap);
          printResult(record, outcomes[0], color);
        } catch (err) {
          // inquirer 退出时抛出的缩小异常
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('force closed') || msg.includes('cancel')) {
            console.log('\n\n已退出交互模式');
            break;
          }
          console.error(`[interactive] 输入解析错误: ${msg}`);
        }

        const again = await askContinue();
        if (!again) {
          console.log('感谢使用，再见！');
          break;
        }
      }
    });

  return command;
}
