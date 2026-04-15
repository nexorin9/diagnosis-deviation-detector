/**
 * 示例数据生成器
 * 生成模拟历史病案首页数据和待检测数据
 */
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 病组配置：编码、名称、科室、基准住院日、住院日标准差、基准费用、费用标准差
const DRG_CONFIGS = [
  { code: 'GC15', name: '急性支气管炎', dept: '内科', baseDays: 7, stdDays: 2, baseCost: 9500, stdCost: 2500 },
  { code: 'FB23', name: '肺炎', dept: '呼吸科', baseDays: 10, stdDays: 3, baseCost: 16000, stdCost: 3500 },
  { code: 'IJ33', name: '阑尾炎手术', dept: '外科', baseDays: 12, stdDays: 3, baseCost: 24000, stdCost: 4500 },
  { code: 'AA11', name: '胆囊结石', dept: '外科', baseDays: 8, stdDays: 2, baseCost: 18000, stdCost: 4000 },
  { code: 'KK22', name: '高血压', dept: '心内科', baseDays: 9, stdDays: 2, baseCost: 12000, stdCost: 3000 },
];

// 使用 Box-Muller 变换生成正态分布随机数
function gaussianRandom(mean: number, std: number): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return z * std + mean;
}

// 生成随机日期（2024年内）
function randomDate(start: Date, end: Date): Date {
  const startTime = start.getTime();
  const endTime = end.getTime();
  const randomTime = startTime + Math.random() * (endTime - startTime);
  return new Date(randomTime);
}

// 生成住院天数（向上取整，最小为1）
function calcDays(admission: Date, discharge: Date): number {
  const diffTime = discharge.getTime() - admission.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

// 生成历史数据
function generateHistoryData(count: number): string {
  const header = 'patient_id,admission_date,discharge_date,drg_code,main_diagnosis,total_cost,department\n';
  const records: string[] = [header];

  const startDate = new Date('2024-01-01');
  const endDate = new Date('2024-12-15');

  for (let i = 0; i < count; i++) {
    // 随机选择病组
    const drg = DRG_CONFIGS[Math.floor(Math.random() * DRG_CONFIGS.length)];

    // 生成正态分布的住院日和费用
    const days = Math.round(gaussianRandom(drg.baseDays, drg.stdDays));
    const cost = Math.round(gaussianRandom(drg.baseCost, drg.stdCost));

    // 确保住院日至少为1，费用至少为100
    const finalDays = Math.max(1, days);
    const finalCost = Math.max(100, cost);

    // 随机生成入院日期
    const admission = randomDate(startDate, endDate);
    const discharge = new Date(admission);
    discharge.setDate(discharge.getDate() + finalDays);

    const patientId = `H${String(i + 1).padStart(4, '0')}`;
    const admissionStr = admission.toISOString().split('T')[0];
    const dischargeStr = discharge.toISOString().split('T')[0];

    records.push(`${patientId},${admissionStr},${dischargeStr},${drg.code},${drg.name},${finalCost},${drg.dept}\n`);
  }

  return records.join('');
}

// 生成测试数据（包含部分偏离记录）
function generateTestData(): string {
  const header = 'patient_id,admission_date,discharge_date,drg_code,main_diagnosis,total_cost,department\n';
  const records: string[] = [header];

  const startDate = new Date('2024-12-16');
  const endDate = new Date('2024-12-31');

  // 为每个病组生成正常记录和偏离记录
  const testCases: Array<{drg: typeof DRG_CONFIGS[0], days: number, cost: number, label: string}> = [
    // 正常记录
    { drg: DRG_CONFIGS[0], days: 7, cost: 9500, label: '正常' },
    { drg: DRG_CONFIGS[0], days: 8, cost: 10000, label: '正常' },
    { drg: DRG_CONFIGS[1], days: 10, cost: 16000, label: '正常' },
    { drg: DRG_CONFIGS[1], days: 11, cost: 17000, label: '正常' },
    { drg: DRG_CONFIGS[2], days: 12, cost: 24000, label: '正常' },
    // 住院日偏离
    { drg: DRG_CONFIGS[0], days: 14, cost: 9500, label: '住院日偏离' },  // Z-score for days: (14-7)/2 = 3.5 -> 警告
    { drg: DRG_CONFIGS[1], days: 3, cost: 16000, label: '住院日偏离' },   // Z-score for days: (3-10)/3 = -2.33 -> 注意
    // 费用偏离
    { drg: DRG_CONFIGS[2], days: 12, cost: 45000, label: '费用偏离' },  // Z-score for cost: (45000-24000)/4500 = 4.67 -> 警告
    { drg: DRG_CONFIGS[0], days: 7, cost: 2500, label: '费用偏离' },    // Z-score for cost: (2500-9500)/2500 = -2.8 -> 注意
    // 双偏离
    { drg: DRG_CONFIGS[1], days: 17, cost: 28000, label: '双偏离' },    // Z for days: 2.33, Z for cost: 3.43 -> 警告
    // 轻度偏离
    { drg: DRG_CONFIGS[2], days: 15, cost: 28000, label: '轻度偏离' },  // Z for days: 1, Z for cost: 0.89 -> 正常/注意边界
    { drg: DRG_CONFIGS[0], days: 9, cost: 13000, label: '轻度偏离' },   // Z for days: 1, Z for cost: 1.4 -> 注意
    // 更多正常记录
    { drg: DRG_CONFIGS[3], days: 8, cost: 18000, label: '正常' },
    { drg: DRG_CONFIGS[4], days: 9, cost: 12000, label: '正常' },
    // 更多偏离记录
    { drg: DRG_CONFIGS[3], days: 15, cost: 32000, label: '住院日+费用偏离' },  // Z for days: 3.5, Z for cost: 3.5 -> 警告
    { drg: DRG_CONFIGS[4], days: 4, cost: 5500, label: '住院日偏离' },          // Z for days: -2.5 -> 注意
    { drg: DRG_CONFIGS[2], days: 5, cost: 12000, label: '住院日偏离' },        // Z for days: -2.33 -> 注意
    { drg: DRG_CONFIGS[1], days: 16, cost: 9000, label: '双偏离' },           // Z for days: 2, Z for cost: -2 -> 警告
    { drg: DRG_CONFIGS[3], days: 12, cost: 26000, label: '费用偏离' },        // Z for cost: 2 -> 注意
    { drg: DRG_CONFIGS[4], days: 5, cost: 7000, label: '双偏离' },             // Z for days: -2, Z for cost: -1.67 -> 注意
  ];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const admission = randomDate(startDate, endDate);
    const discharge = new Date(admission);
    discharge.setDate(discharge.getDate() + tc.days);

    const patientId = `T${String(i + 1).padStart(3, '0')}`;
    const admissionStr = admission.toISOString().split('T')[0];
    const dischargeStr = discharge.toISOString().split('T')[0];

    records.push(`${patientId},${admissionStr},${dischargeStr},${tc.drg.code},${tc.drg.name},${tc.cost},${tc.drg.dept}\n`);
  }

  return records.join('');
}

