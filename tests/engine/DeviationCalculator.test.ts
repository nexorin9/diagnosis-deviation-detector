/**
 * DeviationCalculator 单元测试
 */
import { DeviationCalculator } from '../../src/engine/DeviationCalculator.js';
import { RiskLevel } from '../../src/models/DeviationResult.js';
import type { PatientRecord } from '../../src/models/PatientRecord.js';
import type { DrgStats } from '../../src/models/DrgStats.js';

describe('DeviationCalculator', () => {
  let calculator: DeviationCalculator;

  beforeEach(() => {
    calculator = new DeviationCalculator();
  });

  describe('calculateZScore', () => {
    it('should calculate Z-score correctly for normal distribution', () => {
      const z = calculator.calculateZScore(7, 5, 2);
      expect(z).toBe(1);
    });

    it('should calculate negative Z-score correctly', () => {
      const z = calculator.calculateZScore(3, 5, 2);
      expect(z).toBe(-1);
    });

    it('should return 0 when std is 0', () => {
      const z = calculator.calculateZScore(7, 5, 0);
      expect(z).toBe(0);
    });

    it('should handle negative std by calculating normally', () => {
      // Implementation does not handle negative std, it calculates normally
      const z = calculator.calculateZScore(7, 5, -1);
      expect(z).toBe(-2);
    });

    it('should return 0 when std is Infinity', () => {
      const z = calculator.calculateZScore(7, 5, Infinity);
      expect(z).toBe(0);
    });

    it('should handle large values', () => {
      const z = calculator.calculateZScore(1000000, 500000, 100000);
      expect(z).toBe(5);
    });

    it('should handle decimal values', () => {
      const z = calculator.calculateZScore(5.5, 5, 0.5);
      expect(z).toBe(1);
    });
  });

  describe('classifyRisk', () => {
    it('should return NORMAL when |Z| <= 1', () => {
      expect(calculator.classifyRisk(0.5, 0.5)).toBe(RiskLevel.NORMAL);
      expect(calculator.classifyRisk(-0.5, -0.5)).toBe(RiskLevel.NORMAL);
      expect(calculator.classifyRisk(1, 0)).toBe(RiskLevel.NORMAL);
    });

    it('should return WARNING when 1 < |Z| <= 2', () => {
      expect(calculator.classifyRisk(1.5, 0.5)).toBe(RiskLevel.WARNING);
      expect(calculator.classifyRisk(-1.5, -0.5)).toBe(RiskLevel.WARNING);
      expect(calculator.classifyRisk(2, 0)).toBe(RiskLevel.WARNING);
    });

    it('should return ALERT when |Z| > 2', () => {
      expect(calculator.classifyRisk(2.5, 0.5)).toBe(RiskLevel.ALERT);
      expect(calculator.classifyRisk(-2.5, -0.5)).toBe(RiskLevel.ALERT);
      expect(calculator.classifyRisk(0.5, 3)).toBe(RiskLevel.ALERT);
    });

    it('should use max of |zDays| and |zCost| for classification', () => {
      expect(calculator.classifyRisk(0.5, 2.5)).toBe(RiskLevel.ALERT);
      expect(calculator.classifyRisk(1.5, 0.5)).toBe(RiskLevel.WARNING);
    });
  });

  describe('generateMessage', () => {
    const mockStats: DrgStats = {
      drgCode: 'TEST01',
      avgDays: 5,
      stdDays: 2,
      avgCost: 10000,
      stdCost: 2000,
      sampleCount: 100,
    };

    it('should generate message for normal case', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = calculator.generateMessage(record, 0, 0, mockStats);
      expect(message).toBe('无明显偏离');
    });

    it('should generate message for long hospital stay (> 2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-12', 10000);
      const message = calculator.generateMessage(record, 2.5, 0, mockStats);
      expect(message).toContain('住院日过长');
      expect(message).toContain('11天');
    });

    it('should generate message for short hospital stay (> 2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-04', 10000);
      const message = calculator.generateMessage(record, -2.5, 0, mockStats);
      expect(message).toContain('住院日过短');
      expect(message).toContain('3天');
    });

    it('should generate message for slightly long hospital stay (1-2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-07', 10000);
      const message = calculator.generateMessage(record, 1.5, 0, mockStats);
      expect(message).toContain('住院日偏长');
    });

    it('should generate message for slightly short hospital stay (1-2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-04', 10000);
      const message = calculator.generateMessage(record, -1.5, 0, mockStats);
      expect(message).toContain('住院日偏短');
    });

    it('should generate message for high cost (> 2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 15000);
      const message = calculator.generateMessage(record, 0, 2.5, mockStats);
      expect(message).toContain('费用偏高');
      expect(message).toContain('15000');
    });

    it('should generate message for low cost (> 2 std)', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 5000);
      const message = calculator.generateMessage(record, 0, -2.5, mockStats);
      expect(message).toContain('费用偏低');
      expect(message).toContain('5000');
    });

    it('should combine multiple deviations', () => {
      const record = createMockRecord('2024-01-01', '2024-01-10', 15000);
      const message = calculator.generateMessage(record, 2.5, 2.5, mockStats);
      expect(message).toContain('住院日过长');
      expect(message).toContain('费用偏高');
      expect(message).toContain('；');
    });
  });

  describe('calculateSingle', () => {
    it('should return normal when no stats available for drg code', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const statsMap = new Map<string, DrgStats>();

      const result = calculator.calculateSingle(record, statsMap);

      expect(result.riskLevel).toBe(RiskLevel.NORMAL);
      expect(result.message).toContain('无历史统计数据');
    });

    it('should calculate correctly when stats available', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const statsMap = new Map<string, DrgStats>();
      statsMap.set('DRG001', {
        drgCode: 'DRG001',
        avgDays: 5,
        stdDays: 2,
        avgCost: 10000,
        stdCost: 2000,
        sampleCount: 100,
      });

      const result = calculator.calculateSingle(record, statsMap);

      expect(result.patientId).toBe('P001');
      expect(result.drgCode).toBe('DRG001');
      expect(result.riskLevel).toBe(RiskLevel.NORMAL);
    });

    it('should handle same day admission and discharge', () => {
      const record = createMockRecord('2024-01-01', '2024-01-01', 5000);
      const statsMap = new Map<string, DrgStats>();
      statsMap.set('DRG001', {
        drgCode: 'DRG001',
        avgDays: 5,
        stdDays: 2,
        avgCost: 10000,
        stdCost: 2000,
        sampleCount: 100,
      });

      const result = calculator.calculateSingle(record, statsMap);

      expect(result.zScoreDays).toBeLessThan(0);
    });
  });

  describe('calculateBatch', () => {
    it('should process multiple records', () => {
      const records = [
        createMockRecord('2024-01-01', '2024-01-06', 10000, 'P001'),
        createMockRecord('2024-01-02', '2024-01-12', 20000, 'P002'),
      ];
      const statsMap = new Map<string, DrgStats>();
      statsMap.set('DRG001', {
        drgCode: 'DRG001',
        avgDays: 5,
        stdDays: 2,
        avgCost: 10000,
        stdCost: 2000,
        sampleCount: 100,
      });

      const results = calculator.calculateBatch(records, statsMap);

      expect(results).toHaveLength(2);
      expect(results[0].patientId).toBe('P001');
      expect(results[1].patientId).toBe('P002');
    });
  });
});

function createMockRecord(admission: string, discharge: string, cost: number, patientId = 'P001'): PatientRecord {
  return {
    patientId,
    admissionDate: new Date(admission),
    dischargeDate: new Date(discharge),
    drgCode: 'DRG001',
    mainDiagnosis: '测试诊断',
    totalCost: cost,
    department: '测试科室',
  };
}