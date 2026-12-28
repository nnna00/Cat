import React, { useState } from 'react';
import { X, Calendar, Wallet, Tag, FileText, Target } from 'lucide-react';
import { Account, Goal, Transaction } from '../types';
import { format, parseISO } from 'date-fns';

interface TransactionFormProps {
  accounts: Account[];
  goals: Goal[];
  expenseCategories: string[];
  incomeCategories: string[];
  initialGoalId?: number | null;
  initialDate?: string | null;
  editingTransaction?: Transaction | null;
  onAddCustomCategory: (type: 'income' | 'expense', name: string) => void;
  onSave: (payload: {
    id?: number;
    amount: number;
    type: 'income' | 'expense';
    category: string;
    timestamp: string;
    account_id: number;
    note: string;
    goal_id: number | null;
  }) => void;
  onClose: () => void;
}

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return format(new Date(), "yyyy-MM-dd'T'HH:mm");
  try {
    return format(parseISO(iso), "yyyy-MM-dd'T'HH:mm");
  } catch {
    return format(new Date(), "yyyy-MM-dd'T'HH:mm");
  }
}

export default function TransactionForm({
  accounts,
  goals,
  expenseCategories,
  incomeCategories,
  initialGoalId,
  initialDate,
  editingTransaction,
  onAddCustomCategory,
  onSave,
  onClose,
}: TransactionFormProps) {
  const isEditing = Boolean(editingTransaction);

  const [type, setType] = useState<'income' | 'expense'>(editingTransaction?.type || 'expense');
  const [amount, setAmount] = useState(editingTransaction ? String(editingTransaction.amount) : '');
  const [category, setCategory] = useState<string>(
    editingTransaction?.category || (initialGoalId ? '攒钱' : '餐饮')
  );
  const [accountId, setAccountId] = useState<number>(
    editingTransaction?.account_id || accounts[0]?.id || 0
  );
  const [goalId, setGoalId] = useState<number | null>(
    editingTransaction ? (editingTransaction.goal_id ?? null) : (initialGoalId || null)
  );
  const [timestamp, setTimestamp] = useState(() => {
    if (editingTransaction?.timestamp) return toLocalDateTimeInput(editingTransaction.timestamp);
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      return `${initialDate}T${format(new Date(), 'HH:mm')}`;
    }
    return format(new Date(), "yyyy-MM-dd'T'HH:mm");
  });
  const [note, setNote] = useState(editingTransaction?.note || '');

  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const availableCategories = type === 'expense' ? expenseCategories : incomeCategories;
  const activeGoals = goals.filter((g) => g.status === 'active' || g.id === goalId);

  const handleTypeChange = (nextType: 'income' | 'expense') => {
    setType(nextType);
    const nextList = nextType === 'expense' ? expenseCategories : incomeCategories;
    if (!nextList.includes(category)) {
      setCategory(nextList[0] || '其他');
    }
  };

  const handleCreateCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    onAddCustomCategory(type, trimmed);
    setCategory(trimmed);
    setNewCatName('');
    setAddingCat(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0 || !accountId) return;

    const normalizedTimestamp = timestamp.length === 16 ? `${timestamp}:00` : timestamp;
    onSave({
      id: editingTransaction?.id,
      amount: parsedAmount,
      type,
      category: category.trim() || '其他',
      timestamp: normalizedTimestamp,
      account_id: accountId,
      note: note.trim(),
      goal_id: goalId,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/35 backdrop-blur-[4px]"
        aria-hidden="true"
      />
      <div className="relative hig-sheet rounded-t-[24px] sm:rounded-[20px] w-full max-w-md overflow-hidden max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-9 h-1 bg-[var(--hig-fill-strong)] rounded-full mx-auto mt-2.5 shrink-0" />
        <div className="px-6 py-3.5 border-b hig-divider flex items-center justify-between shrink-0">
          <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">
            {isEditing ? '编辑账单' : '记一笔'}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] cursor-pointer"
            aria-label="关闭"
          >
            <X size={17} strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto pb-safe">
          {/* Native iOS Segmented Type Toggle */}
          <div className="hig-segmented w-full">
            <button
              type="button"
              data-active={type === 'expense'}
              onClick={() => handleTypeChange('expense')}
              className="hig-segmented-btn flex-1 py-2 text-[14px] min-h-[38px]"
            >
              支出
            </button>
            <button
              type="button"
              data-active={type === 'income'}
              onClick={() => handleTypeChange('income')}
              className="hig-segmented-btn flex-1 py-2 text-[14px] min-h-[38px]"
            >
              收入
            </button>
          </div>

          {/* Clean Prominent Amount Input */}
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">金额</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-medium text-[var(--hig-label-3)]">
                ¥
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus={!isEditing}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="hig-input pl-10 pr-4 py-3.5 text-[30px] font-bold tracking-tight hig-num rounded-[14px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Category */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1">
                  <Tag size={12} strokeWidth={1.8} /> 分类
                </label>
                <button
                  type="button"
                  onClick={() => setAddingCat(!addingCat)}
                  className="text-[12px] text-[var(--hig-accent)] hover:opacity-80 cursor-pointer"
                >
                  {addingCat ? '取消' : '自定义'}
                </button>
              </div>
              {addingCat ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateCategory();
                      }
                    }}
                    placeholder="新分类"
                    className="hig-input py-2 px-2.5 text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    className="px-3 rounded-[10px] bg-[var(--hig-accent)] text-white text-[13px] font-semibold cursor-pointer shrink-0"
                  >
                    加
                  </button>
                </div>
              ) : (
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="hig-input"
                >
                  {!availableCategories.includes(category) && (
                    <option value={category}>{category}</option>
                  )}
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Account */}
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1">
                <Wallet size={12} strokeWidth={1.8} /> 账户
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(parseInt(e.target.value, 10))}
                className="hig-input"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>{acc.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Timestamp */}
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1">
              <Calendar size={12} strokeWidth={1.8} /> 日期时间
            </label>
            <input
              type="datetime-local"
              required
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="hig-input hig-num"
            />
          </div>

          {/* Goal Link */}
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1">
              <Target size={12} strokeWidth={1.8} /> 关联储蓄目标（可选）
            </label>
            <select
              value={goalId || ''}
              onChange={(e) => {
                const val = e.target.value;
                setGoalId(val ? parseInt(val, 10) : null);
                if (val && availableCategories.includes('攒钱')) {
                  setCategory('攒钱');
                }
              }}
              className="hig-input"
            >
              <option value="">不关联目标</option>
              {activeGoals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.name}（已攒 ¥{goal.current_amount.toLocaleString()}）
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--hig-label-3)]">
              关联后：支出增加目标进度，收入减少目标进度。
            </p>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1">
              <FileText size={12} strokeWidth={1.8} /> 备注
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="添加备注（可选）"
              className="hig-input min-h-[68px] resize-none"
            />
          </div>

          <button type="submit" className="w-full hig-btn-primary py-3.5 text-[16px] min-h-[48px] mt-1">
            {isEditing ? '保存修改' : '确认入账'}
          </button>
        </form>
      </div>
    </div>
  );
}
