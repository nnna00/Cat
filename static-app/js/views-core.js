/* Core Views: HomeDashboard, Ledger (CalendarCheckIn + TransactionList), BudgetManager, SavingsGoals, AccountList */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var D = KN.dates;
  var F = KN.finance;
  var I = KN.icons;

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderHome(state) {
    var store = state.store;
    var txList = state.enrichedTransactions;
    var now = new Date();
    var monthLabel = D.formatDate(now, 'M月');
    var monthStart = D.startOfMonth(now);
    var monthEnd = D.endOfMonth(now);

    var totalSavings = store.accounts.reduce(function (s, a) { return s + (Number(a.balance) || 0); }, 0);
    var monthIncome = 0;
    var monthExpense = 0;
    var totalCumulativeExpense = 0;
    var expenseByCat = {};

    txList.forEach(function (t) {
      var amt = Number(t.amount) || 0;
      if (t.type === 'expense') totalCumulativeExpense += amt;
      if (D.isWithinInterval(t.timestamp, monthStart, monthEnd)) {
        if (t.type === 'income') monthIncome += amt;
        else {
          monthExpense += amt;
          expenseByCat[t.category] = (expenseByCat[t.category] || 0) + amt;
        }
      }
    });

    var monthNet = monthIncome - monthExpense;
    var totalBudget = store.budgets.reduce(function (s, b) { return s + (Number(b.amount) || 0); }, 0);
    var budgetUsed = store.budgets.reduce(function (s, b) { return s + (expenseByCat[b.category] || 0); }, 0);
    var budgetRemaining = totalBudget - budgetUsed;
    var budgetPct = totalBudget > 0 ? (budgetUsed / totalBudget) * 100 : 0;

    var totalGoalTarget = store.goals.reduce(function (s, g) { return s + (Number(g.target_amount) || 0); }, 0);
    var totalGoalCurrent = store.goals.reduce(function (s, g) { return s + (Number(g.current_amount) || 0); }, 0);
    var goalPct = totalGoalTarget > 0 ? Math.min(100, (totalGoalCurrent / totalGoalTarget) * 100) : 0;

    var mortgageInfo = F.calculateMortgage(store.mortgage, now);
    var monthlyFixedTotal = store.homePlan.monthlyFixedCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    var moveInTotal = store.homePlan.moveInCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    var otherDebt = mortgageInfo.relativeLoanRemaining;
    var netWorth = totalSavings - otherDebt;

    var runway = F.calculateUnemploymentRunway(
      totalSavings,
      monthExpense > 0 ? monthExpense : 2500,
      mortgageInfo.currentCardPayment,
      monthlyFixedTotal,
      6,
      now
    );

    var countdownText = '';
    if (mortgageInfo.nextPaymentDateLabel) {
      var daysTag = '';
      if (mortgageInfo.daysUntilNextPayment !== null) {
        daysTag = mortgageInfo.daysUntilNextPayment === 0
          ? ' · 今天'
          : (mortgageInfo.daysUntilNextPayment > 0
            ? ' · ' + mortgageInfo.daysUntilNextPayment + '天后'
            : ' · 已过扣款日');
      }
      countdownText = '<p class="text-accent hig-num" style="font-size:12px;font-weight:500;margin-top:4px;">下次扣款 ' + esc(mortgageInfo.nextPaymentDateLabel) + esc(daysTag) + '</p>';
    }

    var budgetBarCls = budgetPct > 100 ? 'red' : (budgetPct > 80 ? 'orange' : '');
    var budgetPreviewHtml = '';
    if (store.budgets.length > 0) {
      budgetPreviewHtml = '<div class="divider-t grid-2-fixed" style="gap:14px;">' +
        store.budgets.slice(0, 2).map(function (b) {
          var used = expenseByCat[b.category] || 0;
          var pct = b.amount > 0 ? Math.min(100, (used / b.amount) * 100) : 0;
          return '<div class="stack-sm min-w-0">' +
            '<div class="row-between meta-text hig-num"><span class="truncate text-label" style="font-weight:500;">' + esc(b.category) + '</span><span>' + pct.toFixed(0) + '%</span></div>' +
            '<div class="progress-track sm"><div class="progress-fill ' + (used > b.amount ? 'red' : 'muted') + '" style="width:' + pct + '%"></div></div>' +
            '</div>';
        }).join('') +
        '</div>';
    }

    var goalsBodyHtml = '';
    if (store.goals.length === 0) {
      goalsBodyHtml = '<div class="empty-state" style="padding:26px 8px;">' +
        '<p class="text-label-2">还没有设立储蓄目标</p>' +
        '<button type="button" class="hig-btn-secondary btn-sm" data-nav="goals">新建目标</button>' +
        '</div>';
    } else {
      goalsBodyHtml = '<div class="stack-md">' +
        '<div class="row-baseline-between meta-text hig-num">' +
        '<span>总进度 ' + F.formatCurrency(totalGoalCurrent, 0) + ' / ' + F.formatCurrency(totalGoalTarget, 0) + '</span>' +
        '<span class="text-label" style="font-weight:600;">' + goalPct.toFixed(1) + '%</span>' +
        '</div>' +
        store.goals.slice(0, 3).map(function (g) {
          var pct = g.target_amount > 0 ? Math.min(100, (g.current_amount / g.target_amount) * 100) : 0;
          var done = g.status === 'completed' || g.current_amount >= g.target_amount;
          return '<div class="stack-sm">' +
            '<div class="row-between" style="font-size:14px;">' +
            '<span class="truncate text-label" style="font-weight:500;">' + esc(g.name) + '</span>' +
            '<span class="meta-text hig-num shrink-0">' + (done ? '已达成' : pct.toFixed(0) + '% · ' + F.formatCurrency(g.current_amount, 0)) + '</span>' +
            '</div>' +
            '<div class="progress-track sm"><div class="progress-fill ' + (done ? 'green' : '') + '" style="width:' + pct + '%"></div></div>' +
            '</div>';
        }).join('') +
        '</div>';
    }

    var tools = [
      { id: 'budget', label: '月度预算', desc: store.budgets.length + ' 项分类', icon: 'pie' },
      { id: 'home-plan', label: '新房入住', desc: '入住成本 ' + F.formatCurrency(moveInTotal, 0), icon: 'home' },
      { id: 'mortgage', label: '房贷与提前还款', desc: '等额本金实时测算', icon: 'calculator' },
      { id: 'unemployment', label: '失业模拟', desc: '抗风险缓冲期评估', icon: 'shield' }
    ];

    var recentHtml = '';
    if (txList.length > 0) {
      recentHtml = '<section class="hig-card stack-sm">' +
        '<div class="row-between" style="padding-bottom:4px;">' +
        '<h2 class="section-title">最近记录</h2>' +
        '<button type="button" class="link-btn" data-nav="ledger"><span>全部账单</span>' + I.icon('chevronRight', 15, 2) + '</button>' +
        '</div>' +
        '<div class="divide-list">' +
        txList.slice(0, 5).map(function (t) {
          var isInc = t.type === 'income';
          return '<div class="row-between" style="padding:11px 0;">' +
            '<div class="min-w-0">' +
            '<p class="text-label truncate" style="font-size:14px;font-weight:500;">' + esc(t.category) +
            (t.goal_name ? ' <span class="text-accent" style="font-size:12px;font-weight:400;">· ' + esc(t.goal_name) + '</span>' : '') +
            '</p>' +
            '<p class="meta-text truncate hig-num" style="margin-top:2px;">' + D.formatDate(t.timestamp, 'MM/dd HH:mm') + ' · ' + esc(t.account_name) + (t.note ? ' · ' + esc(t.note) : '') + '</p>' +
            '</div>' +
            '<span class="hig-num shrink-0 ' + (isInc ? 'text-green' : 'text-label') + '" style="font-size:15px;font-weight:600;">' + (isInc ? '+' : '-') + F.formatCurrency(t.amount) + '</span>' +
            '</div>';
        }).join('') +
        '</div></section>';
    }

    return '<div class="page-stack">' +
      '<div class="page-header-row">' +
      '<div>' +
      '<p class="page-eyebrow">' + D.formatDate(now, 'yyyy年M月d日') + '</p>' +
      '<h1 class="page-title-lg">总览</h1>' +
      '</div>' +
      '<button type="button" class="hig-btn-primary" data-action="open-add-tx">' + I.icon('plus', 17, 2.2) + '<span>记一笔</span></button>' +
      '</div>' +

      '<section class="hig-card">' +
      '<div class="divider-b row-between-wrap" style="align-items:flex-end;">' +
      '<div class="min-w-0">' +
      '<p class="meta-text" style="font-size:13px;font-weight:500;">总存款 · ' + store.accounts.length + ' 个账户</p>' +
      '<p class="hero-amount hig-num truncate">' + F.formatCurrency(totalSavings) + '</p>' +
      '<p class="meta-text hig-num" style="font-size:13px;margin-top:10px;">净资产（不含房贷' + (otherDebt > 0 ? '，扣其他借款' : '') + '） ' +
      '<strong class="' + (netWorth >= 0 ? 'text-label' : 'text-red') + '">' + F.formatCurrency(netWorth) + '</strong></p>' +
      '</div>' +
      '<button type="button" class="hig-btn-secondary btn-sm" data-nav="accounts">管理账户</button>' +
      '</div>' +
      '<div class="grid-4" style="padding-top:16px;">' +
      '<div class="min-w-0"><p class="kpi-label">' + monthLabel + '收入</p><p class="kpi-value hig-num text-green truncate">' + F.formatCurrency(monthIncome) + '</p></div>' +
      '<div class="min-w-0"><p class="kpi-label">' + monthLabel + '支出</p><p class="kpi-value hig-num truncate">' + F.formatCurrency(monthExpense) + '</p></div>' +
      '<div class="min-w-0"><p class="kpi-label">' + monthLabel + '结余</p><p class="kpi-value hig-num truncate ' + (monthNet >= 0 ? 'text-label' : 'text-red') + '">' + (monthNet >= 0 ? '+' : '') + F.formatCurrency(monthNet) + '</p></div>' +
      '<div class="min-w-0"><p class="kpi-label">累计总支出</p><p class="kpi-value hig-num text-label-2 truncate">' + F.formatCurrency(totalCumulativeExpense) + '</p></div>' +
      '</div></section>' +

      '<div class="grid-2">' +
      '<section class="hig-card stack-lg">' +
      '<div class="row-between"><h2 class="section-title">房贷与借款</h2><button type="button" class="link-btn" data-nav="mortgage"><span>房贷详情</span>' + I.icon('chevronRight', 15, 2) + '</button></div>' +
      '<div class="divide-list">' +
      '<div class="row-between" style="align-items:flex-start;padding-bottom:13px;">' +
      '<div class="min-w-0">' +
      '<p style="font-size:14px;font-weight:500;">公积金房贷剩余本金</p>' +
      '<p class="meta-text hig-num" style="margin-top:4px;">下期月供 ' + F.formatCurrency(mortgageInfo.currentMonthPayment, 0) + ' · 银行卡估算 ' + F.formatCurrency(mortgageInfo.currentCardPayment, 0) + '</p>' +
      countdownText +
      '</div>' +
      '<p class="hig-num shrink-0" style="font-size:19px;font-weight:600;">' + F.formatCurrency(mortgageInfo.currentRemainingPrincipal, 0) + '</p>' +
      '</div>' +
      '<div class="row-between" style="align-items:flex-start;padding-top:13px;">' +
      '<div class="min-w-0">' +
      '<p style="font-size:14px;font-weight:500;">其他借款剩余</p>' +
      '<p class="meta-text hig-num" style="margin-top:4px;">已还 ' + F.formatCurrency(store.mortgage.relativeLoanPaid, 0) + ' / 总额 ' + F.formatCurrency(store.mortgage.relativeLoanTotal, 0) + '</p>' +
      '</div>' +
      '<p class="hig-num shrink-0" style="font-size:19px;font-weight:600;">' + F.formatCurrency(otherDebt, 0) + '</p>' +
      '</div></div>' +
      '<div class="divider-t row-between-wrap meta-text hig-num"><span>月固定物业/水电 ' + F.formatCurrency(monthlyFixedTotal, 0) + '</span><span>入住成本 ' + F.formatCurrency(moveInTotal, 0) + '</span></div>' +
      '</section>' +

      '<section class="hig-card stack-lg">' +
      '<div class="row-between"><h2 class="section-title">本月预算</h2><button type="button" class="link-btn" data-nav="budget"><span>管理</span>' + I.icon('chevronRight', 15, 2) + '</button></div>' +
      '<div class="stack-md">' +
      '<div class="row-baseline-between">' +
      '<p class="kpi-value-lg hig-num" style="margin:0;">' + F.formatCurrency(budgetUsed, 0) + ' <span class="text-label-3" style="font-size:14px;font-weight:400;">/ ' + F.formatCurrency(totalBudget, 0) + '</span></p>' +
      '<span class="hig-num shrink-0 ' + (budgetRemaining < 0 ? 'text-red' : 'text-green') + '" style="font-size:13px;font-weight:600;">' + (budgetRemaining < 0 ? '超支 ' : '剩余 ') + F.formatCurrency(Math.abs(budgetRemaining), 0) + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill ' + budgetBarCls + '" style="width:' + Math.min(100, budgetPct) + '%"></div></div>' +
      '<div class="row-between meta-text hig-num"><span>已使用 ' + budgetPct.toFixed(1) + '%</span><span>' + store.budgets.length + ' 项分类</span></div>' +
      '</div>' +
      budgetPreviewHtml +
      '</section></div>' +

      '<div class="grid-2">' +
      '<section class="hig-card stack-lg">' +
      '<div class="row-between"><h2 class="section-title">储蓄目标</h2><button type="button" class="link-btn" data-nav="goals"><span>全部</span>' + I.icon('chevronRight', 15, 2) + '</button></div>' +
      goalsBodyHtml +
      '</section>' +
      '<section class="hig-card stack-md">' +
      '<div class="row-between"><h2 class="section-title">快捷工具</h2><span class="meta-text hig-num">存款续航约 ' + (Number.isFinite(runway.monthsSustainable) ? runway.monthsSustainable.toFixed(1) + ' 个月' : '充足') + '</span></div>' +
      '<div class="divide-list">' +
      tools.map(function (t) {
        return '<button type="button" class="tool-row" data-nav="' + t.id + '">' +
          '<div class="row-gap-md min-w-0">' +
          '<div class="icon-tile">' + I.icon(t.icon, 17, 1.75) + '</div>' +
          '<div class="min-w-0"><p style="font-size:14px;font-weight:500;" class="truncate">' + esc(t.label) + '</p><p class="meta-text truncate hig-num">' + esc(t.desc) + '</p></div>' +
          '</div>' + I.icon('chevronRight', 16, 1.8, 'text-label-3 shrink-0') +
          '</button>';
      }).join('') +
      '</div></section></div>' +
      recentHtml +
      '</div>';
  }

  function renderLedger(state) {
    var txList = state.enrichedTransactions;
    var filterMonth = state.filterMonth;
    var selDate = state.selectedCalendarDate;
    var monthStr = D.formatDate(filterMonth, 'yyyy-MM');

    /* Calendar stats */
    var countsByDate = {};
    var allDates = {};
    txList.forEach(function (t) {
      var ds = D.formatDate(t.timestamp, 'yyyy-MM-dd');
      allDates[ds] = true;
      if (ds.indexOf(monthStr) === 0) {
        countsByDate[ds] = (countsByDate[ds] || 0) + 1;
      }
    });
    var monthDaysCount = Object.keys(countsByDate).length;
    var monthTotalTx = Object.keys(countsByDate).reduce(function (s, k) { return s + countsByDate[k]; }, 0);

    var todayStr = D.formatDate(new Date(), 'yyyy-MM-dd');
    var cursor = allDates[todayStr] ? new Date() : D.subDays(new Date(), 1);
    var streak = 0;
    while (allDates[D.formatDate(cursor, 'yyyy-MM-dd')]) {
      streak += 1;
      cursor = D.subDays(cursor, 1);
    }

    var days = D.eachDayOfInterval(D.startOfMonth(filterMonth), D.endOfMonth(filterMonth));
    var startDay = days[0].getDay();
    var padCount = startDay === 0 ? 6 : startDay - 1;

    var calCells = '';
    for (var p = 0; p < padCount; p++) calCells += '<div></div>';
    days.forEach(function (day) {
      var ds = D.formatDate(day, 'yyyy-MM-dd');
      var cnt = countsByDate[ds] || 0;
      var cls = 'cal-day';
      if (selDate === ds) cls += ' selected';
      else if (cnt > 0) cls += ' checked';
      else if (D.isToday(day)) cls += ' today';
      calCells += '<button type="button" class="' + cls + '" data-cal-date="' + ds + '">' +
        '<span class="cal-day-num hig-num">' + D.formatDate(day, 'd') + '</span>' +
        (cnt > 0 ? '<span class="cal-day-count hig-num">' + cnt + '笔</span>' : '<span class="cal-day-count" style="opacity:0;">0</span>') +
        '</button>';
    });

    /* Filtered list */
    var mStart = D.startOfMonth(filterMonth);
    var mEnd = D.endOfMonth(filterMonth);
    var filtered = txList.filter(function (t) {
      if (selDate) return D.formatDate(t.timestamp, 'yyyy-MM-dd') === selDate;
      return D.isWithinInterval(t.timestamp, mStart, mEnd);
    });
    var sumIn = 0, sumOut = 0;
    filtered.forEach(function (t) {
      if (t.type === 'income') sumIn += t.amount;
      else sumOut += t.amount;
    });

    var listHtml = '';
    if (filtered.length === 0) {
      listHtml = '<div class="hig-card empty-state">' + I.icon('bag', 34, 1.4) + '<p>暂无符合条件的账单记录</p></div>';
    } else {
      var grouped = {};
      filtered.forEach(function (t) {
        var ds = D.formatDate(t.timestamp, 'yyyy-MM-dd');
        if (!grouped[ds]) grouped[ds] = [];
        grouped[ds].push(t);
      });
      var sortedDates = Object.keys(grouped).sort(function (a, b) { return a < b ? 1 : -1; });
      listHtml = '<div class="stack-lg">' + sortedDates.map(function (date) {
        var items = grouped[date];
        var dIn = items.filter(function (i) { return i.type === 'income'; }).reduce(function (s, i) { return s + i.amount; }, 0);
        var dOut = items.filter(function (i) { return i.type === 'expense'; }).reduce(function (s, i) { return s + i.amount; }, 0);
        return '<section class="stack-sm">' +
          '<div class="row-between-wrap" style="padding:0 4px;">' +
          '<h3 class="meta-text hig-num" style="font-size:13px;font-weight:500;">' + date + '</h3>' +
          '<div class="row-gap-md meta-text hig-num">' +
          '<span>' + items.length + ' 笔</span>' +
          (dIn > 0 ? '<span class="text-green" style="font-weight:500;">+' + F.formatCurrency(dIn) + '</span>' : '') +
          (dOut > 0 ? '<span class="text-label-2" style="font-weight:500;">-' + F.formatCurrency(dOut) + '</span>' : '') +
          '</div></div>' +
          '<div class="hig-card flush divide-list">' +
          items.map(function (t) {
            var isExp = t.type === 'expense';
            return '<div class="tx-row">' +
              '<div class="icon-tile lg ' + (isExp ? '' : 'green') + '">' + I.icon(I.categoryIconName(t.category), 19, 1.75) + '</div>' +
              '<div class="flex-1 min-w-0">' +
              '<div class="row-between">' +
              '<h4 class="truncate" style="font-size:15px;font-weight:500;">' + esc(t.category) + '</h4>' +
              '<span class="tx-amount hig-num ' + (isExp ? 'text-label' : 'text-green') + '">' + (isExp ? '-' : '+') + Number(t.amount).toFixed(2) + '</span>' +
              '</div>' +
              '<div class="row-between-wrap" style="margin-top:2px;">' +
              '<div class="row-wrap meta-text" style="gap:4px 6px;">' +
              '<span class="hig-num">' + D.formatDate(t.timestamp, 'HH:mm') + '</span><span>·</span>' +
              '<span class="truncate">' + esc(t.account_name) + '</span>' +
              (t.goal_name ? '<span>·</span><span class="text-accent" style="font-weight:500;">' + esc(t.goal_name) + '</span>' : '') +
              '</div>' +
              '<div class="row-gap-sm" style="gap:2px;">' +
              '<button type="button" class="icon-btn-sm" data-edit-tx="' + t.id + '" aria-label="编辑记录">' + I.icon('edit', 14, 1.8) + '</button>' +
              '<button type="button" class="icon-btn-sm danger" data-del-tx="' + t.id + '" aria-label="删除记录">' + I.icon('trash', 14, 1.8) + '</button>' +
              '</div></div>' +
              (t.note ? '<p class="meta-text" style="font-size:13px;margin-top:6px;">' + esc(t.note) + '</p>' : '') +
              '</div></div>';
          }).join('') +
          '</div></section>';
      }).join('') + '</div>';
    }

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div>' +
      '<h2 class="page-title">记账</h2>' +
      '<p class="page-subtitle">按日查看收支与打卡记录，选中日期后记一笔将自动填入该日</p>' +
      '</div>' +
      '<button type="button" class="hig-btn-primary" data-action="open-add-tx-date">' +
      I.icon('plus', 17, 2.2) + '<span>' + (selDate ? '记一笔 · ' + selDate.slice(5) : '记一笔') + '</span></button>' +
      '</div>' +

      '<section class="hig-card stack-lg">' +
      '<div class="row-between-wrap">' +
      '<div class="row-wrap" style="align-items:baseline;">' +
      '<h3 class="section-title">记账日历</h3>' +
      '<div class="row-gap-md meta-text hig-num">' +
      '<span>打卡 <strong class="text-label">' + monthDaysCount + '</strong> 天</span>' +
      '<span>共 <strong class="text-label">' + monthTotalTx + '</strong> 笔</span>' +
      '<span>连续 <strong class="text-accent">' + streak + '</strong> 天</span>' +
      '</div></div>' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn" data-ledger-month="-1" aria-label="上个月">' + I.icon('chevronLeft', 15, 2) + '</button>' +
      '<span class="hig-num" style="font-size:13px;font-weight:500;min-width:86px;text-align:center;">' + D.formatDate(filterMonth, 'yyyy年M月') + '</span>' +
      '<button type="button" class="hig-segmented-btn" data-ledger-month="1" aria-label="下个月">' + I.icon('chevronRight', 15, 2) + '</button>' +
      '</div></div>' +
      '<div class="cal-grid">' + ['一', '二', '三', '四', '五', '六', '日'].map(function (w) { return '<div class="cal-head">' + w + '</div>'; }).join('') + '</div>' +
      '<div class="cal-grid">' + calCells + '</div>' +
      '<div class="divider-t row-between-wrap meta-text" style="padding-top:10px;">' +
      '<span>轻点日期筛选当天记录；再次点击取消</span>' +
      (selDate ? '<button type="button" class="link-btn" data-action="clear-cal-date">清除筛选 (' + selDate + ')</button>' : '') +
      '</div></section>' +

      '<div class="row-between-wrap">' +
      '<div class="row-wrap hig-num" style="font-size:13px;">' +
      '<strong class="text-label">' + (selDate || D.formatDate(filterMonth, 'yyyy年MM月')) + '</strong>' +
      '<span class="text-green" style="font-weight:500;">收入 +' + F.formatCurrency(sumIn) + '</span>' +
      '<span class="text-label-2" style="font-weight:500;">支出 -' + F.formatCurrency(sumOut) + '</span>' +
      '<span class="' + (sumIn - sumOut >= 0 ? 'text-label' : 'text-red') + '" style="font-weight:500;">结余 ' + F.formatCurrency(sumIn - sumOut) + '</span>' +
      '</div>' +
      (!selDate ? (
        '<div class="hig-segmented">' +
        '<button type="button" class="hig-segmented-btn" data-ledger-month="-1" aria-label="上个月">' + I.icon('chevronLeft', 15, 2) + '</button>' +
        '<span class="row-gap-sm hig-num" style="padding:0 8px;font-size:13px;font-weight:500;">' + I.icon('calendar', 13, 1.8, 'text-label-2') + D.formatDate(filterMonth, 'yyyy年MM月') + '</span>' +
        '<button type="button" class="hig-segmented-btn" data-ledger-month="1" aria-label="下个月">' + I.icon('chevronRight', 15, 2) + '</button>' +
        '</div>'
      ) : '') +
      '</div>' +
      listHtml +
      '</div>';
  }

  function renderBudget(state) {
    var store = state.store;
    var month = state.budgetMonth;
    var mStart = D.startOfMonth(month);
    var mEnd = D.endOfMonth(month);
    var spent = {};
    state.enrichedTransactions.forEach(function (t) {
      if (t.type === 'expense' && D.isWithinInterval(t.timestamp, mStart, mEnd)) {
        spent[t.category] = (spent[t.category] || 0) + (Number(t.amount) || 0);
      }
    });
    var totalBudget = store.budgets.reduce(function (s, b) { return s + (Number(b.amount) || 0); }, 0);
    var totalUsed = store.budgets.reduce(function (s, b) { return s + (spent[b.category] || 0); }, 0);
    var totalRem = totalBudget - totalUsed;
    var overallPct = totalBudget > 0 ? (totalUsed / totalBudget) * 100 : 0;

    var allCats = KN.storage.uniqueStrings(KN.storage.DEFAULT_EXPENSE_CATEGORIES.concat(store.customCategories.expense));
    var unused = allCats.filter(function (c) {
      return !store.budgets.some(function (b) { return b.category === c; });
    });

    var addForm = '';
    if (state.budgetAdding) {
      var customMode = state.budgetCustomMode || unused.length === 0;
      addForm = '<form class="hig-card stack-lg" data-form="add-budget">' +
        '<div class="row-between"><h3 class="section-title-sm">新增分类预算</h3>' +
        '<button type="button" class="icon-btn-circle" data-action="close-add-budget">' + I.icon('x', 16, 2) + '</button></div>' +
        '<div class="grid-2">' +
        '<div class="field">' +
        '<div class="row-between"><label class="field-label">预算分类</label>' +
        (unused.length > 0 ? '<button type="button" class="link-btn" style="font-size:12px;" data-action="toggle-budget-custom">' + (customMode ? '从现有选择' : '自定义名称') + '</button>' : '') +
        '</div>' +
        (customMode
          ? '<input name="category" type="text" required placeholder="例如：咖啡、宠物、健身" class="hig-input" />'
          : '<select name="category" class="hig-input">' + unused.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select>'
        ) +
        '</div>' +
        '<div class="field"><label class="field-label">每月预算金额 (元)</label>' +
        '<input name="amount" type="number" required min="0" step="0.01" placeholder="1000" class="hig-input hig-num" /></div>' +
        '</div>' +
        '<div class="row-gap-sm"><button type="submit" class="hig-btn-primary flex-1">保存预算</button><button type="button" class="hig-btn-secondary" data-action="close-add-budget">取消</button></div>' +
        '</form>';
    }

    var cards = '';
    if (store.budgets.length === 0) {
      cards = '<div class="hig-card empty-state">还没有预算分类，点击「新增预算」开始规划。</div>';
    } else {
      cards = '<div class="grid-2">' + store.budgets.map(function (b) {
        var used = spent[b.category] || 0;
        var rem = b.amount - used;
        var pct = b.amount > 0 ? (used / b.amount) * 100 : (used > 0 ? 100 : 0);
        var isOver = rem < 0;
        if (state.budgetEditingId === b.id) {
          return '<form class="hig-card stack-md" data-form="edit-budget" data-id="' + b.id + '">' +
            '<div class="grid-2-fixed">' +
            '<input name="category" type="text" required value="' + esc(b.category) + '" class="hig-input" placeholder="分类名称" />' +
            '<input name="amount" type="number" required min="0" step="0.01" value="' + esc(b.amount) + '" class="hig-input hig-num" placeholder="预算金额" />' +
            '</div>' +
            '<div class="row-gap-sm"><button type="submit" class="hig-btn-primary flex-1">' + I.icon('check', 16, 2) + ' 保存</button><button type="button" class="hig-btn-secondary" data-action="cancel-edit-budget">取消</button></div>' +
            '</form>';
        }
        return '<div class="hig-card stack-md">' +
          '<div class="row-between" style="align-items:flex-start;">' +
          '<div class="min-w-0">' +
          '<h3 style="font-size:16px;font-weight:600;" class="truncate">' + esc(b.category) + '</h3>' +
          '<p class="meta-text hig-num" style="margin-top:2px;">已用 ' + F.formatCurrency(used) + ' · 预算 ' + F.formatCurrency(b.amount) + '</p>' +
          '</div>' +
          '<div class="row-gap-sm" style="gap:2px;">' +
          '<button type="button" class="icon-btn-sm" data-edit-budget="' + b.id + '" aria-label="编辑预算">' + I.icon('edit', 15, 1.8) + '</button>' +
          '<button type="button" class="icon-btn-sm danger" data-del-budget="' + b.id + '" aria-label="删除预算">' + I.icon('trash', 15, 1.8) + '</button>' +
          '</div></div>' +
          '<div class="progress-track"><div class="progress-fill ' + (isOver ? 'red' : (pct > 80 ? 'orange' : '')) + '" style="width:' + Math.min(100, pct) + '%"></div></div>' +
          '<div class="row-between hig-num" style="font-size:13px;">' +
          '<span class="text-label-2">' + pct.toFixed(1) + '%</span>' +
          '<span class="' + (isOver ? 'text-red' : 'text-green') + '" style="font-weight:' + (isOver ? '600' : '500') + ';">' + (isOver ? '超支 ' : '剩余 ') + F.formatCurrency(Math.abs(rem)) + '</span>' +
          '</div></div>';
      }).join('') + '</div>';
    }

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">月度预算</h2><p class="page-subtitle">自由管理分类预算，自动联动当月支出明细</p></div>' +
      '<div class="row-wrap">' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn" data-budget-month="-1" aria-label="上个月">' + I.icon('chevronLeft', 15, 2) + '</button>' +
      '<span class="hig-num" style="padding:0 8px;font-size:13px;font-weight:500;">' + D.formatDate(month, 'yyyy年MM月') + '</span>' +
      '<button type="button" class="hig-segmented-btn" data-budget-month="1" aria-label="下个月">' + I.icon('chevronRight', 15, 2) + '</button>' +
      '</div>' +
      '<button type="button" class="hig-btn-primary" data-action="open-add-budget">' + I.icon('plus', 16, 2.2) + '<span>新增预算</span></button>' +
      '</div></div>' +
      '<section class="hig-card stack-lg">' +
      '<div class="grid-3-fixed">' +
      '<div><p class="kpi-label">总预算</p><p class="kpi-value-lg hig-num">' + F.formatCurrency(totalBudget, 0) + '</p></div>' +
      '<div><p class="kpi-label">已使用</p><p class="kpi-value-lg hig-num">' + F.formatCurrency(totalUsed, 0) + '</p></div>' +
      '<div><p class="kpi-label">' + (totalRem < 0 ? '已超支' : '剩余可用') + '</p><p class="kpi-value-lg hig-num ' + (totalRem < 0 ? 'text-red' : 'text-green') + '">' + F.formatCurrency(Math.abs(totalRem), 0) + '</p></div>' +
      '</div>' +
      '<div class="stack-sm">' +
      '<div class="progress-track lg"><div class="progress-fill ' + (overallPct > 100 ? 'red' : (overallPct > 80 ? 'orange' : '')) + '" style="width:' + Math.min(100, overallPct) + '%"></div></div>' +
      '<p class="meta-text hig-num">整体使用率 ' + overallPct.toFixed(1) + '%' + (overallPct > 100 ? ' · 已超出本月总预算' : (overallPct > 80 ? ' · 接近预算上限' : '')) + '</p>' +
      '</div></section>' +
      addForm + cards +
      '</div>';
  }

  function renderGoals(state) {
    var goals = state.store.goals;
    var totalTarget = goals.reduce(function (s, g) { return s + (Number(g.target_amount) || 0); }, 0);
    var totalCurrent = goals.reduce(function (s, g) { return s + (Number(g.current_amount) || 0); }, 0);
    var totalPct = totalTarget > 0 ? Math.min(100, (totalCurrent / totalTarget) * 100) : 0;

    var summaryCard = goals.length > 0 ? (
      '<section class="hig-card stack-md">' +
      '<div class="row-between-wrap">' +
      '<span class="meta-text" style="font-size:13px;">全部目标总进度 · ' + goals.length + ' 项</span>' +
      '<span class="hig-num text-label" style="font-size:15px;font-weight:600;">' + F.formatCurrency(totalCurrent, 0) + ' / ' + F.formatCurrency(totalTarget, 0) + '（' + totalPct.toFixed(1) + '%）</span>' +
      '</div>' +
      '<div class="progress-track lg"><div class="progress-fill" style="width:' + totalPct + '%"></div></div>' +
      '</section>'
    ) : '';

    var listHtml = goals.length === 0 ? (
      '<div class="hig-card empty-state">' + I.icon('target', 32, 1.5) + '<p>还没有储蓄目标，点击「新建目标」开始计划。</p></div>'
    ) : (
      '<div class="grid-2">' + goals.map(function (g) {
        var pct = g.target_amount > 0 ? Math.min(100, (g.current_amount / g.target_amount) * 100) : 0;
        var rem = Math.max(0, g.target_amount - g.current_amount);
        var done = g.status === 'completed' || g.current_amount >= g.target_amount;
        return '<div class="hig-card stack-lg">' +
          '<div class="row-between" style="align-items:flex-start;">' +
          '<div class="row-gap-md min-w-0">' +
          '<div class="icon-tile lg ' + (done ? 'green' : 'accent') + '">' + I.icon(done ? 'checkCircle' : 'target', 20, 1.9) + '</div>' +
          '<div class="min-w-0">' +
          '<h3 style="font-size:16px;font-weight:600;" class="truncate">' + esc(g.name) + '</h3>' +
          '<p class="meta-text hig-num" style="margin-top:2px;">目标 ' + F.formatCurrency(g.target_amount, 0) + (g.deadline ? ' · 截止 ' + esc(g.deadline) : '') + '</p>' +
          '</div></div>' +
          '<div class="row-gap-sm" style="gap:2px;">' +
          '<button type="button" class="icon-btn-sm" data-edit-goal="' + g.id + '" aria-label="编辑目标">' + I.icon('edit', 15, 1.8) + '</button>' +
          '<button type="button" class="icon-btn-sm danger" data-del-goal="' + g.id + '" aria-label="删除目标">' + I.icon('trash', 15, 1.8) + '</button>' +
          '</div></div>' +
          '<div class="stack-sm">' +
          '<div class="row-baseline-between">' +
          '<span class="kpi-value-hero hig-num">' + pct.toFixed(1) + '%</span>' +
          '<span class="hig-num ' + (done ? 'text-green' : 'text-label-2') + '" style="font-size:13px;font-weight:500;">' + (done ? '已达成' : '还差 ' + F.formatCurrency(rem, 0)) + '</span>' +
          '</div>' +
          '<div class="progress-track lg"><div class="progress-fill ' + (done ? 'green' : '') + '" style="width:' + pct + '%"></div></div>' +
          '<p class="meta-text hig-num">已存 ' + F.formatCurrency(g.current_amount, 0) + ' / ' + F.formatCurrency(g.target_amount, 0) + '</p>' +
          '</div>' +
          '<button type="button" class="hig-btn-secondary btn-full" data-deposit-goal="' + g.id + '">' + I.icon('plus', 15, 2.2) + '<span>记账存入</span></button>' +
          '</div>';
      }).join('') + '</div>'
    );

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">储蓄目标</h2><p class="page-subtitle">清晰跟踪多个目标进度，支持直接通过记账存入</p></div>' +
      '<button type="button" class="hig-btn-primary" data-action="open-add-goal">' + I.icon('plus', 16, 2.2) + '<span>新建目标</span></button>' +
      '</div>' +
      summaryCard + listHtml +
      '</div>';
  }

  function renderAccounts(state) {
    var accounts = state.store.accounts;
    var total = accounts.reduce(function (s, a) { return s + (Number(a.balance) || 0); }, 0);
    var iconChoices = ['Wallet', 'CreditCard', 'Banknote', 'Landmark'];
    var activeIcon = state.newAccountIcon || 'Wallet';

    var addCard = state.accountAdding ? (
      '<section class="hig-card">' +
      '<form class="stack-lg" data-form="add-account">' +
      '<div class="grid-2">' +
      '<div class="field"><label class="field-label">账户名称</label><input name="name" type="text" required placeholder="例如：招商银行、支付宝" class="hig-input" /></div>' +
      '<div class="field"><label class="field-label">初始余额 (元)</label><input name="balance" type="number" step="0.01" placeholder="0.00" class="hig-input hig-num" /></div>' +
      '</div>' +
      '<div class="field"><label class="field-label">图标</label><div class="row-gap-sm">' +
      iconChoices.map(function (ic) {
        return '<button type="button" class="icon-picker-btn ' + (activeIcon === ic ? 'active' : '') + '" data-pick-acc-icon="' + ic + '">' + I.icon(I.accountIconName(ic), 20, 1.8) + '</button>';
      }).join('') +
      '</div></div>' +
      '<div class="row-gap-sm"><button type="submit" class="hig-btn-primary flex-1">保存账户</button><button type="button" class="hig-btn-secondary" data-action="close-add-account">取消</button></div>' +
      '</form></section>'
    ) : '';

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">账户</h2><p class="page-subtitle hig-num">合计 ' + F.formatCurrency(total) + ' · 自动同步总览与失业模拟</p></div>' +
      '<button type="button" class="hig-btn-primary" data-action="open-add-account">' + I.icon('plus', 17, 2.2) + '<span>添加账户</span></button>' +
      '</div>' +
      addCard +
      '<div class="grid-2">' +
      accounts.map(function (acc) {
        return '<div class="hig-card row-between">' +
          '<div class="row-gap-md min-w-0">' +
          '<div class="icon-tile lg" style="width:44px;height:44px;border-radius:12px;">' + I.icon(I.accountIconName(acc.icon), 21, 1.75) + '</div>' +
          '<div class="min-w-0">' +
          '<h3 style="font-size:15px;font-weight:500;" class="truncate">' + esc(acc.name) + '</h3>' +
          '<p class="hig-num truncate" style="font-size:22px;font-weight:700;letter-spacing:-0.02em;margin-top:2px;">' + F.formatCurrency(acc.balance) + '</p>' +
          '</div></div>' +
          '<button type="button" class="icon-btn-sm danger" data-del-account="' + acc.id + '" aria-label="删除账户">' + I.icon('trash', 16, 1.8) + '</button>' +
          '</div>';
      }).join('') +
      '</div></div>';
  }

  KN.viewsCore = {
    renderHome: renderHome,
    renderLedger: renderLedger,
    renderBudget: renderBudget,
    renderGoals: renderGoals,
    renderAccounts: renderAccounts
  };
})(window);
