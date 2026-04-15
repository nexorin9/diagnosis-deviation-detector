import { ExcelLoader } from '../../src/loaders/excelLoader.js';
import * as XLSX from 'xlsx';

describe('ExcelLoader', () => {
  let loader: ExcelLoader;

  beforeEach(() => {
    loader = new ExcelLoader();
  });

  describe('parseExcelBuffer', () => {
    it('should parse valid Excel buffer with all fields', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patientId', 'admissionDate', 'dischargeDate', 'drgCode', 'mainDiagnosis', 'totalCost', 'department'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '外科'],
        ['P002', '2024-01-05', '2024-01-12', 'GC15', '急性支气管炎', 8000, '内科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toHaveLength(2);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].drgCode).toBe('AA11');
      expect(records[0].mainDiagnosis).toBe('胆囊结石');
      expect(records[0].totalCost).toBe(15000);
      expect(records[1].patientId).toBe('P002');
    });

    it('should handle Chinese column names', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['患者编号', '入院日期', '出院日期', '病组编码', '主要诊断', '总费用', '科室'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '外科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].drgCode).toBe('AA11');
    });

    it('should handle underscore column names', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patient_id', 'admission_date', 'discharge_date', 'drg_code', 'main_diagnosis', 'total_cost', 'department'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '外科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toHaveLength(1);
      expect(records[0].patientId).toBe('P001');
      expect(records[0].totalCost).toBe(15000);
    });

    it('should return empty array for empty workbook', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patientId', 'admissionDate', 'dischargeDate', 'drgCode', 'mainDiagnosis', 'totalCost', 'department'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toEqual([]);
    });

    it('should skip completely empty rows', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patientId', 'admissionDate', 'dischargeDate', 'drgCode', 'mainDiagnosis', 'totalCost', 'department'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '外科'],
        ['', '', '', '', '', '', ''],
        ['P002', '2024-01-05', '2024-01-12', 'GC15', '急性支气管炎', 8000, '内科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toHaveLength(2);
    });

    it('should handle department with Chinese characters', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patientId', 'admissionDate', 'dischargeDate', 'drgCode', 'mainDiagnosis', 'totalCost', 'department'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '心内科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records).toHaveLength(1);
      expect(records[0].department).toBe('心内科');
    });

    it('should parse cost as number', () => {
      const worksheet = XLSX.utils.aoa_to_sheet([
        ['patientId', 'admissionDate', 'dischargeDate', 'drgCode', 'mainDiagnosis', 'totalCost', 'department'],
        ['P001', '2024-01-01', '2024-01-10', 'AA11', '胆囊结石', 15000, '外科'],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      const records = loader.parseExcelBuffer(buffer);

      expect(records[0].totalCost).toBe(15000);
      expect(typeof records[0].totalCost).toBe('number');
    });
  });
});
