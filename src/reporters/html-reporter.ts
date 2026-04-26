import * as fs from 'fs';
import * as path from 'path';
import { DetectionReport } from '../models';

/**
 * HTML 报告生成器
 * 将检测结果渲染到 HTML 模板，输出完整的 HTML 报告文件
 */
export class HtmlReporter {
  private templatePath: string;

  constructor(templatePath: string) {
    this.templatePath = templatePath;
  }

  /**
   * 生成 HTML 报告
   * @param report 检测报告
   * @param outputPath 输出文件路径
   */
  async generate(report: DetectionReport, outputPath: string): Promise<void> {
    // 读取模板
    let template = fs.readFileSync(this.templatePath, 'utf8');

    // 注入数据
    template = this.injectData(template, report);

    // 确保输出目录存在
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 写入文件
    fs.writeFileSync(outputPath, template, 'utf8');
  }

  /**
   * 注入数据到模板
   */
  private injectData(template: string, report: DetectionReport): string {
    // 注入报告数据到 JavaScript
    const dataScript = `
      window.reportData = ${JSON.stringify(report)};
    `;

    // 在 </body> 前注入数据
    template = template.replace('</body>', `  <script>${dataScript}</script>\n</body>`);

    return template;
  }

  /**
   * 生成报告文件名
   */
  static generateFileName(): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '-');
    return `歧义检测报告_${dateStr}_${timeStr}.html`;
  }
}