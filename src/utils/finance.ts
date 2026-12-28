import { addMonths, differenceInCalendarDays, format, getDaysInMonth, startOfDay } from 'date-fns';
import { MortgageConfig } from '../types';

export interface AmortizationRow {
  monthIndex: number;         // 全局期数 (1-based)
  remainingIndex: number;     // 从当前期数开始的序数 (1-based)
  scheduledDateLabel: string | null; // 该期扣款日期 (YYYY-MM-DD)
  payment: number;            // 当期常规月供 (本金 + 利息)
  basePrincipal: number;      // 当期常规应还本金
  interest: number;           // 当期利息
  cardPayment: number;        // 扣除公积金月冲后的预计银行卡实付 (现金流估算)
  extraMonthly: number;       // 当期每月额外提前还款本金
  extraAnnual: number;        // 当期年度一次性提前还款本金
  totalOutflow: number;       // 含额外还款的总现金流出
  remainingPrincipal: number; // 期末剩余本金
}

export interface MortgageSummary {
  // 基础参数（已清洗）
  principal: number;
  totalMonths: number;
  annualRate: number;
  paidMonths: number;
  isAutoPaidMonths: boolean;
  firstPaymentMonth: string;
  paymentDay: number;
  nextPaymentDateLabel: string | null;
  daysUntilNextPayment: number | null;
  remainingMonths: number;
  providentFundOffset: number;
  monthlyExtra: number;
  annualExtra: number;

  // 首月（第1期）指标
  firstMonthPayment: number;
  firstMonthPrincipal: number;
  firstMonthInterest: number;

  // 当前下一期（第 paidMonths + 1 期）指标
  currentMonthPayment: number;
  currentMonthPrincipal: number;
  currentMonthInterest: number;
  currentCardPayment: number; // 扣除公积金月冲后的估算银行卡实付

  // 当前剩余本金
  currentRemainingPrincipal: number;

  // 正常还款汇总
  normalAlreadyPaidInterest: number;
  normalRemainingInterest: number;
  normalTotalInterest: number;
  normalTotalPayment: number;
  normalPayoffDateLabel: string;

  // 提前还款方案汇总
  earlyRemainingMonths: number;
  earlyRemainingInterest: number;
  earlyTotalInterest: number;
  earlyTotalPayment: number;
  earlyPayoffDateLabel: string;
  savedInterest: number;
  monthsShortened: number;

  // 明细（前12个月）
  first12Normal: AmortizationRow[];
  first12Early: AmortizationRow[];

  // 对比曲线（按年采样，便于图表清晰呈现）
  comparisonCurve: Array<{
    label: string;
    monthOffset: number;
    normalBalance: number;
    earlyBalance: number;
  }>;

  // 其他借款汇总
  relativeLoanRemaining: number;
}

/**
 * Compute the scheduled calendar date for installment `monthIndex` (1-based).
 * Clamps day-of-month to the valid last day for shorter months (e.g. Feb 28/29).
 */
export function getScheduledDateForInstallment(
  firstPaymentMonth: string | undefined,
  paymentDay: number | undefined,
  monthIndex: number
): Date | null {
  if (!firstPaymentMonth || !/^\d{4}-\d{2}$/.test(firstPaymentMonth)) return null;
  const [yStr, mStr] = firstPaymentMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;

  const baseMonthDate = new Date(year, month - 1, 1);
  const targetMonthDate = addMonths(baseMonthDate, Math.max(0, monthIndex - 1));
  const clampedDay = Math.min(
    Math.max(1, Math.round(Number(paymentDay) || 20)),
    getDaysInMonth(targetMonthDate)
  );
  return new Date(targetMonthDate.getFullYear(), targetMonthDate.getMonth(), clampedDay);
}

/**
 * Automatically count how many installments have already passed on or before `referenceDate`.
 */
export function getAutoPaidMonths(
  firstPaymentMonth: string | undefined,
  paymentDay: number | undefined,
  totalMonths: number,
  referenceDate = new Date()
): number {
  const firstDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, 1);
  if (!firstDate) return 0;

  const today = startOfDay(referenceDate);
  let count = 0;
  for (let k = 1; k <= totalMonths; k++) {
    const d = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, k);
    if (d && startOfDay(d).getTime() <= today.getTime()) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}

