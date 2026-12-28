import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { Account, HomePlanData, MortgageConfig, UnemploymentConfig } from '../types';
import { calculateMortgage, calculateUnemploymentRunway, formatCurrency } from '../utils/finance';

interface UnemploymentSimulatorProps {
  accounts: Account[];
  mortgage: MortgageConfig;
  homePlan: HomePlanData;
  config: UnemploymentConfig;
  onUpdateConfig: (next: UnemploymentConfig) => void;
}

export default function UnemploymentSimulator({
  accounts,
  mortgage,
  homePlan,
  config,
  onUpdateConfig,
}: UnemploymentSimulatorProps) {
  const liveSavings = useMemo(
    () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  const liveMortgageCard = useMemo(
    () => calculateMortgage(mortgage).currentCardPayment,
    [mortgage]
  );

  const liveFixed = useMemo(
    () => homePlan.monthlyFixedCosts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [homePlan]
  );

  const effectiveSavings = config.useLiveSavings ? liveSavings : config.customSavings;
  const effectiveMortgage = config.useLiveMortgage ? liveMortgageCard : config.customMortgage;
  const effectiveFixed = config.useLiveFixed ? liveFixed : config.customFixed;

  const result = useMemo(
    () =>
      calculateUnemploymentRunway(
        effectiveSavings,
        config.monthlyLiving,
        effectiveMortgage,
        effectiveFixed,
        config.safetyMonths
      ),
    [effectiveSavings, config.monthlyLiving, effectiveMortgage, effectiveFixed, config.safetyMonths]
  );

  const numVal = (v: string) => {
    const n = parseFloat(v);
    return Number.isNaN(n) ? 0 : Math.max(0, n);
  };

  const isBelowSafety = result.surplusAboveSafety < 0;
  const isHealthy = !Number.isFinite(result.monthsSustainable) || result.monthsSustainable >= config.safetyMonths;

  return (
    <div className="space-y-5 md:space-y-6">
      <div>
        <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
          失业模拟
        </h2>
        <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
          自动联动存款、房贷银行卡估算月供与新房固定支出，评估缓冲周期
        </p>
      </div>

      {/* KPI Results */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)]">预计可维持月数</p>
          <p className={`text-[26px] md:text-[30px] font-bold tracking-tight hig-num mt-1 ${
            isHealthy ? 'text-[var(--hig-green-text)]' : 'text-[var(--hig-red-text)]'
          }`}>
            {Number.isFinite(result.monthsSustainable) ? `${result.monthsSustainable.toFixed(1)} 个月` : '∞'}
          </p>
          <p className="text-[11px] text-[var(--hig-label-3)] mt-1">耗尽预计 {result.depletionDateLabel}</p>
        </div>

        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)]">每月总消耗</p>
          <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
            {formatCurrency(result.monthlyBurn, 0)}
          </p>
          <p className="text-[11px] text-[var(--hig-label-3)] mt-1 truncate">生活费 + 房贷 + 固定</p>
        </div>

        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)]">安全存款底线</p>
          <p className="text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 text-[var(--hig-label)]">
            {formatCurrency(result.safetyLine, 0)}
          </p>
          <p className="text-[11px] text-[var(--hig-label-3)] mt-1 hig-num">按 {config.safetyMonths} 个月储备</p>
        </div>

        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)]">{isBelowSafety ? '距安全线缺口' : '超出安全线缓冲'}</p>
          <p className={`text-[22px] md:text-[26px] font-bold tracking-tight hig-num mt-1.5 ${
            isBelowSafety ? 'text-[var(--hig-red-text)]' : 'text-[var(--hig-green-text)]'
          }`}>
            {formatCurrency(Math.abs(result.surplusAboveSafety), 0)}
          </p>
          <p className="text-[11px] text-[var(--hig-label-3)] mt-1">
            {isBelowSafety ? '低于目标安全储备' : '安全线以上可用缓冲'}
          </p>
        </div>
      </div>

      {/* Input Controls */}
      <section className="hig-card space-y-5">
        <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">测算参数</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">当前可用存款 (元)</label>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    ...config,
                    useLiveSavings: !config.useLiveSavings,
                    customSavings: config.useLiveSavings ? liveSavings : config.customSavings,
                  })
                }
                className="text-[12px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer"
              >
                {config.useLiveSavings ? '改手动' : `联动账户 (${formatCurrency(liveSavings, 0)})`}
              </button>
            </div>
            <input
              type="number"
              min="0"
              step="1000"
              disabled={config.useLiveSavings}
              value={effectiveSavings || ''}
              onChange={(e) => onUpdateConfig({ ...config, customSavings: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">每月基础生活费 (元)</label>
              <span className="text-[12px] text-[var(--hig-label-3)]">餐饮 / 交通 / 日用</span>
            </div>
            <input
              type="number"
              min="0"
              step="100"
              value={config.monthlyLiving || ''}
              onChange={(e) => onUpdateConfig({ ...config, monthlyLiving: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">每月房贷支出 (元)</label>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    ...config,
                    useLiveMortgage: !config.useLiveMortgage,
                    customMortgage: config.useLiveMortgage ? Math.round(liveMortgageCard) : config.customMortgage,
                  })
                }
                className="text-[12px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer"
              >
                {config.useLiveMortgage ? '改手动' : `联动房贷 (${formatCurrency(liveMortgageCard, 0)})`}
              </button>
            </div>
            <input
              type="number"
              min="0"
              step="100"
              disabled={config.useLiveMortgage}
              value={Math.round(effectiveMortgage) || ''}
              onChange={(e) => onUpdateConfig({ ...config, customMortgage: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">其他每月固定支出 (元)</label>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    ...config,
                    useLiveFixed: !config.useLiveFixed,
                    customFixed: config.useLiveFixed ? liveFixed : config.customFixed,
                  })
                }
                className="text-[12px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer"
              >
                {config.useLiveFixed ? '改手动' : `联动新房 (${formatCurrency(liveFixed, 0)})`}
              </button>
            </div>
            <input
              type="number"
              min="0"
              step="50"
              disabled={config.useLiveFixed}
              value={effectiveFixed || ''}
              onChange={(e) => onUpdateConfig({ ...config, customFixed: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
        </div>

        {/* Safety months slider */}
        <div className="pt-4 border-t hig-divider space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[var(--hig-label-2)] font-medium">安全储备目标月数</span>
            <span className="font-semibold hig-num text-[var(--hig-label)]">{config.safetyMonths} 个月</span>
          </div>
          <input
            type="range"
            min="3"
            max="24"
            step="1"
            value={config.safetyMonths}
            onChange={(e) => onUpdateConfig({ ...config, safetyMonths: parseInt(e.target.value, 10) })}
            className="w-full accent-[var(--hig-accent)] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-[var(--hig-label-3)] hig-num">
            <span>3个月</span>
            <span>6个月</span>
            <span>12个月</span>
            <span>24个月</span>
          </div>
        </div>
      </section>

      {/* Chart */}
      <section className="hig-card h-[350px] flex flex-col">
        <h3 className="text-[17px] font-semibold text-[var(--hig-label)] mb-4">资金消耗趋势</h3>
        <div className="flex-1 min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={result.timeline}>
              <defs>
                <linearGradient id="higBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#007AFF" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#007AFF" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--hig-chart-grid)" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="var(--hig-chart-axis)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                stroke="var(--hig-chart-axis)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${(v / 10000).toFixed(1)}万`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--hig-tooltip-bg)',
                  border: '1px solid var(--hig-tooltip-border)',
                  borderRadius: '12px',
                  fontSize: 12,
                  color: 'var(--hig-label)',
                }}
                formatter={(val: any, name: any) => [formatCurrency(Number(val), 0), name === 'balance' ? '剩余存款' : '累计支出']}
              />
              {result.safetyLine > 0 && (
                <ReferenceLine
                  y={result.safetyLine}
                  stroke="#FF3B30"
                  strokeDasharray="4 4"
                  label={{ value: '安全线', fill: '#FF3B30', fontSize: 11, position: 'insideTopRight' }}
                />
              )}
              <Area type="monotone" dataKey="balance" name="balance" stroke="#007AFF" strokeWidth={2.2} fill="url(#higBalanceGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Breakdown Table */}
      <section className="hig-card space-y-3">
        <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">前 12 个月消耗明细</h3>
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
          <table className="w-full text-[13px] min-w-[420px]">
            <thead>
              <tr className="border-b hig-divider text-[var(--hig-label-3)] text-left">
                <th className="py-2 pr-3 font-medium">阶段</th>
                <th className="py-2 px-3 text-right font-medium">累计支出</th>
                <th className="py-2 px-3 text-right font-medium">剩余存款</th>
                <th className="py-2 pl-3 text-right font-medium">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y hig-divider hig-num text-[var(--hig-label)]">
              {result.timeline.slice(1, 13).map((row) => {
                const depleted = row.balance <= 0;
                const below = row.balance < row.safetyLine;
                return (
                  <tr key={row.month} className="hover:bg-[var(--hig-fill)]/50 transition-colors">
                    <td className="py-2.5 pr-3 text-[var(--hig-label-2)]">第 {row.month} 个月</td>
                    <td className="py-2.5 px-3 text-right text-[var(--hig-label-2)]">{formatCurrency(row.cumulativeSpent, 0)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{formatCurrency(row.balance, 0)}</td>
                    <td className={`py-2.5 pl-3 text-right font-medium ${
                      depleted ? 'text-[var(--hig-red-text)]' : below ? 'text-[var(--hig-orange-text)]' : 'text-[var(--hig-green-text)]'
                    }`}>
                      {depleted ? '已耗尽' : below ? '低于安全线' : '安全'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
