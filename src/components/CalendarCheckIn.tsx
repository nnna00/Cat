import React, { useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isToday,
  parseISO,
  subDays,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Transaction } from '../types';

interface CalendarCheckInProps {
  currentMonth: Date;
  onMonthChange: (month: Date) => void;
  transactions: Transaction[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}

export default function CalendarCheckIn({
  currentMonth,
  onMonthChange,
  transactions,
  selectedDate,
  onSelectDate,
}: CalendarCheckInProps) {
  const { monthCountMap, monthDaysCount, monthTotalTx, streakDays } = useMemo(() => {
    const monthStr = format(currentMonth, 'yyyy-MM');
    const countsByDate: Record<string, number> = {};
    const allRecordedDates = new Set<string>();

    transactions.forEach((t) => {
      const dateStr = format(parseISO(t.timestamp), 'yyyy-MM-dd');
      allRecordedDates.add(dateStr);
      if (dateStr.startsWith(monthStr)) {
        countsByDate[dateStr] = (countsByDate[dateStr] || 0) + 1;
      }
    });

    const daysCount = Object.keys(countsByDate).length;
    const totalTx = Object.values(countsByDate).reduce((s, n) => s + n, 0);

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    let cursor = allRecordedDates.has(todayStr) ? new Date() : subDays(new Date(), 1);
    let streak = 0;
    while (allRecordedDates.has(format(cursor, 'yyyy-MM-dd'))) {
      streak += 1;
      cursor = subDays(cursor, 1);
    }

    return {
      monthCountMap: countsByDate,
      monthDaysCount: daysCount,
      monthTotalTx: totalTx,
      streakDays: streak,
    };
  }, [currentMonth, transactions]);

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  const startDay = days[0].getDay();
  const padding = Array.from({ length: startDay === 0 ? 6 : startDay - 1 });

  return (
    <section className="hig-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">记账日历</h3>
          <div className="flex items-center gap-3 text-[12px] text-[var(--hig-label-2)] hig-num">
            <span>打卡 <strong className="text-[var(--hig-label)] font-semibold">{monthDaysCount}</strong> 天</span>
            <span>共 <strong className="text-[var(--hig-label)] font-semibold">{monthTotalTx}</strong> 笔</span>
            <span>连续 <strong className="text-[var(--hig-accent)] font-semibold">{streakDays}</strong> 天</span>
          </div>
        </div>
        <div className="hig-segmented">
          <button
            onClick={() => {
              onMonthChange(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
              onSelectDate(null);
            }}
            className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
            aria-label="上个月"
          >
            <ChevronLeft size={15} strokeWidth={2} />
          </button>
          <span className="text-[13px] font-medium min-w-[84px] text-center hig-num text-[var(--hig-label)]">
            {format(currentMonth, 'yyyy年M月')}
          </span>
          <button
            onClick={() => {
              onMonthChange(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
              onSelectDate(null);
            }}
            className="p-1.5 rounded-[7px] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-card)] transition-colors cursor-pointer"
            aria-label="下个月"
          >
            <ChevronRight size={15} strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Week headers */}
      <div className="grid grid-cols-7 gap-1 pt-1">
        {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
          <div key={d} className="text-[12px] font-medium text-[var(--hig-label-3)] text-center py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-1">
        {padding.map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const count = monthCountMap[dateStr] || 0;
          const isChecked = count > 0;
          const isCurrentDay = isToday(day);
          const isSelected = selectedDate === dateStr;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : dateStr)}
              className={`min-h-[48px] rounded-[12px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--hig-accent)] text-white font-semibold'
                  : isChecked
                    ? 'bg-[var(--hig-accent-soft)] text-[var(--hig-label)] hover:opacity-85'
                    : isCurrentDay
                      ? 'bg-[var(--hig-fill)] text-[var(--hig-accent)] font-semibold'
                      : 'text-[var(--hig-label-2)] hover:bg-[var(--hig-fill)]'
              }`}
            >
              <span className="text-[14px] leading-none hig-num">{format(day, 'd')}</span>
              {isChecked ? (
                <span className={`text-[10px] leading-none hig-num ${
                  isSelected ? 'text-white/90 font-medium' : 'text-[var(--hig-accent)] font-medium'
                }`}>
                  {count}笔
                </span>
              ) : (
                <span className="text-[10px] leading-none opacity-0" aria-hidden="true">0</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--hig-label-3)] pt-2 border-t hig-divider">
        <span>轻点日期筛选当天记录；再次点击取消</span>
        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="text-[var(--hig-accent)] font-medium hover:opacity-80 cursor-pointer"
          >
            清除筛选 ({selectedDate})
          </button>
        )}
      </div>
    </section>
  );
}
