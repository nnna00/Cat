import {
  Account,
  BudgetItem,
  Character,
  Goal,
  HomePlanData,
  LedgerStore,
  Message,
  MortgageConfig,
  Transaction,
  UnemploymentConfig,
} from '../types';

export const STORAGE_KEY = 'kuroneko_ledger_store_v1';
export const CURRENT_SCHEMA_VERSION = 2;

export const DEFAULT_HOME_PLAN: HomePlanData = {
  housePrice: 0,
  parkingPrice: 0,
  area: 0,
  moveInCosts: [
    { id: 1, name: '装修费用', amount: 0, note: '硬装/施工/材料' },
    { id: 2, name: '家电费用', amount: 0, note: '空调/冰箱/洗衣机等' },
    { id: 3, name: '家具软装', amount: 0, note: '沙发/床/窗帘等' },
    { id: 4, name: '其他费用', amount: 0, note: '税费/中介/开荒保洁等' },
  ],
  monthlyFixedCosts: [
    { id: 101, name: '物业费', amount: 0, note: '每月固定' },
    { id: 102, name: '车位管理费', amount: 0, note: '每月固定' },
    { id: 103, name: '水电燃气费', amount: 0, note: '月均预估' },
  ],
};

export const DEFAULT_MORTGAGE: MortgageConfig = {
  principal: 600000,
  totalMonths: 360,
  annualRate: 2.85,
  paidMonths: 0,
  firstPaymentMonth: '',
  paymentDay: 20,
  autoCalcPaidMonths: true,
  providentFundOffset: 1500,
  monthlyExtra: 0,
  annualExtra: 0,
  relativeLoanTotal: 0,
  relativeLoanPaid: 0,
};

export const DEFAULT_UNEMPLOYMENT: UnemploymentConfig = {
  useLiveSavings: true,
  customSavings: 0,
  monthlyLiving: 2500,
  useLiveMortgage: true,
  customMortgage: 0,
  useLiveFixed: true,
  customFixed: 0,
  safetyMonths: 6,
};

export const DEFAULT_CHARACTER: Character = {
  id: 1,
  name: 'Kuro',
  description: '一只超级可爱的卡通小黑猫，喜欢帮你数钱。',
  personality: '活泼、软萌、偶尔会撒娇。是你的贴心财务管家。',
  greeting: '喵~ 我是你的卡通财务小助手！今天也要元气满满地记账哦！',
  avatar: 'https://img.icons8.com/bubbles/200/cat.png',
  created_at: new Date().toISOString(),
};

export const DEFAULT_ACCOUNT: Account = {
  id: 1,
  name: '现金',
  balance: 0,
  icon: 'Wallet',
  created_at: new Date().toISOString(),
};

export const DEFAULT_BUDGETS: BudgetItem[] = [
  { id: 1, category: '餐饮', amount: 1500 },
  { id: 2, category: '交通', amount: 300 },
  { id: 3, category: '购物', amount: 800 },
  { id: 4, category: '娱乐', amount: 400 },
];

export function createDefaultStore(): LedgerStore {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts: [DEFAULT_ACCOUNT],
    transactions: [],
    characters: [DEFAULT_CHARACTER],
    messages: [],
    goals: [],
    budgets: DEFAULT_BUDGETS,
    customCategories: {
      expense: [],
      income: [],
    },
    homePlan: DEFAULT_HOME_PLAN,
    mortgage: DEFAULT_MORTGAGE,
    unemployment: DEFAULT_UNEMPLOYMENT,
    settings: {
      GEMINI_API_KEY: '',
      GEMINI_MODEL: 'gemini-3-flash-preview',
    },
    nextIds: {
      accounts: 2,
      transactions: 1,
      characters: 2,
      messages: 1,
      goals: 1,
      budgets: 5,
      costItems: 200,
    },
    migratedFromBackend: false,
    updatedAt: new Date().toISOString(),
  };
}

function maxIdPlusOne(items: Array<{ id?: number }> | undefined, fallback = 1): number {
  if (!Array.isArray(items) || items.length === 0) return fallback;
  return Math.max(...items.map((item) => Number(item?.id) || 0), fallback - 1) + 1;
}

