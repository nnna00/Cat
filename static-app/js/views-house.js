/* Housing & Simulation Views: NewHomeModule, MortgageModule, UnemploymentSimulator */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var F = KN.finance;
  var I = KN.icons;
  var C = KN.charts;

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var PRESET_SCENARIOS = [
    { label: '仅正常还款', monthlyExtra: 0, annualExtra: 0 },
    { label: '月多还 ¥1,000', monthlyExtra: 1000, annualExtra: 0 },
    { label: '月多还 ¥2,000', monthlyExtra: 2000, annualExtra: 0 },
    { label: '年多还 ¥30,000', monthlyExtra: 0, annualExtra: 30000 },
    { label: '月¥1,000 + 年¥20,000', monthlyExtra: 1000, annualExtra: 20000 }
  ];

  function renderCostList(listKey, items) {
    return '<div class="divide-list">' + items.map(function (item) {
      return '<div class="grid-costs-row">' +
        '<div class="min-w-0">' +
        '<input type="text" class="inline-edit-title" value="' + esc(item.name) + '" placeholder="项目名称" data-cost-list="' + listKey + '" data-cost-id="' + item.id + '" data-cost-field="name" />' +
        '<input type="text" class="inline-edit-note" value="' + esc(item.note || '') + '" placeholder="添加备注" data-cost-list="' + listKey + '" data-cost-id="' + item.id + '" data-cost-field="note" />' +
        '</div>' +
        '<input type="number" min="0" class="hig-input hig-input-sm hig-num" style="text-align:right;" value="' + (item.amount || '') + '" placeholder="0" data-cost-list="' + listKey + '" data-cost-id="' + item.id + '" data-cost-field="amount" />' +
        '<button type="button" class="icon-btn-sm danger" data-del-cost-list="' + listKey + '" data-del-cost-id="' + item.id + '" aria-label="删除项目">' + I.icon('trash', 15, 1.8) + '</button>' +
        '</div>';
    }).join('') + '</div>';
  }

  function renderNewHome(state) {
    var hp = state.store.homePlan;
    var m = state.store.mortgage;
    var summary = F.calculateMortgage(m);
    var unitPrice = hp.area > 0 ? hp.housePrice / hp.area : 0;
    var moveInTotal = hp.moveInCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    var totalPropertyCost = hp.housePrice + hp.parkingPrice + moveInTotal;
    var monthlyFixedTotal = hp.monthlyFixedCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    var totalMonthlyCash = summary.currentCardPayment + monthlyFixedTotal;

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">新房入住</h2><p class="page-subtitle">清晰区分一次性购房入住投入与每月固定支出，自动联动房贷与失业模拟</p></div>' +
      '<button type="button" class="hig-btn-secondary btn-sm" data-nav="mortgage"><span>房贷与提前还款</span>' + I.icon('chevronRight', 15, 2) + '</button>' +
      '</div>' +

      '<section class="hig-card split-summary">' +
      '<div class="stack-sm">' +
      '<p class="kpi-label">一次性购房与入住总投入</p>' +
      '<p class="kpi-value-hero hig-num">' + F.formatCurrency(totalPropertyCost, 0) + '</p>' +
      '<div class="row-wrap meta-text hig-num" style="padding-top:4px;">' +
      '<span>房价 ' + F.formatCurrency(hp.housePrice, 0) + '</span>' +
      '<span>车位 ' + F.formatCurrency(hp.parkingPrice, 0) + '</span>' +
      '<span>入住成本 ' + F.formatCurrency(moveInTotal, 0) + '</span>' +
      '</div></div>' +
      '<div class="stack-sm split-summary-second">' +
      '<p class="kpi-label">每月住房现金流出估算</p>' +
      '<p class="kpi-value-hero hig-num text-accent">' + F.formatCurrency(totalMonthlyCash, 0) + ' <span class="text-label-3" style="font-size:14px;font-weight:400;">/ 月</span></p>' +
      '<div class="row-wrap meta-text hig-num" style="padding-top:4px;">' +
      '<span>银行卡月供 ' + F.formatCurrency(summary.currentCardPayment, 0) + '</span>' +
      '<span>固定支出 ' + F.formatCurrency(monthlyFixedTotal, 0) + '</span>' +
      '</div></div></section>' +

      '<section class="hig-card stack-lg">' +
      '<div class="row-baseline-between"><h3 class="section-title">房屋信息</h3>' +
      (unitPrice > 0 ? '<span class="meta-text hig-num">单价 ' + F.formatCurrency(unitPrice, 0) + ' / ㎡</span>' : '') +
      '</div>' +
      '<div class="grid-3">' +
      '<div class="field"><label class="field-label">房价总额 (元)</label><input type="number" min="0" class="hig-input hig-num" placeholder="1800000" value="' + (hp.housePrice || '') + '" data-hp-field="housePrice" /></div>' +
      '<div class="field"><label class="field-label">车位费用 (元)</label><input type="number" min="0" class="hig-input hig-num" placeholder="120000" value="' + (hp.parkingPrice || '') + '" data-hp-field="parkingPrice" /></div>' +
      '<div class="field"><label class="field-label">建筑面积 (㎡)</label><input type="number" min="0" step="0.01" class="hig-input hig-num" placeholder="98.5" value="' + (hp.area || '') + '" data-hp-field="area" /></div>' +
      '</div></section>' +

      '<div class="grid-2">' +
      '<section class="hig-card stack-md">' +
      '<div class="row-baseline-between"><div><h3 class="section-title">一次性入住成本</h3><p class="hint-text" style="margin-top:2px;">装修、家电、家具软装等</p></div>' +
      '<span class="hig-num" style="font-size:15px;font-weight:600;" id="hp-movein-total">' + F.formatCurrency(moveInTotal, 0) + '</span></div>' +
      renderCostList('moveInCosts', hp.moveInCosts) +
      '<form class="row-gap-sm divider-t" data-form="add-cost" data-cost-list="moveInCosts">' +
      '<input name="name" type="text" class="hig-input hig-input-sm" placeholder="新增项目，如：全屋定制" />' +
      '<button type="submit" class="hig-btn-secondary btn-sm">' + I.icon('plus', 15, 2.2) + ' 添加</button>' +
      '</form></section>' +

      '<section class="hig-card stack-md">' +
      '<div class="row-baseline-between"><div><h3 class="section-title">每月固定支出</h3><p class="hint-text" style="margin-top:2px;">自动联动失业抗风险模拟</p></div>' +
      '<span class="hig-num" style="font-size:15px;font-weight:600;" id="hp-fixed-total">' + F.formatCurrency(monthlyFixedTotal, 0) + ' / 月</span></div>' +
      renderCostList('monthlyFixedCosts', hp.monthlyFixedCosts) +
      '<form class="row-gap-sm divider-t" data-form="add-cost" data-cost-list="monthlyFixedCosts">' +
      '<input name="name" type="text" class="hig-input hig-input-sm" placeholder="新增项目，如：宽带费" />' +
      '<button type="submit" class="hig-btn-secondary btn-sm">' + I.icon('plus', 15, 2.2) + ' 添加</button>' +
      '</form></section>' +
      '</div>' +

      '<section class="hig-card stack-lg">' +
      '<div class="row-between-wrap">' +
      '<div><h3 class="section-title">贷款与其他借款</h3><p class="hint-text" style="margin-top:2px;">与房贷计算器实时同步，无需重复录入</p></div>' +
      '<span class="meta-text hig-num">房贷剩余 ' + F.formatCurrency(summary.currentRemainingPrincipal, 0) + ' · 其他借款剩余 ' + F.formatCurrency(summary.relativeLoanRemaining, 0) + '</span>' +
      '</div>' +
      '<div class="grid-params">' +
      '<div class="field"><label class="field-label">公积金贷款本金 (元)</label><input type="number" min="0" class="hig-input hig-num" value="' + (m.principal || '') + '" data-mortgage-field="principal" /></div>' +
      '<div class="field"><label class="field-label">贷款期限 (月)</label><input type="number" min="1" class="hig-input hig-num" value="' + (m.totalMonths || '') + '" data-mortgage-field="totalMonths" /></div>' +
      '<div class="field"><label class="field-label">年利率 (%)</label><input type="number" min="0" step="0.01" class="hig-input hig-num" value="' + m.annualRate + '" data-mortgage-field="annualRate" /></div>' +
      '<div class="field"><label class="field-label">首月还款年月</label><input type="month" class="hig-input hig-num" value="' + esc(m.firstPaymentMonth || '') + '" data-mortgage-field="firstPaymentMonth" /></div>' +
      '<div class="field"><label class="field-label">每月扣款日 (1-31)</label><input type="number" min="1" max="31" class="hig-input hig-num" value="' + (m.paymentDay !== undefined ? m.paymentDay : 20) + '" data-mortgage-field="paymentDay" /></div>' +
      '<div class="field"><label class="field-label">已还款期数 (月)' + (summary.isAutoPaidMonths ? ' · 自动' : '') + '</label><input type="number" min="0" max="' + m.totalMonths + '" ' + (summary.isAutoPaidMonths ? 'disabled' : '') + ' class="hig-input hig-num" value="' + (summary.isAutoPaidMonths ? summary.paidMonths : m.paidMonths) + '" data-mortgage-field="paidMonths" /></div>' +
      '<div class="field"><label class="field-label">每月公积金月冲 (元)</label><input type="number" min="0" class="hig-input hig-num" value="' + (m.providentFundOffset || '') + '" data-mortgage-field="providentFundOffset" /></div>' +
      '<div class="field"><label class="field-label">剩余待还期数</label><div class="hig-input hig-num row-between text-label-2"><span>' + summary.remainingMonths + ' 期</span>' + (summary.nextPaymentDateLabel ? '<span class="text-accent truncate" style="font-size:12px;">' + esc(summary.nextPaymentDateLabel) + '</span>' : '') + '</div></div>' +
      '</div>' +
      '<div class="divider-t grid-3">' +
      '<div class="field"><label class="field-label">其他借款总额 (元)</label><input type="number" min="0" class="hig-input hig-num" placeholder="0" value="' + (m.relativeLoanTotal || '') + '" data-mortgage-field="relativeLoanTotal" /></div>' +
      '<div class="field"><label class="field-label">其他借款已还金额 (元)</label><input type="number" min="0" class="hig-input hig-num" placeholder="0" value="' + (m.relativeLoanPaid || '') + '" data-mortgage-field="relativeLoanPaid" /></div>' +
      '<div class="field"><label class="field-label">其他借款待还余额</label><div class="hig-input hig-num" style="font-weight:600;">' + F.formatCurrency(summary.relativeLoanRemaining, 0) + '</div></div>' +
      '</div></section></div>';
  }

  function renderMortgage(state) {
    var m = state.store.mortgage;
    var subTab = state.mortgageSubTab || 'calculator';
    var schedMode = state.mortgageScheduleMode || 'early';
    var summary = F.calculateMortgage(m);
    var hasExtra = m.monthlyExtra > 0 || m.annualExtra > 0;
    var activeRows = (schedMode === 'early' && hasExtra) ? summary.first12Early : summary.first12Normal;

    var kpiHtml = subTab === 'calculator' ? (
      '<div class="grid-4">' +
      '<div class="hig-card"><p class="kpi-label">银行卡实际承担估算</p><p class="kpi-value hig-num text-accent">' + F.formatCurrency(summary.currentCardPayment) + '</p><p class="kpi-note hig-num">月供 ' + F.formatCurrency(summary.currentMonthPayment, 0) + ' − 月冲 ' + F.formatCurrency(summary.providentFundOffset, 0) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">首月月供（第1期）</p><p class="kpi-value hig-num">' + F.formatCurrency(summary.firstMonthPayment) + '</p><p class="kpi-note hig-num">本金 ' + F.formatCurrency(summary.firstMonthPrincipal, 0) + ' · 利息 ' + F.formatCurrency(summary.firstMonthInterest, 0) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">当前剩余本金</p><p class="kpi-value hig-num">' + F.formatCurrency(summary.currentRemainingPrincipal, 0) + '</p><p class="kpi-note hig-num">已完成 ' + summary.paidMonths + ' / ' + m.totalMonths + ' 期</p></div>' +
      '<div class="hig-card"><p class="kpi-label">预计总利息</p><p class="kpi-value hig-num">' + F.formatCurrency(hasExtra ? summary.earlyTotalInterest : summary.normalTotalInterest, 0) + '</p><p class="kpi-note hig-num">总还款 ' + F.formatCurrency(hasExtra ? summary.earlyTotalPayment : summary.normalTotalPayment, 0) + '</p></div>' +
      '</div>'
    ) : (
      '<div class="grid-4">' +
      '<div class="hig-card"><p class="kpi-label">节省总利息</p><p class="kpi-value hig-num text-green">' + F.formatCurrency(summary.savedInterest, 0) + '</p><p class="kpi-note">对比正常等额本金</p></div>' +
      '<div class="hig-card"><p class="kpi-label">缩短还款期限</p><p class="kpi-value hig-num">' + summary.monthsShortened + ' 个月</p><p class="kpi-note">' + F.formatMonthsAsYears(summary.monthsShortened) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">预计提前还清</p><p class="kpi-value hig-num text-accent">' + esc(summary.earlyPayoffDateLabel) + '</p><p class="kpi-note hig-num">剩余 ' + summary.earlyRemainingMonths + ' 期</p></div>' +
      '<div class="hig-card"><p class="kpi-label">原正常结清</p><p class="kpi-value hig-num text-label-2">' + esc(summary.normalPayoffDateLabel) + '</p><p class="kpi-note hig-num">剩余 ' + summary.remainingMonths + ' 期</p></div>' +
      '</div>'
    );

    var nextPayBadge = '';
    if (summary.nextPaymentDateLabel) {
      var dTag = '';
      if (summary.daysUntilNextPayment !== null) {
        dTag = summary.daysUntilNextPayment === 0
          ? '今天'
          : (summary.daysUntilNextPayment > 0 ? summary.daysUntilNextPayment + '天后' : '已过' + Math.abs(summary.daysUntilNextPayment) + '天');
      }
      nextPayBadge = '<span class="meta-text hig-num">下次扣款 <strong class="text-label">' + esc(summary.nextPaymentDateLabel) + '</strong>' + (dTag ? ' <span class="text-accent" style="font-weight:500;">' + dTag + '</span>' : '') + '</span>';
    }

    var bodyHtml = '';
    if (subTab === 'calculator') {
      var bonusBanner = hasExtra ? (
        '<section class="hig-card row-between-wrap">' +
        '<div class="stack-sm"><p class="text-green" style="font-size:15px;font-weight:600;">额外还款收益概览</p>' +
        '<p class="meta-text hig-num" style="font-size:13px;">预计 <strong class="text-label">' + esc(summary.earlyPayoffDateLabel) + '</strong> 还清，缩短 <strong class="text-label">' + summary.monthsShortened + ' 个月</strong>（' + F.formatMonthsAsYears(summary.monthsShortened) + '），节省利息 <strong class="text-green">' + F.formatCurrency(summary.savedInterest, 0) + '</strong></p></div>' +
        '<button type="button" class="hig-btn-secondary btn-sm" data-mortgage-tab="prepayment">查看方案对比</button>' +
        '</section>'
      ) : '';

      var scheduleHtml = activeRows.length === 0
        ? '<div class="empty-state">贷款已全部结清。</div>'
        : '<div class="table-scroll"><table class="hig-table wide"><thead><tr>' +
          '<th>期数</th>' +
          (summary.firstPaymentMonth ? '<th>扣款日期</th>' : '') +
          '<th class="num">常规月供</th><th class="num">应还本金</th><th class="num">应还利息</th><th class="num">扣月冲估算</th><th class="num">额外还款</th><th class="num">期末剩余本金</th>' +
          '</tr></thead><tbody class="hig-num">' +
          activeRows.map(function (row) {
            var extraSum = row.extraMonthly + row.extraAnnual;
            return '<tr>' +
              '<td class="text-label-2">第 ' + row.monthIndex + ' 期</td>' +
              (summary.firstPaymentMonth ? '<td class="text-label-2">' + esc(row.scheduledDateLabel || '-') + '</td>' : '') +
              '<td class="num" style="font-weight:600;">' + row.payment.toFixed(2) + '</td>' +
              '<td class="num text-label-2">' + row.basePrincipal.toFixed(2) + '</td>' +
              '<td class="num text-label-3">' + row.interest.toFixed(2) + '</td>' +
              '<td class="num text-accent" style="font-weight:500;">' + row.cardPayment.toFixed(2) + '</td>' +
              '<td class="num text-label-2">' + (extraSum > 0 ? extraSum.toFixed(2) : '-') + '</td>' +
              '<td class="num text-label-2">' + row.remainingPrincipal.toFixed(2) + '</td>' +
              '</tr>';
          }).join('') +
          '</tbody></table></div>';

      bodyHtml = bonusBanner +
        '<section class="hig-card stack-lg">' +
        '<div class="row-between-wrap">' +
        '<div><h3 class="section-title">未来 12 个月还款明细</h3><p class="hint-text hig-num" style="margin-top:2px;">自第 ' + (summary.paidMonths + 1) + ' 期起（单位：元）</p></div>' +
        (hasExtra ? (
          '<div class="hig-segmented">' +
          '<button type="button" class="hig-segmented-btn ' + (schedMode === 'early' ? 'active' : '') + '" data-sched-mode="early">含额外还款</button>' +
          '<button type="button" class="hig-segmented-btn ' + (schedMode === 'normal' ? 'active' : '') + '" data-sched-mode="normal">正常还款</button>' +
          '</div>'
        ) : '') +
        '</div>' + scheduleHtml + '</section>';
    } else {
      var lineChart = C.renderLineChart({
        data: summary.comparisonCurve,
        xKey: 'label',
        yFormatter: function (v) { return (v / 10000).toFixed(0) + '万'; },
        series: [
          { key: 'normalBalance', name: '正常还款', color: '#8E8E93' },
          { key: 'earlyBalance', name: '提前还款', color: '#007AFF' }
        ],
        height: 220
      });

      var barChart = C.renderStackedBarChart({
        data: [
          { name: '正常还款', principal: Math.round(summary.currentRemainingPrincipal), interest: Math.round(summary.normalRemainingInterest) },
          { name: '提前还款', principal: Math.round(summary.currentRemainingPrincipal), interest: Math.round(summary.earlyRemainingInterest) }
        ],
        xKey: 'name',
        yFormatter: function (v) { return (v / 10000).toFixed(0) + '万'; },
        stacks: [
          { key: 'principal', name: '剩余本金', color: '#007AFF' },
          { key: 'interest', name: '剩余利息', color: '#8E8E93' }
        ],
        height: 220
      });

      var presetsHtml = PRESET_SCENARIOS.map(function (p) {
        var sim = F.simulatePrepaymentScenario(m, p.monthlyExtra, p.annualExtra);
        var selected = Number(m.monthlyExtra) === p.monthlyExtra && Number(m.annualExtra) === p.annualExtra;
        return '<button type="button" class="preset-btn ' + (selected ? 'selected' : '') + '" data-preset-m="' + p.monthlyExtra + '" data-preset-a="' + p.annualExtra + '">' +
          '<span class="' + (selected ? 'text-accent' : 'text-label') + '" style="font-size:14px;font-weight:600;">' + esc(p.label) + '</span>' +
          '<span class="meta-text hig-num">结清：' + esc(sim.earlyPayoffDateLabel) + '（剩 ' + sim.earlyRemainingMonths + ' 期）</span>' +
          '<span class="meta-text hig-num">缩短：' + sim.monthsShortened + ' 个月</span>' +
          '<span class="text-green hig-num" style="font-size:12px;font-weight:500;">省息：' + F.formatCurrency(sim.savedInterest, 0) + '</span>' +
          '</button>';
      }).join('');

      bodyHtml = '<section class="hig-card stack-lg">' +
        '<h3 class="section-title">方案对比</h3>' +
        '<div class="table-scroll"><table class="hig-table mid"><thead><tr>' +
        '<th>指标</th><th class="num">正常还款</th><th class="num">提前还款</th><th class="num">差异</th>' +
        '</tr></thead><tbody class="hig-num">' +
        '<tr><td class="text-label-2">剩余还款期数</td><td class="num">' + summary.remainingMonths + ' 期</td><td class="num">' + summary.earlyRemainingMonths + ' 期</td><td class="num text-green" style="font-weight:600;">-' + summary.monthsShortened + ' 期</td></tr>' +
        '<tr><td class="text-label-2">预计结清时间</td><td class="num">' + esc(summary.normalPayoffDateLabel) + '</td><td class="num">' + esc(summary.earlyPayoffDateLabel) + '</td><td class="num text-green" style="font-weight:600;">提前 ' + F.formatMonthsAsYears(summary.monthsShortened) + '</td></tr>' +
        '<tr><td class="text-label-2">剩余待付利息</td><td class="num">' + F.formatCurrency(summary.normalRemainingInterest, 0) + '</td><td class="num">' + F.formatCurrency(summary.earlyRemainingInterest, 0) + '</td><td class="num text-green" style="font-weight:600;">-' + F.formatCurrency(summary.savedInterest, 0) + '</td></tr>' +
        '<tr><td class="text-label-2">全周期总利息</td><td class="num">' + F.formatCurrency(summary.normalTotalInterest, 0) + '</td><td class="num">' + F.formatCurrency(summary.earlyTotalInterest, 0) + '</td><td class="num text-green" style="font-weight:600;">-' + F.formatCurrency(summary.savedInterest, 0) + '</td></tr>' +
        '<tr><td class="text-label-2">全周期总还款</td><td class="num">' + F.formatCurrency(summary.normalTotalPayment, 0) + '</td><td class="num">' + F.formatCurrency(summary.earlyTotalPayment, 0) + '</td><td class="num text-green" style="font-weight:600;">-' + F.formatCurrency(summary.savedInterest, 0) + '</td></tr>' +
        '</tbody></table></div></section>' +
        '<div class="grid-2">' +
        '<div class="hig-card chart-card"><h3 class="section-title-sm">剩余本金下降曲线</h3>' + lineChart + '</div>' +
        '<div class="hig-card chart-card"><h3 class="section-title-sm">剩余本金与利息构成</h3>' + barChart + '</div>' +
        '</div>' +
        '<section class="hig-card stack-lg">' +
        '<div><h3 class="section-title">常用提前还款方案</h3><p class="hint-text" style="margin-top:2px;">轻点任意方案即可应用</p></div>' +
        '<div class="grid-3">' + presetsHtml + '</div>' +
        '</section>';
    }

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">房贷测算</h2><p class="page-subtitle">等额本金计算 · 参数与「新房入住」实时同步</p></div>' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn ' + (subTab === 'calculator' ? 'active' : '') + '" data-mortgage-tab="calculator">等额本金</button>' +
      '<button type="button" class="hig-segmented-btn ' + (subTab === 'prepayment' ? 'active' : '') + '" data-mortgage-tab="prepayment">提前还款模拟</button>' +
      '</div></div>' +
      kpiHtml +
      '<section class="hig-card stack-lg">' +
      '<div class="row-between-wrap"><h3 class="section-title">贷款与还款参数</h3>' + nextPayBadge + '</div>' +
      '<div class="grid-params">' +
      '<div class="field"><label class="field-label">贷款本金 (元)</label><input type="number" min="0" step="1000" class="hig-input hig-num" value="' + (m.principal || '') + '" data-mortgage-field="principal" /></div>' +
      '<div class="field"><label class="field-label">贷款期限 (月)</label><input type="number" min="1" max="600" class="hig-input hig-num" value="' + (m.totalMonths || '') + '" data-mortgage-field="totalMonths" /><p class="hint-text hig-num">' + (m.totalMonths / 12).toFixed(1) + ' 年</p></div>' +
      '<div class="field"><label class="field-label">年利率 (%)</label><input type="number" min="0" max="20" step="0.01" class="hig-input hig-num" value="' + m.annualRate + '" data-mortgage-field="annualRate" /></div>' +
      '<div class="field"><label class="field-label">首月还款年月</label><input type="month" class="hig-input hig-num" value="' + esc(m.firstPaymentMonth || '') + '" data-mortgage-field="firstPaymentMonth" /><p class="hint-text">自动推算已还期数</p></div>' +
      '<div class="field"><label class="field-label">每月扣款日 (1-31)</label><input type="number" min="1" max="31" class="hig-input hig-num" value="' + (m.paymentDay !== undefined ? m.paymentDay : 20) + '" data-mortgage-field="paymentDay" /><p class="hint-text">小月自动顺延至月末</p></div>' +
      '<div class="field">' +
      '<div class="row-between"><label class="field-label">已还期数 (月)</label>' +
      (m.firstPaymentMonth ? '<button type="button" class="link-btn" style="font-size:11px;" data-action="toggle-auto-paid">' + (summary.isAutoPaidMonths ? '改手动' : '切自动') + '</button>' : '') +
      '</div>' +
      '<input type="number" min="0" max="' + m.totalMonths + '" ' + (summary.isAutoPaidMonths ? 'disabled' : '') + ' class="hig-input hig-num" value="' + (summary.isAutoPaidMonths ? summary.paidMonths : m.paidMonths) + '" data-mortgage-field="paidMonths" />' +
      '<p class="hint-text hig-num">剩余 ' + summary.remainingMonths + ' 期</p></div>' +
      '<div class="field"><label class="field-label">每月公积金月冲 (元)</label><input type="number" min="0" step="100" class="hig-input hig-num" value="' + (m.providentFundOffset || '') + '" data-mortgage-field="providentFundOffset" /><p class="hint-text">仅估算现金流</p></div>' +
      '<div class="field"><label class="field-label">每月额外提前还 (元)</label><input type="number" min="0" step="100" class="hig-input hig-num" placeholder="0" value="' + (m.monthlyExtra || '') + '" data-mortgage-field="monthlyExtra" /><p class="hint-text">直接冲减本金</p></div>' +
      '<div class="field"><label class="field-label">每年额外还款 (元)</label><input type="number" min="0" step="1000" class="hig-input hig-num" placeholder="0" value="' + (m.annualExtra || '') + '" data-mortgage-field="annualExtra" /><p class="hint-text">每满12期冲减本金</p></div>' +
      '<div class="field" style="justify-content:flex-end;"><button type="button" class="hig-btn-secondary btn-full" data-action="clear-extra-repay">清空额外还款</button></div>' +
      '</div>' +
      '<p class="hint-text divider-t" style="font-size:12px;line-height:1.6;">口径说明：公积金月冲仅用于估算银行卡实际承担的现金流（月供 − 月冲），不直接作为额外归还本金。只有每月/每年额外还款会计入提前冲减本金。</p>' +
      '</section>' +
      bodyHtml +
      '</div>';
  }

  function renderUnemployment(state) {
    var store = state.store;
    var cfg = store.unemployment;
    var liveSavings = store.accounts.reduce(function (s, a) { return s + (Number(a.balance) || 0); }, 0);
    var liveMortgage = F.calculateMortgage(store.mortgage).currentCardPayment;
    var liveFixed = store.homePlan.monthlyFixedCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);

    var effSavings = cfg.useLiveSavings ? liveSavings : cfg.customSavings;
    var effMortgage = cfg.useLiveMortgage ? liveMortgage : cfg.customMortgage;
    var effFixed = cfg.useLiveFixed ? liveFixed : cfg.customFixed;

    var res = F.calculateUnemploymentRunway(effSavings, cfg.monthlyLiving, effMortgage, effFixed, cfg.safetyMonths);
    var isBelow = res.surplusAboveSafety < 0;
    var isHealthy = !Number.isFinite(res.monthsSustainable) || res.monthsSustainable >= cfg.safetyMonths;

    var chart = C.renderLineChart({
      data: res.timeline,
      xKey: 'label',
      yFormatter: function (v) { return (v / 10000).toFixed(1) + '万'; },
      series: [{ key: 'balance', name: '剩余存款', color: '#007AFF', fill: true }],
      referenceLine: res.safetyLine > 0 ? { value: res.safetyLine, label: '安全线', color: '#FF3B30' } : null,
      height: 240
    });

    var rowsHtml = res.timeline.slice(1, 13).map(function (row) {
      var dep = row.balance <= 0;
      var below = row.balance < row.safetyLine;
      return '<tr>' +
        '<td class="text-label-2">第 ' + row.month + ' 个月</td>' +
        '<td class="num text-label-2">' + F.formatCurrency(row.cumulativeSpent, 0) + '</td>' +
        '<td class="num" style="font-weight:600;">' + F.formatCurrency(row.balance, 0) + '</td>' +
        '<td class="num ' + (dep ? 'text-red' : (below ? 'text-orange' : 'text-green')) + '" style="font-weight:500;">' + (dep ? '已耗尽' : (below ? '低于安全线' : '安全')) + '</td>' +
        '</tr>';
    }).join('');

    return '<div class="page-stack">' +
      '<div><h2 class="page-title">失业模拟</h2><p class="page-subtitle">自动联动存款、房贷银行卡估算月供与新房固定支出，评估缓冲周期</p></div>' +

      '<div class="grid-4">' +
      '<div class="hig-card"><p class="kpi-label">预计可维持月数</p><p class="kpi-value-lg hig-num ' + (isHealthy ? 'text-green' : 'text-red') + '">' + (Number.isFinite(res.monthsSustainable) ? res.monthsSustainable.toFixed(1) + ' 个月' : '∞') + '</p><p class="kpi-note">耗尽预计 ' + esc(res.depletionDateLabel) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">每月总消耗</p><p class="kpi-value hig-num">' + F.formatCurrency(res.monthlyBurn, 0) + '</p><p class="kpi-note truncate">生活费 + 房贷 + 固定</p></div>' +
      '<div class="hig-card"><p class="kpi-label">安全存款底线</p><p class="kpi-value hig-num">' + F.formatCurrency(res.safetyLine, 0) + '</p><p class="kpi-note hig-num">按 ' + cfg.safetyMonths + ' 个月储备</p></div>' +
      '<div class="hig-card"><p class="kpi-label">' + (isBelow ? '距安全线缺口' : '超出安全线缓冲') + '</p><p class="kpi-value hig-num ' + (isBelow ? 'text-red' : 'text-green') + '">' + F.formatCurrency(Math.abs(res.surplusAboveSafety), 0) + '</p><p class="kpi-note">' + (isBelow ? '低于目标安全储备' : '安全线以上可用缓冲') + '</p></div>' +
      '</div>' +

      '<section class="hig-card stack-lg">' +
      '<h3 class="section-title">测算参数</h3>' +
      '<div class="grid-2">' +
      '<div class="field"><div class="row-between"><label class="field-label">当前可用存款 (元)</label><button type="button" class="link-btn" style="font-size:12px;" data-toggle-unemp="useLiveSavings">' + (cfg.useLiveSavings ? '改手动' : '联动账户 (' + F.formatCurrency(liveSavings, 0) + ')') + '</button></div><input type="number" min="0" step="1000" ' + (cfg.useLiveSavings ? 'disabled' : '') + ' class="hig-input hig-num" value="' + (effSavings || '') + '" data-unemp-field="customSavings" /></div>' +
      '<div class="field"><div class="row-between"><label class="field-label">每月基础生活费 (元)</label><span class="hint-text">餐饮 / 交通 / 日用</span></div><input type="number" min="0" step="100" class="hig-input hig-num" value="' + (cfg.monthlyLiving || '') + '" data-unemp-field="monthlyLiving" /></div>' +
      '<div class="field"><div class="row-between"><label class="field-label">每月房贷支出 (元)</label><button type="button" class="link-btn" style="font-size:12px;" data-toggle-unemp="useLiveMortgage">' + (cfg.useLiveMortgage ? '改手动' : '联动房贷 (' + F.formatCurrency(liveMortgage, 0) + ')') + '</button></div><input type="number" min="0" step="100" ' + (cfg.useLiveMortgage ? 'disabled' : '') + ' class="hig-input hig-num" value="' + (Math.round(effMortgage) || '') + '" data-unemp-field="customMortgage" /></div>' +
      '<div class="field"><div class="row-between"><label class="field-label">其他每月固定支出 (元)</label><button type="button" class="link-btn" style="font-size:12px;" data-toggle-unemp="useLiveFixed">' + (cfg.useLiveFixed ? '改手动' : '联动新房 (' + F.formatCurrency(liveFixed, 0) + ')') + '</button></div><input type="number" min="0" step="50" ' + (cfg.useLiveFixed ? 'disabled' : '') + ' class="hig-input hig-num" value="' + (effFixed || '') + '" data-unemp-field="customFixed" /></div>' +
      '</div>' +
      '<div class="divider-t stack-sm">' +
      '<div class="row-between" style="font-size:13px;"><span class="text-label-2" style="font-weight:500;">安全储备目标月数</span><strong class="hig-num">' + cfg.safetyMonths + ' 个月</strong></div>' +
      '<input type="range" min="3" max="24" step="1" class="range-input" value="' + cfg.safetyMonths + '" data-unemp-field="safetyMonths" />' +
      '<div class="row-between hint-text hig-num"><span>3个月</span><span>6个月</span><span>12个月</span><span>24个月</span></div>' +
      '</div></section>' +

      '<section class="hig-card chart-card"><h3 class="section-title">资金消耗趋势</h3>' + chart + '</section>' +

      '<section class="hig-card stack-md"><h3 class="section-title">前 12 个月消耗明细</h3>' +
      '<div class="table-scroll"><table class="hig-table sm"><thead><tr><th>阶段</th><th class="num">累计支出</th><th class="num">剩余存款</th><th class="num">状态</th></tr></thead><tbody class="hig-num">' + rowsHtml + '</tbody></table></div>' +
      '</section></div>';
  }

  KN.viewsHouse = {
    renderNewHome: renderNewHome,
    renderMortgage: renderMortgage,
    renderUnemployment: renderUnemployment
  };
})(window);
