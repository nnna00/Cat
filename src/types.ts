export interface Account {
  id: number;
  name: string;
  balance: number;
  icon: string;
  created_at: string;
}

export interface Transaction {
  id: number;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  timestamp: string;
  account_id: number;
  account_name?: string;
  note: string;
  goal_id?: number | null;
  goal_name?: string;
}

export interface Character {
  id: number;
  name: string;
  description: string;
  personality: string;
  greeting: string;
  avatar: string;
  created_at: string;
}

export interface Message {
  id: number;
  character_id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface Goal {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  icon: string;
  deadline?: string;
  status: 'active' | 'completed';
  created_at: string;
}

export interface BudgetItem {
  id: number;
  category: string;
  amount: number;
}

export interface CostItem {
  id: number;
  name: string;
  amount: number;
  note?: string;
}

export interface MortgageConfig {
  principal: number;            // 公积金贷款本金 (元)
  totalMonths: number;          // 贷款期限 (月)
  annualRate: number;           // 年利率 (%)
  paidMonths: number;           // 已还款期数 (月)
  firstPaymentMonth?: string;   // 首月还款年月 (YYYY-MM)
  paymentDay?: number;          // 每月扣款日 (1-31)
  autoCalcPaidMonths?: boolean; // 是否按首月还款时间与扣款日自动推算已还期数
  providentFundOffset: number;  // 每月公积金月冲金额 (元) — 仅用于现金流估算
  monthlyExtra: number;         // 每月额外提前还款金额 (元)
  annualExtra: number;          // 每年额外还款金额 (元)
  relativeLoanTotal: number;    // 其他借款总额 (元)
  relativeLoanPaid: number;     // 其他借款已还金额 (元)
}

export interface HomePlanData {
  housePrice: number;           // 房价 (元)
  parkingPrice: number;         // 车位 (元)
  area: number;                 // 建筑面积 (㎡)
  moveInCosts: CostItem[];      // 入住成本: 装修/家电/家具软装/其他
  monthlyFixedCosts: CostItem[]; // 每月固定支出: 物业费/车位管理费/水电费
}

export interface UnemploymentConfig {
  useLiveSavings: boolean;
  customSavings: number;
  monthlyLiving: number;
  useLiveMortgage: boolean;
  customMortgage: number;
  useLiveFixed: boolean;
  customFixed: number;
  safetyMonths: number;         // 安全底线月数
}

export interface AppSettings {
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
}

export interface LedgerStore {
  schemaVersion: number;
  accounts: Account[];
  transactions: Transaction[];
  characters: Character[];
  messages: Message[];
  goals: Goal[];
  budgets: BudgetItem[];
  customCategories: {
    expense: string[];
    income: string[];
  };
  homePlan: HomePlanData;
  mortgage: MortgageConfig;
  unemployment: UnemploymentConfig;
  settings: AppSettings;
  nextIds: {
    accounts: number;
    transactions: number;
    characters: number;
    messages: number;
    goals: number;
    budgets: number;
    costItems: number;
  };
  migratedFromBackend?: boolean;
  updatedAt: string;
}

export type Category =
  | '餐饮'
  | '服装'
  | '氪金'
  | '交通'
  | '投资'
  | '购物'
  | '娱乐'
  | '医疗'
  | '教育'
  | '住房'
  | '攒钱'
  | '其他';

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  '餐饮', '服装', '氪金', '交通', '购物', '娱乐', '医疗', '教育', '住房', '攒钱', '装修', '物业', '还贷', '其他'
];

export const DEFAULT_INCOME_CATEGORIES: string[] = [
  '工资', '奖金', '投资', '理财', '副业', '报销', '攒钱', '其他'
];

export const CATEGORIES: string[] = [
  '餐饮', '服装', '氪金', '交通', '投资', '购物', '娱乐', '医疗', '教育', '住房', '攒钱', '其他'
];
