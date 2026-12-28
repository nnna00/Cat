import React, { useMemo } from 'react';
import { format, isWithinInterval, startOfMonth, endOfMonth, parseISO } from 'date-fns';
import { Plus, ChevronRight, Home, Calculator, ShieldAlert, PieChart, Target } from 'lucide-react';
import { Account, BudgetItem, Goal, HomePlanData, MortgageConfig, Transaction } from '../types';
import { calculateMortgage, calculateUnemploymentRunway, formatCurrency } from '../utils/finance';

interface HomeDashboardProps {
  accounts: Account[];
  transactions: Transaction[];
  goals: Goal[];
  budgets: BudgetItem[];
  mortgage: MortgageConfig;
  homePlan: HomePlanData;
  onNavigate: (tab: string) => void;
  onAddTransaction: (goalId?: number) => void;
}

export default function HomeDashboard({
  accounts,
  transactions,
  goals,
  budgets,
  mortgage,
  homePlan,
  onNavigate,
  onAddTransaction,
}: HomeDashboardProps) {
  const now = new Date();
  const monthLabel = format(now, 'M月');

  const summary = useMemo(() => {
    const totalSavings = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    let monthIncome = 0;
    let monthExpense = 0;
    let totalCumulativeExpense = 0;
    const expenseByCategory: Record<string, number> = {};

    transactions.forEach((t) => {
      const amount = Number(t.amount) || 0;
      if (t.type === 'expense') {
        totalCumulativeExpense += amount;
      }

      const txDate = parseISO(t.timestamp);
      if (isWithinInterval(txDate, { start: monthStart, end: monthEnd })) {
        if (t.type === 'income') {
          monthIncome += amount;
        } else {
          monthExpense += amount;
          expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + amount;
        }
      }
    });

    const totalBudget = budgets.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    const budgetUsed = budgets.reduce((sum, b) => sum + (expenseByCategory[b.category] || 0), 0);
    const budgetPct = totalBudget > 0 ? (budgetUsed / totalBudget) * 100 : 0;

    const totalGoalTarget = goals.reduce((sum, g) => sum + (Number(g.target_amount) || 0), 0);
    const totalGoalCurrent = goals.reduce((sum, g) => sum + (Number(g.current_amount) || 0), 0);
    const goalPct = totalGoalTarget > 0 ? Math.min(100, (totalGoalCurrent / totalGoalTarget) * 100) : 0;

    const mortgageInfo = calculateMortgage(mortgage, now);
    const monthlyFixedTotal = homePlan.monthlyFixedCosts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const moveInTotal = homePlan.moveInCosts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const otherDebt = mortgageInfo.relativeLoanRemaining;

    const recentTx = transactions.slice(0, 5);

    const runway = calculateUnemploymentRunway(
      totalSavings,
      monthExpense > 0 ? monthExpense : 2500,
      mortgageInfo.currentCardPayment,
      monthlyFixedTotal,
      6,
      now
    );

    return {
      totalSavings,
      monthIncome,
      monthExpense,
      monthNet: monthIncome - monthExpense,
      totalCumulativeExpense,
      totalBudget,
      budgetUsed,
      budgetRemaining: totalBudget - budgetUsed,
      budgetPct,
      totalGoalTarget,
      totalGoalCurrent,
      goalPct,
      mortgageInfo,
      monthlyFixedTotal,
      moveInTotal,
      otherDebt,
      recentTx,
      runway,
    };
  }, [accounts, transactions, goals, budgets, mortgage, homePlan]);

  return (
    <div className="space-y-5 md:space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[var(--hig-label-2)]">
            {format(now, 'yyyy年M月d日')}
          </p>
          <h1 className="text-[26px] md:text-[32px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            总览
          </h1>
        </div>
        <button
          onClick={() => onAddTransaction()}
          className="hig-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[42px]"
        >
          <Plus size={17} strokeWidth={2.2} />
          <span>记一笔</span>
        </button>
      </div>

      {/* Primary Balance Summary Card */}
      <section className="hig-card">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-5 border-b hig-divider">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[var(--hig-label-2)]">
              总存款 · {accounts.length} 个账户
            </p>
            <p className="text-[36px] md:text-[42px] font-bold tracking-tight leading-none mt-2 hig-num text-[var(--hig-label)] truncate">
              {formatCurrency(summary.totalSavings)}
            </p>
            <p className="text-[13px] text-[var(--hig-label-2)] mt-2.5 hig-num">
              净资产（不含房贷{summary.otherDebt > 0 ? '，扣其他借款' : ''}）{' '}
              <span className={`font-semibold ${summary.totalSavings - summary.otherDebt >= 0 ? 'text-[var(--hig-label)]' : 'text-[var(--hig-red-text)]'}`}>
                {formatCurrency(summary.totalSavings - summary.otherDebt)}
              </span>
            </p>
          </div>
          <button
            onClick={() => onNavigate('accounts')}
            className="hig-btn-secondary self-start sm:self-auto text-[14px] py-2.5"
          >
            管理账户
          </button>
        </div>

        {/* Monthly Flow Strip inside same cohesive card */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 pt-5">
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--hig-label-2)]">{monthLabel}收入</p>
            <p className="text-[20px] md:text-[22px] font-semibold tracking-tight hig-num text-[var(--hig-green-text)] mt-1 truncate">
              {formatCurrency(summary.monthIncome)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--hig-label-2)]">{monthLabel}支出</p>
            <p className="text-[20px] md:text-[22px] font-semibold tracking-tight hig-num text-[var(--hig-label)] mt-1 truncate">
              {formatCurrency(summary.monthExpense)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--hig-label-2)]">{monthLabel}结余</p>
            <p className={`text-[20px] md:text-[22px] font-semibold tracking-tight hig-num mt-1 truncate ${
              summary.monthNet >= 0 ? 'text-[var(--hig-label)]' : 'text-[var(--hig-red-text)]'
            }`}>
              {summary.monthNet >= 0 ? '+' : ''}{formatCurrency(summary.monthNet)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--hig-label-2)]">累计总支出</p>
            <p className="text-[20px] md:text-[22px] font-semibold tracking-tight hig-num text-[var(--hig-label-2)] mt-1 truncate">
              {formatCurrency(summary.totalCumulativeExpense)}
            </p>
          </div>
        </div>
      </section>

      {/* Budget & Liabilities Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        {/* Liabilities Card */}
        <section className="hig-card flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">房贷与借款</h2>
            <button
              onClick={() => onNavigate('mortgage')}
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--hig-accent)] hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <span>房贷详情</span>
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>

          <div className="divide-y hig-divider">
            <div className="flex items-start justify-between gap-4 pb-3.5">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[var(--hig-label)]">公积金房贷剩余本金</p>
                <p className="text-[12px] text-[var(--hig-label-2)] mt-1 hig-num">
                  下期月供 {formatCurrency(summary.mortgageInfo.currentMonthPayment, 0)} · 银行卡估算 {formatCurrency(summary.mortgageInfo.currentCardPayment, 0)}
                </p>
                {summary.mortgageInfo.nextPaymentDateLabel && (
                  <p className="text-[12px] text-[var(--hig-accent)] font-medium mt-1 hig-num">
                    下次扣款 {summary.mortgageInfo.nextPaymentDateLabel}
                    {summary.mortgageInfo.daysUntilNextPayment !== null && (
                      <> · {summary.mortgageInfo.daysUntilNextPayment === 0 ? '今天' : summary.mortgageInfo.daysUntilNextPayment > 0 ? `${summary.mortgageInfo.daysUntilNextPayment}天后` : '已过扣款日'}</>
                    )}
                  </p>
                )}
              </div>
              <p className="text-[19px] font-semibold tracking-tight hig-num shrink-0 text-[var(--hig-label)]">
                {formatCurrency(summary.mortgageInfo.currentRemainingPrincipal, 0)}
              </p>
            </div>

            <div className="flex items-start justify-between gap-4 pt-3.5">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[var(--hig-label)]">其他借款剩余</p>
                <p className="text-[12px] text-[var(--hig-label-2)] mt-1 hig-num">
                  已还 {formatCurrency(mortgage.relativeLoanPaid, 0)} / 总额 {formatCurrency(mortgage.relativeLoanTotal, 0)}
                </p>
              </div>
              <p className="text-[19px] font-semibold tracking-tight hig-num shrink-0 text-[var(--hig-label)]">
                {formatCurrency(summary.mortgageInfo.relativeLoanRemaining, 0)}
              </p>
            </div>
          </div>

          <div className="pt-3.5 border-t hig-divider flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--hig-label-2)] hig-num">
            <span>月固定物业/水电 {formatCurrency(summary.monthlyFixedTotal, 0)}</span>
            <span>入住成本 {formatCurrency(summary.moveInTotal, 0)}</span>
          </div>
        </section>

        {/* Budget Overview Card */}
        <section className="hig-card flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">本月预算</h2>
            <button
              onClick={() => onNavigate('budget')}
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--hig-accent)] hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <span>管理</span>
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[26px] font-bold tracking-tight hig-num text-[var(--hig-label)]">
                  {formatCurrency(summary.budgetUsed, 0)}
                  <span className="text-[14px] font-normal text-[var(--hig-label-3)] ml-1.5">
                    / {formatCurrency(summary.totalBudget, 0)}
                  </span>
                </p>
              </div>
              <span className={`text-[13px] font-semibold hig-num shrink-0 ${
                summary.budgetRemaining < 0 ? 'text-[var(--hig-red-text)]' : 'text-[var(--hig-green-text)]'
              }`}>
                {summary.budgetRemaining < 0
                  ? `超支 ${formatCurrency(Math.abs(summary.budgetRemaining), 0)}`
                  : `剩余 ${formatCurrency(summary.budgetRemaining, 0)}`}
              </span>
            </div>

            <div className="h-2 bg-[var(--hig-fill)] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  summary.budgetPct > 100
                    ? 'bg-[var(--hig-red)]'
                    : summary.budgetPct > 80
                      ? 'bg-[var(--hig-orange)]'
                      : 'bg-[var(--hig-accent)]'
                }`}
                style={{ width: `${Math.min(100, summary.budgetPct)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[12px] text-[var(--hig-label-2)] hig-num">
              <span>已使用 {summary.budgetPct.toFixed(1)}%</span>
              <span>{budgets.length} 项分类</span>
            </div>
          </div>

          {budgets.length > 0 && (
            <div className="pt-3.5 border-t hig-divider grid grid-cols-2 gap-4 text-[12px]">
              {budgets.slice(0, 2).map((b) => {
                const used = transactions
                  .filter(
                    (t) =>
                      t.type === 'expense' &&
                      t.category === b.category &&
                      isWithinInterval(parseISO(t.timestamp), {
                        start: startOfMonth(now),
                        end: endOfMonth(now),
                      })
                  )
                  .reduce((s, t) => s + t.amount, 0);
                const pct = b.amount > 0 ? Math.min(100, (used / b.amount) * 100) : 0;
                return (
                  <div key={b.id} className="space-y-1.5 min-w-0">
                    <div className="flex justify-between gap-2 text-[var(--hig-label-2)] hig-num">
                      <span className="truncate font-medium text-[var(--hig-label)]">{b.category}</span>
                      <span>{pct.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 bg-[var(--hig-fill)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${used > b.amount ? 'bg-[var(--hig-red)]' : 'bg-[var(--hig-label-2)]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Savings Goals & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <section className="hig-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">储蓄目标</h2>
            <button
              onClick={() => onNavigate('goals')}
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--hig-accent)] hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <span>全部</span>
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>

          {goals.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-[14px] text-[var(--hig-label-2)]">还没有设立储蓄目标</p>
              <button onClick={() => onNavigate('goals')} className="hig-btn-secondary text-[13px] py-2">
                新建目标
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between text-[12px] text-[var(--hig-label-2)] hig-num">
                <span>总进度 {formatCurrency(summary.totalGoalCurrent, 0)} / {formatCurrency(summary.totalGoalTarget, 0)}</span>
                <span className="font-semibold text-[var(--hig-label)]">{summary.goalPct.toFixed(1)}%</span>
              </div>
              <div className="space-y-3.5">
                {goals.slice(0, 3).map((g) => {
                  const pct = g.target_amount > 0 ? Math.min(100, (g.current_amount / g.target_amount) * 100) : 0;
                  const done = g.status === 'completed' || g.current_amount >= g.target_amount;
                  return (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[14px]">
                        <span className="font-medium truncate text-[var(--hig-label)]">{g.name}</span>
                        <span className="text-[12px] text-[var(--hig-label-2)] hig-num shrink-0">
                          {done ? '已达成' : `${pct.toFixed(0)}% · ${formatCurrency(g.current_amount, 0)}`}
                        </span>
                      </div>
                      <div className="h-1.5 bg-[var(--hig-fill)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            done ? 'bg-[var(--hig-green)]' : 'bg-[var(--hig-accent)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Quick Tools List (Apple Settings-style grouped rows) */}
        <section className="hig-card flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">快捷工具</h2>
            <span className="text-[12px] text-[var(--hig-label-2)] hig-num">
              存款续航约 {Number.isFinite(summary.runway.monthsSustainable) ? `${summary.runway.monthsSustainable.toFixed(1)} 个月` : '充足'}
            </span>
          </div>

          <div className="divide-y hig-divider -mx-1">
            {[
              { id: 'budget', label: '月度预算', desc: `${budgets.length} 项分类`, icon: PieChart },
              { id: 'home-plan', label: '新房入住', desc: `入住成本 ${formatCurrency(summary.moveInTotal, 0)}`, icon: Home },
              { id: 'mortgage', label: '房贷与提前还款', desc: '等额本金实时测算', icon: Calculator },
              { id: 'unemployment', label: '失业模拟', desc: '抗风险缓冲期评估', icon: ShieldAlert },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  onClick={() => onNavigate(tool.id)}
                  className="w-full flex items-center justify-between gap-3 py-2.5 px-1.5 rounded-xl hover:bg-[var(--hig-fill)] transition-colors cursor-pointer text-left min-h-[48px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-[9px] bg-[var(--hig-fill)] text-[var(--hig-label)] flex items-center justify-center shrink-0">
                      <Icon size={17} strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--hig-label)] truncate">{tool.label}</p>
                      <p className="text-[12px] text-[var(--hig-label-2)] truncate hig-num">{tool.desc}</p>
                    </div>
                  </div>
                  <ChevronRight size={16} strokeWidth={1.8} className="text-[var(--hig-label-3)] shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      {summary.recentTx.length > 0 && (
        <section className="hig-card space-y-2">
          <div className="flex items-center justify-between pb-1">
            <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">最近记录</h2>
            <button
              onClick={() => onNavigate('ledger')}
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--hig-accent)] hover:opacity-80 cursor-pointer whitespace-nowrap"
            >
              <span>全部账单</span>
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>

          <div className="divide-y hig-divider">
            {summary.recentTx.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--hig-label)] truncate flex items-center gap-2">
                    <span>{t.category}</span>
                    {t.goal_name && (
                      <span className="inline-flex items-center gap-1 text-[12px] text-[var(--hig-accent)] font-normal">
                        <Target size={11} strokeWidth={2} />
                        {t.goal_name}
                      </span>
                    )}
                  </p>
                  <p className="text-[12px] text-[var(--hig-label-2)] truncate mt-0.5 hig-num">
                    {format(parseISO(t.timestamp), 'MM/dd HH:mm')} · {t.account_name}
                    {t.note ? ` · ${t.note}` : ''}
                  </p>
                </div>
                <span className={`text-[15px] font-semibold hig-num shrink-0 ${
                  t.type === 'income' ? 'text-[var(--hig-green-text)]' : 'text-[var(--hig-label)]'
                }`}>
                  {t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
