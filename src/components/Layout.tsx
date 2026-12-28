import React, { useState } from 'react';
import {
  Home,
  ReceiptText,
  PieChart,
  Target,
  Building2,
  Calculator,
  ShieldAlert,
  Wallet,
  BarChart3,
  MessageSquare,
  Settings,
  MoreHorizontal,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import AnimatedCat from './AnimatedCat';
import OfflineIndicator from './OfflineIndicator';
import { useTheme } from '../utils/theme';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  group: 'core' | 'house' | 'more';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: '总览', shortLabel: '总览', icon: Home, group: 'core' },
  { id: 'ledger', label: '记账', shortLabel: '记账', icon: ReceiptText, group: 'core' },
  { id: 'budget', label: '预算', shortLabel: '预算', icon: PieChart, group: 'core' },
  { id: 'goals', label: '储蓄目标', shortLabel: '目标', icon: Target, group: 'core' },
  { id: 'home-plan', label: '新房入住', shortLabel: '新房', icon: Building2, group: 'house' },
  { id: 'mortgage', label: '房贷测算', shortLabel: '房贷', icon: Calculator, group: 'house' },
  { id: 'unemployment', label: '失业模拟', shortLabel: '模拟', icon: ShieldAlert, group: 'house' },
  { id: 'accounts', label: '账户', shortLabel: '账户', icon: Wallet, group: 'more' },
  { id: 'reports', label: '收支报表', shortLabel: '报表', icon: BarChart3, group: 'more' },
  { id: 'chat', label: 'AI 伴侣', shortLabel: '助手', icon: MessageSquare, group: 'more' },
  { id: 'settings', label: '数据与设置', shortLabel: '设置', icon: Settings, group: 'more' },
];

const MOBILE_PRIMARY_IDS = ['home', 'ledger', 'mortgage', 'home-plan'];