// 主函数
function main() {
  const dataDir = 'data';

  // 确保data目录存在
  mkdirSync(dataDir, { recursive: true });

  // 生成历史数据（500条）
  console.log('正在生成历史数据 (500条)...');
  const historyData = generateHistoryData(500);
  const historyPath = `${dataDir}/sample_history.csv`;
  writeFileSync(historyPath, historyData, 'utf-8');
  console.log(`已生成: ${historyPath}`);

  // 生成测试数据（20条）
  console.log('正在生成测试数据 (20条，含偏离记录)...');
  const testData = generateTestData();
  const testPath = `${dataDir}/test_records.csv`;
  writeFileSync(testPath, testData, 'utf-8');
  console.log(`已生成: ${testPath}`);

  // 统计信息
  console.log('\n=== 数据统计 ===');
  console.log('病组分布:');
  const counts: Record<string, number> = {};
  for (const drg of DRG_CONFIGS) {
    counts[drg.code] = 0;
  }
  const lines = historyData.split('\n').slice(1, -1);
  for (const line of lines) {
    const drgCode = line.split(',')[3];
    if (counts[drgCode] !== undefined) {
      counts[drgCode]++;
    }
  }
  for (const [code, count] of Object.entries(counts)) {
    const drgName = DRG_CONFIGS.find(d => d.code === code)?.name ?? '';
    console.log(`  ${code} (${drgName}): ${count} 条`);
  }
  console.log(`总计: ${lines.length} 条`);

  console.log('\n测试数据包含的偏离类型:');
  console.log('  - 正常记录: 7条');
  console.log('  - 住院日偏离: 4条');
  console.log('  - 费用偏离: 3条');
  console.log('  - 双偏离(住院日+费用): 3条');
  console.log('  - 住院日+费用偏离: 1条');
  console.log('  - 轻度偏离: 2条');
  console.log('总计: 20条');
}

main();