/**
 * Non-destructive schema migration: preserves all existing user data and only fills missing fields.
 */
export function normalizeStore(raw: Partial<LedgerStore> | null | undefined): LedgerStore {
  const defaults = createDefaultStore();
  if (!raw || typeof raw !== 'object') return defaults;

  const accounts = Array.isArray(raw.accounts) && raw.accounts.length > 0
    ? raw.accounts
    : defaults.accounts;
  const transactions = Array.isArray(raw.transactions) ? raw.transactions : [];
  const characters = Array.isArray(raw.characters) && raw.characters.length > 0
    ? raw.characters
    : defaults.characters;
  const messages = Array.isArray(raw.messages) ? raw.messages : [];
  const goals = Array.isArray(raw.goals) ? raw.goals : [];
  const budgets = Array.isArray(raw.budgets) ? raw.budgets : defaults.budgets;

  const moveInCosts = Array.isArray(raw.homePlan?.moveInCosts)
    ? raw.homePlan!.moveInCosts
    : defaults.homePlan.moveInCosts;
  const monthlyFixedCosts = Array.isArray(raw.homePlan?.monthlyFixedCosts)
    ? raw.homePlan!.monthlyFixedCosts
    : defaults.homePlan.monthlyFixedCosts;

  const costMaxId = Math.max(
    maxIdPlusOne(moveInCosts, 200),
    maxIdPlusOne(monthlyFixedCosts, 200)
  );

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts,
    transactions,
    characters,
    messages,
    goals,
    budgets,
    customCategories: {
      expense: Array.isArray(raw.customCategories?.expense) ? raw.customCategories!.expense : [],
      income: Array.isArray(raw.customCategories?.income) ? raw.customCategories!.income : [],
    },
    homePlan: {
      housePrice: Number(raw.homePlan?.housePrice) || 0,
      parkingPrice: Number(raw.homePlan?.parkingPrice) || 0,
      area: Number(raw.homePlan?.area) || 0,
      moveInCosts,
      monthlyFixedCosts,
    },
    mortgage: {
      principal: raw.mortgage?.principal !== undefined ? Number(raw.mortgage.principal) : defaults.mortgage.principal,
      totalMonths: raw.mortgage?.totalMonths !== undefined ? Number(raw.mortgage.totalMonths) : defaults.mortgage.totalMonths,
      annualRate: raw.mortgage?.annualRate !== undefined ? Number(raw.mortgage.annualRate) : defaults.mortgage.annualRate,
      paidMonths: raw.mortgage?.paidMonths !== undefined ? Number(raw.mortgage.paidMonths) : defaults.mortgage.paidMonths,
      firstPaymentMonth: typeof raw.mortgage?.firstPaymentMonth === 'string' ? raw.mortgage.firstPaymentMonth : '',
      paymentDay: raw.mortgage?.paymentDay !== undefined
        ? Math.min(31, Math.max(1, Math.round(Number(raw.mortgage.paymentDay) || 20)))
        : defaults.mortgage.paymentDay,
      autoCalcPaidMonths: raw.mortgage?.autoCalcPaidMonths ?? defaults.mortgage.autoCalcPaidMonths,
      providentFundOffset: raw.mortgage?.providentFundOffset !== undefined ? Number(raw.mortgage.providentFundOffset) : defaults.mortgage.providentFundOffset,
      monthlyExtra: raw.mortgage?.monthlyExtra !== undefined ? Number(raw.mortgage.monthlyExtra) : defaults.mortgage.monthlyExtra,
      annualExtra: raw.mortgage?.annualExtra !== undefined ? Number(raw.mortgage.annualExtra) : defaults.mortgage.annualExtra,
      relativeLoanTotal: raw.mortgage?.relativeLoanTotal !== undefined ? Number(raw.mortgage.relativeLoanTotal) : defaults.mortgage.relativeLoanTotal,
      relativeLoanPaid: raw.mortgage?.relativeLoanPaid !== undefined ? Number(raw.mortgage.relativeLoanPaid) : defaults.mortgage.relativeLoanPaid,
    },
    unemployment: {
      useLiveSavings: raw.unemployment?.useLiveSavings ?? defaults.unemployment.useLiveSavings,
      customSavings: Number(raw.unemployment?.customSavings) || 0,
      monthlyLiving: raw.unemployment?.monthlyLiving !== undefined ? Number(raw.unemployment.monthlyLiving) : defaults.unemployment.monthlyLiving,
      useLiveMortgage: raw.unemployment?.useLiveMortgage ?? defaults.unemployment.useLiveMortgage,
      customMortgage: Number(raw.unemployment?.customMortgage) || 0,
      useLiveFixed: raw.unemployment?.useLiveFixed ?? defaults.unemployment.useLiveFixed,
      customFixed: Number(raw.unemployment?.customFixed) || 0,
      safetyMonths: raw.unemployment?.safetyMonths !== undefined ? Number(raw.unemployment.safetyMonths) : defaults.unemployment.safetyMonths,
    },
    settings: {
      GEMINI_API_KEY: raw.settings?.GEMINI_API_KEY ?? '',
      GEMINI_MODEL: raw.settings?.GEMINI_MODEL || 'gemini-3-flash-preview',
    },
    nextIds: {
      accounts: Math.max(raw.nextIds?.accounts || 1, maxIdPlusOne(accounts, 2)),
      transactions: Math.max(raw.nextIds?.transactions || 1, maxIdPlusOne(transactions, 1)),
      characters: Math.max(raw.nextIds?.characters || 1, maxIdPlusOne(characters, 2)),
      messages: Math.max(raw.nextIds?.messages || 1, maxIdPlusOne(messages, 1)),
      goals: Math.max(raw.nextIds?.goals || 1, maxIdPlusOne(goals, 1)),
      budgets: Math.max(raw.nextIds?.budgets || 1, maxIdPlusOne(budgets, 5)),
      costItems: Math.max(raw.nextIds?.costItems || 200, costMaxId),
    },
    migratedFromBackend: Boolean(raw.migratedFromBackend),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function loadStoreSync(): LedgerStore | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizeStore(parsed);
  } catch (error) {
    console.error('Failed to load local store:', error);
    return null;
  }
}