export function calculateMortgage(config: MortgageConfig, referenceDate = new Date()): MortgageSummary {
  const principal = Math.max(0, Number(config.principal) || 0);
  const totalMonths = Math.max(1, Math.round(Number(config.totalMonths) || 1));
  const annualRate = Math.max(0, Number(config.annualRate) || 0);
  const firstPaymentMonth = typeof config.firstPaymentMonth === 'string' && /^\d{4}-\d{2}$/.test(config.firstPaymentMonth)
    ? config.firstPaymentMonth
    : '';
  const paymentDay = Math.min(31, Math.max(1, Math.round(Number(config.paymentDay) || 20)));
  const isAutoPaidMonths = Boolean(config.autoCalcPaidMonths && firstPaymentMonth);

  const rawPaidMonths = isAutoPaidMonths
    ? getAutoPaidMonths(firstPaymentMonth, paymentDay, totalMonths, referenceDate)
    : Number(config.paidMonths) || 0;
  const paidMonths = Math.min(totalMonths, Math.max(0, Math.round(rawPaidMonths)));

  const providentFundOffset = Math.max(0, Number(config.providentFundOffset) || 0);
  const monthlyExtra = Math.max(0, Number(config.monthlyExtra) || 0);
  const annualExtra = Math.max(0, Number(config.annualExtra) || 0);
  const relativeLoanRemaining = Math.max(0, (Number(config.relativeLoanTotal) || 0) - (Number(config.relativeLoanPaid) || 0));

  const monthlyRate = annualRate / 100 / 12;
  const fixedMonthlyPrincipal = principal / totalMonths;
  const remainingMonths = Math.max(0, totalMonths - paidMonths);

  // Full normal equal-principal schedule
  let balance = principal;
  let normalAlreadyPaidInterest = 0;
  let normalRemainingInterest = 0;
  const normalRemainingRows: AmortizationRow[] = [];

  let firstMonthPayment = 0;
  let firstMonthPrincipal = 0;
  let firstMonthInterest = 0;
  let currentRemainingPrincipal = principal;

  for (let k = 1; k <= totalMonths; k++) {
    const interest = balance * monthlyRate;
    const basePrincipal = k === totalMonths ? balance : Math.min(balance, fixedMonthlyPrincipal);
    const payment = basePrincipal + interest;
    const cardPayment = Math.max(0, payment - providentFundOffset);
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
      const schedDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, k);
      normalRemainingRows.push({
        monthIndex: k,
        remainingIndex: k - paidMonths,
        scheduledDateLabel: schedDate ? format(schedDate, 'yyyy-MM-dd') : null,
        payment,
        basePrincipal,
        interest,
        cardPayment,
        extraMonthly: 0,
        extraAnnual: 0,
        totalOutflow: payment,
        remainingPrincipal: balance,
      });
    }
  }

  if (paidMonths === 0) {
    currentRemainingPrincipal = principal;
  }

  const nextNormalRow = normalRemainingRows[0];
  const currentMonthPayment = nextNormalRow ? nextNormalRow.payment : 0;
  const currentMonthPrincipal = nextNormalRow ? nextNormalRow.basePrincipal : 0;
  const currentMonthInterest = nextNormalRow ? nextNormalRow.interest : 0;
  const currentCardPayment = nextNormalRow ? nextNormalRow.cardPayment : 0;

  // Next scheduled payment date and countdown
  const nextScheduledDate = remainingMonths > 0
    ? getScheduledDateForInstallment(firstPaymentMonth, paymentDay, paidMonths + 1)
    : null;
  const nextPaymentDateLabel = nextScheduledDate
    ? format(nextScheduledDate, 'yyyy年MM月dd日')
    : null;
  const daysUntilNextPayment = nextScheduledDate
    ? differenceInCalendarDays(startOfDay(nextScheduledDate), startOfDay(referenceDate))
    : null;

  // Early repayment simulation starting from currentRemainingPrincipal.
  // NOTE: providentFundOffset is strictly cashflow offset ONLY and NOT treated as extra principal repayment.
  const earlyRemainingRows: AmortizationRow[] = [];
  let earlyBalance = currentRemainingPrincipal;
  let earlyRemainingInterest = 0;
  let step = 0;
  const maxSafetySteps = totalMonths + 12;

  while (earlyBalance > 0.01 && step < maxSafetySteps) {
    step += 1;
    const interest = earlyBalance * monthlyRate;
    const basePrincipal = Math.min(earlyBalance, fixedMonthlyPrincipal);
    const afterBase = Math.max(0, earlyBalance - basePrincipal);
    const extraM = Math.min(afterBase, monthlyExtra);
    const afterExtraM = Math.max(0, afterBase - extraM);
    const extraA = step % 12 === 0 ? Math.min(afterExtraM, annualExtra) : 0;
    const totalPrincipalPaid = basePrincipal + extraM + extraA;

    const payment = basePrincipal + interest;
    const cardPayment = Math.max(0, payment - providentFundOffset);
    const totalOutflow = payment + extraM + extraA;

    earlyBalance = Math.max(0, earlyBalance - totalPrincipalPaid);
    earlyRemainingInterest += interest;

    const installmentIdx = paidMonths + step;
    const schedDate = getScheduledDateForInstallment(firstPaymentMonth, paymentDay, installmentIdx);
    earlyRemainingRows.push({
      monthIndex: installmentIdx,
      remainingIndex: step,
      scheduledDateLabel: schedDate ? format(schedDate, 'yyyy-MM-dd') : null,
      payment,
      basePrincipal,
      interest,
      cardPayment,
      extraMonthly: extraM,
      extraAnnual: extraA,
      totalOutflow,
      remainingPrincipal: earlyBalance,
    });
  }

  const earlyRemainingMonths = earlyRemainingRows.length;
  const normalTotalInterest = normalAlreadyPaidInterest + normalRemainingInterest;
  const earlyTotalInterest = normalAlreadyPaidInterest + earlyRemainingInterest;
  const normalTotalPayment = principal + normalTotalInterest;
  const earlyTotalPayment = principal + earlyTotalInterest;
  const savedInterest = Math.max(0, normalRemainingInterest - earlyRemainingInterest);
  const monthsShortened = Math.max(0, remainingMonths - earlyRemainingMonths);

  const normalEndDate = remainingMonths > 0
    ? getScheduledDateForInstallment(firstPaymentMonth, paymentDay, totalMonths) || addMonths(referenceDate, remainingMonths)
    : null;
  const earlyEndDate = earlyRemainingMonths > 0
    ? getScheduledDateForInstallment(firstPaymentMonth, paymentDay, paidMonths + earlyRemainingMonths) || addMonths(referenceDate, earlyRemainingMonths)
    : null;

  const normalPayoffDateLabel = normalEndDate ? format(normalEndDate, 'yyyy年MM月') : '已结清';
  const earlyPayoffDateLabel = earlyEndDate ? format(earlyEndDate, 'yyyy年MM月') : '已结清';

  // Comparison curve sampled nicely (~15-30 points)
  const comparisonCurve: MortgageSummary['comparisonCurve'] = [
    {
      label: '当前',
      monthOffset: 0,
      normalBalance: Math.round(currentRemainingPrincipal),
      earlyBalance: Math.round(currentRemainingPrincipal),
    },
  ];
  const sampleStep = remainingMonths <= 24 ? 1 : remainingMonths <= 120 ? 6 : 12;
  for (let i = sampleStep; i <= remainingMonths; i += sampleStep) {
    const nRow = normalRemainingRows[i - 1];
    const eRow = earlyRemainingRows[i - 1];
    comparisonCurve.push({
      label: i % 12 === 0 ? `${i / 12}年` : `${i}月`,
      monthOffset: i,
      normalBalance: nRow ? Math.round(nRow.remainingPrincipal) : 0,
      earlyBalance: eRow ? Math.round(eRow.remainingPrincipal) : 0,
    });
  }
  if (remainingMonths > 0 && remainingMonths % sampleStep !== 0) {
    comparisonCurve.push({
      label: `${remainingMonths}月`,
      monthOffset: remainingMonths,
      normalBalance: 0,
      earlyBalance: 0,
    });
  }

  return {
    principal,
    totalMonths,
    annualRate,
    paidMonths,
    isAutoPaidMonths,
    firstPaymentMonth,
    paymentDay,
    nextPaymentDateLabel,
    daysUntilNextPayment,
    remainingMonths,
    providentFundOffset,
    monthlyExtra,
    annualExtra,
    firstMonthPayment,
    firstMonthPrincipal,
    firstMonthInterest,
    currentMonthPayment,
    currentMonthPrincipal,
    currentMonthInterest,
    currentCardPayment,
    currentRemainingPrincipal,
    normalAlreadyPaidInterest,
    normalRemainingInterest,
    normalTotalInterest,
    normalTotalPayment,
    normalPayoffDateLabel,
    earlyRemainingMonths,
    earlyRemainingInterest,
    earlyTotalInterest,
    earlyTotalPayment,
    earlyPayoffDateLabel,
    savedInterest,
    monthsShortened,
    first12Normal: normalRemainingRows.slice(0, 12),
    first12Early: earlyRemainingRows.slice(0, 12),
    comparisonCurve,
    relativeLoanRemaining,
  };
}

