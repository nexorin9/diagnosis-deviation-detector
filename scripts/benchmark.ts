/**
 * 性能基准测试脚本
 * 测试大数据集处理性能
 */
import { readFile } from 'fs/promises';
import { join } from 'path';
import { DataLoader } from '../src/loaders/DataLoader.js';
import { DrgStatsCalculator } from '../src/stats/DrgStatsCalculator.js';
import { DeviationDetector } from '../src/engine/DeviationDetector.js';

async function measureTime<T>(fn: () => Promise<T> | T, label: string): Promise<{ result: T; elapsed: number }> {
  const start = Date.now();
  const result = await fn();
  const elapsed = Date.now() - start;
  console.log(`[Benchmark] ${label}: ${elapsed}ms`);
  return { result, elapsed };
}

async function generateLargeDataset(count: number): Promise<string[]> {
  const records: string[] = [
    'patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department'
  ];

  const drgCodes = ['GC15', 'FB23', 'IJ33', 'KL41', 'MN50'];
  const departments = ['内科', '外科', '儿科', '妇产科', '骨科'];

  for (let i = 0; i < count; i++) {
    const drg = drgCodes[i % drgCodes.length];
    const dept = departments[i % departments.length];
    const baseDays = drg === 'GC15' ? 5 : drg === 'FB23' ? 7 : 10;
    const days = baseDays + Math.floor(Math.random() * 5) - 2;
    const admissionDate = new Date(2024, 0, 1 + (i % 365));
    const dischargeDate = new Date(admissionDate.getTime() + days * 24 * 60 * 60 * 1000);
    const cost = 5000 + Math.floor(Math.random() * 15000);

    records.push(
      `P${i.toString().padStart(6, '0')},${admissionDate.toISOString().split('T')[0]},${dischargeDate.toISOString().split('T')[0]},${drg},诊断${i},${cost},${dept}`
    );
  }

  return records;
}

async function runBenchmark() {
  console.log('=== 性能基准测试 ===\n');

  const testSizes = [1000, 5000, 10000, 50000];

  for (const size of testSizes) {
    console.log(`\n--- 测试规模: ${size} 条记录 ---`);

    // 生成测试数据
    const csvContent = (await generateLargeDataset(size)).join('\n');

    // 测试 CSV 加载性能
    const csvPath = `/tmp/benchmark_${size}.csv`;
    await Bun.write(csvPath, csvContent);

    const loader = new DataLoader();

    const { elapsed: loadTime } = await measureTime(
      () => loader.loadRecords(csvPath),
      `CSV 加载 (${size} 条)`
    );

    // 测试统计计算性能
    const records = await loader.loadRecords(csvPath);

    const { elapsed: statsTime } = await measureTime(
      () => DrgStatsCalculator.calculateFromRecords(records),
      `统计计算 (${size} 条)`
    );

    // 测试检测性能
    const calculator = new DrgStatsCalculator();
    calculator.addRecords(records);
    const statsMap = calculator.calculate();

    const detector = new DeviationDetector();

    const { elapsed: detectTime } = await measureTime(
      () => detector.detectWithStats(records, statsMap),
      `偏离度检测 (${size} 条)`
    );

    const throughput = Math.round(size / (detectTime / 1000));
    console.log(`[Benchmark] 检测吞吐量: ${throughput} 条/秒`);
  }

  console.log('\n=== 基准测试完成 ===');
}

runBenchmark().catch(console.error);
