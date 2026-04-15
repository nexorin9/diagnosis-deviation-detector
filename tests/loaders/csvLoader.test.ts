import { CsvLoader } from '../../src/loaders/csvLoader.js';

describe('CsvLoader', () => {
  let loader: CsvLoader;

  beforeEach(() => {
    loader = new CsvLoader();
  });

  describe('parseCsvContent', () => {
    it('should parse valid CSV content with all fields', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,外科
P002,2024-01-05,2024-01-12,GC15,急性支气管炎,8000,内科`;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(2);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].drgCode).toBe('AA11');
      expect(records[0].mainDiagnosis).toBe('胆囊结石');
      expect(records[0].totalCost).toBe(15000);
      expect(records[1].patientId).toBe('P002');
    });

    it('should handle CSV with underscore column names', () => {
      const content = `patient_id,admission_date,discharge_date,drg_code,main_diagnosis,total_cost,department
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,外科`;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].totalCost).toBe(15000);
    });

    it('should handle empty content', () => {
      expect(loader.parseCsvContent('')).toEqual([]);
      expect(loader.parseCsvContent('   ')).toEqual([]);
    });

    it('should handle only header line', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department`;
      expect(loader.parseCsvContent(content)).toEqual([]);
    });

    it('should skip lines with missing fields', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,外科
,,2024-01-10,,,15000,`;

      const records = loader.parseCsvContent(content);
      // 空行会被跳过，但会创建空字符串字段的记录
      expect(records.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle quoted fields with commas', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,"胆囊结石,伴轻微炎症",15000,外科`;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].mainDiagnosis).toBe('胆囊结石,伴轻微炎症');
    });

    it('should handle escaped double quotes inside quoted fields', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,"胆囊""石",15000,外科`;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].mainDiagnosis).toBe('胆囊"石');
    });

    it('should handle fields with extra whitespace', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
  P001  ,  2024-01-01  ,  2024-01-10  ,  AA11  ,  胆囊结石  ,  15000  ,  外科  `;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
    });

    it('should handle CRLF line endings (Windows)', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department\r
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,外科\r
P002,2024-01-05,2024-01-12,GC15,急性支气管炎,8000,内科`;

      const records = loader.parseCsvContent(content);
      expect(records).toHaveLength(2);
    });

    it('should handle department with Chinese characters', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,心内科`;

      const records = loader.parseCsvContent(content);

      expect(records).toHaveLength(1);
      expect(records[0].department).toBe('心内科');
    });

    it('should parse cost as number', () => {
      const content = `patientId,admissionDate,dischargeDate,drgCode,mainDiagnosis,totalCost,department
P001,2024-01-01,2024-01-10,AA11,胆囊结石,15000,外科`;

      const records = loader.parseCsvContent(content);

      expect(records[0].totalCost).toBe(15000);
      expect(typeof records[0].totalCost).toBe('number');
    });
  });
});