export function simulatePrepaymentScenario(
  config: MortgageConfig,
  monthlyExtraOverride: number,
  annualExtraOverride: number,
  referenceDate = new Date()
) {
  return calculateMortgage(
    {
      ...config,
      monthlyExtra: monthlyExtraOverride,
      annualExtra: annualExtraOverride,
    },
    referenceDate
  );
}

export interface UnemploymentSimulationResult {
  totalSavings: number;
  monthlyBurn: number;
  safetyLine: number;
  surplusAboveSafety: number;
  monthsSustainable: number;
  depletionDateLabel: string;
  timeline: Array<{
    month: number;
    label: string;
    balance: number;
    safetyLine: number;
    cumulativeSpent: number;
  }>;
}

export function calculateUnemploymentRunway(
  totalSavings: number,
  monthlyLiving: number,
  monthlyMortgage: number,
  monthlyFixed: number,
  safetyMonths: number,
  referenceDate = new Date()
): UnemploymentSimulationResult {
  const savings = Math.max(0, Number(totalSavings) || 0);
  const monthlyBurn = Math.max(0, (Number(monthlyLiving) || 0) + (Number(monthlyMortgage) || 0) + (Number(monthlyFixed) || 0));
  const safeM = Math.max(0, Number(safetyMonths) || 0);
  const safetyLine = monthlyBurn * safeM;
  const surplusAboveSafety = savings - safetyLine;

  if (monthlyBurn <= 0) {
    return {
      totalSavings: savings,
      monthlyBurn: 0,
      safetyLine: 0,
      surplusAboveSafety: savings,
      monthsSustainable: Infinity,
      depletionDateLabel: '无限期（无月支出）',
      timeline: [{ month: 0, label: '当前', balance: savings, safetyLine: 0, cumulativeSpent: 0 }],
    };
  }

  const monthsSustainable = savings / monthlyBurn;
  const displayMonths = Math.min(Math.max(12, Math.ceil(monthsSustainable) + 1), 60);
  const timeline: UnemploymentSimulationResult['timeline'] = [];

  for (let m = 0; m <= displayMonths; m++) {
    const balance = Math.max(0, savings - monthlyBurn * m);
    timeline.push({
      month: m,
      label: m === 0 ? '当前' : `${m}月`,
      balance: Math.round(balance),
      safetyLine: Math.round(safetyLine),
      cumulativeSpent: Math.round(monthlyBurn * m),
    });
  }

  const depletionDateLabel = monthsSustainable > 120
    ? '超过10年'
    : format(addMonths(referenceDate, Math.floor(monthsSustainable)), 'yyyy年MM月');

  return {
    totalSavings: savings,
    monthlyBurn,
    safetyLine,
    surplusAboveSafety,
    monthsSustainable,
    depletionDateLabel,
    timeline,
  };
}

export function formatCurrency(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '¥0.00';
  return `¥${value.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatMonthsAsYears(months: number): string {
  const m = Math.max(0, Math.round(months));
  if (m === 0) return '0个月';
  const years = Math.floor(m / 12);
  const rem = m % 12;
  if (years === 0) return `${rem}个月`;
  if (rem === 0) return `${years}年`;
  return `${years}年${rem}个月`;
}
