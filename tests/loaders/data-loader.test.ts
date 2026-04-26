import { DataLoader, DataLoaderError } from '../../src/loaders/data-loader';
import * as fs from 'fs';
import * as path from 'path';

describe('DataLoader', () => {
  const dataLoader = new DataLoader();
  const testDataDir = path.join(__dirname, '../../data');

  describe('loadFile', () => {
    it('should load a CSV file', async () => {
      const csvPath = path.join(testDataDir, 'his-sample-data.csv');
      const data = await dataLoader.loadFile(csvPath);

      expect(data).toBeDefined();
      expect(data.records).toBeDefined();
      expect(data.records.length).toBeGreaterThan(0);
      expect(data.headers).toContain('科室');
    });

    it('should load a JSON file', async () => {
      const jsonPath = path.join(testDataDir, 'sample-depts.json');
      const data = await dataLoader.loadFile(jsonPath);

      expect(data).toBeDefined();
      expect(data.records).toBeDefined();
      expect(data.records.length).toBeGreaterThan(0);
    });

    it('should throw error for non-existent file', async () => {
      await expect(dataLoader.loadFile('/non/existent/path.csv')).rejects.toThrow(DataLoaderError);
    });

    it('should throw error for unsupported file format', async () => {
      const txtPath = path.join(__dirname, '../temp-test.txt');
      fs.writeFileSync(txtPath, 'test content');

      await expect(dataLoader.loadFile(txtPath)).rejects.toThrow(DataLoaderError);

      fs.unlinkSync(txtPath);
    });

    it('should normalize field names', async () => {
      const csvPath = path.join(testDataDir, 'his-sample-data.csv');
      const data = await dataLoader.loadFile(csvPath);

      // Check that field names are normalized (no extra spaces)
      const firstRecord = data.records[0];
      const fieldNames = Object.keys(firstRecord);
      expect(fieldNames.some(f => f.includes(' ') || f.includes('（'))).toBe(false);
    });
  });

  describe('loadFiles', () => {
    it('should load multiple files', async () => {
      const hisPath = path.join(testDataDir, 'his-sample-data.csv');
      const qcPath = path.join(testDataDir, 'qc-sample-data.csv');

      const results = await dataLoader.loadFiles([hisPath, qcPath]);

      expect(results).toBeDefined();
      expect(results.length).toBe(2);
    });

    it('should handle missing files gracefully', async () => {
      const results = await dataLoader.loadFiles(['/non/existent/file.csv']);
      expect(results).toEqual([]);
    });
  });

  describe('validateRequiredFields', () => {
    it('should validate required fields exist', async () => {
      const csvPath = path.join(testDataDir, 'his-sample-data.csv');
      const data = await dataLoader.loadFile(csvPath);

      const missing = dataLoader.validateRequiredFields(data, ['科室', '月份']);
      expect(missing).toEqual([]);
    });

    it('should report missing required fields', async () => {
      const csvPath = path.join(testDataDir, 'his-sample-data.csv');
      const data = await dataLoader.loadFile(csvPath);

      const missing = dataLoader.validateRequiredFields(data, ['科室', '不存在的字段']);
      expect(missing).toContain('不存在的字段');
    });
  });
});