export default function Layout({ children, activeTab, setActiveTab }: LayoutProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { isDark, toggleLightDark } = useTheme();

  const primaryTabs = MOBILE_PRIMARY_IDS.map((id) => NAV_ITEMS.find((n) => n.id === id)!);
  const secondaryTabs = NAV_ITEMS.filter((n) => !MOBILE_PRIMARY_IDS.includes(n.id));
  const isMoreActive = secondaryTabs.some((t) => t.id === activeTab);
  const currentItem = NAV_ITEMS.find((n) => n.id === activeTab);

  const handleSelect = (id: string) => {
    setActiveTab(id);
    setMoreOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--hig-bg)] text-[var(--hig-label)]">
      {/* Control Layer: Desktop Translucent Sidebar */}
      <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 hig-sidebar px-3.5 py-5 h-screen sticky top-0 z-20">
        <button
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 px-2.5 mb-7 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--hig-card)] flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
            <AnimatedCat size={22} />
          </div>
          <span className="text-[16px] font-semibold tracking-tight truncate text-[var(--hig-label)]">
            小黑猫存钱本
          </span>
        </button>

        <nav className="flex-1 overflow-y-auto no-scrollbar space-y-6">
          {[
            { key: 'core', title: '日常' },
            { key: 'house', title: '新房与测算' },
            { key: 'more', title: '更多' },
          ].map((group) => (
            <div key={group.key} className="space-y-0.5">
              <p className="px-3 text-[12px] font-medium text-[var(--hig-label-3)] mb-1.5">
                {group.title}
              </p>
              {NAV_ITEMS.filter((item) => item.group === group.key).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleSelect(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--hig-accent-soft)] text-[var(--hig-accent)] font-semibold'
                        : 'text-[var(--hig-label-2)] hover:bg-[var(--hig-fill)] hover:text-[var(--hig-label)] font-medium'
                    }`}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.1 : 1.7} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-4 pt-3 border-t hig-divider flex items-center justify-between px-2">
          <span className="text-[12px] text-[var(--hig-label-3)]">本地保存</span>
          <button
            onClick={toggleLightDark}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-fill)] transition-colors cursor-pointer"
            aria-label={isDark ? '切换浅色模式' : '切换深色模式'}
            title={isDark ? '切换浅色模式' : '切换深色模式'}
          >
            {isDark ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen min-w-0">
        {/* Control Layer: Compact Mobile Frosted Header */}
        <header className="md:hidden sticky top-0 z-30 h-13 flex items-center justify-between px-4 hig-glass border-b hig-divider">
          <button
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <AnimatedCat size={24} />
            <span className="text-[16px] font-semibold tracking-tight text-[var(--hig-label)] truncate">
              {currentItem?.label || '小黑猫存钱本'}
            </span>
          </button>
          <button
            onClick={toggleLightDark}
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-full text-[var(--hig-label-2)] active:bg-[var(--hig-fill)] transition-colors cursor-pointer"
            aria-label={isDark ? '切换浅色模式' : '切换深色模式'}
          >
            {isDark ? <Sun size={18} strokeWidth={1.8} /> : <Moon size={18} strokeWidth={1.8} />}
          </button>
        </header>

        {/* Content Layer Container */}
        <div className="flex-1 px-4 py-5 md:px-8 md:py-7 lg:px-10 lg:py-8 pb-24 md:pb-12">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-5xl mx-auto w-full"
          >
            {children}
          </motion.div>
        </div>

        {/* Control Layer: Mobile Fixed Translucent Tab Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 hig-glass border-t hig-divider pb-safe">
          <div className="grid grid-cols-5 h-[54px] items-center">
            {primaryTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleSelect(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
                    isActive ? 'text-[var(--hig-accent)]' : 'text-[var(--hig-label-3)]'
                  }`}
                >
                  <Icon size={21} strokeWidth={isActive ? 2.1 : 1.6} />
                  <span className={`text-[10px] leading-tight whitespace-nowrap ${isActive ? 'font-semibold' : 'font-medium'}`}>
                    {tab.shortLabel}
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setMoreOpen(true)}
              className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
                isMoreActive || moreOpen ? 'text-[var(--hig-accent)]' : 'text-[var(--hig-label-3)]'
              }`}
            >
              <MoreHorizontal size={21} strokeWidth={isMoreActive || moreOpen ? 2.1 : 1.6} />
              <span className={`text-[10px] leading-tight whitespace-nowrap ${isMoreActive || moreOpen ? 'font-semibold' : 'font-medium'}`}>
                更多
              </span>
            </button>
          </div>
        </nav>

        {/* Auxiliary Layer: Mobile "More" Bottom Sheet */}
        <AnimatePresence>
          {moreOpen && (
            <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setMoreOpen(false)}
                className="absolute inset-0 bg-black/35 backdrop-blur-[4px]"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative hig-sheet rounded-t-[24px] px-5 pt-2.5 pb-6 pb-safe max-h-[80vh] overflow-y-auto"
              >
                <div className="w-9 h-1 bg-[var(--hig-fill-strong)] rounded-full mx-auto mb-3.5" />
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[17px] font-semibold text-[var(--hig-label)]">更多</h3>
                  <button
                    onClick={() => setMoreOpen(false)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] cursor-pointer"
                    aria-label="关闭菜单"
                  >
                    <X size={18} strokeWidth={2} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2.5 pb-2">
                  {secondaryTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => handleSelect(tab.id)}
                        className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl transition-colors min-h-[82px] cursor-pointer ${
                          isActive
                            ? 'bg-[var(--hig-accent-soft)] text-[var(--hig-accent)] font-semibold'
                            : 'bg-[var(--hig-fill)] text-[var(--hig-label)] hover:bg-[var(--hig-fill-strong)]'
                        }`}
                      >
                        <Icon size={22} strokeWidth={1.75} />
                        <span className="text-[12px] whitespace-nowrap">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
      <OfflineIndicator />
    </div>
  );
}
