import React, { useState, useEffect, useMemo } from 'react';
import Layout from './components/Layout';
import HomeDashboard from './components/HomeDashboard';
import TransactionList from './components/TransactionList';
import TransactionForm from './components/TransactionForm';
import AccountList from './components/AccountList';
import BudgetManager from './components/BudgetManager';
import SavingsGoals from './components/SavingsGoals';
import NewHomeModule from './components/NewHomeModule';
import MortgageModule from './components/MortgageModule';
import UnemploymentSimulator from './components/UnemploymentSimulator';
import ChatInterface from './components/ChatInterface';
import Reports from './components/Reports';
import SettingsView from './components/SettingsView';
import CalendarCheckIn from './components/CalendarCheckIn';
import AnimatedCat from './components/AnimatedCat';
import {
  AppSettings,
  Character,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  HomePlanData,
  LedgerStore,
  MortgageConfig,
  Transaction,
  UnemploymentConfig,
} from './types';
import {
  createDefaultStore,
  enrichTransactions,
  loadInitialStore,
  saveStore,
} from './utils/storage';
import { formatCurrency } from './utils/finance';
import { Plus, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, isWithinInterval, addMonths, subMonths, parseISO } from 'date-fns';
import { motion } from 'motion/react';

export default function App() {
  const [store, setStore] = useState<LedgerStore | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null);

  // Transaction modal state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [preSelectedGoalId, setPreSelectedGoalId] = useState<number | null>(null);
  const [preSelectedDate, setPreSelectedDate] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Ledger filtering state
  const [currentFilterMonth, setCurrentFilterMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadInitialStore().then((loaded) => {
      if (!mounted) return;
      setStore(loaded);
      if (loaded.characters.length > 0) {
        setSelectedCharacterId(loaded.characters[0].id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist every update cleanly to localStorage
  const updateStore = (updater: (prev: LedgerStore) => LedgerStore) => {
    setStore((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveStore(next);
      return next;
    });
  };

  const enrichedTransactions = useMemo(() => {
    if (!store) return [];
    return enrichTransactions(store);
  }, [store]);

  const expenseCategories = useMemo(() => {
    const custom = store?.customCategories.expense || [];
    return Array.from(new Set([...DEFAULT_EXPENSE_CATEGORIES, ...custom]));
  }, [store?.customCategories.expense]);

  const incomeCategories = useMemo(() => {
    const custom = store?.customCategories.income || [];
    return Array.from(new Set([...DEFAULT_INCOME_CATEGORIES, ...custom]));
  }, [store?.customCategories.income]);

  const filteredTransactions = useMemo(() => {
    if (selectedCalendarDate) {
      return enrichedTransactions.filter(
        (t) => format(parseISO(t.timestamp), 'yyyy-MM-dd') === selectedCalendarDate
      );
    }
    const start = startOfMonth(currentFilterMonth);
    const end = endOfMonth(currentFilterMonth);
    return enrichedTransactions.filter((t) =>
      isWithinInterval(parseISO(t.timestamp), { start, end })
    );
  }, [enrichedTransactions, currentFilterMonth, selectedCalendarDate]);

  const ledgerMonthSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    filteredTransactions.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);

  // Modal helpers
  const openAddTransaction = (goalId?: number, dateOverride?: string | null) => {
    setEditingTx(null);
    setPreSelectedGoalId(goalId || null);
    setPreSelectedDate(dateOverride || null);
    setIsTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setPreSelectedGoalId(null);
    setPreSelectedDate(null);
    setEditingTx(tx);
    setIsTxModalOpen(true);
  };

  // --- CRUD Handlers (pure localStorage state, zero backend needed) ---

  const handleSaveTransaction = (payload: {
    id?: number;
    amount: number;
    type: 'income' | 'expense';
    category: string;
    timestamp: string;
    account_id: number;
    note: string;
    goal_id: number | null;
  }) => {
    updateStore((prev) => {
      let accounts = [...prev.accounts];
      let goals = [...prev.goals];
      let transactions = [...prev.transactions];
      let nextTxId = prev.nextIds.transactions;

      const applyEffect = (tx: { amount: number; type: 'income' | 'expense'; account_id: number; goal_id?: number | null }, sign: 1 | -1) => {
        const accDelta = (tx.type === 'income' ? tx.amount : -tx.amount) * sign;
        accounts = accounts.map((a) =>
          a.id === tx.account_id ? { ...a, balance: Number((a.balance + accDelta).toFixed(2)) } : a
        );
        if (tx.goal_id) {
          const goalDelta = (tx.type === 'expense' ? tx.amount : -tx.amount) * sign;
          goals = goals.map((g) => {
            if (g.id !== tx.goal_id) return g;
            const nextAmt = Math.max(0, Number((g.current_amount + goalDelta).toFixed(2)));
            return {
              ...g,
              current_amount: nextAmt,
              status: nextAmt >= g.target_amount ? 'completed' : 'active',
            };
          });
        }
      };

      if (payload.id) {
        const existing = transactions.find((t) => t.id === payload.id);
        if (existing) {
          applyEffect(existing, -1);
          const updated: Transaction = {
            ...existing,
            amount: payload.amount,
            type: payload.type,
            category: payload.category,
            timestamp: payload.timestamp,
            account_id: payload.account_id,
            note: payload.note,
            goal_id: payload.goal_id,
          };
          applyEffect(updated, 1);
          transactions = transactions.map((t) => (t.id === payload.id ? updated : t));
        }
      } else {
        const created: Transaction = {
          id: nextTxId,
          amount: payload.amount,
          type: payload.type,
          category: payload.category,
          timestamp: payload.timestamp,
          account_id: payload.account_id,
          note: payload.note,
          goal_id: payload.goal_id,
        };
        nextTxId += 1;
        applyEffect(created, 1);
        transactions = [created, ...transactions];
      }

      return {
        ...prev,
        accounts,
        goals,
        transactions,
        nextIds: { ...prev.nextIds, transactions: nextTxId },
      };
    });
  };

  const handleDeleteTransaction = (id: number) => {
    if (!confirm('确定要删除这笔记录吗？')) return;
    updateStore((prev) => {
      const target = prev.transactions.find((t) => t.id === id);
      if (!target) return prev;

      const accDelta = target.type === 'income' ? -target.amount : target.amount;
      const accounts = prev.accounts.map((a) =>
        a.id === target.account_id ? { ...a, balance: Number((a.balance + accDelta).toFixed(2)) } : a
      );

      let goals = prev.goals;
      if (target.goal_id) {
        const goalDelta = target.type === 'expense' ? -target.amount : target.amount;
        goals = prev.goals.map((g) => {
          if (g.id !== target.goal_id) return g;
          const nextAmt = Math.max(0, Number((g.current_amount + goalDelta).toFixed(2)));
          return {
            ...g,
            current_amount: nextAmt,
            status: nextAmt >= g.target_amount ? 'completed' : 'active',
          };
        });
      }

      return {
        ...prev,
        accounts,
        goals,
        transactions: prev.transactions.filter((t) => t.id !== id),
      };
    });
  };

  const handleAddCustomCategory = (type: 'income' | 'expense', name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    updateStore((prev) => {
      const existing = prev.customCategories[type];
      if (existing.includes(trimmed)) return prev;
      return {
        ...prev,
        customCategories: {
          ...prev.customCategories,
          [type]: [...existing, trimmed],
        },
      };
    });
  };

  const handleAddAccount = (name: string, balance: number, icon: string) => {
    updateStore((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        {
          id: prev.nextIds.accounts,
          name,
          balance,
          icon,
          created_at: new Date().toISOString(),
        },
      ],
      nextIds: { ...prev.nextIds, accounts: prev.nextIds.accounts + 1 },
    }));
  };

  const handleDeleteAccount = (id: number) => {
    if (!confirm('确定要删除这个账户吗？')) return;
    updateStore((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
  };

  const handleAddBudget = (category: string, amount: number) => {
    updateStore((prev) => ({
      ...prev,
      budgets: [...prev.budgets, { id: prev.nextIds.budgets, category, amount }],
      nextIds: { ...prev.nextIds, budgets: prev.nextIds.budgets + 1 },
    }));
  };

  const handleUpdateBudget = (id: number, category: string, amount: number) => {
    updateStore((prev) => ({
      ...prev,
      budgets: prev.budgets.map((b) => (b.id === id ? { ...b, category, amount } : b)),
    }));
  };

  const handleDeleteBudget = (id: number) => {
    updateStore((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
  };

  const handleAddGoal = (payload: { name: string; target_amount: number; current_amount: number; deadline?: string }) => {
    updateStore((prev) => ({
      ...prev,
      goals: [
        {
          id: prev.nextIds.goals,
          name: payload.name,
          target_amount: payload.target_amount,
          current_amount: payload.current_amount,
          deadline: payload.deadline,
          icon: 'Fish',
          status: payload.current_amount >= payload.target_amount ? 'completed' : 'active',
          created_at: new Date().toISOString(),
        },
        ...prev.goals,
      ],
      nextIds: { ...prev.nextIds, goals: prev.nextIds.goals + 1 },
    }));
  };

  const handleUpdateGoal = (id: number, payload: { name: string; target_amount: number; current_amount: number; deadline?: string }) => {
    updateStore((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              name: payload.name,
              target_amount: payload.target_amount,
              current_amount: payload.current_amount,
              deadline: payload.deadline,
              status: payload.current_amount >= payload.target_amount ? 'completed' : 'active',
            }
          : g
      ),
    }));
  };

  const handleDeleteGoal = (id: number) => {
    updateStore((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  };

  const handleUpdateHomePlan = (nextHomePlan: HomePlanData, nextCostItemId?: number) => {
    updateStore((prev) => ({
      ...prev,
      homePlan: nextHomePlan,
      nextIds: nextCostItemId ? { ...prev.nextIds, costItems: nextCostItemId } : prev.nextIds,
    }));
  };

  const handleUpdateMortgage = (nextMortgage: MortgageConfig) => {
    updateStore((prev) => ({ ...prev, mortgage: nextMortgage }));
  };

  const handleUpdateUnemployment = (nextConfig: UnemploymentConfig) => {
    updateStore((prev) => ({ ...prev, unemployment: nextConfig }));
  };

  const handleAddCharacter = (char: Partial<Character>) => {
    const newId = store?.nextIds.characters || 2;
    updateStore((prev) => ({
      ...prev,
      characters: [
        ...prev.characters,
        {
          id: prev.nextIds.characters,
          name: char.name || '小黑猫',
          description: char.description || '',
          personality: char.personality || '',
          greeting: char.greeting || '喵~',
          avatar: char.avatar || '',
          created_at: new Date().toISOString(),
        },
      ],
      nextIds: { ...prev.nextIds, characters: prev.nextIds.characters + 1 },
    }));
    setSelectedCharacterId(newId);
  };

  const handleUpdateCharacter = (id: number, char: Partial<Character>) => {
    updateStore((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === id ? { ...c, ...char } : c)),
    }));
  };

  const handleDeleteCharacter = (id: number) => {
    updateStore((prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== id),
      messages: prev.messages.filter((m) => m.character_id !== id),
    }));
  };

  const handleAddMessage = (characterId: number, role: 'user' | 'assistant', content: string) => {
    updateStore((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: prev.nextIds.messages,
          character_id: characterId,
          role,
          content,
          timestamp: new Date().toISOString(),
        },
      ],
      nextIds: { ...prev.nextIds, messages: prev.nextIds.messages + 1 },
    }));
  };

  const handleUpdateSettings = (nextSettings: AppSettings) => {
    updateStore((prev) => ({ ...prev, settings: nextSettings }));
  };

  const handleImportStore = (nextStore: LedgerStore) => {
    saveStore(nextStore);
    setStore(nextStore);
    if (nextStore.characters.length > 0) {
      setSelectedCharacterId(nextStore.characters[0].id);
    }
  };

  const handleResetAll = () => {
    const fresh = createDefaultStore();
    saveStore(fresh);
    setStore(fresh);
    setSelectedCharacterId(fresh.characters[0]?.id || null);
  };

  if (!store) {
    return (
      <div className="min-h-screen bg-[var(--hig-bg)] flex flex-col items-center justify-center gap-4 text-[var(--hig-label)]">
        <AnimatedCat size={52} />
        <p className="text-[15px] font-medium text-[var(--hig-label-2)]">正在加载账本…</p>
      </div>
    );
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {activeTab === 'home' && (
        <HomeDashboard
          accounts={store.accounts}
          transactions={enrichedTransactions}
          goals={store.goals}
          budgets={store.budgets}
          mortgage={store.mortgage}
          homePlan={store.homePlan}
          onNavigate={setActiveTab}
          onAddTransaction={openAddTransaction}
        />
      )}

      {activeTab === 'ledger' && (
        <div className="space-y-5 md:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
                记账
              </h2>
              <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
                按日查看收支与打卡记录，选中日期后记一笔将自动填入该日
              </p>
            </div>
            <button
              onClick={() => openAddTransaction(undefined, selectedCalendarDate)}
              className="hig-btn-primary inline-flex items-center justify-center gap-1.5 min-h-[44px] self-start sm:self-auto"
            >
              <Plus size={17} strokeWidth={2.2} />
              <span>{selectedCalendarDate ? `记一笔 · ${selectedCalendarDate.slice(5)}` : '记一笔'}</span>
            </button>
          </div>

          <CalendarCheckIn
            currentMonth={currentFilterMonth}
            onMonthChange={setCurrentFilterMonth}
            transactions={enrichedTransactions}
            selectedDate={selectedCalendarDate}
            onSelectDate={setSelectedCalendarDate}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] hig-num">
              <span className="font-semibold text-[var(--hig-label)]">
                {selectedCalendarDate ? selectedCalendarDate : format(currentFilterMonth, 'yyyy年MM月')}
              </span>
              <span className="text-[var(--hig-green-text)] font-medium">
                收入 +{formatCurrency(ledgerMonthSummary.income)}
              </span>
              <span className="text-[var(--hig-label-2)] font-medium">
                支出 -{formatCurrency(ledgerMonthSummary.expense)}
              </span>
              <span className={`font-medium ${ledgerMonthSummary.net >= 0 ? 'text-[var(--hig-label)]' : 'text-[var(--hig-red-text)]'}`}>
                结余 {formatCurrency(ledgerMonthSummary.net)}
              </span>
            </div>

            {!selectedCalendarDate && (
              <div className="hig-segmented self-start sm:self-auto">
                <button
                  onClick={() => setCurrentFilterMonth(subMonths(currentFilterMonth, 1))}
                  className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
                  aria-label="上个月"
                >
                  <ChevronLeft size={15} strokeWidth={2} />
                </button>
                <div className="px-2.5 flex items-center gap-1.5 text-[13px] font-medium hig-num whitespace-nowrap text-[var(--hig-label)]">
                  <CalendarIcon size={13} strokeWidth={1.8} className="text-[var(--hig-label-2)]" />
                  <span>{format(currentFilterMonth, 'yyyy年MM月')}</span>
                </div>
                <button
                  onClick={() => setCurrentFilterMonth(addMonths(currentFilterMonth, 1))}
                  className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
                  aria-label="下个月"
                >
                  <ChevronRight size={15} strokeWidth={2} />
                </button>
              </div>
            )}
          </div>

          <TransactionList
            transactions={filteredTransactions}
            onEdit={openEditTransaction}
            onDelete={handleDeleteTransaction}
          />
        </div>
      )}

      {activeTab === 'budget' && (
        <BudgetManager
          budgets={store.budgets}
          transactions={enrichedTransactions}
          availableCategories={expenseCategories}
          onAddBudget={handleAddBudget}
          onUpdateBudget={handleUpdateBudget}
          onDeleteBudget={handleDeleteBudget}
        />
      )}

      {activeTab === 'goals' && (
        <SavingsGoals
          goals={store.goals}
          onAddTransaction={openAddTransaction}
          onAddGoal={handleAddGoal}
          onUpdateGoal={handleUpdateGoal}
          onDeleteGoal={handleDeleteGoal}
        />
      )}

      {activeTab === 'home-plan' && (
        <NewHomeModule
          homePlan={store.homePlan}
          mortgage={store.mortgage}
          nextCostItemId={store.nextIds.costItems}
          onUpdateHomePlan={handleUpdateHomePlan}
          onUpdateMortgage={handleUpdateMortgage}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'mortgage' && (
        <MortgageModule
          mortgage={store.mortgage}
          onUpdateMortgage={handleUpdateMortgage}
        />
      )}

      {activeTab === 'unemployment' && (
        <UnemploymentSimulator
          accounts={store.accounts}
          mortgage={store.mortgage}
          homePlan={store.homePlan}
          config={store.unemployment}
          onUpdateConfig={handleUpdateUnemployment}
        />
      )}

      {activeTab === 'accounts' && (
        <AccountList
          accounts={store.accounts}
          onAdd={handleAddAccount}
          onDelete={handleDeleteAccount}
        />
      )}

      {activeTab === 'reports' && <Reports transactions={enrichedTransactions} />}

      {activeTab === 'chat' && (
        <ChatInterface
          characters={store.characters}
          messages={store.messages}
          accounts={store.accounts}
          transactions={enrichedTransactions}
          goals={store.goals}
          mortgage={store.mortgage}
          settings={store.settings}
          selectedCharacterId={selectedCharacterId}
          onSelectCharacter={setSelectedCharacterId}
          onAddCharacter={handleAddCharacter}
          onDeleteCharacter={handleDeleteCharacter}
          onUpdateCharacter={handleUpdateCharacter}
          onAddMessage={handleAddMessage}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          store={store}
          onUpdateSettings={handleUpdateSettings}
          onImportStore={handleImportStore}
          onResetAll={handleResetAll}
        />
      )}

      {isTxModalOpen && (
        <TransactionForm
          accounts={store.accounts}
          goals={store.goals}
          expenseCategories={expenseCategories}
          incomeCategories={incomeCategories}
          initialGoalId={preSelectedGoalId}
          initialDate={preSelectedDate}
          editingTransaction={editingTx}
          onAddCustomCategory={handleAddCustomCategory}
          onSave={handleSaveTransaction}
          onClose={() => {
            setIsTxModalOpen(false);
            setPreSelectedGoalId(null);
            setPreSelectedDate(null);
            setEditingTx(null);
          }}
        />
      )}
    </Layout>
  );
}
