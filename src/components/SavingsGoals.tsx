import React, { useState } from 'react';
import { Goal } from '../types';
import { Plus, Trash2, CheckCircle2, X, Edit2, Target } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatCurrency } from '../utils/finance';

interface SavingsGoalsProps {
  goals: Goal[];
  onAddTransaction: (goalId: number) => void;
  onAddGoal: (payload: { name: string; target_amount: number; current_amount: number; deadline?: string }) => void;
  onUpdateGoal: (id: number, payload: { name: string; target_amount: number; current_amount: number; deadline?: string }) => void;
  onDeleteGoal: (id: number) => void;
}

export default function SavingsGoals({
  goals,
  onAddTransaction,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
}: SavingsGoalsProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('');
  const [deadline, setDeadline] = useState('');

  const totalTarget = goals.reduce((s, g) => s + (Number(g.target_amount) || 0), 0);
  const totalCurrent = goals.reduce((s, g) => s + (Number(g.current_amount) || 0), 0);
  const totalPct = totalTarget > 0 ? Math.min(100, (totalCurrent / totalTarget) * 100) : 0;

  const openCreate = () => {
    setEditingGoal(null);
    setName('');
    setTarget('');
    setCurrent('');
    setDeadline('');
    setModalOpen(true);
  };

  const openEdit = (g: Goal) => {
    setEditingGoal(g);
    setName(g.name);
    setTarget(String(g.target_amount));
    setCurrent(String(g.current_amount));
    setDeadline(g.deadline || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = parseFloat(target);
    const currentNum = parseFloat(current) || 0;
    if (!name.trim() || Number.isNaN(targetNum) || targetNum <= 0) return;

    if (editingGoal) {
      onUpdateGoal(editingGoal.id, {
        name: name.trim(),
        target_amount: targetNum,
        current_amount: Math.max(0, currentNum),
        deadline: deadline || undefined,
      });
    } else {
      onAddGoal({
        name: name.trim(),
        target_amount: targetNum,
        current_amount: Math.max(0, currentNum),
        deadline: deadline || undefined,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            储蓄目标
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
            清晰跟踪多个目标进度，支持直接通过记账存入
          </p>
        </div>
        <button
          onClick={openCreate}
          className="hig-btn-primary inline-flex items-center gap-1.5 min-h-[42px] self-start sm:self-auto"
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>新建目标</span>
        </button>
      </div>

      {goals.length > 0 && (
        <section className="hig-card space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[13px] text-[var(--hig-label-2)]">全部目标总进度 · {goals.length} 项</span>
            <span className="text-[15px] font-semibold hig-num text-[var(--hig-label)]">
              {formatCurrency(totalCurrent, 0)} / {formatCurrency(totalTarget, 0)}（{totalPct.toFixed(1)}%）
            </span>
          </div>
          <div className="h-2.5 bg-[var(--hig-fill)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--hig-accent)] rounded-full transition-all duration-300"
              style={{ width: `${totalPct}%` }}
            />
          </div>
        </section>
      )}

      {goals.length === 0 ? (
        <div className="hig-card py-16 text-center space-y-3">
          <Target size={32} strokeWidth={1.5} className="mx-auto text-[var(--hig-label-3)]" />
          <p className="text-[14px] text-[var(--hig-label-2)]">还没有储蓄目标，点击「新建目标」开始计划。</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const progress = goal.target_amount > 0 ? Math.min((goal.current_amount / goal.target_amount) * 100, 100) : 0;
            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
            const isCompleted = goal.status === 'completed' || goal.current_amount >= goal.target_amount;

            return (
              <motion.div key={goal.id} layout className="hig-card flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${
                        isCompleted
                          ? 'bg-[var(--hig-green-soft)] text-[var(--hig-green-text)]'
                          : 'bg-[var(--hig-accent-soft)] text-[var(--hig-accent)]'
                      }`}
                    >
                      {isCompleted ? <CheckCircle2 size={20} strokeWidth={1.9} /> : <Target size={20} strokeWidth={1.9} />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[16px] font-semibold truncate text-[var(--hig-label)]">{goal.name}</h3>
                      <p className="text-[12px] text-[var(--hig-label-2)] hig-num mt-0.5">
                        目标 {formatCurrency(goal.target_amount, 0)}
                        {goal.deadline ? ` · 截止 ${goal.deadline}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEdit(goal)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-fill)] transition-colors cursor-pointer"
                      aria-label={`编辑${goal.name}`}
                    >
                      <Edit2 size={15} strokeWidth={1.8} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`确定要删除「${goal.name}」吗？`)) {
                          onDeleteGoal(goal.id);
                        }
                      }}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] transition-colors cursor-pointer"
                      aria-label={`删除${goal.name}`}
                    >
                      <Trash2 size={15} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                {/* Clean Progress Metric */}
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[28px] font-bold tracking-tight hig-num text-[var(--hig-label)]">
                      {progress.toFixed(1)}%
                    </span>
                    <span className={`text-[13px] font-medium hig-num ${
                      isCompleted ? 'text-[var(--hig-green-text)]' : 'text-[var(--hig-label-2)]'
                    }`}>
                      {isCompleted ? '已达成' : `还差 ${formatCurrency(remaining, 0)}`}
                    </span>
                  </div>
                  <div className="h-2.5 bg-[var(--hig-fill)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full ${
                        isCompleted ? 'bg-[var(--hig-green)]' : 'bg-[var(--hig-accent)]'
                      }`}
                    />
                  </div>
                  <p className="text-[12px] text-[var(--hig-label-2)] hig-num">
                    已存 {formatCurrency(goal.current_amount, 0)} / {formatCurrency(goal.target_amount, 0)}
                  </p>
                </div>

                <button
                  onClick={() => onAddTransaction(goal.id)}
                  className="w-full hig-btn-secondary py-2.5 inline-flex items-center justify-center gap-1.5 min-h-[42px] text-[14px]"
                >
                  <Plus size={15} strokeWidth={2.2} />
                  <span>记账存入</span>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Auxiliary Layer: Goal Modal Sheet */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/35 backdrop-blur-[4px]"
            />
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative hig-sheet rounded-t-[24px] sm:rounded-[20px] w-full max-w-md overflow-hidden"
            >
              <div className="sm:hidden w-9 h-1 bg-[var(--hig-fill-strong)] rounded-full mx-auto mt-2.5" />
              <div className="px-6 py-4 border-b hig-divider flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[var(--hig-label)]">
                  {editingGoal ? '编辑储蓄目标' : '新建储蓄目标'}
                </h2>
                <button
                  onClick={() => setModalOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] cursor-pointer"
                  aria-label="关闭"
                >
                  <X size={17} strokeWidth={2} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-4 pb-safe">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">目标名称</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：应急备用金、新房家电"
                    className="hig-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--hig-label-2)]">目标金额 (元)</label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="0.01"
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                      placeholder="10000"
                      className="hig-input hig-num"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--hig-label-2)]">当前存款 (元)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={current}
                      onChange={(e) => setCurrent(e.target.value)}
                      placeholder="0"
                      className="hig-input hig-num"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">目标截止日期（可选）</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="hig-input hig-num"
                  />
                </div>
                <button type="submit" className="w-full hig-btn-primary py-3 min-h-[46px] mt-1">
                  {editingGoal ? '保存修改' : '创建目标'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
