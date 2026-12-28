import React, { useMemo, useState } from 'react';
import { Transaction } from '../types';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { format, parseISO, subDays, startOfMonth, endOfMonth, isWithinInterval, addMonths, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../utils/finance';

interface ReportsProps {
  transactions: Transaction[];
}

// Restrained Apple-like low-saturation chart palette
const COLORS = ['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#5AC8FA', '#FF2D55', '#8E8E93', '#A2845E'];

export default function Reports({ transactions }: ReportsProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  const stats = useMemo(() => {
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);

    const monthTx = transactions.filter((t) =>
      isWithinInterval(parseISO(t.timestamp), { start: monthStart, end: monthEnd })
    );

    const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const categoryMap: Record<string, number> = {};
    monthTx
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
      });
    const categoryData = Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);

    const trendMap: Record<string, { income: number; expense: number }> = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const date = format(subDays(now, i), 'MM-dd');
      trendMap[date] = { income: 0, expense: 0 };
    }

    transactions.forEach((t) => {
      const date = format(parseISO(t.timestamp), 'MM-dd');
      if (trendMap[date]) {
        if (t.type === 'income') trendMap[date].income += t.amount;
        else trendMap[date].expense += t.amount;
      }
    });

    const trendData = Object.entries(trendMap).map(([date, values]) => ({ date, ...values }));
    return { income, expense, categoryData, trendData };
  }, [transactions, selectedMonth]);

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            收支报表
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
            查看月度分类支出占比与近 30 天收支走势
          </p>
        </div>
        <div className="hig-segmented self-start sm:self-auto">
          <button
            onClick={() => setSelectedMonth(subMonths(selectedMonth, 1))}
            className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
            aria-label="上个月"
          >
            <ChevronLeft size={15} strokeWidth={2} />
          </button>
          <span className="px-2.5 text-[13px] font-medium text-[var(--hig-label)] hig-num whitespace-nowrap">
            {format(selectedMonth, 'yyyy年M月')}
          </span>
          <button
            onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
            className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
            aria-label="下个月"
          >
            <ChevronRight size={15} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)] mb-1">当月收入</p>
          <p className="text-[24px] font-bold tracking-tight hig-num text-[var(--hig-green-text)]">
            {formatCurrency(stats.income)}
          </p>
        </div>
        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)] mb-1">当月支出</p>
          <p className="text-[24px] font-bold tracking-tight hig-num text-[var(--hig-label)]">
            {formatCurrency(stats.expense)}
          </p>
        </div>
        <div className="hig-card">
          <p className="text-[12px] text-[var(--hig-label-2)] mb-1">当月结余</p>
          <p className={`text-[24px] font-bold tracking-tight hig-num ${
            stats.income - stats.expense >= 0 ? 'text-[var(--hig-label)]' : 'text-[var(--hig-red-text)]'
          }`}>
            {formatCurrency(stats.income - stats.expense)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <div className="hig-card h-[360px] flex flex-col">
          <h3 className="text-[16px] font-semibold text-[var(--hig-label)] mb-4">支出分类占比</h3>
          {stats.categoryData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-[14px] text-[var(--hig-label-3)]">
              当月暂无支出数据
            </div>
          ) : (
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {stats.categoryData.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatCurrency(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 12, color: 'var(--hig-label-2)' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="hig-card h-[360px] flex flex-col">
          <h3 className="text-[16px] font-semibold text-[var(--hig-label)] mb-4">近 30 天收支趋势</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.trendData}>
                <CartesianGrid stroke="var(--hig-chart-grid)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="var(--hig-chart-axis)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--hig-chart-axis)" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatCurrency(Number(val))} />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--hig-label-2)' }} />
                <Line type="monotone" dataKey="expense" name="支出" stroke="#FF3B30" strokeWidth={2.2} dot={false} />
                <Line type="monotone" dataKey="income" name="收入" stroke="#34C759" strokeWidth={2.2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
