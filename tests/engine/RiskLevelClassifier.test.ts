/**
 * RiskLevelClassifier 单元测试
 */
import { classify, generateMessage } from '../../src/engine/RiskLevelClassifier.js';
import type { PatientRecord } from '../../src/models/PatientRecord.js';

describe('RiskLevelClassifier', () => {
  describe('classify', () => {
    it('should return normal when |Z| <= 1', () => {
      const result = classify(0.5, 0.3);
      expect(result.level).toBe('normal');
      expect(result.color).toBe('#52c41a');
    });

    it('should return normal for negative Z within range', () => {
      const result = classify(-0.5, -0.3);
      expect(result.level).toBe('normal');
    });

    it('should return normal when both Z are exactly 1', () => {
      const result = classify(1, 1);
      expect(result.level).toBe('normal');
    });

    it('should return warning when 1 < |Z| <= 2', () => {
      const result = classify(1.5, 0.5);
      expect(result.level).toBe('warning');
      expect(result.color).toBe('#faad14');
    });

    it('should return warning for negative Z in range', () => {
      const result = classify(-1.5, -0.5);
      expect(result.level).toBe('warning');
    });

    it('should return warning when one Z is at boundary', () => {
      const result = classify(2, 0);
      expect(result.level).toBe('warning');
    });

    it('should return alert when |Z| > 2', () => {
      const result = classify(2.5, 0.5);
      expect(result.level).toBe('alert');
      expect(result.color).toBe('#ff4d4f');
    });

    it('should return alert for negative Z beyond range', () => {
      const result = classify(-2.5, -0.5);
      expect(result.level).toBe('alert');
    });

    it('should use max of |zDays| and |zCost| for classification', () => {
      const result = classify(0.5, 3);
      expect(result.level).toBe('alert');
    });

    it('should return warning when cost Z exceeds days Z', () => {
      const result = classify(1, 1.5);
      expect(result.level).toBe('warning');
    });
  });

  describe('generateMessage', () => {
    it('should return 无明显偏离 when both Z are within 1', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = generateMessage(record, 0.5, 0.5);
      expect(message).toBe('无明显偏离');
    });

    it('should include 住院日过长 when zDays > 2 and positive', () => {
      const record = createMockRecord('2024-01-01', '2024-01-12', 10000);
      const message = generateMessage(record, 2.5, 0);
      expect(message).toContain('住院日过长');
      expect(message).toContain('11天');
    });

    it('should include 住院日过短 when zDays > 2 and negative', () => {
      const record = createMockRecord('2024-01-01', '2024-01-04', 10000);
      const message = generateMessage(record, -2.5, 0);
      expect(message).toContain('住院日过短');
      expect(message).toContain('3天');
    });

    it('should include 住院日偏长 when 1 < |zDays| <= 2 and zDays > 0', () => {
      const record = createMockRecord('2024-01-01', '2024-01-08', 10000);
      const message = generateMessage(record, 1.5, 0);
      expect(message).toContain('住院日偏长');
    });

    it('should include 住院日偏短 when 1 < |zDays| <= 2 and zDays < 0', () => {
      const record = createMockRecord('2024-01-01', '2024-01-03', 10000);
      const message = generateMessage(record, -1.5, 0);
      expect(message).toContain('住院日偏短');
    });

    it('should include 费用偏高 when zCost > 2', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 15000);
      const message = generateMessage(record, 0, 2.5);
      expect(message).toContain('费用偏高');
      expect(message).toContain('15000');
    });

    it('should include 费用偏低 when zCost < -2', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 5000);
      const message = generateMessage(record, 0, -2.5);
      expect(message).toContain('费用偏低');
      expect(message).toContain('5000');
    });

    it('should combine multiple deviations with ；', () => {
      const record = createMockRecord('2024-01-01', '2024-01-10', 15000);
      const message = generateMessage(record, 2.5, 2.5);
      expect(message).toContain('；');
      expect(message).toContain('住院日过长');
      expect(message).toContain('费用偏高');
    });

    it('should handle exact zDays boundary of 1', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = generateMessage(record, 1, 0);
      expect(message).toBe('无明显偏离');
    });

    it('should handle exact zDays boundary of 2', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = generateMessage(record, 2, 0);
      // zDays=2 means |Z|=2 which is in warning range (1<|Z|<=2), so "偏长" not "过长"
      expect(message).toContain('住院日偏长');
      expect(message).toContain('5天');
    });

    it('should handle negative zDays boundary just beyond 1', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = generateMessage(record, -1.001, 0);
      expect(message).toContain('住院日偏短');
    });

    it('should handle negative zDays boundary just beyond 2', () => {
      const record = createMockRecord('2024-01-01', '2024-01-06', 10000);
      const message = generateMessage(record, -2.001, 0);
      expect(message).toContain('住院日过短');
    });
  });
});

function createMockRecord(admission: string, discharge: string, cost: number): PatientRecord {
  return {
    patientId: 'P001',
    admissionDate: new Date(admission),
    dischargeDate: new Date(discharge),
    drgCode: 'DRG001',
    mainDiagnosis: '测试诊断',
    totalCost: cost,
    department: '测试科室',
  };
}