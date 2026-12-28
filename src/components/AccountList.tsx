import React, { useState } from 'react';
import { Account } from '../types';
import { Plus, Wallet, Trash2, CreditCard, Banknote, Landmark } from 'lucide-react';
import { formatCurrency } from '../utils/finance';

interface AccountListProps {
  accounts: Account[];
  onAdd: (name: string, balance: number, icon: string) => void;
  onDelete: (id: number) => void;
}

const ICONS = ['Wallet', 'CreditCard', 'Banknote', 'Landmark'];

export default function AccountList({ accounts, onAdd, onDelete }: AccountListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [icon, setIcon] = useState('Wallet');

  const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name.trim(), parseFloat(balance) || 0, icon);
    setName('');
    setBalance('');
    setIsAdding(false);
  };

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Wallet': return Wallet;
      case 'CreditCard': return CreditCard;
      case 'Banknote': return Banknote;
      case 'Landmark': return Landmark;
      default: return Wallet;
    }
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            账户
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1 hig-num">
            合计 {formatCurrency(totalBalance)} · 自动同步总览与失业模拟
          </p>
        </div>
        <button
          onClick={() => setIsAdding(true)}
          className="hig-btn-primary inline-flex items-center gap-1.5 min-h-[42px] self-start sm:self-auto"
        >
          <Plus size={17} strokeWidth={2.2} />
          <span>添加账户</span>
        </button>
      </div>

      {isAdding && (
        <section className="hig-card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[var(--hig-label-2)]">账户名称</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：招商银行、支付宝"
                  className="hig-input"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[var(--hig-label-2)]">初始余额 (元)</label>
                <input
                  type="number"
                  step="0.01"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="0.00"
                  className="hig-input hig-num"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--hig-label-2)]">图标</label>
              <div className="flex gap-2.5">
                {ICONS.map((i) => {
                  const IconComp = getIcon(i);
                  const active = icon === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setIcon(i)}
                      className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--hig-accent-soft)] text-[var(--hig-accent)] ring-1 ring-[var(--hig-accent)]'
                          : 'bg-[var(--hig-fill)] text-[var(--hig-label-2)] hover:text-[var(--hig-label)]'
                      }`}
                    >
                      <IconComp size={20} strokeWidth={1.8} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button type="submit" className="hig-btn-primary flex-1">保存账户</button>
              <button type="button" onClick={() => setIsAdding(false)} className="hig-btn-secondary">
                取消
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((acc) => {
          const IconComp = getIcon(acc.icon);
          return (
            <div key={acc.id} className="hig-card flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 bg-[var(--hig-fill)] text-[var(--hig-label)] rounded-[12px] flex items-center justify-center shrink-0">
                  <IconComp size={21} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-medium text-[var(--hig-label)] truncate">{acc.name}</h3>
                  <p className="text-[22px] font-bold tracking-tight hig-num text-[var(--hig-label)] mt-0.5 truncate">
                    {formatCurrency(acc.balance)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onDelete(acc.id)}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] transition-colors cursor-pointer shrink-0"
                aria-label={`删除${acc.name}`}
              >
                <Trash2 size={16} strokeWidth={1.8} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
