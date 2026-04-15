/**
 * HTML 报告生成器
 * 根据偏离度检测结果生成可视化 HTML 报告
 */
import type { DetectionOutcome } from '../engine/DeviationDetector.js';
import type { DrgStats } from '../models/DrgStats.js';
import type { RiskLevel } from '../models/DeviationResult.js';

export { HtmlReportGenerator };

interface ReportOptions {
  title?: string;
  includeStats?: boolean;
}

/**
 * 单个病组的直方图数据
 */
interface DrgHistogramData {
  drgCode: string;
  avgDays: number;
  stdDays: number;
  avgCost: number;
  stdCost: number;
  sampleCount: number;
  /** 当前检测记录在该病组中的住院日Z分数 */
  daysZScores: number[];
  /** 当前检测记录在该病组中的费用Z分数 */
  costZScores: number[];
  /** 住院日分布的分箱数据 [范围起点, 计数] */
  daysHistogram: [number, number][];
  /** 费用分布的分箱数据 [范围起点, 计数] */
  costHistogram: [number, number][];
}

/**
 * HTML 报告生成器
 */
class HtmlReportGenerator {
  /**
   * 生成 HTML 报告
   */
  generateReport(
    outcomes: DetectionOutcome[],
    statsMap: Map<string, DrgStats>,
    options: ReportOptions = {}
  ): string {
    const { title = '病案首页主要诊断偏离度检测报告', includeStats = true } = options;

    const summary = this.buildSummary(outcomes);
    const scatterChartData = this.buildScatterChartData(outcomes);
    const riskTableRows = this.buildRiskTableRows(outcomes);
    const drgSummary = this.buildDrgSummary(statsMap, outcomes);
    const histogramData = this.computeDrgHistogramData(outcomes, statsMap);

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${this.escapeHtml(title)}</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: #f5f7fa;
      color: #333;
      line-height: 1.6;
    }
    .container { max-width: 1400px; margin: 0 auto; padding: 20px; }
    h1 {
      font-size: 24px;
      color: #1a1a2e;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e94560;
    }
    h2 { font-size: 18px; color: #1a1a2e; margin: 30px 0 15px; }
    h2 .badge { font-size: 12px; font-weight: normal; background: #e8eaf6; color: #3949ab; padding: 2px 8px; border-radius: 4px; margin-left: 8px; cursor: pointer; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 15px;
      margin-bottom: 30px;
    }
    .summary-card {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .summary-card .label { font-size: 13px; color: #666; margin-bottom: 5px; }
    .summary-card .value { font-size: 28px; font-weight: bold; }
    .summary-card.total .value { color: #333; }
    .summary-card.alert .value { color: #e94560; }
    .summary-card.warning .value { color: #f39c12; }
    .summary-card.normal .value { color: #27ae60; }
    .chart-container {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      margin-bottom: 30px;
    }
    .chart { width: 100%; height: 400px; }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 30px;
    }
    @media (max-width: 900px) { .two-col { grid-template-columns: 1fr; } }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      padding: 10px 8px;
      text-align: left;
      border-bottom: 1px solid #eee;
    }
    th {
      background: #f8f9fa;
      font-weight: 600;
      color: #444;
      position: sticky;
      top: 0;
    }
    tr:hover { background: #f8f9fa; }
    .badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }
    .badge-alert { background: #fde8ec; color: #c0392b; }
    .badge-warning { background: #fef5e7; color: #d35400; }
    .badge-normal { background: #eafaf1; color: #1e8449; }
    .footer {
      text-align: center;
      color: #999;
      font-size: 12px;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #eee;
    }
    .drg-tag {
      display: inline-block;
      background: #e8eaf6;
      color: #3949ab;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-family: monospace;
    }
    .drg-comparison-section { margin-top: 30px; }
    .drg-selector {
      background: white;
      border-radius: 8px;
      padding: 15px 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      margin-bottom: 20px;
    }
    .drg-selector label { font-weight: 600; margin-right: 10px; }
    .drg-selector select { padding: 6px 12px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; min-width: 200px; }
    .drg-detail-panel { display: none; }
    .drg-detail-panel.active { display: block; }
    .drg-stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      margin-bottom: 15px;
    }
    .drg-stat-card {
      background: #f8f9fa;
      border-radius: 6px;
      padding: 12px;
      text-align: center;
    }
    .drg-stat-card .stat-label { font-size: 12px; color: #666; }
    .drg-stat-card .stat-value { font-size: 18px; font-weight: bold; color: #1a1a2e; }
    .histogram-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    @media (max-width: 800px) { .histogram-row { grid-template-columns: 1fr; } }
    .current-records {
      margin-top: 15px;
      max-height: 200px;
      overflow-y: auto;
    }
    .current-records table { font-size: 12px; }
    .current-records th { background: #fff; }
    .clickable-row { cursor: pointer; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${this.escapeHtml(title)}</h1>
    <p style="color:#666;font-size:14px;">生成时间：${new Date().toLocaleString('zh-CN')}</p>

    <h2>检测摘要</h2>
    <div class="summary-grid">
      <div class="summary-card total">
        <div class="label">检测记录数</div>
        <div class="value">${summary.total}</div>
      </div>
      <div class="summary-card alert">
        <div class="label">警告（偏离度异常）</div>
        <div class="value">${summary.alert} <span style="font-size:14px;font-weight:normal">(${summary.alertRate}%)</span></div>
      </div>
      <div class="summary-card warning">
        <div class="label">注意（偏离度偏高）</div>
        <div class="value">${summary.warning} <span style="font-size:14px;font-weight:normal">(${summary.warningRate}%)</span></div>
      </div>
      <div class="summary-card normal">
        <div class="label">正常</div>
        <div class="value">${summary.normal} <span style="font-size:14px;font-weight:normal">(${summary.normalRate}%)</span></div>
      </div>
    </div>

    <div class="chart-container">
      <h2>偏离度散点图</h2>
      <div id="scatterChart" class="chart"></div>
    </div>

    <div class="two-col">
      <div class="chart-container">
        <h2>风险分布饼图</h2>
        <div id="pieChart" class="chart"></div>
      </div>
      <div class="chart-container">
        <h2>病组分布统计</h2>
        ${drgSummary}
      </div>
    </div>

    <div class="chart-container">
      <h2>高风险记录明细</h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>患者ID</th>
              <th>DRG编码</th>
              <th>住院天数</th>
              <th>费用（元）</th>
              <th>Z分数(住院日)</th>
              <th>Z分数(费用)</th>
              <th>风险等级</th>
              <th>预警说明</th>
            </tr>
          </thead>
          <tbody>
            ${riskTableRows}
          </tbody>
        </table>
      </div>
    </div>

    <div class="chart-container drg-comparison-section">
      <h2>病组对比视图 <span class="badge" style="font-size:11px;background:#e8eaf6;color:#3949ab;padding:2px 8px;border-radius:4px;cursor:pointer;" onclick="document.getElementById('drgSelector').dispatchEvent(new Event('change'))">刷新</span></h2>
      <div class="drg-selector">
        <label for="drgSelector">选择病组：</label>
        <select id="drgSelector" onchange="showDrgDetail(this.value)">
          <option value="">-- 请选择病组 --</option>
          ${Array.from(statsMap.keys()).map(code => `<option value="${this.escapeHtml(code)}">${this.escapeHtml(code)}</option>`).join('\n          ')}
        </select>
      </div>
      <div id="drgDetailContainer"></div>
    </div>

    <div class="footer">
      病案首页主要诊断偏离度实时预警系统 | 由 AI 辅助生成
    </div>
  </div>

  <script>
    // 散点图
    var scatterChart = echarts.init(document.getElementById('scatterChart'));
    scatterChart.setOption({
      tooltip: {
        trigger: 'item',
        formatter: function(params) {
          var d = params.data;
          return '<b>' + d[3] + '</b> (DRG: ' + d[2] + ')<br/>' +
            '住院日Z分数: ' + d[0].toFixed(2) + '<br/>' +
            '费用Z分数: ' + d[1].toFixed(2) + '<br/>' +
            '风险: ' + d[4];
        }
      },
      xAxis: { type: 'value', name: '住院日Z分数', nameLocation: 'center', nameGap: 30, splitLine: { lineStyle: { type: 'dashed', color: '#eee' } } },
      yAxis: { type: 'value', name: '费用Z分数', nameLocation: 'center', nameGap: 40, splitLine: { lineStyle: { type: 'dashed', color: '#eee' } } },
      series: [
        {
          name: '正常',
          type: 'scatter',
          data: ${JSON.stringify(scatterChartData.normal)},
          symbolSize: 8,
          itemStyle: { color: '#27ae60', opacity: 0.7 }
        },
        {
          name: '注意',
          type: 'scatter',
          data: ${JSON.stringify(scatterChartData.warning)},
          symbolSize: 10,
          itemStyle: { color: '#f39c12', opacity: 0.8 }
        },
        {
          name: '警告',
          type: 'scatter',
          data: ${JSON.stringify(scatterChartData.alert)},
          symbolSize: 12,
          itemStyle: { color: '#e94560', opacity: 0.9 }
        }
      ],
      legend: { right: 20, top: 10 },
      grid: { left: 60, right: 40, top: 60, bottom: 60 }
    });

    // 饼图
    var pieChart = echarts.init(document.getElementById('pieChart'));
    pieChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        label: { show: true, formatter: '{b}: {c}' },
        data: [
          { value: ${summary.alert}, name: '警告', itemStyle: { color: '#e94560' } },
          { value: ${summary.warning}, name: '注意', itemStyle: { color: '#f39c12' } },
          { value: ${summary.normal}, name: '正常', itemStyle: { color: '#27ae60' } }
        ]
      }]
    });

    window.addEventListener('resize', function() {
      scatterChart.resize();
      pieChart.resize();
      if (window.drgDetailChart) window.drgDetailChart.resize();
      if (window.drgCostChart) window.drgCostChart.resize();
    });

    // 病组对比视图数据
    var histogramData = ${JSON.stringify(histogramData)};
    var allOutcomes = ${JSON.stringify(outcomes.map(o => ({ patientId: o.patientId, drgCode: o.drgCode, days: o.days, cost: o.cost, zScoreDays: o.zScoreDays, zScoreCost: o.zScoreCost, riskLevel: o.riskLevel, message: o.message })))};

    function showDrgDetail(drgCode) {
      var container = document.getElementById('drgDetailContainer');
      if (!drgCode) {
        container.innerHTML = '';
        return;
      }

      var hist = histogramData.find(function(h) { return h.drgCode === drgCode; });
      var stats = hist || null;
      if (!hist) {
        container.innerHTML = '<p style="color:#999;text-align:center;">该病组无检测数据</p>';
        return;
      }

      var panel = document.createElement('div');
      panel.className = 'drg-detail-panel active';
      panel.id = 'drgDetailPanel_' + drgCode;

      var statsCards = '<div class="drg-stats-row">' +
        '<div class="drg-stat-card"><div class="stat-label">样本量</div><div class="stat-value">' + stats.sampleCount + '</div></div>' +
        '<div class="drg-stat-card"><div class="stat-label">均值住院日</div><div class="stat-value">' + stats.avgDays.toFixed(1) + '</div></div>' +
        '<div class="drg-stat-card"><div class="stat-label">标准差(日)</div><div class="stat-value">' + stats.stdDays.toFixed(1) + '</div></div>' +
        '<div class="drg-stat-card"><div class="stat-label">均值费用</div><div class="stat-value">' + stats.avgCost.toLocaleString('zh-CN') + '</div></div>' +
        '<div class="drg-stat-card"><div class="stat-label">标准差(费)</div><div class="stat-value">' + stats.stdCost.toFixed(0) + '</div></div>' +
        '</div>';

      panel.innerHTML = statsCards +
        '<div class="histogram-row">' +
        '<div id="drgDaysChart_' + drgCode + '" style="width:100%;height:250px;"></div>' +
        '<div id="drgCostChart_' + drgCode + '" style="width:100%;height:250px;"></div>' +
        '</div>' +
        '<div class="current-records"><h3 style="font-size:14px;margin:15px 0 10px;">当前检测记录（点击行查看标注）</h3>' +
        '<table><thead><tr><th>患者ID</th><th>住院日</th><th>费用</th><th>Z(住院日)</th><th>Z(费用)</th><th>等级</th></tr></thead><tbody>' +
        allOutcomes.filter(function(o) { return o.drgCode === drgCode; }).map(function(o) {
          var badgeClass = o.riskLevel === 'alert' ? 'badge-alert' : (o.riskLevel === 'warning' ? 'badge-warning' : 'badge-normal');
          var badgeText = o.riskLevel === 'alert' ? '警告' : (o.riskLevel === 'warning' ? '注意' : '正常');
          return '<tr class="clickable-row" onclick="highlightRecord(this, ' + o.zScoreDays + ',' + o.zScoreCost + ')">' +
            '<td>' + o.patientId + '</td><td>' + o.days + '</td><td>' + o.cost.toLocaleString('zh-CN') + '</td>' +
            '<td style="color:' + getZColor(o.zScoreDays) + '">' + o.zScoreDays.toFixed(2) + '</td>' +
            '<td style="color:' + getZColor(o.zScoreCost) + '">' + o.zScoreCost.toFixed(2) + '</td>' +
            '<td><span class="badge ' + badgeClass + '">' + badgeText + '</span></td></tr>';
        }).join('') +
        '</tbody></table></div>';

      container.innerHTML = '';
      container.appendChild(panel);

      // 住院日直方图
      var daysChart = echarts.init(document.getElementById('drgDaysChart_' + drgCode));
      window.drgDetailChart = daysChart;
      var daysBinData = stats.daysHistogram.map(function(b) { return [b[0], b[1]]; });
      daysChart.setOption({
        title: { text: '住院日分布', left: 'center', textStyle: { fontSize: 14, fontWeight: 'normal' } },
        tooltip: { formatter: function(p) { return p.data[0].toFixed(1) + '~' + (parseFloat(p.data[0]) + (stats.daysHistogram[1][0] - stats.daysHistogram[0][0])).toFixed(1) + '天: ' + p.data[1] + '条'; } },
        xAxis: { type: 'category', data: stats.daysHistogram.map(function(b) { return b[0].toFixed(0); }), name: '住院日', nameLocation: 'center', nameGap: 25, axisLabel: { rotate: 45, fontSize: 10 } },
        yAxis: { type: 'value', name: '记录数', nameLocation: 'center', nameGap: 35 },
        series: [{ type: 'bar', data: daysBinData, itemStyle: { color: '#5c6bc0' }, markLine: { data: [{ xAxis: stats.avgDays, lineStyle: { color: '#e94560', type: 'dashed' }, label: { formatter: '均值:' + stats.avgDays.toFixed(1), position: 'end' } }], silent: true } }],
        grid: { left: 50, right: 20, top: 40, bottom: 50 }
      });

      // 费用直方图
      var costChart = echarts.init(document.getElementById('drgCostChart_' + drgCode));
      window.drgCostChart = costChart;
      var costBinData = stats.costHistogram.map(function(b) { return [b[0], b[1]]; });
      var costBinWidth = stats.costHistogram[1][0] - stats.costHistogram[0][0];
      costChart.setOption({
        title: { text: '费用分布', left: 'center', textStyle: { fontSize: 14, fontWeight: 'normal' } },
        tooltip: { formatter: function(p) { return (p.data[0]/1000).toFixed(0) + 'k~' + ((parseFloat(p.data[0]) + costBinWidth)/1000).toFixed(0) + 'k元: ' + p.data[1] + '条'; } },
        xAxis: { type: 'category', data: stats.costHistogram.map(function(b) { return (b[0]/1000).toFixed(0) + 'k'; }), name: '费用', nameLocation: 'center', nameGap: 25, axisLabel: { rotate: 45, fontSize: 10 } },
        yAxis: { type: 'value', name: '记录数', nameLocation: 'center', nameGap: 35 },
        series: [{ type: 'bar', data: costBinData, itemStyle: { color: '#26a69a' }, markLine: { data: [{ xAxis: stats.avgCost, lineStyle: { color: '#e94560', type: 'dashed' }, label: { formatter: '均值:' + (stats.avgCost/1000).toFixed(0) + 'k', position: 'end' } }], silent: true } }],
        grid: { left: 50, right: 20, top: 40, bottom: 50 }
      });
    }

    function getZColor(z) {
      var abs = Math.abs(z);
      if (abs > 2) return '#e94560';
      if (abs > 1) return '#f39c12';
      return '#27ae60';
    }

    function highlightRecord(row, zDays, zCost) {
      // 简单闪烁效果
      row.style.background = '#fff3e0';
      setTimeout(function() { row.style.background = ''; }, 500);
    }
  </script>
</body>
</html>`;
  }

  private buildSummary(outcomes: DetectionOutcome[]): {
    total: number;
    alert: number;
    warning: number;
    normal: number;
    alertRate: number;
    warningRate: number;
    normalRate: number;
  } {
    const total = outcomes.length;
    const alert = outcomes.filter((o) => o.riskLevel === 'alert').length;
    const warning = outcomes.filter((o) => o.riskLevel === 'warning').length;
    const normal = total - alert - warning;
    return {
      total,
      alert,
      warning,
      normal,
      alertRate: total > 0 ? ((alert / total) * 100).toFixed(1) as unknown as number : 0,
      warningRate: total > 0 ? ((warning / total) * 100).toFixed(1) as unknown as number : 0,
      normalRate: total > 0 ? ((normal / total) * 100).toFixed(1) as unknown as number : 0,
    };
  }

  private buildScatterChartData(outcomes: DetectionOutcome[]): Record<'alert' | 'warning' | 'normal', (string | number)[][]> {
    const result: Record<'alert' | 'warning' | 'normal', (string | number)[][]> = { alert: [], warning: [], normal: [] };
    for (const o of outcomes) {
      const point: (string | number)[] = [o.zScoreDays, o.zScoreCost, o.drgCode, o.patientId, o.riskLevel];
      if (o.riskLevel === 'alert') result.alert.push(point);
      else if (o.riskLevel === 'warning') result.warning.push(point);
      else result.normal.push(point);
    }
    return result;
  }

  private buildRiskTableRows(outcomes: DetectionOutcome[]): string {
    const riskRows = outcomes
      .filter((o) => o.riskLevel !== 'normal')
      .sort((a, b) => {
        const order: Record<RiskLevel, number> = { alert: 0, warning: 1, normal: 2 };
        return order[a.riskLevel] - order[b.riskLevel];
      })
      .map((o) => {
        const badgeClass = o.riskLevel === 'alert' ? 'badge-alert' : 'badge-warning';
        const badgeText = o.riskLevel === 'alert' ? '警告' : '注意';
        return `<tr>
          <td>${this.escapeHtml(o.patientId)}</td>
          <td><span class="drg-tag">${this.escapeHtml(o.drgCode)}</span></td>
          <td>${o.days}</td>
          <td>${o.cost.toLocaleString('zh-CN')}</td>
          <td style="color:${this.getZColor(o.zScoreDays)}">${o.zScoreDays.toFixed(2)}</td>
          <td style="color:${this.getZColor(o.zScoreCost)}">${o.zScoreCost.toFixed(2)}</td>
          <td><span class="badge ${badgeClass}">${badgeText}</span></td>
          <td>${this.escapeHtml(o.message)}</td>
        </tr>`;
      });
    return riskRows.length > 0 ? riskRows.join('') : '<tr><td colspan="8" style="text-align:center;color:#999;">无高风险记录</td></tr>';
  }

  private buildDrgSummary(statsMap: Map<string, DrgStats>, outcomes: DetectionOutcome[]): string {
    const drgCounts = new Map<string, { total: number; alert: number; warning: number }>();
    for (const o of outcomes) {
      const entry = drgCounts.get(o.drgCode) || { total: 0, alert: 0, warning: 0 };
      entry.total++;
      if (o.riskLevel === 'alert') entry.alert++;
      else if (o.riskLevel === 'warning') entry.warning++;
      drgCounts.set(o.drgCode, entry);
    }

    if (drgCounts.size === 0) return '<p style="color:#999;text-align:center;">无数据</p>';

    const rows = Array.from(drgCounts.entries())
      .sort((a, b) => b[1].alert + b[1].warning - (a[1].alert + a[1].warning))
      .map(([drgCode, counts]) => {
        const stats = statsMap.get(drgCode);
        const rate = counts.total > 0 ? (((counts.alert + counts.warning) / counts.total) * 100).toFixed(0) : '0';
        return `<tr>
          <td><span class="drg-tag">${this.escapeHtml(drgCode)}</span></td>
          <td>${counts.total}</td>
          <td style="color:#e94560">${counts.alert}</td>
          <td style="color:#f39c12">${counts.warning}</td>
          <td>${stats ? stats.sampleCount : '-'}</td>
          <td>${rate}%</td>
        </tr>`;
      });

    return `<table>
      <thead>
        <tr><th>DRG编码</th><th>记录数</th><th>警告</th><th>注意</th><th>历史样本</th><th>异常率</th></tr>
      </thead>
      <tbody>${rows.join('')}</tbody>
    </table>`;
  }

  private computeDrgHistogramData(
    outcomes: DetectionOutcome[],
    statsMap: Map<string, DrgStats>
  ): DrgHistogramData[] {
    // 按病组分组
    const drgGroups = new Map<string, { stats: DrgStats; daysZScores: number[]; costZScores: number[] }>();
    for (const o of outcomes) {
      const stats = statsMap.get(o.drgCode);
      if (!stats) continue;
      let group = drgGroups.get(o.drgCode);
      if (!group) {
        group = { stats, daysZScores: [], costZScores: [] };
        drgGroups.set(o.drgCode, group);
      }
      group.daysZScores.push(o.zScoreDays);
      group.costZScores.push(o.zScoreCost);
    }

    const result: DrgHistogramData[] = [];
    for (const [drgCode, group] of drgGroups.entries()) {
      const { stats, daysZScores, costZScores } = group;
      const stdDays = stats.stdDays || 1;
      const stdCost = stats.stdCost || 1;
      const avgDays = stats.avgDays;
      const avgCost = stats.avgCost;

      // 住院日直方图：基于Z分数分布，用真实范围反算
      // 分10箱，范围从 avg-3*std 到 avg+3*std
      const daysMin = avgDays - 3 * stdDays;
      const daysMax = avgDays + 3 * stdDays;
      const daysBinWidth = (daysMax - daysMin) / 10 || 1;
      const daysHist: [number, number][] = Array.from({ length: 10 }, (_, i) => [daysMin + i * daysBinWidth, 0]);
      for (const z of daysZScores) {
        const realDays = avgDays + z * stdDays;
        const binIdx = Math.max(0, Math.min(Math.floor((realDays - daysMin) / daysBinWidth), 9));
        daysHist[binIdx][1]++;
      }

      // 费用直方图
      const costMin = avgCost - 3 * stdCost;
      const costMax = avgCost + 3 * stdCost;
      const costBinWidth = (costMax - costMin) / 10 || 1;
      const costHist: [number, number][] = Array.from({ length: 10 }, (_, i) => [costMin + i * costBinWidth, 0]);
      for (const z of costZScores) {
        const realCost = avgCost + z * stdCost;
        const binIdx = Math.max(0, Math.min(Math.floor((realCost - costMin) / costBinWidth), 9));
        costHist[binIdx][1]++;
      }

      result.push({
        drgCode,
        avgDays,
        stdDays,
        avgCost,
        stdCost,
        sampleCount: stats.sampleCount,
        daysZScores,
        costZScores,
        daysHistogram: daysHist,
        costHistogram: costHist,
      });
    }

    return result;
  }

  private getZColor(z: number): string {
    const abs = Math.abs(z);
    if (abs > 2) return '#e94560';
    if (abs > 1) return '#f39c12';
    return '#27ae60';
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

export default HtmlReportGenerator;
