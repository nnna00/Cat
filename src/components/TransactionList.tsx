import React from 'react';
import { Transaction } from '../types';
import { format, parseISO } from 'date-fns';
import {
  Trash2,
  Edit2,
  ShoppingBag,
  Coffee,
  Gamepad2,
  Car,
  TrendingUp,
  Shirt,
  HeartPulse,
  GraduationCap,
  MoreHorizontal,
  Home,
  Target,
  Wrench,
  Landmark,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../utils/finance';

interface TransactionListProps {
  transactions: Transaction[];
  onEdit: (tx: Transaction) => void;
  onDelete: (id: number) => void;
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  '餐饮': Coffee,
  '服装': Shirt,
  '氪金': Gamepad2,
  '交通': Car,
  '投资': TrendingUp,
  '理财': TrendingUp,
  '工资': Wallet,
  '奖金': Wallet,
  '购物': ShoppingBag,
  '娱乐': Gamepad2,
  '医疗': HeartPulse,
  '教育': GraduationCap,
  '住房': Home,
  '物业': Home,
  '装修': Wrench,
  '还贷': Landmark,
  '攒钱': Target,
  '其他': MoreHorizontal,
};

export default function TransactionList({ transactions, onEdit, onDelete }: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <div className="hig-card flex flex-col items-center justify-center py-16 text-[var(--hig-label-3)]">
        <ShoppingBag size={34} strokeWidth={1.4} className="mb-2.5 opacity-60" />
        <p className="text-[14px]">暂无符合条件的账单记录</p>
      </div>
    );
  }

  // Group by date
  const grouped = transactions.reduce((acc, t) => {
    const date = format(parseISO(t.timestamp), 'yyyy-MM-dd');
    if (!acc[date]) acc[date] = [];
    acc[date].push(t);
    return acc;
  }, {} as Record<string, Transaction[]>);

  const sortedDates = Object.keys(grouped).sort((a, b) => (a < b ? 1 : -1));

  return (
    <div className="space-y-5">
      {sortedDates.map((date) => {
        const items = grouped[date];
        const dayIncome = items.filter((i) => i.type === 'income').reduce((s, i) => s + i.amount, 0);
        const dayExpense = items.filter((i) => i.type === 'expense').reduce((s, i) => s + i.amount, 0);

        return (
          <section key={date} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h3 className="text-[13px] font-medium text-[var(--hig-label-2)] hig-num">{date}</h3>
              <div className="flex items-center gap-3 text-[12px] hig-num text-[var(--hig-label-3)]">
                <span>{items.length} 笔</span>
                {dayIncome > 0 && (
                  <span className="text-[var(--hig-green-text)] font-medium">+{formatCurrency(dayIncome)}</span>
                )}
                {dayExpense > 0 && (
                  <span className="text-[var(--hig-label-2)] font-medium">-{formatCurrency(dayExpense)}</span>
                )}
              </div>
            </div>

            {/* Apple Card style inset-grouped list */}
            <div className="hig-card p-0 md:p-0 divide-y hig-divider overflow-hidden">
              {items.map((t) => {
                const Icon = CATEGORY_ICONS[t.category] || MoreHorizontal;
                const isExpense = t.type === 'expense';

                return (
                  <div
                    key={t.id}
                    className="flex items-start gap-3.5 px-4 py-3.5 hover:bg-[var(--hig-fill)]/50 transition-colors"
                  >
                    <div
                      className={`w-10 h-10 shrink-0 rounded-[11px] flex items-center justify-center ${
                        isExpense
                          ? 'bg-[var(--hig-fill)] text-[var(--hig-label)]'
                          : 'bg-[var(--hig-green-soft)] text-[var(--hig-green-text)]'
                      }`}
                    >
                      <Icon size={19} strokeWidth={1.75} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-medium text-[15px] truncate text-[var(--hig-label)]">
                          {t.category}
                        </h4>
                        <span
                          className={`font-semibold text-[16px] hig-num shrink-0 ${
                            isExpense ? 'text-[var(--hig-label)]' : 'text-[var(--hig-green-text)]'
                          }`}
                        >
                          {isExpense ? '-' : '+'}{t.amount.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 mt-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--hig-label-2)] min-w-0">
                          <span className="hig-num">{format(parseISO(t.timestamp), 'HH:mm')}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{t.account_name}</span>
                          {t.goal_name && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[var(--hig-accent)] font-medium">
                                <Target size={11} strokeWidth={2} />
                                {t.goal_name}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={() => onEdit(t)}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-fill)] transition-colors cursor-pointer"
                            aria-label="编辑记录"
                          >
                            <Edit2 size={14} strokeWidth={1.8} />
                          </button>
                          <button
                            onClick={() => onDelete(t.id)}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] transition-colors cursor-pointer"
                            aria-label="删除记录"
                          >
                            <Trash2 size={14} strokeWidth={1.8} />
                          </button>
                        </div>
                      </div>

                      {t.note && (
                        <p className="mt-1.5 text-[13px] text-[var(--hig-label-2)]">
                          {t.note}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
