import { FieldMapper } from '../../src/mappers/field-mapper';
import { LoadedData } from '../../src/loaders/data-loader';

describe('FieldMapper', () => {
  const fieldMapper = new FieldMapper();

  describe('mapFields', () => {
    it('should map HIS data fields correctly', () => {
      const mockData: LoadedData = {
        records: [],
        headers: ['科室', '月份', '手术并发症次数', '手术总病例数', '院感例数', '出院总病例数', '再入院次数', '住院超30天例数', '手术病例数'],
        source: 'test',
        recordCount: 0
      };

      const result = fieldMapper.mapFields(mockData, 'his');

      expect(result.mappedFields.size).toBeGreaterThan(0);
      expect(result.unmappedFields.length).toBeLessThan(mockData.headers.length);
    });

    it('should map QC data fields correctly', () => {
      const mockData: LoadedData = {
        records: [],
        headers: ['科室', '月份', '术后72h并发症数', '手术总病例数', '院感监测例数', '监测覆盖病例数', '7天再入院数', '出院病例数', '住院超30天数', '在院病例数'],
        source: 'test',
        recordCount: 0
      };

      const result = fieldMapper.mapFields(mockData, 'qc');

      expect(result.mappedFields.size).toBeGreaterThan(0);
    });

    it('should handle unmapped fields', () => {
      const mockData: LoadedData = {
        records: [],
        headers: ['未知字段1', '未知字段2', '未知字段3'],
        source: 'test',
        recordCount: 0
      };

      const result = fieldMapper.mapFields(mockData, 'his');

      expect(result.unmappedFields.length).toBe(3);
      expect(result.confidence).toBe(0);
    });
  });

  describe('mapRecords', () => {
    it('should map records using field mapping', () => {
      const records = [
        { '手术并发症次数': 10, '科室': '心外科' },
        { '手术并发症次数': 5, '科室': '骨科' }
      ];

      const fieldMapping = new Map<string, string>();
      fieldMapping.set('手术并发症次数', '手术并发症次数');
      fieldMapping.set('科室', '科室');

      const mappedRecords = fieldMapper.mapRecords(records, fieldMapping);

      expect(mappedRecords).toBeDefined();
      expect(mappedRecords.length).toBe(2);
      expect(mappedRecords[0]['手术并发症次数']).toBe(10);
    });
  });

  describe('getMappingConfig', () => {
    it('should return mapping configuration', () => {
      const config = fieldMapper.getMappingConfig();

      expect(config).toBeDefined();
      expect(config.his_to_standard).toBeDefined();
      expect(config.qc_to_standard).toBeDefined();
      expect(config.standard_indicators).toBeDefined();
      expect(Array.isArray(config.standard_indicators)).toBe(true);
    });
  });
});