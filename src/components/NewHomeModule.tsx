import React, { useState } from 'react';
import { ChevronRight, Plus, Trash2 } from 'lucide-react';
import { CostItem, HomePlanData, MortgageConfig } from '../types';
import { calculateMortgage, formatCurrency } from '../utils/finance';

interface NewHomeModuleProps {
  homePlan: HomePlanData;
  mortgage: MortgageConfig;
  nextCostItemId: number;
  onUpdateHomePlan: (next: HomePlanData, nextCostItemId?: number) => void;
  onUpdateMortgage: (next: MortgageConfig) => void;
  onNavigate: (tab: string) => void;
}

export default function NewHomeModule({
  homePlan,
  mortgage,
  nextCostItemId,
  onUpdateHomePlan,
  onUpdateMortgage,
  onNavigate,
}: NewHomeModuleProps) {
  const [newMoveInName, setNewMoveInName] = useState('');
  const [newFixedName, setNewFixedName] = useState('');

  const mortgageSummary = calculateMortgage(mortgage);

  const unitPrice = homePlan.area > 0 ? homePlan.housePrice / homePlan.area : 0;
  const moveInTotal = homePlan.moveInCosts.reduce((s, item) => s + (Number(item.amount) || 0), 0);
  const totalPropertyCost = homePlan.housePrice + homePlan.parkingPrice + moveInTotal;
  const monthlyFixedTotal = homePlan.monthlyFixedCosts.reduce((s, item) => s + (Number(item.amount) || 0), 0);
  const totalMonthlyHousingCash = mortgageSummary.currentCardPayment + monthlyFixedTotal;

  const updateCostList = (
    listKey: 'moveInCosts' | 'monthlyFixedCosts',
    id: number,
    patch: Partial<CostItem>
  ) => {
    const nextList = homePlan[listKey].map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onUpdateHomePlan({ ...homePlan, [listKey]: nextList });
  };

  const addCostItem = (listKey: 'moveInCosts' | 'monthlyFixedCosts', rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    const newItem: CostItem = { id: nextCostItemId, name, amount: 0, note: '' };
    onUpdateHomePlan(
      { ...homePlan, [listKey]: [...homePlan[listKey], newItem] },
      nextCostItemId + 1
    );
    if (listKey === 'moveInCosts') setNewMoveInName('');
    else setNewFixedName('');
  };

  const removeCostItem = (listKey: 'moveInCosts' | 'monthlyFixedCosts', id: number) => {
    onUpdateHomePlan({
      ...homePlan,
      [listKey]: homePlan[listKey].filter((item) => item.id !== id),
    });
  };

  const numVal = (v: string) => {
    const n = parseFloat(v);
    return Number.isNaN(n) ? 0 : Math.max(0, n);
  };

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
            新房入住
          </h2>
          <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
            清晰区分一次性购房入住投入与每月固定支出，自动联动房贷与失业模拟
          </p>
        </div>
        <button
          onClick={() => onNavigate('mortgage')}
          className="hig-btn-secondary inline-flex items-center justify-center gap-1 min-h-[40px] self-start sm:self-auto text-[14px]"
        >
          <span>房贷与提前还款</span>
          <ChevronRight size={15} strokeWidth={2} />
        </button>
      </div>

      {/* Clear Two-Category Overview Card: One-Time vs Monthly Recurring */}
      <section className="hig-card grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x hig-divider">
        <div className="space-y-2 md:pr-6">
          <p className="text-[12px] font-medium text-[var(--hig-label-2)]">一次性购房与入住总投入</p>
          <p className="text-[30px] font-bold tracking-tight hig-num text-[var(--hig-label)] leading-none">
            {formatCurrency(totalPropertyCost, 0)}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--hig-label-2)] hig-num pt-1">
            <span>房价 {formatCurrency(homePlan.housePrice, 0)}</span>
            <span>车位 {formatCurrency(homePlan.parkingPrice, 0)}</span>
            <span>入住成本 {formatCurrency(moveInTotal, 0)}</span>
          </div>
        </div>

        <div className="space-y-2 pt-5 md:pt-0 md:pl-6">
          <p className="text-[12px] font-medium text-[var(--hig-label-2)]">每月住房现金流出估算</p>
          <p className="text-[30px] font-bold tracking-tight hig-num text-[var(--hig-accent)] leading-none">
            {formatCurrency(totalMonthlyHousingCash, 0)}
            <span className="text-[14px] font-normal text-[var(--hig-label-3)] ml-1">/ 月</span>
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--hig-label-2)] hig-num pt-1">
            <span>银行卡月供 {formatCurrency(mortgageSummary.currentCardPayment, 0)}</span>
            <span>固定支出 {formatCurrency(monthlyFixedTotal, 0)}</span>
          </div>
        </div>
      </section>

      {/* 1. House Basic Info */}
      <section className="hig-card space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">房屋信息</h3>
          {unitPrice > 0 && (
            <span className="text-[12px] text-[var(--hig-label-2)] hig-num">
              单价 {formatCurrency(unitPrice, 0)} / ㎡
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">房价总额 (元)</label>
            <input
              type="number"
              min="0"
              value={homePlan.housePrice || ''}
              onChange={(e) => onUpdateHomePlan({ ...homePlan, housePrice: numVal(e.target.value) })}
              placeholder="1800000"
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">车位费用 (元)</label>
            <input
              type="number"
              min="0"
              value={homePlan.parkingPrice || ''}
              onChange={(e) => onUpdateHomePlan({ ...homePlan, parkingPrice: numVal(e.target.value) })}
              placeholder="120000"
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">建筑面积 (㎡)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={homePlan.area || ''}
              onChange={(e) => onUpdateHomePlan({ ...homePlan, area: numVal(e.target.value) })}
              placeholder="98.5"
              className="hig-input hig-num"
            />
          </div>
        </div>
      </section>

      {/* 2. Move-in Costs & Monthly Fixed Costs (side by side) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        {/* Move-in costs */}
        <section className="hig-card space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">一次性入住成本</h3>
              <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5">装修、家电、家具软装等</p>
            </div>
            <span className="text-[15px] font-semibold hig-num text-[var(--hig-label)]">
              {formatCurrency(moveInTotal, 0)}
            </span>
          </div>

          <div className="divide-y hig-divider">
            {homePlan.moveInCosts.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_110px_34px] gap-2.5 items-center py-2.5">
                <div className="min-w-0">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateCostList('moveInCosts', item.id, { name: e.target.value })}
                    className="w-full bg-transparent text-[14px] font-medium text-[var(--hig-label)] outline-none focus:text-[var(--hig-accent)]"
                    placeholder="费用项目"
                  />
                  <input
                    type="text"
                    value={item.note || ''}
                    onChange={(e) => updateCostList('moveInCosts', item.id, { note: e.target.value })}
                    className="w-full bg-transparent text-[12px] text-[var(--hig-label-3)] outline-none pt-0.5"
                    placeholder="添加备注"
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  value={item.amount || ''}
                  onChange={(e) => updateCostList('moveInCosts', item.id, { amount: numVal(e.target.value) })}
                  placeholder="0"
                  className="hig-input py-2 px-2.5 text-right hig-num text-[14px]"
                />
                <button
                  onClick={() => removeCostItem('moveInCosts', item.id)}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] cursor-pointer transition-colors"
                  aria-label={`删除${item.name}`}
                >
                  <Trash2 size={15} strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t hig-divider">
            <input
              type="text"
              value={newMoveInName}
              onChange={(e) => setNewMoveInName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCostItem('moveInCosts', newMoveInName);
                }
              }}
              placeholder="新增项目，如：全屋定制"
              className="hig-input text-[14px] py-2.5"
            />
            <button
              type="button"
              onClick={() => addCostItem('moveInCosts', newMoveInName)}
              className="hig-btn-secondary inline-flex items-center gap-1 py-2.5 text-[14px]"
            >
              <Plus size={15} strokeWidth={2.2} /> 添加
            </button>
          </div>
        </section>

        {/* Monthly Fixed Costs */}
        <section className="hig-card space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">每月固定支出</h3>
              <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5">自动联动失业抗风险模拟</p>
            </div>
            <span className="text-[15px] font-semibold hig-num text-[var(--hig-label)]">
              {formatCurrency(monthlyFixedTotal, 0)} / 月
            </span>
          </div>

          <div className="divide-y hig-divider">
            {homePlan.monthlyFixedCosts.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_110px_34px] gap-2.5 items-center py-2.5">
                <div className="min-w-0">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateCostList('monthlyFixedCosts', item.id, { name: e.target.value })}
                    className="w-full bg-transparent text-[14px] font-medium text-[var(--hig-label)] outline-none focus:text-[var(--hig-accent)]"
                    placeholder="支出项目"
                  />
                  <input
                    type="text"
                    value={item.note || ''}
                    onChange={(e) => updateCostList('monthlyFixedCosts', item.id, { note: e.target.value })}
                    className="w-full bg-transparent text-[12px] text-[var(--hig-label-3)] outline-none pt-0.5"
                    placeholder="添加备注"
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  value={item.amount || ''}
                  onChange={(e) => updateCostList('monthlyFixedCosts', item.id, { amount: numVal(e.target.value) })}
                  placeholder="0"
                  className="hig-input py-2 px-2.5 text-right hig-num text-[14px]"
                />
                <button
                  onClick={() => removeCostItem('monthlyFixedCosts', item.id)}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--hig-label-3)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] cursor-pointer transition-colors"
                  aria-label={`删除${item.name}`}
                >
                  <Trash2 size={15} strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t hig-divider">
            <input
              type="text"
              value={newFixedName}
              onChange={(e) => setNewFixedName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCostItem('monthlyFixedCosts', newFixedName);
                }
              }}
              placeholder="新增项目，如：宽带费"
              className="hig-input text-[14px] py-2.5"
            />
            <button
              type="button"
              onClick={() => addCostItem('monthlyFixedCosts', newFixedName)}
              className="hig-btn-secondary inline-flex items-center gap-1 py-2.5 text-[14px]"
            >
              <Plus size={15} strokeWidth={2.2} /> 添加
            </button>
          </div>
        </section>
      </div>

      {/* 3. Loan Info */}
      <section className="hig-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">贷款与其他借款</h3>
            <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5">与房贷计算器实时同步，无需重复录入</p>
          </div>
          <div className="text-[12px] text-[var(--hig-label-2)] hig-num">
            房贷剩余 {formatCurrency(mortgageSummary.currentRemainingPrincipal, 0)} · 其他借款剩余 {formatCurrency(mortgageSummary.relativeLoanRemaining, 0)}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">公积金贷款本金 (元)</label>
            <input
              type="number"
              min="0"
              value={mortgage.principal || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, principal: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">贷款期限 (月)</label>
            <input
              type="number"
              min="1"
              value={mortgage.totalMonths || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, totalMonths: numVal(e.target.value) || 1 })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">年利率 (%)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={mortgage.annualRate}
              onChange={(e) => onUpdateMortgage({ ...mortgage, annualRate: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">首月还款年月</label>
            <input
              type="month"
              value={mortgage.firstPaymentMonth || ''}
              onChange={(e) =>
                onUpdateMortgage({
                  ...mortgage,
                  firstPaymentMonth: e.target.value,
                  autoCalcPaidMonths: e.target.value ? (mortgage.autoCalcPaidMonths ?? true) : false,
                })
              }
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每月扣款日 (1-31)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={mortgage.paymentDay ?? 20}
              onChange={(e) =>
                onUpdateMortgage({
                  ...mortgage,
                  paymentDay: Math.min(31, Math.max(1, Math.round(numVal(e.target.value) || 1))),
                })
              }
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">
              已还款期数 (月){mortgageSummary.isAutoPaidMonths ? ' · 自动' : ''}
            </label>
            <input
              type="number"
              min="0"
              max={mortgage.totalMonths}
              disabled={mortgageSummary.isAutoPaidMonths}
              value={mortgageSummary.isAutoPaidMonths ? mortgageSummary.paidMonths : mortgage.paidMonths}
              onChange={(e) => onUpdateMortgage({ ...mortgage, paidMonths: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">每月公积金月冲 (元)</label>
            <input
              type="number"
              min="0"
              value={mortgage.providentFundOffset || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, providentFundOffset: numVal(e.target.value) })}
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">剩余待还期数</label>
            <div className="hig-input hig-num flex items-center justify-between gap-2 text-[var(--hig-label-2)]">
              <span>{mortgageSummary.remainingMonths} 期</span>
              {mortgageSummary.nextPaymentDateLabel && (
                <span className="text-[12px] text-[var(--hig-accent)] font-medium truncate">
                  {mortgageSummary.nextPaymentDateLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t hig-divider grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">其他借款总额 (元)</label>
            <input
              type="number"
              min="0"
              value={mortgage.relativeLoanTotal || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, relativeLoanTotal: numVal(e.target.value) })}
              placeholder="0"
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">其他借款已还金额 (元)</label>
            <input
              type="number"
              min="0"
              value={mortgage.relativeLoanPaid || ''}
              onChange={(e) => onUpdateMortgage({ ...mortgage, relativeLoanPaid: numVal(e.target.value) })}
              placeholder="0"
              className="hig-input hig-num"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[var(--hig-label-2)]">其他借款待还余额</label>
            <div className="hig-input hig-num font-semibold text-[var(--hig-label)]">
              {formatCurrency(mortgageSummary.relativeLoanRemaining, 0)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
