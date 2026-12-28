/* Exact 1:1 port of src/utils/finance.ts (Equal-Principal Mortgage & Unemployment Runway) */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var D = KN.dates;

  function getScheduledDateForInstallment(firstPaymentMonth, paymentDay, monthIndex) {
    if (!firstPaymentMonth || !/^\d{4}-\d{2}$/.test(firstPaymentMonth)) return null;
    var parts = firstPaymentMonth.split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;

    var baseMonthDate = new Date(year, month - 1, 1);
    var targetMonthDate = D.addMonths(baseMonthDate, Math.max(0, monthIndex - 1));
    var clampedDay = Math.min(
      Math.max(1, Math.round(Number(paymentDay) || 20)),
      D.getDaysInMonth(targetMonthDate)
    );
    return new Date(targetMonthDate.getFullYear(), targetMonthDate.getMonth(), clampedDay);
  }

  function getAutoPaidMonths(firstPaymentMonth, paymentDay, totalMonths, referenceDate) {
    var ref = referenceDate || new Date();
    var firstDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, 1);
    if (!firstDate) return 0;

    var today = D.startOfDay(ref).getTime();
    var count = 0;
    for (var k = 1; k <= totalMonths; k++) {
      var d = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, k);
      if (d && D.startOfDay(d).getTime() <= today) {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }

  function calculateMortgage(config, referenceDate) {
    var ref = referenceDate || new Date();
    var principal = Math.max(0, Number(config.principal) || 0);
    var totalMonths = Math.max(1, Math.round(Number(config.totalMonths) || 1));
    var annualRate = Math.max(0, Number(config.annualRate) || 0);
    var firstPaymentMonth = (typeof config.firstPaymentMonth === 'string' && /^\d{4}-\d{2}$/.test(config.firstPaymentMonth))
      ? config.firstPaymentMonth
      : '';
    var paymentDay = Math.min(31, Math.max(1, Math.round(Number(config.paymentDay) || 20)));
    var isAutoPaidMonths = Boolean(config.autoCalcPaidMonths && firstPaymentMonth);

    var rawPaidMonths = isAutoPaidMonths
      ? getAutoPaidMonths(firstPaymentMonth, paymentDay, totalMonths, ref)
      : (Number(config.paidMonths) || 0);
    var paidMonths = Math.min(totalMonths, Math.max(0, Math.round(rawPaidMonths)));

    var providentFundOffset = Math.max(0, Number(config.providentFundOffset) || 0);
    var monthlyExtra = Math.max(0, Number(config.monthlyExtra) || 0);
    var annualExtra = Math.max(0, Number(config.annualExtra) || 0);
    var relativeLoanRemaining = Math.max(0, (Number(config.relativeLoanTotal) || 0) - (Number(config.relativeLoanPaid) || 0));

    var monthlyRate = annualRate / 100 / 12;
    var fixedMonthlyPrincipal = principal / totalMonths;
    var remainingMonths = Math.max(0, totalMonths - paidMonths);

    var balance = principal;
    var normalAlreadyPaidInterest = 0;
    var normalRemainingInterest = 0;
    var normalRemainingRows = [];

    var firstMonthPayment = 0;
    var firstMonthPrincipal = 0;
    var firstMonthInterest = 0;
    var currentRemainingPrincipal = principal;

    for (var k = 1; k <= totalMonths; k++) {
      var interest = balance * monthlyRate;
      var basePrincipal = k === totalMonths ? balance : Math.min(balance, fixedMonthlyPrincipal);
      var payment = basePrincipal + interest;
      var cardPayment = Math.max(0, payment - providentFundOffset);
      balance = Math.max(0, balance - basePrincipal);

      if (k === 1) {
        firstMonthPayment = payment;
        firstMonthPrincipal = basePrincipal;
        firstMonthInterest = interest;
      }

      if (k <= paidMonths) {
        normalAlreadyPaidInterest += interest;
        currentRemainingPrincipal = balance;
      } else {
        normalRemainingInterest += interest;
        var schedDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, k);
        normalRemainingRows.push({
          monthIndex: k,
          remainingIndex: k - paidMonths,
          scheduledDateLabel: schedDate ? D.formatDate(schedDate, 'yyyy-MM-dd') : null,
          payment: payment,
          basePrincipal: basePrincipal,
          interest: interest,
          cardPayment: cardPayment,
          extraMonthly: 0,
          extraAnnual: 0,
          totalOutflow: payment,
          remainingPrincipal: balance
        });
      }
    }

    if (paidMonths === 0) {
      currentRemainingPrincipal = principal;
    }

    var nextNormalRow = normalRemainingRows[0];
    var currentMonthPayment = nextNormalRow ? nextNormalRow.payment : 0;
    var currentMonthPrincipal = nextNormalRow ? nextNormalRow.basePrincipal : 0;
    var currentMonthInterest = nextNormalRow ? nextNormalRow.interest : 0;
    var currentCardPayment = nextNormalRow ? nextNormalRow.cardPayment : 0;

    var nextScheduledDate = remainingMonths > 0
      ? getScheduledDateForInstallment(firstPaymentMonth, paymentDay, paidMonths + 1)
      : null;
    var nextPaymentDateLabel = nextScheduledDate
      ? D.formatDate(nextScheduledDate, 'yyyy年MM月dd日')
      : null;
    var daysUntilNextPayment = nextScheduledDate
      ? D.differenceInCalendarDays(D.startOfDay(nextScheduledDate), D.startOfDay(ref))
      : null;

    /* Early repayment simulation: providentFundOffset is strictly cashflow ONLY */
    var earlyRemainingRows = [];
    var earlyBalance = currentRemainingPrincipal;
    var earlyRemainingInterest = 0;
    var step = 0;
    var maxSafetySteps = totalMonths + 12;

    while (earlyBalance > 0.01 && step < maxSafetySteps) {
      step += 1;
      var eInterest = earlyBalance * monthlyRate;
      var eBasePrincipal = Math.min(earlyBalance, fixedMonthlyPrincipal);
      var afterBase = Math.max(0, earlyBalance - eBasePrincipal);
      var extraM = Math.min(afterBase, monthlyExtra);
      var afterExtraM = Math.max(0, afterBase - extraM);
      var extraA = step % 12 === 0 ? Math.min(afterExtraM, annualExtra) : 0;
      var totalPrincipalPaid = eBasePrincipal + extraM + extraA;

      var ePayment = eBasePrincipal + eInterest;
      var eCardPayment = Math.max(0, ePayment - providentFundOffset);
      var totalOutflow = ePayment + extraM + extraA;

      earlyBalance = Math.max(0, earlyBalance - totalPrincipalPaid);
      earlyRemainingInterest += eInterest;

      var installmentIdx = paidMonths + step;
      var eSchedDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, installmentIdx);
      earlyRemainingRows.push({
        monthIndex: installmentIdx,
        remainingIndex: step,
        scheduledDateLabel: eSchedDate ? D.formatDate(eSchedDate, 'yyyy-MM-dd') : null,
        payment: ePayment,
        basePrincipal: eBasePrincipal,
        interest: eInterest,
        cardPayment: eCardPayment,
        extraMonthly: extraM,
        extraAnnual: extraA,
        totalOutflow: totalOutflow,
        remainingPrincipal: earlyBalance
      });
    }

    var earlyRemainingMonths = earlyRemainingRows.length;
    var normalTotalInterest = normalAlreadyPaidInterest + normalRemainingInterest;
    var earlyTotalInterest = normalAlreadyPaidInterest + earlyRemainingInterest;
    var normalTotalPayment = principal + normalTotalInterest;
    var earlyTotalPayment = principal + earlyTotalInterest;
    var savedInterest = Math.max(0, normalRemainingInterest - earlyRemainingInterest);
    var monthsShortened = Math.max(0, remainingMonths - earlyRemainingMonths);

    var normalEndDate = remainingMonths > 0
      ? (getScheduledDateForInstallment(firstPaymentMonth, paymentDay, totalMonths) || D.addMonths(ref, remainingMonths))
      : null;
    var earlyEndDate = earlyRemainingMonths > 0
      ? (getScheduledDateForInstallment(firstPaymentMonth, paymentDay, paidMonths + earlyRemainingMonths) || D.addMonths(ref, earlyRemainingMonths))
      : null;

    var normalPayoffDateLabel = normalEndDate ? D.formatDate(normalEndDate, 'yyyy年MM月') : '已结清';
    var earlyPayoffDateLabel = earlyEndDate ? D.formatDate(earlyEndDate, 'yyyy年MM月') : '已结清';

    var comparisonCurve = [{
      label: '当前',
      monthOffset: 0,
      normalBalance: Math.round(currentRemainingPrincipal),
      earlyBalance: Math.round(currentRemainingPrincipal)
    }];
    var sampleStep = remainingMonths <= 24 ? 1 : remainingMonths <= 120 ? 6 : 12;
    for (var i = sampleStep; i <= remainingMonths; i += sampleStep) {
      var nRow = normalRemainingRows[i - 1];
      var eRow = earlyRemainingRows[i - 1];
      comparisonCurve.push({
        label: i % 12 === 0 ? (i / 12) + '年' : i + '月',
        monthOffset: i,
        normalBalance: nRow ? Math.round(nRow.remainingPrincipal) : 0,
        earlyBalance: eRow ? Math.round(eRow.remainingPrincipal) : 0
      });
    }
    if (remainingMonths > 0 && remainingMonths % sampleStep !== 0) {
      comparisonCurve.push({
        label: remainingMonths + '月',
        monthOffset: remainingMonths,
        normalBalance: 0,
        earlyBalance: 0
      });
    }

    return {
      principal: principal,
      totalMonths: totalMonths,
      annualRate: annualRate,
      paidMonths: paidMonths,
      isAutoPaidMonths: isAutoPaidMonths,
      firstPaymentMonth: firstPaymentMonth,
      paymentDay: paymentDay,
      nextPaymentDateLabel: nextPaymentDateLabel,
      daysUntilNextPayment: daysUntilNextPayment,
      remainingMonths: remainingMonths,
      providentFundOffset: providentFundOffset,
      monthlyExtra: monthlyExtra,
      annualExtra: annualExtra,
      firstMonthPayment: firstMonthPayment,
      firstMonthPrincipal: firstMonthPrincipal,
      firstMonthInterest: firstMonthInterest,
      currentMonthPayment: currentMonthPayment,
      currentMonthPrincipal: currentMonthPrincipal,
      currentMonthInterest: currentMonthInterest,
      currentCardPayment: currentCardPayment,
      currentRemainingPrincipal: currentRemainingPrincipal,
      normalAlreadyPaidInterest: normalAlreadyPaidInterest,
      normalRemainingInterest: normalRemainingInterest,
      normalTotalInterest: normalTotalInterest,
      normalTotalPayment: normalTotalPayment,
      normalPayoffDateLabel: normalPayoffDateLabel,
      earlyRemainingMonths: earlyRemainingMonths,
      earlyRemainingInterest: earlyRemainingInterest,
      earlyTotalInterest: earlyTotalInterest,
      earlyTotalPayment: earlyTotalPayment,
      earlyPayoffDateLabel: earlyPayoffDateLabel,
      savedInterest: savedInterest,
      monthsShortened: monthsShortened,
      first12Normal: normalRemainingRows.slice(0, 12),
      first12Early: earlyRemainingRows.slice(0, 12),
      comparisonCurve: comparisonCurve,
      relativeLoanRemaining: relativeLoanRemaining
    };
  }

  function simulatePrepaymentScenario(config, monthlyExtraOverride, annualExtraOverride, referenceDate) {
    var clone = Object.assign({}, config, {
      monthlyExtra: monthlyExtraOverride,
      annualExtra: annualExtraOverride
    });
    return calculateMortgage(clone, referenceDate);
  }

  function calculateUnemploymentRunway(totalSavings, monthlyLiving, monthlyMortgage, monthlyFixed, safetyMonths, referenceDate) {
    var ref = referenceDate || new Date();
    var savings = Math.max(0, Number(totalSavings) || 0);
    var monthlyBurn = Math.max(0, (Number(monthlyLiving) || 0) + (Number(monthlyMortgage) || 0) + (Number(monthlyFixed) || 0));
    var safeM = Math.max(0, Number(safetyMonths) || 0);
    var safetyLine = monthlyBurn * safeM;
    var surplusAboveSafety = savings - safetyLine;

    if (monthlyBurn <= 0) {
      return {
        totalSavings: savings,
        monthlyBurn: 0,
        safetyLine: 0,
        surplusAboveSafety: savings,
        monthsSustainable: Infinity,
        depletionDateLabel: '无限期（无月支出）',
        timeline: [{ month: 0, label: '当前', balance: savings, safetyLine: 0, cumulativeSpent: 0 }]
      };
    }

    var monthsSustainable = savings / monthlyBurn;
    var displayMonths = Math.min(Math.max(12, Math.ceil(monthsSustainable) + 1), 60);
    var timeline = [];

    for (var m = 0; m <= displayMonths; m++) {
      var bal = Math.max(0, savings - monthlyBurn * m);
      timeline.push({
        month: m,
        label: m === 0 ? '当前' : m + '月',
        balance: Math.round(bal),
        safetyLine: Math.round(safetyLine),
        cumulativeSpent: Math.round(monthlyBurn * m)
      });
    }

    var depletionDateLabel = monthsSustainable > 120
      ? '超过10年'
      : D.formatDate(D.addMonths(ref, Math.floor(monthsSustainable)), 'yyyy年MM月');

    return {
      totalSavings: savings,
      monthlyBurn: monthlyBurn,
      safetyLine: safetyLine,
      surplusAboveSafety: surplusAboveSafety,
      monthsSustainable: monthsSustainable,
      depletionDateLabel: depletionDateLabel,
      timeline: timeline
    };
  }

  function formatCurrency(value, decimals) {
    var dec = decimals === undefined ? 2 : decimals;
    if (!Number.isFinite(value)) return '¥0.00';
    try {
      return '¥' + Number(value).toLocaleString('zh-CN', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
      });
    } catch (e) {
      return '¥' + Number(value).toFixed(dec);
    }
  }

  function formatMonthsAsYears(months) {
    var m = Math.max(0, Math.round(months));
    if (m === 0) return '0个月';
    var years = Math.floor(m / 12);
    var rem = m % 12;
    if (years === 0) return rem + '个月';
    if (rem === 0) return years + '年';
    return years + '年' + rem + '个月';
  }

  KN.finance = {
    getScheduledDateForInstallment: getScheduledDateForInstallment,
    getAutoPaidMonths: getAutoPaidMonths,
    calculateMortgage: calculateMortgage,
    simulatePrepaymentScenario: simulatePrepaymentScenario,
    calculateUnemploymentRunway: calculateUnemploymentRunway,
    formatCurrency: formatCurrency,
    formatMonthsAsYears: formatMonthsAsYears
  };
})(window);
