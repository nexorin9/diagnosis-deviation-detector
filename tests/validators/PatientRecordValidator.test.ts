import { PatientRecordValidator, validateRecord, validateBatch } from '../../src/validators/PatientRecordValidator.js';

describe('PatientRecordValidator', () => {
  let validator: PatientRecordValidator;

  beforeEach(() => {
    validator = new PatientRecordValidator();
  });

  describe('validate() - 单条记录验证', () => {
    test('应通过有效记录', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('应拒绝缺少 patientId 的记录', () => {
      const record = {
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'patientId')).toBe(true);
    });

    test('应拒绝无效日期格式', () => {
      const record = {
        patientId: 'P001',
        admissionDate: 'invalid-date',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'admissionDate')).toBe(true);
    });

    test('应拒绝出院日期早于入院日期', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-10',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.message === '出院日期早于入院日期')).toBe(true);
    });

    test('应拒绝缺少 drgCode 的记录', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'drgCode')).toBe(true);
    });

    test('应拒绝负数费用', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: -100,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'totalCost')).toBe(true);
    });

    test('应拒绝超过1000万的费用', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 15000000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.message === '总费用异常偏高（超过1000万），请确认')).toBe(true);
    });

    test('应拒绝空字符串的 mainDiagnosis', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '   ',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.field === 'mainDiagnosis')).toBe(true);
    });

    test('应接受中文字段名', () => {
      const record = {
        patient_id: 'P001',
        admission_date: '2024-01-01',
        discharge_date: '2024-01-05',
        drg_code: 'GC15',
        main_diagnosis: '肺炎',
        total_cost: 5000,
        department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(true);
    });

    test('应接受英文字段名', () => {
      const record = {
        PatientId: 'P001',
        AdmissionDate: '2024-01-01',
        DischargeDate: '2024-01-05',
        DrgCode: 'GC15',
        MainDiagnosis: '肺炎',
        TotalCost: 5000,
        Department: '呼吸科',
      };

      const result = validator.validate(record);
      expect(result.valid).toBe(true);
    });

    test('应拒绝非对象格式记录', () => {
      const result1 = validator.validate(null);
      expect(result1.valid).toBe(false);

      const result2 = validator.validate(undefined);
      expect(result2.valid).toBe(false);

      const result3 = validator.validate('string');
      expect(result3.valid).toBe(false);

      const result4 = validator.validate(123);
      expect(result4.valid).toBe(false);
    });
  });

  describe('validateBatch() - 批量验证', () => {
    test('应分离有效和无效记录', () => {
      const records = [
        { patientId: 'P001', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
        { patientId: '', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
        { patientId: 'P003', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
      ];

      const result = validator.validateBatch(records);
      expect(result.valid).toHaveLength(2);
      expect(result.invalid).toHaveLength(1);
    });

    test('应返回空数组当全部有效', () => {
      const records = [
        { patientId: 'P001', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
        { patientId: 'P002', admissionDate: '2024-01-02', dischargeDate: '2024-01-06', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 6000, department: '呼吸科' },
      ];

      const result = validator.validateBatch(records);
      expect(result.valid).toHaveLength(2);
      expect(result.invalid).toHaveLength(0);
    });

    test('应返回空数组当全部无效', () => {
      const records = [
        { patientId: '', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
        { patientId: '', admissionDate: '2024-01-02', dischargeDate: '2024-01-06', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 6000, department: '呼吸科' },
      ];

      const result = validator.validateBatch(records);
      expect(result.valid).toHaveLength(0);
      expect(result.invalid).toHaveLength(2);
    });
  });

  describe('getWarningSummary()', () => {
    test('应生成正确的警告摘要', () => {
      const invalidRecords = [
        { record: { patientId: '' }, errors: [{ field: 'patientId', message: '患者编号为必填项' }] },
        { record: { patientId: 'P002', totalCost: -100 }, errors: [{ field: 'totalCost', message: '总费用不能为负数' }] },
        { record: { patientId: '' }, errors: [{ field: 'patientId', message: '患者编号为必填项' }] },
      ];

      const summary = validator.getWarningSummary(invalidRecords);
      expect(summary).toContain('共 3 条记录存在数据问题');
      expect(summary).toContain('患者编号: 2 条');
      expect(summary).toContain('总费用: 1 条');
    });

    test('空数组应返回空字符串', () => {
      const summary = validator.getWarningSummary([]);
      expect(summary).toBe('');
    });
  });

  describe('便捷函数', () => {
    test('validateRecord 应正常工作', () => {
      const record = {
        patientId: 'P001',
        admissionDate: '2024-01-01',
        dischargeDate: '2024-01-05',
        drgCode: 'GC15',
        mainDiagnosis: '肺炎',
        totalCost: 5000,
        department: '呼吸科',
      };

      const result = validateRecord(record);
      expect(result.valid).toBe(true);
    });

    test('validateBatch 应正常工作', () => {
      const records = [
        { patientId: 'P001', admissionDate: '2024-01-01', dischargeDate: '2024-01-05', drgCode: 'GC15', mainDiagnosis: '肺炎', totalCost: 5000, department: '呼吸科' },
      ];

      const result = validateBatch(records);
      expect(result.valid).toHaveLength(1);
    });
  });
});