export function saveStore(store: LedgerStore): boolean {
  try {
    const payload: LedgerStore = {
      ...store,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    console.error('Failed to save local store:', error);
    return false;
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 1500): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * First-run loader:
 * 1. If localStorage already has data, return normalized version immediately (never overwrite!).
 * 2. Otherwise, make a best-effort one-time migration from legacy /api/* endpoints (ignored on GitHub Pages).
 */
export async function loadInitialStore(): Promise<LedgerStore> {
  const existing = loadStoreSync();
  if (existing) {
    return existing;
  }

  const base = createDefaultStore();

  // Attempt one-time read from legacy backend if present
  const [accounts, transactions, characters, goals, settings] = await Promise.all([
    fetchJsonWithTimeout('/api/accounts'),
    fetchJsonWithTimeout('/api/transactions'),
    fetchJsonWithTimeout('/api/characters'),
    fetchJsonWithTimeout('/api/goals'),
    fetchJsonWithTimeout('/api/settings'),
  ]);

  let hasLegacyData = false;
  if (Array.isArray(accounts) && accounts.length > 0) {
    base.accounts = accounts as Account[];
    hasLegacyData = true;
  }
  if (Array.isArray(transactions) && transactions.length > 0) {
    base.transactions = transactions as Transaction[];
    hasLegacyData = true;
  }
  if (Array.isArray(characters) && characters.length > 0) {
    base.characters = characters as Character[];
    hasLegacyData = true;
    // Best-effort fetch messages for each character
    const msgArrays = await Promise.all(
      (characters as Character[]).map((c) => fetchJsonWithTimeout(`/api/messages/${c.id}`))
    );
    const mergedMessages: Message[] = [];
    msgArrays.forEach((arr) => {
      if (Array.isArray(arr)) mergedMessages.push(...arr);
    });
    base.messages = mergedMessages;
  }
  if (Array.isArray(goals) && goals.length > 0) {
    base.goals = goals as Goal[];
    hasLegacyData = true;
  }
  if (settings && typeof settings === 'object') {
    base.settings = {
      GEMINI_API_KEY: settings.GEMINI_API_KEY || '',
      GEMINI_MODEL: settings.GEMINI_MODEL || 'gemini-3-flash-preview',
    };
  }

  base.migratedFromBackend = hasLegacyData;
  const normalized = normalizeStore(base);
  saveStore(normalized);
  return normalized;
}

/**
 * Enrich transactions with live account_name and goal_name for rendering and exports.
 */
export function enrichTransactions(store: LedgerStore): Transaction[] {
  const accountMap = new Map<number, string>();
  store.accounts.forEach((a) => accountMap.set(a.id, a.name));

  const goalMap = new Map<number, string>();
  store.goals.forEach((g) => goalMap.set(g.id, g.name));

  return [...store.transactions]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .map((t) => ({
      ...t,
      account_name: accountMap.get(t.account_id) || t.account_name || '已删除账户',
      goal_name: t.goal_id ? (goalMap.get(t.goal_id) || t.goal_name) : undefined,
    }));
}

/**
 * Export full store as JSON download.
 */
export function exportStoreAsJson(store: LedgerStore): void {
  const dataStr = JSON.stringify(
    {
      ...store,
      exportedAt: new Date().toISOString(),
      app: 'KuroNeko Ledger',
    },
    null,
    2
  );
  const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kuroneko-ledger-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export transactions as UTF-8 BOM CSV (Excel-friendly for Chinese).
 */
export function exportTransactionsAsCsv(store: LedgerStore): void {
  const enriched = enrichTransactions(store);
  const escape = (val: unknown) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = ['ID', '日期时间', '类型', '分类', '金额', '账户', '关联目标', '备注'];
  const rows = enriched.map((t) => [
    t.id,
    t.timestamp.replace('T', ' '),
    t.type === 'income' ? '收入' : '支出',
    t.category,
    t.type === 'income' ? t.amount.toFixed(2) : (-t.amount).toFixed(2),
    t.account_name || '',
    t.goal_name || '',
    t.note || '',
  ]);

  const csvContent = '\uFEFF' + [headers, ...rows].map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kuroneko-transactions-${dateTag}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Merge imported JSON store without wiping existing records.
 */
export function mergeImportedStore(current: LedgerStore, incomingRaw: Partial<LedgerStore>): LedgerStore {
  const incoming = normalizeStore(incomingRaw);

  const mergeById = <T extends { id: number }>(existing: T[], added: T[]): T[] => {
    const map = new Map<number, T>();
    existing.forEach((item) => map.set(item.id, item));
    added.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  };

  const mergedExpenseCats = Array.from(
    new Set([...current.customCategories.expense, ...incoming.customCategories.expense])
  );
  const mergedIncomeCats = Array.from(
    new Set([...current.customCategories.income, ...incoming.customCategories.income])
  );

  return normalizeStore({
    ...current,
    accounts: mergeById(current.accounts, incoming.accounts),
    transactions: mergeById(current.transactions, incoming.transactions),
    characters: mergeById(current.characters, incoming.characters),
    messages: mergeById(current.messages, incoming.messages),
    goals: mergeById(current.goals, incoming.goals),
    budgets: mergeById(current.budgets, incoming.budgets),
    customCategories: {
      expense: mergedExpenseCats,
      income: mergedIncomeCats,
    },
    homePlan: incomingRaw.homePlan ? incoming.homePlan : current.homePlan,
    mortgage: incomingRaw.mortgage ? incoming.mortgage : current.mortgage,
    unemployment: incomingRaw.unemployment ? incoming.unemployment : current.unemployment,
    settings: {
      GEMINI_API_KEY: incoming.settings.GEMINI_API_KEY || current.settings.GEMINI_API_KEY,
      GEMINI_MODEL: incoming.settings.GEMINI_MODEL || current.settings.GEMINI_MODEL,
    },
  });
}
