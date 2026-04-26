import { ResultAggregator } from '../../src/engine/result-aggregator';
import { DetectionResult, AmbiguityType, Severity, DeviationDirection } from '../../src/models';

describe('ResultAggregator', () => {
  const aggregator = new ResultAggregator();

  describe('aggregate', () => {
    it('should aggregate detection results into report', () => {
      const detectionResult: DetectionResult = {
        total_ambiguities: 5,
        critical_count: 2,
        warning_count: 2,
        hint_count: 1,
        mismatches: [
          {
            indicator_name: '手术并发症发生率',
            dept: '心外科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.TIME_WINDOW,
            his_value: 10,
            qc_value: 8,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 25,
            severity: Severity.WARNING,
            explanation: '时间窗口不一致'
          },
          {
            indicator_name: '手术并发症发生率',
            dept: '骨科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.TIME_WINDOW,
            his_value: 8,
            qc_value: 4,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 100,
            severity: Severity.CRITICAL,
            explanation: '时间窗口不一致'
          }
        ],
        detected_at: new Date().toISOString()
      };

      const report = aggregator.aggregate(detectionResult);

      expect(report).toBeDefined();
      expect(report.detection_result).toBeDefined();
      expect(report.dept_summaries).toBeDefined();
      expect(report.indicator_summaries).toBeDefined();
      expect(report.type_summaries).toBeDefined();
      expect(report.overall_risk_score).toBeDefined();
    });

    it('should calculate overall risk score', () => {
      const detectionResult: DetectionResult = {
        total_ambiguities: 10,
        critical_count: 3,
        warning_count: 4,
        hint_count: 3,
        mismatches: [],
        detected_at: new Date().toISOString()
      };

      const report = aggregator.aggregate(detectionResult);

      // 100 - (3*15 + 4*8 + 3*3) = 100 - (45 + 32 + 9) = 100 - 86 = 14
      expect(report.overall_risk_score).toBe(14);
    });

    it('should aggregate by department', () => {
      const detectionResult: DetectionResult = {
        total_ambiguities: 4,
        critical_count: 1,
        warning_count: 2,
        hint_count: 1,
        mismatches: [
          {
            indicator_name: '手术并发症发生率',
            dept: '心外科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.TIME_WINDOW,
            his_value: 10,
            qc_value: 8,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 25,
            severity: Severity.CRITICAL,
            explanation: '时间窗口不一致'
          },
          {
            indicator_name: '医院感染发生率',
            dept: '心外科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.DENOMINATOR,
            his_value: 5,
            qc_value: 4,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 25,
            severity: Severity.WARNING,
            explanation: '分母不一致'
          },
          {
            indicator_name: '手术并发症发生率',
            dept: '骨科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.TIME_WINDOW,
            his_value: 8,
            qc_value: 4,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 100,
            severity: Severity.CRITICAL,
            explanation: '时间窗口不一致'
          },
          {
            indicator_name: '非计划再入院率',
            dept: '骨科',
            month: '2024-01',
            ambiguity_type: AmbiguityType.TIME_WINDOW,
            his_value: 3,
            qc_value: 2,
            deviation: DeviationDirection.HIGH,
            deviation_rate: 50,
            severity: Severity.WARNING,
            explanation: '时间窗口不一致'
          }
        ],
        detected_at: new Date().toISOString()
      };

      const report = aggregator.aggregate(detectionResult);

      expect(report.dept_summaries).toBeDefined();
      expect(report.dept_summaries.length).toBe(2);

      const heartDept = report.dept_summaries.find(d => d.dept === '心外科');
      expect(heartDept).toBeDefined();
      expect(heartDept?.ambiguity_count).toBe(2);
      expect(heartDept?.critical_count).toBe(1);
    });
  });
});