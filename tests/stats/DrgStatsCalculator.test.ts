import { DrgStatsCalculator } from '../../src/stats/DrgStatsCalculator.js';
import type { PatientRecord } from '../../src/models/PatientRecord.js';

/**
 * 创建测试用患者记录
 */
function createRecord(
  patientId: string,
  drgCode: string,
  admissionDate: Date,
  dischargeDate: Date,
  totalCost: number
): PatientRecord {
  return {
    patientId,
    admissionDate,
    dischargeDate,
    drgCode,
    mainDiagnosis: '测试诊断',
    totalCost,
    department: '测试科室',
  };
}

describe('DrgStatsCalculator', () => {
  describe('addRecord', () => {
    it('should add a single record correctly', () => {
      const calculator = new DrgStatsCalculator();
      const record = createRecord(
        'P001',
        'AA11',
        new Date('2024-01-01'),
        new Date('2024-01-10'),
        15000
      );

      calculator.addRecord(record);
      const stats = calculator.calculate();

      expect(stats.get('AA11')).toEqual({
        drgCode: 'AA11',
        avgDays: 9,
        stdDays: 0,
        avgCost: 15000,
        stdCost: 0,
        sampleCount: 1,
      });
    });

    it('should handle multiple records in same drg group', () => {
      const calculator = new DrgStatsCalculator();

      // 添加两条记录：住院日 10 和 20 天，费用 10000 和 20000
      calculator.addRecord(createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 10000));
      calculator.addRecord(createRecord('P002', 'AA11', new Date('2024-01-01'), new Date('2024-01-21'), 20000));

      const stats = calculator.calculate();
      const aa11 = stats.get('AA11')!;

      // 均值：住院日 = 15，费用 = 15000
      expect(aa11.avgDays).toBe(15);
      expect(aa11.avgCost).toBe(15000);
      expect(aa11.sampleCount).toBe(2);
    });

    it('should calculate correct standard deviation for known values', () => {
      const calculator = new DrgStatsCalculator();

      // 添加 5 条记录，住院日固定为 10 天（标准差应为 0）
      for (let i = 0; i < 5; i++) {
        calculator.addRecord(createRecord(`P${i}`, 'TEST', new Date('2024-01-01'), new Date('2024-01-11'), 10000));
      }

      const stats = calculator.calculate();
      const testGroup = stats.get('TEST')!;

      expect(testGroup.avgDays).toBe(10);
      expect(testGroup.stdDays).toBe(0);
      expect(testGroup.avgCost).toBe(10000);
      expect(testGroup.stdCost).toBe(0);
    });

    it('should calculate correct standard deviation for varied values', () => {
      const calculator = new DrgStatsCalculator();

      // 添加 3 条记录，住院日：10、20、30 天
      // 均值 = 20，方差 = ((10-20)² + (20-20)² + (30-20)²) / 3 = (100 + 0 + 100) / 3 = 66.67
      // 标准差 = sqrt(66.67) ≈ 8.16
      calculator.addRecord(createRecord('P1', 'TEST', new Date('2024-01-01'), new Date('2024-01-11'), 10000));
      calculator.addRecord(createRecord('P2', 'TEST', new Date('2024-01-01'), new Date('2024-01-21'), 20000));
      calculator.addRecord(createRecord('P3', 'TEST', new Date('2024-01-01'), new Date('2024-01-31'), 30000));

      const stats = calculator.calculate();
      const testGroup = stats.get('TEST')!;

      expect(testGroup.avgDays).toBe(20);
      expect(testGroup.avgCost).toBe(20000);
      expect(testGroup.sampleCount).toBe(3);
      // 标准差应大于 0
      expect(testGroup.stdDays).toBeGreaterThan(0);
      expect(testGroup.stdCost).toBeGreaterThan(0);
    });
  });

  describe('addRecords', () => {
    it('should add multiple records via batch method', () => {
      const calculator = new DrgStatsCalculator();
      const records: PatientRecord[] = [
        createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 10000),
        createRecord('P002', 'AA11', new Date('2024-01-01'), new Date('2024-01-21'), 20000),
        createRecord('P003', 'BB22', new Date('2024-01-01'), new Date('2024-01-06'), 5000),
      ];

      calculator.addRecords(records);
      const stats = calculator.calculate();

      expect(stats.size).toBe(2);
      expect(stats.get('AA11')!.sampleCount).toBe(2);
      expect(stats.get('BB22')!.sampleCount).toBe(1);
    });
  });

  describe('calculate', () => {
    it('should return empty map when no records added', () => {
      const calculator = new DrgStatsCalculator();
      const stats = calculator.calculate();

      expect(stats.size).toBe(0);
    });

    it('should handle multiple drg groups', () => {
      const calculator = new DrgStatsCalculator();

      calculator.addRecord(createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 10000));
      calculator.addRecord(createRecord('P002', 'BB22', new Date('2024-01-01'), new Date('2024-01-06'), 5000));
      calculator.addRecord(createRecord('P003', 'CC33', new Date('2024-01-01'), new Date('2024-01-16'), 15000));

      const stats = calculator.calculate();

      expect(stats.size).toBe(3);
      expect(stats.has('AA11')).toBe(true);
      expect(stats.has('BB22')).toBe(true);
      expect(stats.has('CC33')).toBe(true);
    });
  });

  describe('static calculateFromRecords', () => {
    it('should calculate stats from array of records', () => {
      const records: PatientRecord[] = [
        createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 10000),
        createRecord('P002', 'AA11', new Date('2024-01-01'), new Date('2024-01-21'), 20000),
      ];

      const stats = DrgStatsCalculator.calculateFromRecords(records);
      const aa11 = stats.get('AA11')!;

      expect(aa11.avgDays).toBe(15);
      expect(aa11.avgCost).toBe(15000);
      expect(aa11.sampleCount).toBe(2);
    });

    it('should return empty map for empty array', () => {
      const stats = DrgStatsCalculator.calculateFromRecords([]);
      expect(stats.size).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('should handle single record (std should be 0)', () => {
      const records: PatientRecord[] = [
        createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 15000),
      ];

      const stats = DrgStatsCalculator.calculateFromRecords(records);
      const aa11 = stats.get('AA11')!;

      expect(aa11.avgDays).toBe(10);
      expect(aa11.stdDays).toBe(0);
      expect(aa11.avgCost).toBe(15000);
      expect(aa11.stdCost).toBe(0);
      expect(aa11.sampleCount).toBe(1);
    });

    it('should handle empty array (return empty map)', () => {
      const calculator = new DrgStatsCalculator();
      const stats = calculator.calculate();
      expect(stats.size).toBe(0);
    });

    it('should handle same day admission and discharge (0 days)', () => {
      const calculator = new DrgStatsCalculator();
      calculator.addRecord(createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-01'), 5000));

      const stats = calculator.calculate();
      const aa11 = stats.get('AA11')!;

      // 向上取整，0 天变成 0
      expect(aa11.avgDays).toBe(0);
    });

    it('should handle large cost values', () => {
      const calculator = new DrgStatsCalculator();
      calculator.addRecord(createRecord('P001', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 1000000));

      const stats = calculator.calculate();
      const aa11 = stats.get('AA11')!;

      expect(aa11.avgCost).toBe(1000000);
      expect(aa11.sampleCount).toBe(1);
    });

    it('should handle multiple groups with different sample sizes', () => {
      const calculator = new DrgStatsCalculator();

      // AA11: 3 条记录
      calculator.addRecord(createRecord('P1', 'AA11', new Date('2024-01-01'), new Date('2024-01-11'), 10000));
      calculator.addRecord(createRecord('P2', 'AA11', new Date('2024-01-01'), new Date('2024-01-21'), 20000));
      calculator.addRecord(createRecord('P3', 'AA11', new Date('2024-01-01'), new Date('2024-01-31'), 30000));

      // BB22: 1 条记录
      calculator.addRecord(createRecord('P4', 'BB22', new Date('2024-01-01'), new Date('2024-01-06'), 5000));

      const stats = calculator.calculate();

      expect(stats.get('AA11')!.sampleCount).toBe(3);
      expect(stats.get('BB22')!.sampleCount).toBe(1);
      expect(stats.get('AA11')!.avgDays).toBe(20);
      expect(stats.get('BB22')!.avgDays).toBe(5);
    });
  });

  describe('Welford algorithm accuracy', () => {
    it('should calculate correct mean for known dataset', () => {
      // 添加住院日为 2, 4, 4, 4, 5, 5, 7, 9 的记录
      // 均值 = (2+4+4+4+5+5+7+9) / 8 = 40/8 = 5
      const calculator = new DrgStatsCalculator();

      calculator.addRecord(createRecord('P1', 'TEST', new Date('2024-01-01'), new Date('2024-01-03'), 1000));
      calculator.addRecord(createRecord('P2', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 2000));
      calculator.addRecord(createRecord('P3', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 3000));
      calculator.addRecord(createRecord('P4', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 4000));
      calculator.addRecord(createRecord('P5', 'TEST', new Date('2024-01-01'), new Date('2024-01-06'), 5000));
      calculator.addRecord(createRecord('P6', 'TEST', new Date('2024-01-01'), new Date('2024-01-06'), 6000));
      calculator.addRecord(createRecord('P7', 'TEST', new Date('2024-01-01'), new Date('2024-01-08'), 7000));
      calculator.addRecord(createRecord('P8', 'TEST', new Date('2024-01-01'), new Date('2024-01-10'), 8000));

      const stats = calculator.calculate();
      const testGroup = stats.get('TEST')!;

      expect(testGroup.avgDays).toBe(5);
      expect(testGroup.sampleCount).toBe(8);
    });

    it('should calculate correct standard deviation for known dataset', () => {
      // 住院日：2, 4, 4, 4, 5, 5, 7, 9
      // 均值 = 5
      // 方差 = ((2-5)² + (4-5)² + (4-5)² + (4-5)² + (5-5)² + (5-5)² + (7-5)² + (9-5)²) / 8
      //      = (9 + 1 + 1 + 1 + 0 + 0 + 4 + 16) / 8 = 32/8 = 4
      // 标准差 = sqrt(4) = 2
      const calculator = new DrgStatsCalculator();

      calculator.addRecord(createRecord('P1', 'TEST', new Date('2024-01-01'), new Date('2024-01-03'), 1000));
      calculator.addRecord(createRecord('P2', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 2000));
      calculator.addRecord(createRecord('P3', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 3000));
      calculator.addRecord(createRecord('P4', 'TEST', new Date('2024-01-01'), new Date('2024-01-05'), 4000));
      calculator.addRecord(createRecord('P5', 'TEST', new Date('2024-01-01'), new Date('2024-01-06'), 5000));
      calculator.addRecord(createRecord('P6', 'TEST', new Date('2024-01-01'), new Date('2024-01-06'), 6000));
      calculator.addRecord(createRecord('P7', 'TEST', new Date('2024-01-01'), new Date('2024-01-08'), 7000));
      calculator.addRecord(createRecord('P8', 'TEST', new Date('2024-01-01'), new Date('2024-01-10'), 8000));

      const stats = calculator.calculate();
      const testGroup = stats.get('TEST')!;

      // 标准差应为 2（使用总体标准差公式）
      expect(testGroup.stdDays).toBeCloseTo(2, 5);
    });
  });
});
