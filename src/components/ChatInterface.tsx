import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Account, AppSettings, Character, Goal, Message, MortgageConfig, Transaction } from '../types';
import { Send, Plus, Trash2, Upload, X, Save, Edit2, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { calculateMortgage } from '../utils/finance';
import AnimatedCat from './AnimatedCat';

interface ChatInterfaceProps {
  characters: Character[];
  messages: Message[];
  accounts: Account[];
  transactions: Transaction[];
  goals: Goal[];
  mortgage: MortgageConfig;
  settings: AppSettings;
  selectedCharacterId: number | null;
  onSelectCharacter: (id: number | null) => void;
  onAddCharacter: (char: Partial<Character>) => void;
  onDeleteCharacter: (id: number) => void;
  onUpdateCharacter: (id: number, char: Partial<Character>) => void;
  onAddMessage: (characterId: number, role: 'user' | 'assistant', content: string) => void;
}

export default function ChatInterface({
  characters,
  messages,
  accounts,
  transactions,
  goals,
  mortgage,
  settings,
  selectedCharacterId,
  onSelectCharacter,
  onAddCharacter,
  onDeleteCharacter,
  onUpdateCharacter,
  onAddMessage,
}: ChatInterfaceProps) {
  const selectedChar = characters.find((c) => c.id === selectedCharacterId) || characters[0] || null;
  const charMessages = messages.filter((m) => selectedChar && m.character_id === selectedChar.id);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [charName, setCharName] = useState('');
  const [charDesc, setCharDesc] = useState('');
  const [charPers, setCharPers] = useState('');
  const [charGreet, setCharGreet] = useState('');
  const [charAvatar, setCharAvatar] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [charMessages.length, selectedChar?.id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !selectedChar || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setIsLoading(true);
    onAddMessage(selectedChar.id, 'user', userMsg);

    try {
      const apiKey = settings.GEMINI_API_KEY || (process.env.GEMINI_API_KEY as string | undefined);
      if (!apiKey) {
        onAddMessage(
          selectedChar.id,
          'assistant',
          '目前还没有配置 Gemini API Key。请前往「数据与设置」填写后再开始对话。'
        );
        return;
      }

      const now = new Date();
      const monthStart = startOfMonth(now);
      const monthEnd = endOfMonth(now);
      const monthTx = transactions.filter((t) =>
        isWithinInterval(parseISO(t.timestamp), { start: monthStart, end: monthEnd })
      );
      const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
      const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const mortgageSummary = calculateMortgage(mortgage, now);

      const financialContext = `
Current Financial Status:
- Total Balance: ¥${totalBalance.toFixed(2)}
- This Month (${format(now, 'yyyy-MM')}): Income: ¥${monthIncome.toFixed(2)}, Expense: ¥${monthExpense.toFixed(2)}
- Recent Transactions: ${transactions.slice(0, 5).map((t) => `${t.type === 'income' ? '+' : '-'}${t.amount} (${t.category}: ${t.note || '无备注'})`).join('; ') || '暂无'}
- Active Goals: ${goals.filter((g) => g.status === 'active').map((g) => `${g.name}: ${g.current_amount}/${g.target_amount}`).join('; ') || '暂无'}
- Mortgage Remaining Principal: ¥${mortgageSummary.currentRemainingPrincipal.toFixed(0)}, Other Loan Remaining: ¥${mortgageSummary.relativeLoanRemaining.toFixed(0)}
      `.trim();

      const ai = new GoogleGenAI({ apiKey });
      const genResponse = await ai.models.generateContent({
        model: settings.GEMINI_MODEL || 'gemini-3-flash-preview',
        contents: [{ role: 'user', parts: [{ text: userMsg }] }],
        config: {
          systemInstruction: `You are roleplaying as ${selectedChar.name}.
Personality: ${selectedChar.personality}.
Description: ${selectedChar.description}.

User's Financial Context:
${financialContext}

Be a warm, concise bookkeeping companion. Respond in Chinese unless the user writes in another language.`,
        },
      });

      const aiContent = genResponse.text || '抱歉，没有收到有效回复。';
      onAddMessage(selectedChar.id, 'assistant', aiContent);
    } catch (error) {
      console.error('Chat error:', error);
      onAddMessage(selectedChar.id, 'assistant', '网络或密钥似乎有些问题，请检查设置后再试。');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setCharName('');
    setCharDesc('');
    setCharPers('');
    setCharGreet('');
    setCharAvatar('');
  };

  const handleSaveCharacter = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditing && selectedChar) {
      onUpdateCharacter(selectedChar.id, {
        name: charName,
        description: charDesc,
        personality: charPers,
        greeting: charGreet,
        avatar: charAvatar,
      });
      setIsEditing(false);
    } else {
      onAddCharacter({
        name: charName,
        description: charDesc,
        personality: charPers,
        greeting: charGreet,
        avatar: charAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(charName)}`,
      });
      setIsCreating(false);
    }
    resetForm();
  };

  const openCreate = () => {
    resetForm();
    setIsCreating(true);
  };

  const openEdit = () => {
    if (!selectedChar) return;
    setCharName(selectedChar.name);
    setCharDesc(selectedChar.description);
    setCharPers(selectedChar.personality);
    setCharGreet(selectedChar.greeting);
    setCharAvatar(selectedChar.avatar);
    setIsEditing(true);
  };

  const toBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });

  const handleImportCard = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(String(event.target?.result || ''));
        onAddCharacter({
          name: json.name || json.char_name || 'Unknown',
          description: json.description || json.char_persona || '',
          personality: json.personality || '',
          greeting: json.first_mes || 'Hello!',
          avatar: json.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(json.name || 'cat')}`,
        });
      } catch {
        // Invalid JSON ignored gracefully
      }
    };
    reader.readAsText(file);
  };

  const handleImageImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await toBase64(file);
    resetForm();
    setCharAvatar(base64);
    setIsCreating(true);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await toBase64(file);
    setCharAvatar(base64);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] md:h-[calc(100vh-92px)] gap-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        {characters.map((char) => {
          const active = selectedChar?.id === char.id;
          return (
            <button
              key={char.id}
              onClick={() => onSelectCharacter(char.id)}
              className={`shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full transition-colors cursor-pointer min-h-[38px] ${
                active
                  ? 'bg-[var(--hig-accent)] text-white font-medium'
                  : 'bg-[var(--hig-card)] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
              }`}
            >
              <img
                src={char.avatar}
                alt={char.name}
                className="w-5 h-5 rounded-full object-cover bg-[var(--hig-fill)]"
                referrerPolicy="no-referrer"
              />
              <span className="text-[13px] whitespace-nowrap">{char.name}</span>
            </button>
          );
        })}
        <button
          onClick={openCreate}
          className="shrink-0 px-3 py-1.5 rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] transition-colors inline-flex items-center gap-1 cursor-pointer min-h-[38px]"
        >
          <Plus size={14} strokeWidth={2} />
          <span className="text-[12px] font-medium whitespace-nowrap">新增角色</span>
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 px-3 py-1.5 rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] transition-colors inline-flex items-center gap-1 cursor-pointer min-h-[38px]"
        >
          <Upload size={14} strokeWidth={1.8} />
          <span className="text-[12px] font-medium whitespace-nowrap">导入JSON</span>
        </button>
        <button
          onClick={() => imageInputRef.current?.click()}
          className="shrink-0 px-3 py-1.5 rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] hover:text-[var(--hig-label)] transition-colors inline-flex items-center gap-1 cursor-pointer min-h-[38px]"
        >
          <ImageIcon size={14} strokeWidth={1.8} />
          <span className="text-[12px] font-medium whitespace-nowrap">图片卡</span>
        </button>
        <input type="file" ref={fileInputRef} onChange={handleImportCard} accept=".json" className="hidden" />
        <input type="file" ref={imageInputRef} onChange={handleImageImport} accept="image/*" className="hidden" />
      </div>

      {/* Main iMessage-style Chat Container */}
      <div className="flex-1 hig-card p-0 md:p-0 flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b hig-divider flex items-center justify-between hig-glass">
          <div className="flex items-center gap-3 min-w-0">
            {selectedChar && (
              <img
                src={selectedChar.avatar}
                alt={selectedChar.name}
                className="w-9 h-9 rounded-full object-cover bg-[var(--hig-fill)] shrink-0"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="min-w-0">
              <h3 className="font-semibold text-[15px] text-[var(--hig-label)] truncate">{selectedChar?.name}</h3>
              <p className="text-[12px] text-[var(--hig-label-2)] truncate">{selectedChar?.description}</p>
            </div>
          </div>
          {selectedChar && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={openEdit}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-2)] hover:text-[var(--hig-label)] hover:bg-[var(--hig-fill)] transition-colors cursor-pointer"
                aria-label="编辑角色"
              >
                <Edit2 size={16} strokeWidth={1.8} />
              </button>
              <button
                onClick={() => {
                  if (confirm(`确定要删除角色「${selectedChar.name}」吗？`)) {
                    const idx = characters.findIndex((c) => c.id === selectedChar.id);
                    const nextChar = characters[idx + 1] || characters[idx - 1] || null;
                    onDeleteCharacter(selectedChar.id);
                    onSelectCharacter(nextChar ? nextChar.id : null);
                  }
                }}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--hig-label-2)] hover:text-[var(--hig-red-text)] hover:bg-[var(--hig-red-soft)] transition-colors cursor-pointer"
                aria-label="删除角色"
              >
                <Trash2 size={16} strokeWidth={1.8} />
              </button>
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[var(--hig-card)]">
          {charMessages.length === 0 && selectedChar && (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
              <div className="w-16 h-16 bg-[var(--hig-fill)] rounded-full flex items-center justify-center">
                <AnimatedCat size={38} />
              </div>
              <div className="max-w-xs space-y-1">
                <p className="text-[16px] font-semibold text-[var(--hig-label)]">{selectedChar.name}</p>
                <p className="text-[13px] text-[var(--hig-label-2)] leading-relaxed">{selectedChar.greeting}</p>
              </div>
            </div>
          )}

          {charMessages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] px-3.5 py-2.5 rounded-[18px] ${
                  msg.role === 'user'
                    ? 'bg-[var(--hig-accent)] text-white rounded-br-[6px]'
                    : 'bg-[var(--hig-fill)] text-[var(--hig-label)] rounded-bl-[6px]'
                }`}
              >
                <p className="text-[14px] whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                <p className={`text-[10px] mt-1 hig-num ${msg.role === 'user' ? 'text-white/75' : 'text-[var(--hig-label-3)]'}`}>
                  {format(parseISO(msg.timestamp), 'HH:mm')}
                </p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-[var(--hig-fill)] px-3.5 py-2.5 rounded-[18px] rounded-bl-[6px] text-[13px] text-[var(--hig-label-2)]">
                正在思考…
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSendMessage} className="p-3 border-t hig-divider flex gap-2 bg-[var(--hig-card)]">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`给 ${selectedChar?.name || '小黑猫'} 发消息`}
            className="hig-input rounded-full px-4"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="w-11 h-11 rounded-full bg-[var(--hig-accent)] text-white flex items-center justify-center shrink-0 disabled:opacity-35 cursor-pointer transition-opacity"
            aria-label="发送消息"
          >
            <Send size={17} strokeWidth={2} />
          </button>
        </form>
      </div>

      {/* Character Modal Sheet */}
      <AnimatePresence>
        {(isCreating || isEditing) && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsCreating(false);
                setIsEditing(false);
              }}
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
                  {isEditing ? '编辑角色' : '新增角色'}
                </h2>
                <button
                  onClick={() => {
                    setIsCreating(false);
                    setIsEditing(false);
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--hig-fill)] text-[var(--hig-label-2)] cursor-pointer"
                  aria-label="关闭"
                >
                  <X size={17} strokeWidth={2} />
                </button>
              </div>
              <form onSubmit={handleSaveCharacter} className="p-6 space-y-4 overflow-y-auto max-h-[75vh] pb-safe">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="cursor-pointer flex flex-col items-center gap-1.5"
                    title="上传头像"
                  >
                    <img
                      src={charAvatar || 'https://api.dicebear.com/7.x/bottts/svg?seed=default'}
                      alt="头像预览"
                      className="w-20 h-20 rounded-full object-cover bg-[var(--hig-fill)]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="text-[12px] text-[var(--hig-accent)]">更换头像</span>
                  </button>
                  <input type="file" ref={avatarInputRef} onChange={handleAvatarUpload} accept="image/*" className="hidden" />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">角色名称</label>
                  <input
                    type="text"
                    required
                    value={charName}
                    onChange={(e) => setCharName(e.target.value)}
                    placeholder="例如：小黑猫"
                    className="hig-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">角色描述</label>
                  <textarea
                    value={charDesc}
                    onChange={(e) => setCharDesc(e.target.value)}
                    className="hig-input h-16 resize-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">性格设定</label>
                  <textarea
                    value={charPers}
                    onChange={(e) => setCharPers(e.target.value)}
                    className="hig-input h-16 resize-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-medium text-[var(--hig-label-2)]">打招呼语</label>
                  <input
                    type="text"
                    value={charGreet}
                    onChange={(e) => setCharGreet(e.target.value)}
                    className="hig-input"
                  />
                </div>
                <button type="submit" className="w-full hig-btn-primary py-3 min-h-[46px] inline-flex items-center justify-center gap-2">
                  <Save size={16} strokeWidth={2} />
                  <span>{isEditing ? '保存修改' : '创建角色'}</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
