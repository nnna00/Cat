import React, { useMemo, useState } from 'react';
import { addMonths, endOfMonth, format, isWithinInterval, parseISO, startOfMonth, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Edit2, Plus, Trash2, Check, X } from 'lucide-react';
import { BudgetItem, Transaction } from '../types';
import { formatCurrency } from '../utils/finance';

interface BudgetManagerProps {
  budgets: BudgetItem[];
  transactions: Transaction[];
  availableCategories: string[];
  onAddBudget: (category: string, amount: number) => void;
  onUpdateBudget: (id: number, category: string, amount: number) => void;
  onDeleteBudget: (id: number) => void;
}

export default function BudgetManager({
  budgets,
  transactions,
  availableCategories,
  onAddBudget,
  onUpdateBudget,
  onDeleteBudget,
}: BudgetManagerProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [isAdding, setIsAdding] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [customMode, setCustomMode] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editCategory, setEditCategory] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const { spentByCategory, totalBudget, totalUsed, totalRemaining, overallPct } = useMemo(() => {
    const start = startOfMonth(selectedMonth);
    const end = endOfMonth(selectedMonth);
    const map: Record<string, number> = {};

    transactions.forEach((t) => {
      if (t.type === 'expense' && isWithinInterval(parseISO(t.timestamp), { start, end })) {
        map[t.category] = (map[t.category] || 0) + (Number(t.amount) || 0);
      }
    });

    const tBudget = budgets.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const tUsed = budgets.reduce((s, b) => s + (map[b.category] || 0), 0);
    return {
      spentByCategory: map,
      totalBudget: tBudget,
      totalUsed: tUsed,
      totalRemaining: tBudget - tUsed,
      overallPct: tBudget > 0 ? (tUsed / tBudget) * 100 : 0,
    };
  }, [budgets, transactions, selectedMonth]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cat = newCategory.trim();
    const amt = parseFloat(newAmount);
    if (!cat || Number.isNaN(amt) || amt < 0) return;
    onAddBudget(cat, amt);
    setNewCategory('');
    setNewAmount('');
    setCustomMode(false);
    setIsAdding(false);
  };

  const startEdit = (b: BudgetItem) => {
    setEditingId(b.id);
    setEditCategory(b.category);
    setEditAmount(String(b.amount));
  };

  const saveEdit = (id: number) => {
    const cat = editCategory.trim();
    const amt = parseFloat(editAmount);
    if (!cat || Number.isNaN(amt) || amt < 0) return;
    onUpdateBudget(id, cat, amt);
    setEditingId(null);
  };

  const unusedCategories = availableCategories.filter((c) => !budgets.some((b) => b.category === c));

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            月度预算
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
            自由管理分类预算，自动联动当月支出明细
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="hig-segmented">
            <button
              onClick={() => setSelectedMonth(subMonths(selectedMonth, 1))}
              className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
              aria-label="上个月"
            >
              <ChevronLeft size={15} strokeWidth={2} />
            </button>
            <span className="px-2.5 text-[13px] font-medium hig-num whitespace-nowrap text-[var(--hig-label)]">
              {format(selectedMonth, 'yyyy年MM月')}
            </span>
            <button
              onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))}
              className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
              aria-label="下个月"
            >
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>
          <button
            onClick={() => {
              setIsAdding(true);
              setCustomMode(unusedCategories.length === 0);
              setNewCategory(unusedCategories[0] || '');
            }}
            className="hig-btn-primary inline-flex items-center gap-1.5 min-h-[40px]"
          >
            <Plus size={16} strokeWidth={2.2} />
            <span>新增预算</span>
          </button>
        </div>
      </div>

      {/* Overview Summary */}
      <section className="hig-card space-y-4">
        <div className="grid grid-cols-3 gap-4 md:gap-6">
          <div>
            <p className="text-[12px] text-[var(--hig-label-2)]">总预算</p>
            <p className="text-[20px] md:text-[26px] font-bold tracking-tight hig-num mt-1 text-[var(--hig-label)]">
              {formatCurrency(totalBudget, 0)}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[var(--hig-label-2)]">已使用</p>
            <p className="text-[20px] md:text-[26px] font-bold tracking-tight hig-num mt-1 text-[var(--hig-label)]">
              {formatCurrency(totalUsed, 0)}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[var(--hig-label-2)]">{totalRemaining < 0 ? '已超支' : '剩余可用'}</p>
            <p className={`text-[20px] md:text-[26px] font-bold tracking-tight hig-num mt-1 ${
              totalRemaining < 0 ? 'text-[var(--hig-red-text)]' : 'text-[var(--hig-green-text)]'
            }`}>
              {formatCurrency(Math.abs(totalRemaining), 0)}
            </p>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <div className="h-2.5 bg-[var(--hig-fill)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                overallPct > 100
                  ? 'bg-[var(--hig-red)]'
                  : overallPct > 80
                    ? 'bg-[var(--hig-orange)]'
                    : 'bg-[var(--hig-accent)]'
              }`}
              style={{ width: `${Math.min(100, overallPct)}%` }}
            />
          </div>
          <p className="text-[12px] text-[var(--hig-label-2)] hig-num">
            整体使用率 {overallPct.toFixed(1)}%
            {overallPct > 100 ? ' · 已超出本月总预算' : overallPct > 80 ? ' · 接近预算上限' : ''}
          </p>
        </div>
      </section>

      {/* Add Form */}
      {isAdding && (
        <form onSubmit={handleAdd} className="hig-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-semibold text-[var(--hig-label)]">新增分类预算</h3>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="w-8 h-8 rounded-full bg-[var(--hig-fill)] flex items-center justify-center text-[var(--hig-label-2)] hover:text-[var(--hig-label)] cursor-pointer"
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium text-[var(--hig-label-2)]">预算分类</label>
                {unusedCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(!customMode);
                      setNewCategory(!customMode ? '' : unusedCategories[0]);
                    }}
                    className="text-[12px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer"
                  >
                    {customMode ? '从现有选择' : '自定义名称'}
                  </button>
                )}
              </div>
              {customMode ? (
                <input
                  type="text"
                  required
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="例如：咖啡、宠物、健身"
                  className="hig-input"
                />
              ) : (
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="hig-input"
                >
                  {unusedCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">每月预算金额 (元)</label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                placeholder="1000"
                className="hig-input hig-num"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button type="submit" className="hig-btn-primary flex-1">保存预算</button>
            <button type="button" onClick={() => setIsAdding(false)} className="hig-btn-secondary">取消</button>
          </div>
        </form>
      )}

      {/* Budget List */}
      {budgets.length === 0 ? (
        <div className="hig-card py-14 text-center text-[var(--hig-label-2)] text-[14px]">
          还没有预算分类，点击「新增预算」开始规划。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b) => {
            const used = spentByCategory[b.category] || 0;
            const remaining = b.amount - used;
            const pct = b.amount > 0 ? (used / b.amount) * 100 : used > 0 ? 100 : 0;
            const isOver = remaining < 0;
            const isEditing = editingId === b.id;

            return (
              <div key={b.id} className="hig-card space-y-3.5">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="hig-input"
                        placeholder="分类名称"
                      />
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="hig-input hig-num"
                        placeholder="预算金额"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveEdit(b.id)}
                        className="hig-btn-primary flex-1 inline-flex items-center justify-center gap-1"
                      >
                        <Check size={16} strokeWidth={2} /> 保存
                      </button>
                      <button onClick={() => setEditingId(null)} className="hig-btn-secondary">
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[16px] font-semibold truncate text-[var(--hig-label)]">{b.category}</h3>
                        <p className="text-[12px] text-[var(--hig-label-2)] hig-num mt-0.5">
                          已用 {formatCurrency(used, 2)} · 预算 {formatCurrency(b.amount, 2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => startEdit(b)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-fill)] transition-colors cursor-pointer"
                          aria-label={`编辑${b.category}预算`}
                        >
                          <Edit2 size={15} strokeWidth={1.8} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`确定要删除「${b.category}」的预算吗？`)) {
                              onDeleteBudget(b.id);
                            }
                          }}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] transition-colors cursor-pointer"
                          aria-label={`删除${b.category}预算`}
                        >
                          <Trash2 size={15} strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>

                    <div className="h-2 bg-[var(--hig-fill)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isOver
                            ? 'bg-[var(--hig-red)]'
                            : pct > 80
                              ? 'bg-[var(--hig-orange)]'
                              : 'bg-[var(--hig-accent)]'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[13px] hig-num">
                      <span className="text-[var(--hig-label-2)]">{pct.toFixed(1)}%</span>
                      <span className={isOver ? 'text-[var(--hig-red-text)] font-semibold' : 'text-[var(--hig-green-text)] font-medium'}>
                        {isOver
                          ? `超支 ${formatCurrency(Math.abs(remaining), 2)}`
                          : `剩余 ${formatCurrency(remaining, 2)}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
