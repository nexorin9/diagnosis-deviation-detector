import { JsonLoader } from '../../src/loaders/jsonLoader.js';

describe('JsonLoader', () => {
  let loader: JsonLoader;

  beforeEach(() => {
    loader = new JsonLoader();
  });

  describe('parseJsonContent', () => {
    it('should parse valid JSON array format', () => {
      const content = `[{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"},{"patientId":"P002","admissionDate":"2024-01-05","dischargeDate":"2024-01-12","drgCode":"GC15","mainDiagnosis":"急性支气管炎","totalCost":8000,"department":"内科"}]`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(2);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].drgCode).toBe('AA11');
      expect(records[0].mainDiagnosis).toBe('胆囊结石');
      expect(records[0].totalCost).toBe(15000);
      expect(records[1].patientId).toBe('P002');
    });

    it('should parse valid JSON Lines format', () => {
      const content = `{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"}
{"patientId":"P002","admissionDate":"2024-01-05","dischargeDate":"2024-01-12","drgCode":"GC15","mainDiagnosis":"急性支气管炎","totalCost":8000,"department":"内科"}`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(2);
      expect(records[0].patientId).toBe('P001');
      expect(records[1].patientId).toBe('P002');
    });

    it('should handle JSON Lines with extra empty lines', () => {
      const content = `{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"}

{"patientId":"P002","admissionDate":"2024-01-05","dischargeDate":"2024-01-12","drgCode":"GC15","mainDiagnosis":"急性支气管炎","totalCost":8000,"department":"内科"}`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(2);
    });

    it('should handle Chinese column names in JSON array', () => {
      const content = `[{"患者编号":"P001","入院日期":"2024-01-01","出院日期":"2024-01-10","病组编码":"AA11","主要诊断":"胆囊结石","总费用":15000,"科室":"外科"}]`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].drgCode).toBe('AA11');
    });

    it('should handle underscore column names in JSON', () => {
      const content = `[{"patient_id":"P001","admission_date":"2024-01-01","discharge_date":"2024-01-10","drg_code":"AA11","main_diagnosis":"胆囊结石","total_cost":15000,"department":"外科"}]`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].totalCost).toBe(15000);
    });

    it('should return empty array for empty content', () => {
      expect(loader.parseJsonContent('')).toEqual([]);
      expect(loader.parseJsonContent('   ')).toEqual([]);
      expect(loader.parseJsonContent('\n\n')).toEqual([]);
    });

    it('should return empty array for empty JSON array', () => {
      expect(loader.parseJsonContent('[]')).toEqual([]);
    });

    it('should skip invalid JSON lines in JSON Lines format', () => {
      const content = `{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"}
invalid json line
{"patientId":"P002","admissionDate":"2024-01-05","dischargeDate":"2024-01-12","drgCode":"GC15","mainDiagnosis":"急性支气管炎","totalCost":8000,"department":"内科"}`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(2);
    });

    it('should handle department with Chinese characters', () => {
      const content = `[{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"心内科"}]`;

      const records = loader.parseJsonContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].department).toBe('心内科');
    });

    it('should parse cost as number', () => {
      const content = `[{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"}]`;

      const records = loader.parseJsonContent(content);

      expect(records[0].totalCost).toBe(15000);
      expect(typeof records[0].totalCost).toBe('number');
    });

    it('should handle JSON array with mixed valid and invalid records', () => {
      const content = `[{"patientId":"P001","admissionDate":"2024-01-01","dischargeDate":"2024-01-10","drgCode":"AA11","mainDiagnosis":"胆囊结石","totalCost":15000,"department":"外科"},{"patientId":"P002"}]`;

      const records = loader.parseJsonContent(content);

      // Should parse at least the first valid record
      expect(records.length).toBeGreaterThanOrEqual(1);
    });
  });
});
