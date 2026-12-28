import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { MortgageConfig } from '../types';
import {
  calculateMortgage,
  formatCurrency,
  formatMonthsAsYears,
  simulatePrepaymentScenario,
} from '../utils/finance';

interface MortgageModuleProps {
  mortgage: MortgageConfig;
  onUpdateMortgage: (next: MortgageConfig) => void;
}

const PRESET_SCENARIOS = [
  { label: '仅正常还款', monthlyExtra: 0, annualExtra: 0 },
  { label: '月多还 ¥1,000', monthlyExtra: 1000, annualExtra: 0 },
  { label: '月多还 ¥2,000', monthlyExtra: 2000, annualExtra: 0 },
  { label: '年多还 ¥30,000', monthlyExtra: 0, annualExtra: 30000 },
  { label: '月¥1,000 + 年¥20,000', monthlyExtra: 1000, annualExtra: 20000 },
];

export default function MortgageModule({ mortgage, onUpdateMortgage }: MortgageModuleProps) {
  const [subTab, setSubTab] = useState<'calculator' | 'prepayment'>('calculator');
  const [scheduleMode, setScheduleMode] = useState<'early' | 'normal'>('early');

  const summary = useMemo(() => calculateMortgage(mortgage), [mortgage]);

  const presetResults = useMemo(() => {
    return PRESET_SCENARIOS.map((preset) => {
      const sim = simulatePrepaymentScenario(mortgage, preset.monthlyExtra, preset.annualExtra);
      return {
        ...preset,
        payoffLabel: sim.earlyPayoffDateLabel,
        remainingMonths: sim.earlyRemainingMonths,
        savedInterest: sim.savedInterest,
        monthsShortened: sim.monthsShortened,
        totalInterest: sim.earlyTotalInterest,
      };
    });
  }, [mortgage]);

  const interestCompareData = useMemo(
    () => [
      { name: '正常还款', 剩余利息: Math.round(summary.normalRemainingInterest), 剩余本金: Math.round(summary.currentRemainingPrincipal) },
      { name: '提前还款', 剩余利息: Math.round(summary.earlyRemainingInterest), 剩余本金: Math.round(summary.currentRemainingPrincipal) },
    ],
    [summary]
  );

  const numVal = (v: string) => {
    const n = parseFloat(v);
    return Number.isNaN(n) ? 0 : Math.max(0, n);
  };

  const hasExtra = mortgage.monthlyExtra > 0 || mortgage.annualExtra > 0;
  const active12Rows = scheduleMode === 'early' && hasExtra ? summary.first12Early : summary.first12Normal;

  const tooltipStyle = {
    backgroundColor: 'var(--hig-tooltip-bg)',
    border: '1px solid var(--hig-tooltip-border)',
    borderRadius: '12px',
    fontSize: 12,
    color: 'var(--hig-label)',
    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
  };

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Header & Native Segmented Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            房贷测算
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
            等额本金计算 · 参数与「新房入住」实时同步
          </p>
        </div>
        <div className="hig-segmented self-start sm:self-auto">
          <button
            data-active={subTab === 'calculator'}
            onClick={() => setSubTab('calculator')}
            className="hig-segmented-btn px-4 py-2 min-h-[36px]"
          >
            等额本金
          </button>
          <button
            data-active={subTab === 'prepayment'}
            onClick={() => setSubTab('prepayment')}
            className="hig-segmented-btn px-4 py-2 min-h-[36px]"
          >
            提前还款模拟
          </button>
        </div>
      </div>

      {/* Prominent Core KPI Row */}
      {subTab === 'calculator' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">银行卡实际承担估算</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-accent)]">
              {formatCurrency(summary.currentCardPayment)}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">
              月供 {formatCurrency(summary.currentMonthPayment, 0)} − 月冲 {formatCurrency(summary.providentFundOffset, 0)}
            </p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">首月月供（第1期）</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
              {formatCurrency(summary.firstMonthPayment)}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">
              本金 {formatCurrency(summary.firstMonthPrincipal, 0)} · 利息 {formatCurrency(summary.firstMonthInterest, 0)}
            </p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">当前剩余本金</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
              {formatCurrency(summary.currentRemainingPrincipal, 0)}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">
              已完成 {summary.paidMonths} / {mortgage.totalMonths} 期
            </p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">预计总利息</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
              {formatCurrency(hasExtra ? summary.earlyTotalInterest : summary.normalTotalInterest, 0)}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">
              总还款 {formatCurrency(hasExtra ? summary.earlyTotalPayment : summary.normalTotalPayment, 0)}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">节省总利息</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-green-text)]">
              {formatCurrency(summary.savedInterest, 0)}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1">对比正常等额本金</p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">缩短还款期限</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
              {summary.monthsShortened} 个月
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1">{formatMonthsAsYears(summary.monthsShortened)}</p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">预计提前还清</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-accent)]">
              {summary.earlyPayoffDateLabel}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">剩余 {summary.earlyRemainingMonths} 期</p>
          </div>
          <div className="hig-card">
            <p className="text-[12px] text-[var(--hig-label-2)]">原正常结清</p>
            <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label-2)]">
              {summary.normalPayoffDateLabel}
            </p>
            <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">剩余 {summary.remainingMonths} 期</p>
          </div>
        </div>
      )}

      {/* Parameters Card */}
      <section className="hig-card space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">贷款与还款参数</h3>
          {summary.nextPaymentDateLabel && (
            <span className="text-[12px] text-[var(--hig-label-2)] hig-num">
              下次扣款 <strong className="text-[var(--hig-label)] font-semibold">{summary.nextPaymentDateLabel}</strong>
              {summary.daysUntilNextPayment !== null && (
                <span className="text-[var(--hig-accent)] font-medium ml-1.5">
                  {summary.daysUntilNextPayment === 0
                    ? '今天'
                    : summary.daysUntilNextPayment > 0
                      ? `${summary.daysUntilNextPayment}天后`
                      : `已过${Math.abs(summary.daysUntilNextPayment)}天`}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">贷款本金 (元)</label>
            <input
              type="number"
              min="0"
              step="1000"
              value={mortgage.principal || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, principal: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">贷款期限 (月)</label>
            <input
              type="number"
              min="1"
              max="600"
              value={mortgage.totalMonths || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, totalMonths: Math.max(1, numVal(e.target.value)) })}
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)] hig-num">{(mortgage.totalMonths / 12).toFixed(1)} 年</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">年利率 (%)</label>
            <input
              type="number"
              min="0"
              max="20"
              step="0.01"
              value={mortgage.annualRate}
              onChange={(e) => onUpdateMortgage({ ...mortgage, annualRate: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">首月还款年月</label>
            <input
              type="month"
              value={mortgage.firstPaymentMonth || ''}
              onChange={(e) =>
                onUpdateMortgage({
                  ...mortgage,
                  firstPaymentMonth: e.target.value,
                  autoCalcPaidMonths: e.target.value ? (mortgage.autoCalcPaidMonths ?? true) : false,
                })
              }
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)]">自动推算已还期数</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每月扣款日 (1-31)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={mortgage.paymentDay ?? 20}
              onChange={(e) => {
                const d = Math.min(31, Math.max(1, Math.round(numVal(e.target.value) || 1)));
                onUpdateMortgage({ ...mortgage, paymentDay: d });
              }}
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)]">小月自动顺延至月末</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[12px] font-medium text-[var(--hig-label-2)]">已还期数 (月)</label>
              {mortgage.firstPaymentMonth && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMortgage({
                      ...mortgage,
                      autoCalcPaidMonths: !summary.isAutoPaidMonths,
                      paidMonths: summary.isAutoPaidMonths ? summary.paidMonths : mortgage.paidMonths,
                    })
                  }
                  className="text-[11px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer whitespace-nowrap"
                >
                  {summary.isAutoPaidMonths ? '改手动' : '切自动'}
                </button>
              )}
            </div>
            <input
              type="number"
              min="0"
              max={mortgage.totalMonths}
              disabled={summary.isAutoPaidMonths}
              value={summary.isAutoPaidMonths ? summary.paidMonths : mortgage.paidMonths}
              onChange={(e) => onUpdateMortgage({ ...mortgage, paidMonths: Math.min(mortgage.totalMonths, numVal(e.target.value)) })}
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)] hig-num">
              剩余 {summary.remainingMonths} 期
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每月公积金月冲 (元)</label>
            <input
              type="number"
              min="0"
              step="100"
              value={mortgage.providentFundOffset || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, providentFundOffset: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)]">仅估算现金流</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每月额外提前还 (元)</label>
            <input
              type="number"
              min="0"
              step="100"
              value={mortgage.monthlyExtra || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, monthlyExtra: numVal(e.target.value) })}
              placeholder="0"
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)]">直接冲减本金</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每年额外还款 (元)</label>
            <input
              type="number"
              min="0"
              step="1000"
              value={mortgage.annualExtra || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, annualExtra: numVal(e.target.value) })}
              placeholder="0"
              className="hig-input hig-num"
            />
            <p className="text-[11px] text-[var(--hig-label-3)]">每满12期冲减本金</p>
          </div>
          <div className="space-y-1.5 flex flex-col justify-end">
            <button
              type="button"
              onClick={() => onUpdateMortgage({ ...mortgage, monthlyExtra: 0, annualExtra: 0 })}
              className="hig-btn-secondary w-full min-h-[42px] text-[14px]"
            >
              清空额外还款
            </button>
          </div>
        </div>

        <p className="text-[12px] text-[var(--hig-label-3)] pt-3 border-t hig-divider leading-relaxed">
          口径说明：公积金月冲仅用于估算银行卡实际承担的现金流（月供 − 月冲），不直接作为额外归还本金。只有每月/每年额外还款会计入提前冲减本金。
        </p>
      </section>

      {subTab === 'calculator' ? (
        <>
          {hasExtra && (
            <section className="hig-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[15px] font-semibold text-[var(--hig-green-text)]">额外还款收益概览</p>
                <p className="text-[13px] text-[var(--hig-label-2)] hig-num">
                  预计 <strong className="text-[var(--hig-label)]">{summary.earlyPayoffDateLabel}</strong> 还清，缩短{' '}
                  <strong className="text-[var(--hig-label)]">{summary.monthsShortened} 个月</strong>（{formatMonthsAsYears(summary.monthsShortened)}），节省利息{' '}
                  <strong className="text-[var(--hig-green-text)]">{formatCurrency(summary.savedInterest, 0)}</strong>
                </p>
              </div>
              <button onClick={() => setSubTab('prepayment')} className="hig-btn-secondary self-start sm:self-auto text-[14px]">
                查看方案对比
              </button>
            </section>
          )}

          {/* First 12 Months Schedule Table */}
          <section className="hig-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">未来 12 个月还款明细</h3>
                <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5 hig-num">
                  自第 {summary.paidMonths + 1} 期起（单位：元）
                </p>
              </div>
              {hasExtra && (
                <div className="hig-segmented self-start sm:self-auto">
                  <button
                    data-active={scheduleMode === 'early'}
                    onClick={() => setScheduleMode('early')}
                    className="hig-segmented-btn"
                  >
                    含额外还款
                  </button>
                  <button
                    data-active={scheduleMode === 'normal'}
                    onClick={() => setScheduleMode('normal')}
                    className="hig-segmented-btn"
                  >
                    正常还款
                  </button>
                </div>
              )}
            </div>

            {active12Rows.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-[var(--hig-label-3)]">贷款已全部结清。</p>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
                <table className="w-full text-[13px] min-w-[740px]">
                  <thead>
                    <tr className="border-b hig-divider text-[var(--hig-label-3)] text-left">
                      <th className="py-2.5 pr-3 font-medium">期数</th>
                      {summary.firstPaymentMonth && <th className="py-2.5 px-2 font-medium">扣款日期</th>}
                      <th className="py-2.5 px-2 text-right font-medium">常规月供</th>
                      <th className="py-2.5 px-2 text-right font-medium">应还本金</th>
                      <th className="py-2.5 px-2 text-right font-medium">应还利息</th>
                      <th className="py-2.5 px-2 text-right font-medium">扣月冲估算</th>
                      <th className="py-2.5 px-2 text-right font-medium">额外还款</th>
                      <th className="py-2.5 pl-2 text-right font-medium">期末剩余本金</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y hig-divider hig-num text-[var(--hig-label)]">
                    {active12Rows.map((row) => (
                      <tr key={row.monthIndex} className="hover:bg-[var(--hig-fill)]/50 transition-colors">
                        <td className="py-2.5 pr-3 text-[var(--hig-label-2)] whitespace-nowrap">
                          第 {row.monthIndex} 期
                        </td>
                        {summary.firstPaymentMonth && (
                          <td className="py-2.5 px-2 text-[var(--hig-label-2)] whitespace-nowrap">
                            {row.scheduledDateLabel || '-'}
                          </td>
                        )}
                        <td className="py-2.5 px-2 text-right font-semibold">{row.payment.toFixed(2)}</td>
                        <td className="py-2.5 px-2 text-right text-[var(--hig-label-2)]">{row.basePrincipal.toFixed(2)}</td>
                        <td className="py-2.5 px-2 text-right text-[var(--hig-label-3)]">{row.interest.toFixed(2)}</td>
                        <td className="py-2.5 px-2 text-right text-[var(--hig-accent)] font-medium">{row.cardPayment.toFixed(2)}</td>
                        <td className="py-2.5 px-2 text-right text-[var(--hig-label-2)]">
                          {row.extraMonthly + row.extraAnnual > 0
                            ? (row.extraMonthly + row.extraAnnual).toFixed(2)
                            : '-'}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-[var(--hig-label-2)]">{row.remainingPrincipal.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {/* Side-by-side comparison table */}
          <section className="hig-card space-y-4">
            <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">方案对比</h3>
            <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
              <table className="w-full text-[13px] md:text-[14px] min-w-[520px]">
                <thead>
                  <tr className="border-b hig-divider text-[var(--hig-label-3)] text-left">
                    <th className="py-2.5 pr-3 font-medium">指标</th>
                    <th className="py-2.5 px-3 text-right font-medium">正常还款</th>
                    <th className="py-2.5 px-3 text-right font-medium">提前还款</th>
                    <th className="py-2.5 pl-3 text-right font-medium">差异</th>
                  </tr>
                </thead>
                <tbody className="divide-y hig-divider hig-num text-[var(--hig-label)]">
                  <tr>
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">剩余还款期数</td>
                    <td className="py-2.5 px-3 text-right">{summary.remainingMonths} 期</td>
                    <td className="py-2.5 px-3 text-right">{summary.earlyRemainingMonths} 期</td>
                    <td className="py-2.5 pl-3 text-right text-[var(--hig-green-text)] font-semibold">-{summary.monthsShortened} 期</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">预计结清时间</td>
                    <td className="py-2.5 px-3 text-right">{summary.normalPayoffDateLabel}</td>
                    <td className="py-2.5 px-3 text-right">{summary.earlyPayoffDateLabel}</td>
                    <td className="py-2.5 pl-3 text-right text-[var(--hig-green-text)] font-semibold">
                      提前 {formatMonthsAsYears(summary.monthsShortened)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">剩余待付利息</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.normalRemainingInterest, 0)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.earlyRemainingInterest, 0)}</td>
                    <td className="py-2.5 pl-3 text-right text-[var(--hig-green-text)] font-semibold">-{formatCurrency(summary.savedInterest, 0)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">全周期总利息</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.normalTotalInterest, 0)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.earlyTotalInterest, 0)}</td>
                    <td className="py-2.5 pl-3 text-right text-[var(--hig-green-text)] font-semibold">-{formatCurrency(summary.savedInterest, 0)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">全周期总还款</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.normalTotalPayment, 0)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(summary.earlyTotalPayment, 0)}</td>
                    <td className="py-2.5 pl-3 text-right text-[var(--hig-green-text)] font-semibold">-{formatCurrency(summary.savedInterest, 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Theme-Adaptive Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
            <div className="hig-card h-[330px] flex flex-col">
              <h3 className="text-[15px] font-semibold text-[var(--hig-label)] mb-4">剩余本金下降曲线</h3>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.comparisonCurve}>
                    <CartesianGrid stroke="var(--hig-chart-grid)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="var(--hig-chart-axis)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="var(--hig-chart-axis)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${(v / 10000).toFixed(0)}万`}
                    />
                    <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatCurrency(Number(val), 0)} />
                    <Legend wrapperStyle={{ fontSize: 12, color: 'var(--hig-label-2)' }} />
                    <Line type="monotone" dataKey="normalBalance" name="正常还款" stroke="#8E8E93" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="earlyBalance" name="提前还款" stroke="#007AFF" strokeWidth={2.4} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="hig-card h-[330px] flex flex-col">
              <h3 className="text-[15px] font-semibold text-[var(--hig-label)] mb-4">剩余本金与利息构成</h3>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={interestCompareData} barSize={42}>
                    <CartesianGrid stroke="var(--hig-chart-grid)" strokeDasharray="3 3" />
                    <XAxis dataKey="name" stroke="var(--hig-chart-axis)" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="var(--hig-chart-axis)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${(v / 10000).toFixed(0)}万`}
                    />
                    <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatCurrency(Number(val), 0)} />
                    <Legend wrapperStyle={{ fontSize: 12, color: 'var(--hig-label-2)' }} />
                    <Bar dataKey="剩余本金" stackId="a" fill="#007AFF" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="剩余利息" stackId="a" fill="#8E8E93" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Quick Scenario Picker */}
          <section className="hig-card space-y-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">常用提前还款方案</h3>
              <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5">轻点任意方案即可应用</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {presetResults.map((p) => {
                const isSelected =
                  mortgage.monthlyExtra === p.monthlyExtra &&
                  mortgage.annualExtra === p.annualExtra;
                return (
                  <button
                    key={p.label}
                    onClick={() =>
                      onUpdateMortgage({
                        ...mortgage,
                        monthlyExtra: p.monthlyExtra,
                        annualExtra: p.annualExtra,
                      })
                    }
                    className={`text-left p-4 rounded-2xl transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[var(--hig-accent-soft)] ring-1 ring-[var(--hig-accent)]'
                        : 'bg-[var(--hig-fill)] hover:bg-[var(--hig-fill-strong)]'
                    }`}
                  >
                    <p className={`text-[14px] font-semibold ${isSelected ? 'text-[var(--hig-accent)]' : 'text-[var(--hig-label)]'}`}>
                      {p.label}
                    </p>
                    <div className="text-[12px] space-y-0.5 hig-num text-[var(--hig-label-2)]">
                      <p>结清：{p.payoffLabel}（剩 {p.remainingMonths} 期）</p>
                      <p>缩短：{p.monthsShortened} 个月</p>
                      <p className="text-[var(--hig-green-text)] font-medium">
                        省息：{formatCurrency(p.savedInterest, 0)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
