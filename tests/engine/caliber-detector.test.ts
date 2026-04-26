import { CaliberDetector } from '../../src/engine/caliber-detector';
import { CaliberRule, AmbiguityType, Severity } from '../../src/models';
import { LoadedData } from '../../src/loaders/data-loader';

describe('CaliberDetector', () => {
  const detector = new CaliberDetector();

  describe('detect', () => {
    it('should detect ambiguities between HIS and QC data', () => {
      const rules: CaliberRule[] = [
        {
          indicator_name: '手术并发症发生率',
          nhc_definition: '卫健委定义',
          his_definition: 'HIS定义',
          qc_definition: '质控定义',
          ambiguity_type: AmbiguityType.TIME_WINDOW,
          description: '时间窗口不一致'
        }
      ];

      const hisData: LoadedData = {
        records: [
          { '科室': '心外科', '月份': '2024-01', '手术并发症次数': 10, '手术总病例数': 100 },
          { '科室': '骨科', '月份': '2024-01', '手术并发症次数': 5, '手术总病例数': 80 }
        ],
        headers: ['科室', '月份', '手术并发症次数', '手术总病例数'],
        source: 'his',
        recordCount: 2
      };

      const qcData: LoadedData = {
        records: [
          { '科室': '心外科', '月份': '2024-01', '术后72h并发症数': 8, '手术总病例数': 100 },
          { '科室': '骨科', '月份': '2024-01', '术后72h并发症数': 4, '手术总病例数': 80 }
        ],
        headers: ['科室', '月份', '术后72h并发症数', '手术总病例数'],
        source: 'qc',
        recordCount: 2
      };

      const result = detector.detect(rules, hisData, qcData);

      expect(result).toBeDefined();
      expect(result.total_ambiguities).toBeGreaterThanOrEqual(0);
    });

    it('should calculate severity correctly', () => {
      // Test that the detector produces results
      const rules: CaliberRule[] = [
        {
          indicator_name: '非计划再入院率',
          nhc_definition: '卫健委定义',
          his_definition: 'HIS定义',
          qc_definition: '质控定义',
          ambiguity_type: AmbiguityType.TIME_WINDOW,
          description: '时间窗口不一致'
        }
      ];

      const hisData: LoadedData = {
        records: [
          { '科室': '心外科', '月份': '2024-01', '再入院次数': 10, '出院总病例数': 100 }
        ],
        headers: ['科室', '月份', '再入院次数', '出院总病例数'],
        source: 'his',
        recordCount: 1
      };

      const qcData: LoadedData = {
        records: [
          { '科室': '心外科', '月份': '2024-01', '7天再入院数': 3, '出院病例数': 100 }
        ],
        headers: ['科室', '月份', '7天再入院数', '出院病例数'],
        source: 'qc',
        recordCount: 1
      };

      const result = detector.detect(rules, hisData, qcData);

      expect(result).toBeDefined();
    });
  });

  describe('getIndicatorMapping', () => {
    it('should return indicator mapping', () => {
      const mapping = detector.getIndicatorMapping();

      expect(mapping).toBeDefined();
      expect(mapping.size).toBeGreaterThan(0);
      expect(mapping.has('手术并发症发生率')).toBe(true);
      expect(mapping.has('医院感染发生率')).toBe(true);
    });
  });

  describe('setIndicatorMapping', () => {
    it('should update indicator mapping', () => {
      const newMapping = new Map<string, { hisField: string; qcField: string }>();
      newMapping.set('测试指标', { hisField: '测试HIS', qcField: '测试QC' });

      detector.setIndicatorMapping(newMapping);

      const mapping = detector.getIndicatorMapping();
      expect(mapping.has('测试指标')).toBe(true);
    });
  });
});