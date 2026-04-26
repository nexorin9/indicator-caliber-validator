import { RuleLoader, RuleLoaderError } from '../../src/loaders/rule-loader';
import * as fs from 'fs';
import * as path from 'path';

describe('RuleLoader', () => {
  const ruleLoader = new RuleLoader();
  const testRulesDir = path.join(__dirname, '../../rules/examples');

  beforeEach(() => {
    // Reset the loader for each test
  });

  describe('loadFile', () => {
    it('should load a JSON rule file', async () => {
      const rulePath = path.join(testRulesDir, 'surgery-complications.json');
      const rules = await ruleLoader.loadFile(rulePath);

      expect(rules).toBeDefined();
      expect(rules.length).toBeGreaterThan(0);
      expect(rules[0].indicator_name).toBe('手术并发症发生率');
    });

    it('should load a YAML rule file', async () => {
      // Create a temp YAML file for testing
      const yamlContent = `
indicator_name: 测试指标
nhc_definition: 卫健委定义
his_definition: HIS定义
qc_definition: 质控定义
ambiguity_type: time_window
description: 测试描述
`;
      const tempPath = path.join(__dirname, '../temp-test-rule.yaml');
      fs.writeFileSync(tempPath, yamlContent);

      const rules = await ruleLoader.loadFile(tempPath);

      expect(rules).toBeDefined();
      expect(rules.length).toBe(1);
      expect(rules[0].indicator_name).toBe('测试指标');

      // Clean up
      fs.unlinkSync(tempPath);
    });

    it('should throw error for unsupported file format', async () => {
      const txtPath = path.join(__dirname, '../temp-test.txt');
      fs.writeFileSync(txtPath, 'test content');

      await expect(ruleLoader.loadFile(txtPath)).rejects.toThrow(RuleLoaderError);

      fs.unlinkSync(txtPath);
    });

    it('should throw error for non-existent file', async () => {
      await expect(ruleLoader.loadFile('/non/existent/path.json')).rejects.toThrow(RuleLoaderError);
    });

    it('should validate loaded rules', async () => {
      const rulePath = path.join(testRulesDir, 'surgery-complications.json');
      const rules = await ruleLoader.loadFile(rulePath);

      rules.forEach(rule => {
        expect(rule.indicator_name).toBeTruthy();
        expect(rule.nhc_definition).toBeTruthy();
        expect(rule.his_definition).toBeTruthy();
        expect(rule.qc_definition).toBeTruthy();
        expect(rule.ambiguity_type).toBeTruthy();
        expect(rule.description).toBeTruthy();
      });
    });
  });

  describe('loadFromDirectory', () => {
    it('should load all rules from directory', async () => {
      const rules = await ruleLoader.loadFromDirectory(testRulesDir);

      expect(rules).toBeDefined();
      expect(rules.length).toBeGreaterThan(0);
    });

    it('should handle missing directory gracefully', async () => {
      const rules = await ruleLoader.loadFromDirectory('/non/existent/dir');
      expect(rules).toEqual([]);
    });
  });

  describe('getLoadedRules', () => {
    it('should return all loaded rules', async () => {
      const loader = new RuleLoader();
      const rulePath = path.join(testRulesDir, 'surgery-complications.json');
      await loader.loadFile(rulePath);

      const rules = loader.getLoadedRules();
      expect(rules).toBeDefined();
      expect(Array.isArray(rules)).toBe(true);
    });
  });

  describe('getRuleByIndicator', () => {
    it('should return rule by indicator name', async () => {
      const loader = new RuleLoader();
      const rulePath = path.join(testRulesDir, 'surgery-complications.json');
      await loader.loadFile(rulePath);

      const rule = loader.getRuleByIndicator('手术并发症发生率');
      expect(rule).toBeDefined();
      expect(rule?.indicator_name).toBe('手术并发症发生率');
    });

    it('should return undefined for non-existent indicator', () => {
      const rule = ruleLoader.getRuleByIndicator('不存在的指标');
      expect(rule).toBeUndefined();
    });
  });
});