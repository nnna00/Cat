/* KuroNeko Ledger Static App Controller (Zero dependencies, pure vanilla JS) */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var D = KN.dates;
  var F = KN.finance;
  var I = KN.icons;
  var S = KN.storage;
  var C = KN.charts;

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var NAV_ITEMS = [
    { id: 'home', label: '总览', shortLabel: '总览', icon: 'home', group: 'core' },
    { id: 'ledger', label: '记账', shortLabel: '记账', icon: 'receipt', group: 'core' },
    { id: 'budget', label: '预算', shortLabel: '预算', icon: 'pie', group: 'core' },
    { id: 'goals', label: '储蓄目标', shortLabel: '目标', icon: 'target', group: 'core' },
    { id: 'home-plan', label: '新房入住', shortLabel: '新房', icon: 'building', group: 'house' },
    { id: 'mortgage', label: '房贷测算', shortLabel: '房贷', icon: 'calculator', group: 'house' },
    { id: 'unemployment', label: '失业模拟', shortLabel: '模拟', icon: 'shield', group: 'house' },
    { id: 'accounts', label: '账户', shortLabel: '账户', icon: 'wallet', group: 'more' },
    { id: 'reports', label: '收支报表', shortLabel: '报表', icon: 'bar', group: 'more' },
    { id: 'chat', label: 'AI 伴侣', shortLabel: '助手', icon: 'message', group: 'more' },
    { id: 'settings', label: '数据与设置', shortLabel: '设置', icon: 'settings', group: 'more' }
  ];
  var MOBILE_PRIMARY_IDS = ['home', 'ledger', 'mortgage', 'home-plan'];

  var state = {
    store: null,
    enrichedTransactions: [],
    activeTab: 'home',
    moreOpen: false,
    themePref: S.getThemePreference(),
    isDark: S.resolveIsDark(S.getThemePreference()),
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pwaInstalled: false,
    isIOS: false,
    deferredInstallPrompt: null,
    showIOSGuide: false,

    /* Ledger state */
    filterMonth: new Date(),
    selectedCalendarDate: null,

    /* Budget state */
    budgetMonth: new Date(),
    budgetAdding: false,
    budgetCustomMode: false,
    budgetEditingId: null,

    /* Accounts state */
    accountAdding: false,
    newAccountIcon: 'Wallet',

    /* Mortgage state */
    mortgageSubTab: 'calculator',
    mortgageScheduleMode: 'early',

    /* Reports state */
    reportMonth: new Date(),

    /* Chat state */
    selectedCharacterId: null,
    chatLoading: false,
    charModalOpen: false,
    charModalMode: 'create',
    charDraftAvatar: '',

    /* Settings state */
    importMode: 'merge',
    dataNotice: null,
    settingsSavedMsg: '',
    confirmReset: false,
    snapshots: [],

    /* Transaction modal state */
    txModal: null, // { editingId, type, amount, category, accountId, goalId, timestamp, note, addingCat }

    /* Goal modal state */
    goalModal: null // { editingId, name, target, current, deadline }
  };

  var appEl = document.getElementById('app');
  var saveTimer = null;

  function numVal(v) {
    var n = parseFloat(v);
    return Number.isNaN(n) ? 0 : Math.max(0, n);
  }

  function refreshEnriched() {
    state.enrichedTransactions = state.store ? S.enrichTransactions(state.store) : [];
  }

  function persistNow() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!state.store) return Promise.resolve(false);
    return S.saveStore(state.store);
  }

  function persistDebounced() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      if (state.store) S.saveStore(state.store);
    }, 260);
  }

  function refreshSnapshots() {
    return S.listSnapshots().then(function (list) {
      state.snapshots = list;
      if (state.activeTab === 'settings') render();
    });
  }

  /* -------- Modals -------- */
  function renderTxModal() {
    var m = state.txModal;
    if (!m) return '';
    var expCats = S.uniqueStrings(S.DEFAULT_EXPENSE_CATEGORIES.concat(state.store.customCategories.expense));
    var incCats = S.uniqueStrings(S.DEFAULT_INCOME_CATEGORIES.concat(state.store.customCategories.income));
    var availCats = m.type === 'expense' ? expCats : incCats;
    var activeGoals = state.store.goals.filter(function (g) {
      return g.status === 'active' || g.id === m.goalId;
    });

    var catControl = m.addingCat
      ? '<div class="row-gap-sm"><input id="tx-new-cat" type="text" placeholder="新分类" class="hig-input hig-input-sm" /><button type="button" class="hig-btn-primary btn-sm" data-action="confirm-new-cat">加</button></div>'
      : '<select id="tx-category" class="hig-input">' +
        (availCats.indexOf(m.category) === -1 ? '<option value="' + esc(m.category) + '" selected>' + esc(m.category) + '</option>' : '') +
        availCats.map(function (c) {
          return '<option value="' + esc(c) + '" ' + (m.category === c ? 'selected' : '') + '>' + esc(c) + '</option>';
        }).join('') +
        '</select>';

    return '<div class="modal-overlay">' +
      '<div class="modal-backdrop" data-action="close-tx-modal"></div>' +
      '<div class="hig-sheet">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-header"><h2 class="sheet-title">' + (m.editingId ? '编辑账单' : '记一笔') + '</h2>' +
      '<button type="button" class="icon-btn-circle" data-action="close-tx-modal" aria-label="关闭">' + I.icon('x', 17, 2) + '</button></div>' +
      '<form class="sheet-body" data-form="save-tx">' +
      '<div class="hig-segmented full">' +
      '<button type="button" class="hig-segmented-btn ' + (m.type === 'expense' ? 'active' : '') + '" data-tx-type="expense" style="padding:9px;font-size:14px;">支出</button>' +
      '<button type="button" class="hig-segmented-btn ' + (m.type === 'income' ? 'active' : '') + '" data-tx-type="income" style="padding:9px;font-size:14px;">收入</button>' +
      '</div>' +
      '<div class="field"><label class="field-label">金额</label><div class="hig-input-amount-wrap"><span class="hig-input-currency">¥</span>' +
      '<input id="tx-amount" type="number" step="0.01" min="0.01" required placeholder="0.00" value="' + esc(m.amount) + '" class="hig-input hig-input-amount hig-num" /></div></div>' +
      '<div class="grid-2-fixed">' +
      '<div class="field"><div class="row-between"><label class="field-label">' + I.icon('tag', 12, 1.8) + ' 分类</label>' +
      '<button type="button" class="link-btn" style="font-size:12px;" data-action="toggle-tx-new-cat">' + (m.addingCat ? '取消' : '自定义') + '</button></div>' +
      catControl + '</div>' +
      '<div class="field"><label class="field-label">' + I.icon('wallet', 12, 1.8) + ' 账户</label>' +
      '<select id="tx-account" class="hig-input">' +
      state.store.accounts.map(function (a) {
        return '<option value="' + a.id + '" ' + (Number(m.accountId) === a.id ? 'selected' : '') + '>' + esc(a.name) + '</option>';
      }).join('') +
      '</select></div></div>' +
      '<div class="field"><label class="field-label">' + I.icon('calendar', 12, 1.8) + ' 日期时间</label>' +
      '<input id="tx-timestamp" type="datetime-local" required value="' + esc(m.timestamp) + '" class="hig-input hig-num" /></div>' +
      '<div class="field"><label class="field-label">' + I.icon('target', 12, 1.8) + ' 关联储蓄目标（可选）</label>' +
      '<select id="tx-goal" class="hig-input"><option value="">不关联目标</option>' +
      activeGoals.map(function (g) {
        return '<option value="' + g.id + '" ' + (m.goalId === g.id ? 'selected' : '') + '>' + esc(g.name) + '（已攒 ¥' + Number(g.current_amount).toLocaleString('zh-CN') + '）</option>';
      }).join('') +
      '</select><p class="hint-text">关联后：支出增加目标进度，收入减少目标进度。</p></div>' +
      '<div class="field"><label class="field-label">' + I.icon('file', 12, 1.8) + ' 备注</label>' +
      '<textarea id="tx-note" class="hig-input" style="min-height:66px;resize:none;" placeholder="添加备注（可选）">' + esc(m.note) + '</textarea></div>' +
      '<button type="submit" class="hig-btn-primary btn-full" style="min-height:48px;font-size:16px;">' + (m.editingId ? '保存修改' : '确认入账') + '</button>' +
      '</form></div></div>';
  }

  function renderGoalModal() {
    var g = state.goalModal;
    if (!g) return '';
    return '<div class="modal-overlay">' +
      '<div class="modal-backdrop" data-action="close-goal-modal"></div>' +
      '<div class="hig-sheet">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-header"><h2 class="sheet-title">' + (g.editingId ? '编辑储蓄目标' : '新建储蓄目标') + '</h2>' +
      '<button type="button" class="icon-btn-circle" data-action="close-goal-modal" aria-label="关闭">' + I.icon('x', 17, 2) + '</button></div>' +
      '<form class="sheet-body" data-form="save-goal">' +
      '<div class="field"><label class="field-label">目标名称</label><input name="name" type="text" required value="' + esc(g.name) + '" placeholder="例如：应急备用金、新房家电" class="hig-input" /></div>' +
      '<div class="grid-2-fixed">' +
      '<div class="field"><label class="field-label">目标金额 (元)</label><input name="target" type="number" required min="1" step="0.01" value="' + esc(g.target) + '" placeholder="10000" class="hig-input hig-num" /></div>' +
      '<div class="field"><label class="field-label">当前存款 (元)</label><input name="current" type="number" min="0" step="0.01" value="' + esc(g.current) + '" placeholder="0" class="hig-input hig-num" /></div>' +
      '</div>' +
      '<div class="field"><label class="field-label">目标截止日期（可选）</label><input name="deadline" type="date" value="' + esc(g.deadline) + '" class="hig-input hig-num" /></div>' +
      '<button type="submit" class="hig-btn-primary btn-full" style="min-height:46px;">' + (g.editingId ? '保存修改' : '创建目标') + '</button>' +
      '</form></div></div>';
  }

  function renderCharModal() {
    if (!state.charModalOpen) return '';
    var isEdit = state.charModalMode === 'edit';
    var sel = isEdit ? state.store.characters.find(function (c) { return c.id === state.selectedCharacterId; }) : null;
    var preview = state.charDraftAvatar || (sel && sel.avatar) || 'https://api.dicebear.com/7.x/bottts/svg?seed=default';
    return '<div class="modal-overlay">' +
      '<div class="modal-backdrop" data-action="close-char-modal"></div>' +
      '<div class="hig-sheet">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-header"><h2 class="sheet-title">' + (isEdit ? '编辑角色' : '新增角色') + '</h2>' +
      '<button type="button" class="icon-btn-circle" data-action="close-char-modal" aria-label="关闭">' + I.icon('x', 17, 2) + '</button></div>' +
      '<form class="sheet-body" data-form="save-char">' +
      '<div style="display:flex;justify-content:center;">' +
      '<button type="button" data-action="pick-char-avatar" style="display:flex;flex-direction:column;align-items:center;gap:6px;">' +
      '<img src="' + esc(preview) + '" alt="" class="char-avatar-lg" referrerpolicy="no-referrer" />' +
      '<span class="text-accent" style="font-size:12px;">更换头像</span></button>' +
      '<input id="char-avatar-input" type="file" accept="image/*" class="hidden" /></div>' +
      '<div class="field"><label class="field-label">角色名称</label><input name="name" type="text" required value="' + esc(sel ? sel.name : '') + '" placeholder="例如：小黑猫" class="hig-input" /></div>' +
      '<div class="field"><label class="field-label">角色描述</label><textarea name="description" class="hig-input" style="min-height:60px;resize:none;">' + esc(sel ? sel.description : '') + '</textarea></div>' +
      '<div class="field"><label class="field-label">性格设定</label><textarea name="personality" class="hig-input" style="min-height:60px;resize:none;">' + esc(sel ? sel.personality : '') + '</textarea></div>' +
      '<div class="field"><label class="field-label">打招呼语</label><input name="greeting" type="text" value="' + esc(sel ? sel.greeting : '') + '" class="hig-input" /></div>' +
      '<button type="submit" class="hig-btn-primary btn-full" style="min-height:46px;">' + I.icon('save', 16, 2) + '<span>' + (isEdit ? '保存修改' : '创建角色') + '</span></button>' +
      '</form></div></div>';
  }

  function renderMoreSheet() {
    if (!state.moreOpen) return '';
    var secondary = NAV_ITEMS.filter(function (n) { return MOBILE_PRIMARY_IDS.indexOf(n.id) === -1; });
    return '<div class="modal-overlay" id="more-sheet">' +
      '<div class="modal-backdrop" data-action="close-more"></div>' +
      '<div class="hig-sheet">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-header"><h3 class="sheet-title">更多</h3>' +
      '<button type="button" class="icon-btn-circle" data-action="close-more" aria-label="关闭菜单">' + I.icon('x', 18, 2) + '</button></div>' +
      '<div class="sheet-body"><div class="grid-3-fixed">' +
      secondary.map(function (t) {
        return '<button type="button" class="more-grid-btn ' + (state.activeTab === t.id ? 'active' : '') + '" data-nav="' + t.id + '">' +
          I.icon(t.icon, 22, 1.75) + '<span class="whitespace-nowrap">' + esc(t.label) + '</span></button>';
      }).join('') +
      '</div></div></div></div>';
  }

  function renderIOSGuideModal() {
    if (!state.showIOSGuide) return '';
    return '<div class="modal-overlay">' +
      '<div class="modal-backdrop" data-action="close-ios-guide"></div>' +
      '<div class="hig-sheet" style="max-width:380px;">' +
      '<div class="sheet-handle"></div>' +
      '<div class="sheet-header"><h3 class="sheet-title">安装到 iPhone / iPad</h3>' +
      '<button type="button" class="icon-btn-circle" data-action="close-ios-guide" aria-label="关闭">' + I.icon('x', 16, 2) + '</button></div>' +
      '<div class="sheet-body">' +
      '<ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px;font-size:14px;color:var(--hig-label-2);line-height:1.5;">' +
      '<li>用 <strong class="text-label">Safari</strong> 打开本网页</li>' +
      '<li>点击底部工具栏的 <strong class="text-label">分享</strong> 按钮</li>' +
      '<li>选择 <strong class="text-label">添加到主屏幕</strong> 即可离线打开</li>' +
      '</ol>' +
      '<button type="button" class="hig-btn-primary btn-full" data-action="close-ios-guide">知道了</button>' +
      '</div></div></div>';
  }

  function renderMainContent() {
    switch (state.activeTab) {
      case 'home': return KN.viewsCore.renderHome(state);
      case 'ledger': return KN.viewsCore.renderLedger(state);
      case 'budget': return KN.viewsCore.renderBudget(state);
      case 'goals': return KN.viewsCore.renderGoals(state);
      case 'home-plan': return KN.viewsHouse.renderNewHome(state);
      case 'mortgage': return KN.viewsHouse.renderMortgage(state);
      case 'unemployment': return KN.viewsHouse.renderUnemployment(state);
      case 'accounts': return KN.viewsCore.renderAccounts(state);
      case 'reports': return KN.viewsMore.renderReports(state);
      case 'chat': return KN.viewsMore.renderChat(state);
      case 'settings': return KN.viewsMore.renderSettings(state);
      default: return KN.viewsCore.renderHome(state);
    }
  }

  function render() {
    if (!state.store) return;
    var currentItem = NAV_ITEMS.find(function (n) { return n.id === state.activeTab; });
    var primaryTabs = MOBILE_PRIMARY_IDS.map(function (id) {
      return NAV_ITEMS.find(function (n) { return n.id === id; });
    });
    var isMoreActive = NAV_ITEMS.some(function (n) {
      return MOBILE_PRIMARY_IDS.indexOf(n.id) === -1 && n.id === state.activeTab;
    });

    var sidebarGroups = [
      { key: 'core', title: '日常' },
      { key: 'house', title: '新房与测算' },
      { key: 'more', title: '更多' }
    ].map(function (g) {
      return '<div class="nav-group"><p class="nav-group-title">' + g.title + '</p>' +
        NAV_ITEMS.filter(function (i) { return i.group === g.key; }).map(function (tab) {
          var active = state.activeTab === tab.id;
          return '<button type="button" class="nav-item ' + (active ? 'active' : '') + '" data-nav="' + tab.id + '">' +
            I.icon(tab.icon, 18, active ? 2.1 : 1.7) + '<span>' + esc(tab.label) + '</span></button>';
        }).join('') +
        '</div>';
    }).join('');

    var themeIcon = I.icon(state.isDark ? 'sun' : 'moon', 17, 1.8);
    var offlineHtml = !state.isOnline
      ? '<div class="offline-banner" role="status">' + I.icon('wifiOff', 13, 2, 'text-orange') + '<span>离线模式 · 本地数据正常可用</span></div>'
      : '';

    appEl.innerHTML =
      '<div class="app-shell">' +
      '<aside class="sidebar">' +
      '<button type="button" class="sidebar-brand" data-nav="home">' +
      '<div class="sidebar-brand-icon">' + I.catLogo(22) + '</div>' +
      '<span class="sidebar-brand-title truncate">小黑猫存钱本</span></button>' +
      '<nav class="sidebar-nav">' + sidebarGroups + '</nav>' +
      '<div class="sidebar-footer"><span class="sidebar-footer-label">IndexedDB 本地保存</span>' +
      '<button type="button" class="icon-btn" data-action="toggle-theme" aria-label="切换主题">' + themeIcon + '</button></div>' +
      '</aside>' +
      '<main class="main-area">' +
      '<header class="mobile-header">' +
      '<button type="button" class="mobile-header-brand" data-nav="home">' + I.catLogo(24) +
      '<span class="mobile-header-title truncate">' + esc(currentItem ? currentItem.label : '小黑猫存钱本') + '</span></button>' +
      '<button type="button" class="icon-btn" data-action="toggle-theme" aria-label="切换主题">' + themeIcon + '</button>' +
      '</header>' +
      '<div class="content-wrap"><div class="content-inner">' + renderMainContent() + '</div></div>' +
      '<nav class="mobile-tabbar"><div class="mobile-tabbar-grid">' +
      primaryTabs.map(function (tab) {
        var active = state.activeTab === tab.id;
        return '<button type="button" class="tab-btn ' + (active ? 'active' : '') + '" data-nav="' + tab.id + '">' +
          I.icon(tab.icon, 21, active ? 2.1 : 1.6) + '<span>' + esc(tab.shortLabel) + '</span></button>';
      }).join('') +
      '<button type="button" class="tab-btn ' + (isMoreActive || state.moreOpen ? 'active' : '') + '" data-action="open-more">' +
      I.icon('more', 21, isMoreActive || state.moreOpen ? 2.1 : 1.6) + '<span>更多</span></button>' +
      '</div></nav>' +
      '</main>' +
      offlineHtml +
      renderMoreSheet() +
      renderTxModal() +
      renderGoalModal() +
      renderCharModal() +
      renderIOSGuideModal() +
      '</div>';

    if (state.activeTab === 'chat') {
      var box = document.getElementById('chat-messages-box');
      if (box) box.scrollTop = box.scrollHeight;
    }
  }

  /* -------- Domain Actions -------- */
  function openAddTx(goalId, dateOverride) {
    var ts = (dateOverride && /^\d{4}-\d{2}-\d{2}$/.test(dateOverride))
      ? dateOverride + 'T' + D.formatDate(new Date(), 'HH:mm')
      : D.formatDate(new Date(), 'datetime-local');
    state.txModal = {
      editingId: null,
      type: 'expense',
      amount: '',
      category: goalId ? '攒钱' : '餐饮',
      accountId: state.store.accounts[0] ? state.store.accounts[0].id : 0,
      goalId: goalId || null,
      timestamp: ts,
      note: '',
      addingCat: false
    };
    render();
  }

  function openEditTx(id) {
    var tx = state.store.transactions.find(function (t) { return t.id === id; });
    if (!tx) return;
    state.txModal = {
      editingId: tx.id,
      type: tx.type,
      amount: String(tx.amount),
      category: tx.category,
      accountId: tx.account_id,
      goalId: tx.goal_id || null,
      timestamp: D.toLocalDateTimeInput(tx.timestamp),
      note: tx.note || '',
      addingCat: false
    };
    render();
  }

  function applyTxEffect(tx, sign) {
    var accDelta = (tx.type === 'income' ? tx.amount : -tx.amount) * sign;
    state.store.accounts = state.store.accounts.map(function (a) {
      return a.id === tx.account_id
        ? Object.assign({}, a, { balance: Number((a.balance + accDelta).toFixed(2)) })
        : a;
    });
    if (tx.goal_id) {
      var goalDelta = (tx.type === 'expense' ? tx.amount : -tx.amount) * sign;
      state.store.goals = state.store.goals.map(function (g) {
        if (g.id !== tx.goal_id) return g;
        var nextAmt = Math.max(0, Number((g.current_amount + goalDelta).toFixed(2)));
        return Object.assign({}, g, {
          current_amount: nextAmt,
          status: nextAmt >= g.target_amount ? 'completed' : 'active'
        });
      });
    }
  }

  function syncTxModalDraftFromDOM() {
    var m = state.txModal;
    if (!m) return;
    var amtEl = document.getElementById('tx-amount');
    var catEl = document.getElementById('tx-category');
    var accEl = document.getElementById('tx-account');
    var tsEl = document.getElementById('tx-timestamp');
    var gEl = document.getElementById('tx-goal');
    var nEl = document.getElementById('tx-note');
    if (amtEl) m.amount = amtEl.value;
    if (catEl) m.category = catEl.value;
    if (accEl) m.accountId = parseInt(accEl.value, 10) || m.accountId;
    if (tsEl) m.timestamp = tsEl.value;
    if (gEl) m.goalId = gEl.value ? parseInt(gEl.value, 10) : null;
    if (nEl) m.note = nEl.value;
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(file);
    });
  }

  function sendChatMessage(text) {
    var chars = state.store.characters;
    var sel = chars.find(function (c) { return c.id === state.selectedCharacterId; }) || chars[0];
    if (!sel || !text.trim() || state.chatLoading) return;

    var userMsg = text.trim();
    state.store.messages.push({
      id: state.store.nextIds.messages++,
      character_id: sel.id,
      role: 'user',
      content: userMsg,
      timestamp: new Date().toISOString()
    });
    state.chatLoading = true;
    persistNow();
    render();

    var apiKey = (state.store.settings.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      state.store.messages.push({
        id: state.store.nextIds.messages++,
        character_id: sel.id,
        role: 'assistant',
        content: '目前还没有配置 Gemini API Key。请前往「数据与设置」填写后再开始对话。离线记账、预算、房贷与报表功能不受影响。',
        timestamp: new Date().toISOString()
      });
      state.chatLoading = false;
      persistNow();
      render();
      return;
    }

    var now = new Date();
    var mStart = D.startOfMonth(now);
    var mEnd = D.endOfMonth(now);
    var monthTx = state.enrichedTransactions.filter(function (t) { return D.isWithinInterval(t.timestamp, mStart, mEnd); });
    var totalBalance = state.store.accounts.reduce(function (s, a) { return s + a.balance; }, 0);
    var monthIn = monthTx.filter(function (t) { return t.type === 'income'; }).reduce(function (s, t) { return s + t.amount; }, 0);
    var monthOut = monthTx.filter(function (t) { return t.type === 'expense'; }).reduce(function (s, t) { return s + t.amount; }, 0);
    var ms = F.calculateMortgage(state.store.mortgage, now);

    var ctx = [
      'Current Financial Status:',
      '- Total Balance: ¥' + totalBalance.toFixed(2),
      '- This Month (' + D.formatDate(now, 'yyyy-MM') + '): Income: ¥' + monthIn.toFixed(2) + ', Expense: ¥' + monthOut.toFixed(2),
      '- Recent Transactions: ' + (state.enrichedTransactions.slice(0, 5).map(function (t) {
        return (t.type === 'income' ? '+' : '-') + t.amount + ' (' + t.category + ': ' + (t.note || '无备注') + ')';
      }).join('; ') || '暂无'),
      '- Active Goals: ' + (state.store.goals.filter(function (g) { return g.status === 'active'; }).map(function (g) {
        return g.name + ': ' + g.current_amount + '/' + g.target_amount;
      }).join('; ') || '暂无'),
      '- Mortgage Remaining Principal: ¥' + ms.currentRemainingPrincipal.toFixed(0) + ', Other Loan Remaining: ¥' + ms.relativeLoanRemaining.toFixed(0)
    ].join('\n');

    var model = state.store.settings.GEMINI_MODEL || 'gemini-3-flash-preview';
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);

    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: {
          parts: [{
            text: 'You are roleplaying as ' + sel.name + '.\nPersonality: ' + sel.personality + '\nDescription: ' + sel.description + '\n\nUser Financial Context:\n' + ctx + '\n\nBe a warm, concise bookkeeping companion. Respond in Chinese unless the user writes in another language.'
          }]
        },
        contents: [{ role: 'user', parts: [{ text: userMsg }] }]
      })
    }).then(function (res) {
      return res.json();
    }).then(function (json) {
      var reply = '';
      try {
        reply = json.candidates[0].content.parts[0].text;
      } catch (e) {
        reply = (json && json.error && json.error.message) ? ('接口返回提示：' + json.error.message) : '抱歉，没有收到有效回复。';
      }
      state.store.messages.push({
        id: state.store.nextIds.messages++,
        character_id: sel.id,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString()
      });
    }).catch(function () {
      state.store.messages.push({
        id: state.store.nextIds.messages++,
        character_id: sel.id,
        role: 'assistant',
        content: '网络或密钥似乎有些问题，请检查设置后再试。',
        timestamp: new Date().toISOString()
      });
    }).then(function () {
      state.chatLoading = false;
      persistNow();
      render();
    });
  }

  /* -------- Delegated Event Handlers -------- */
  appEl.addEventListener('click', function (e) {
    var btn = e.target.closest('button, [data-action], [data-nav], [data-cal-date]');
    if (!btn) return;

    var navId = btn.getAttribute('data-nav');
    if (navId) {
      state.activeTab = navId;
      state.moreOpen = false;
      state.dataNotice = null;
      if (navId === 'settings') refreshSnapshots();
      render();
      window.scrollTo(0, 0);
      return;
    }

    var action = btn.getAttribute('data-action');
    if (action) {
      if (action === 'toggle-theme') {
        var next = state.isDark ? 'light' : 'dark';
        state.themePref = next;
        state.isDark = S.applyTheme(next);
        render();
      } else if (action === 'open-more') {
        state.moreOpen = true; render();
      } else if (action === 'close-more') {
        state.moreOpen = false; render();
      } else if (action === 'open-add-tx') {
        openAddTx(null, null);
      } else if (action === 'open-add-tx-date') {
        openAddTx(null, state.selectedCalendarDate);
      } else if (action === 'close-tx-modal') {
        state.txModal = null; render();
      } else if (action === 'toggle-tx-new-cat') {
        syncTxModalDraftFromDOM();
        state.txModal.addingCat = !state.txModal.addingCat;
        render();
      } else if (action === 'confirm-new-cat') {
        syncTxModalDraftFromDOM();
        var inp = document.getElementById('tx-new-cat');
        var name = inp ? inp.value.trim() : '';
        if (name) {
          var t = state.txModal.type;
          if (state.store.customCategories[t].indexOf(name) === -1) {
            state.store.customCategories[t].push(name);
            persistNow();
          }
          state.txModal.category = name;
        }
        state.txModal.addingCat = false;
        render();
      } else if (action === 'clear-cal-date') {
        state.selectedCalendarDate = null; render();
      } else if (action === 'open-add-budget') {
        state.budgetAdding = true; state.budgetCustomMode = false; render();
      } else if (action === 'close-add-budget') {
        state.budgetAdding = false; render();
      } else if (action === 'toggle-budget-custom') {
        state.budgetCustomMode = !state.budgetCustomMode; render();
      } else if (action === 'cancel-edit-budget') {
        state.budgetEditingId = null; render();
      } else if (action === 'open-add-goal') {
        state.goalModal = { editingId: null, name: '', target: '', current: '', deadline: '' }; render();
      } else if (action === 'close-goal-modal') {
        state.goalModal = null; render();
      } else if (action === 'open-add-account') {
        state.accountAdding = true; render();
      } else if (action === 'close-add-account') {
        state.accountAdding = false; render();
      } else if (action === 'toggle-auto-paid') {
        var curSum = F.calculateMortgage(state.store.mortgage);
        if (curSum.isAutoPaidMonths) {
          state.store.mortgage.autoCalcPaidMonths = false;
          state.store.mortgage.paidMonths = curSum.paidMonths;
        } else {
          state.store.mortgage.autoCalcPaidMonths = true;
        }
        persistNow(); render();
      } else if (action === 'clear-extra-repay') {
        state.store.mortgage.monthlyExtra = 0;
        state.store.mortgage.annualExtra = 0;
        persistNow(); render();
      } else if (action === 'export-json') {
        S.exportStoreAsJson(state.store);
        state.dataNotice = { type: 'success', text: '已导出完整 JSON 备份文件。' };
        render();
      } else if (action === 'export-csv') {
        S.exportTransactionsAsCsv(state.store);
        state.dataNotice = { type: 'success', text: '已导出 ' + state.store.transactions.length + ' 笔账单为 CSV 文件。' };
        render();
      } else if (action === 'trigger-import-json') {
        var fi = document.getElementById('backup-json-input');
        if (fi) fi.click();
      } else if (action === 'create-snapshot') {
        S.createSnapshot(state.store, '手动快照备份').then(function (ok) {
          state.dataNotice = ok
            ? { type: 'success', text: '已在本地 IndexedDB 创建快照备份。' }
            : { type: 'error', text: '快照创建失败：当前浏览器限制了 IndexedDB。' };
          return refreshSnapshots();
        }).then(function () { render(); });
      } else if (action === 'ask-reset') {
        state.confirmReset = true; render();
      } else if (action === 'cancel-reset') {
        state.confirmReset = false; render();
      } else if (action === 'confirm-reset') {
        S.createSnapshot(state.store, '清空重置前自动备份').then(function () {
          state.store = S.createDefaultStore();
          state.selectedCharacterId = state.store.characters[0].id;
          state.confirmReset = false;
          refreshEnriched();
          return persistNow();
        }).then(function () {
          state.dataNotice = { type: 'success', text: '已重置为初始空账本（重置前快照已保留，可随时恢复）。' };
          return refreshSnapshots();
        }).then(function () { render(); });
      } else if (action === 'pwa-install' && state.deferredInstallPrompt) {
        state.deferredInstallPrompt.prompt();
        state.deferredInstallPrompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') {
            state.pwaInstalled = true;
            state.deferredInstallPrompt = null;
          }
          render();
        });
      } else if (action === 'open-ios-guide') {
        state.showIOSGuide = true; render();
      } else if (action === 'close-ios-guide') {
        state.showIOSGuide = false; render();
      } else if (action === 'open-add-char') {
        state.charModalMode = 'create'; state.charDraftAvatar = ''; state.charModalOpen = true; render();
      } else if (action === 'open-edit-char') {
        state.charModalMode = 'edit'; state.charDraftAvatar = ''; state.charModalOpen = true; render();
      } else if (action === 'close-char-modal') {
        state.charModalOpen = false; render();
      } else if (action === 'pick-char-avatar') {
        var avInp = document.getElementById('char-avatar-input');
        if (avInp) avInp.click();
      } else if (action === 'import-char-json') {
        var cj = document.getElementById('char-json-input');
        if (cj) cj.click();
      } else if (action === 'import-char-img') {
        var ci = document.getElementById('char-img-input');
        if (ci) ci.click();
      } else if (action === 'del-char') {
        var selChar = state.store.characters.find(function (c) { return c.id === state.selectedCharacterId; });
        if (selChar && confirm('确定要删除角色「' + selChar.name + '」吗？')) {
          state.store.characters = state.store.characters.filter(function (c) { return c.id !== selChar.id; });
          state.store.messages = state.store.messages.filter(function (m) { return m.character_id !== selChar.id; });
          state.selectedCharacterId = state.store.characters[0] ? state.store.characters[0].id : null;
          persistNow(); render();
        }
      }
      return;
    }

    /* Data-attribute shortcuts */
    if (btn.hasAttribute('data-cal-date')) {
      var ds = btn.getAttribute('data-cal-date');
      state.selectedCalendarDate = (state.selectedCalendarDate === ds) ? null : ds;
      render();
      return;
    }
    if (btn.hasAttribute('data-ledger-month')) {
      var delta = parseInt(btn.getAttribute('data-ledger-month'), 10);
      state.filterMonth = D.addMonths(state.filterMonth, delta);
      state.selectedCalendarDate = null;
      render();
      return;
    }
    if (btn.hasAttribute('data-budget-month')) {
      state.budgetMonth = D.addMonths(state.budgetMonth, parseInt(btn.getAttribute('data-budget-month'), 10));
      render();
      return;
    }
    if (btn.hasAttribute('data-report-month')) {
      state.reportMonth = D.addMonths(state.reportMonth, parseInt(btn.getAttribute('data-report-month'), 10));
      render();
      return;
    }
    if (btn.hasAttribute('data-edit-tx')) {
      openEditTx(parseInt(btn.getAttribute('data-edit-tx'), 10));
      return;
    }
    if (btn.hasAttribute('data-del-tx')) {
      var txId = parseInt(btn.getAttribute('data-del-tx'), 10);
      if (confirm('确定要删除这笔记录吗？')) {
        var target = state.store.transactions.find(function (t) { return t.id === txId; });
        if (target) {
          applyTxEffect(target, -1);
          state.store.transactions = state.store.transactions.filter(function (t) { return t.id !== txId; });
          refreshEnriched();
          persistNow();
          render();
        }
      }
      return;
    }
    if (btn.hasAttribute('data-tx-type')) {
      syncTxModalDraftFromDOM();
      var nt = btn.getAttribute('data-tx-type');
      state.txModal.type = nt;
      var list = nt === 'expense'
        ? S.uniqueStrings(S.DEFAULT_EXPENSE_CATEGORIES.concat(state.store.customCategories.expense))
        : S.uniqueStrings(S.DEFAULT_INCOME_CATEGORIES.concat(state.store.customCategories.income));
      if (list.indexOf(state.txModal.category) === -1) state.txModal.category = list[0] || '其他';
      render();
      return;
    }
    if (btn.hasAttribute('data-edit-budget')) {
      state.budgetEditingId = parseInt(btn.getAttribute('data-edit-budget'), 10);
      render();
      return;
    }
    if (btn.hasAttribute('data-del-budget')) {
      var bid = parseInt(btn.getAttribute('data-del-budget'), 10);
      var bItem = state.store.budgets.find(function (b) { return b.id === bid; });
      if (bItem && confirm('确定要删除「' + bItem.category + '」的预算吗？')) {
        state.store.budgets = state.store.budgets.filter(function (b) { return b.id !== bid; });
        persistNow(); render();
      }
      return;
    }
    if (btn.hasAttribute('data-edit-goal')) {
      var gid = parseInt(btn.getAttribute('data-edit-goal'), 10);
      var gItem = state.store.goals.find(function (g) { return g.id === gid; });
      if (gItem) {
        state.goalModal = {
          editingId: gItem.id,
          name: gItem.name,
          target: String(gItem.target_amount),
          current: String(gItem.current_amount),
          deadline: gItem.deadline || ''
        };
        render();
      }
      return;
    }
    if (btn.hasAttribute('data-del-goal')) {
      var dgId = parseInt(btn.getAttribute('data-del-goal'), 10);
      var dgItem = state.store.goals.find(function (g) { return g.id === dgId; });
      if (dgItem && confirm('确定要删除「' + dgItem.name + '」吗？')) {
        state.store.goals = state.store.goals.filter(function (g) { return g.id !== dgId; });
        refreshEnriched(); persistNow(); render();
      }
      return;
    }
    if (btn.hasAttribute('data-deposit-goal')) {
      openAddTx(parseInt(btn.getAttribute('data-deposit-goal'), 10), null);
      return;
    }
    if (btn.hasAttribute('data-pick-acc-icon')) {
      state.newAccountIcon = btn.getAttribute('data-pick-acc-icon');
      render();
      return;
    }
    if (btn.hasAttribute('data-del-account')) {
      var aid = parseInt(btn.getAttribute('data-del-account'), 10);
      if (confirm('确定要删除这个账户吗？')) {
        state.store.accounts = state.store.accounts.filter(function (a) { return a.id !== aid; });
        refreshEnriched(); persistNow(); render();
      }
      return;
    }
    if (btn.hasAttribute('data-del-cost-list')) {
      var lk = btn.getAttribute('data-del-cost-list');
      var cid = parseInt(btn.getAttribute('data-del-cost-id'), 10);
      state.store.homePlan[lk] = state.store.homePlan[lk].filter(function (x) { return x.id !== cid; });
      persistNow(); render();
      return;
    }
    if (btn.hasAttribute('data-mortgage-tab')) {
      state.mortgageSubTab = btn.getAttribute('data-mortgage-tab');
      render();
      return;
    }
    if (btn.hasAttribute('data-sched-mode')) {
      state.mortgageScheduleMode = btn.getAttribute('data-sched-mode');
      render();
      return;
    }
    if (btn.hasAttribute('data-preset-m')) {
      state.store.mortgage.monthlyExtra = Number(btn.getAttribute('data-preset-m')) || 0;
      state.store.mortgage.annualExtra = Number(btn.getAttribute('data-preset-a')) || 0;
      persistNow(); render();
      return;
    }
    if (btn.hasAttribute('data-toggle-unemp')) {
      var key = btn.getAttribute('data-toggle-unemp');
      var cfg = state.store.unemployment;
      if (key === 'useLiveSavings') {
        if (cfg.useLiveSavings) cfg.customSavings = state.store.accounts.reduce(function (s, a) { return s + (Number(a.balance) || 0); }, 0);
        cfg.useLiveSavings = !cfg.useLiveSavings;
      } else if (key === 'useLiveMortgage') {
        if (cfg.useLiveMortgage) cfg.customMortgage = Math.round(F.calculateMortgage(state.store.mortgage).currentCardPayment);
        cfg.useLiveMortgage = !cfg.useLiveMortgage;
      } else if (key === 'useLiveFixed') {
        if (cfg.useLiveFixed) cfg.customFixed = state.store.homePlan.monthlyFixedCosts.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
        cfg.useLiveFixed = !cfg.useLiveFixed;
      }
      persistNow(); render();
      return;
    }
    if (btn.hasAttribute('data-select-char')) {
      state.selectedCharacterId = parseInt(btn.getAttribute('data-select-char'), 10);
      render();
      return;
    }
    if (btn.hasAttribute('data-theme')) {
      var tp = btn.getAttribute('data-theme');
      state.themePref = tp;
      state.isDark = S.applyTheme(tp);
      render();
      return;
    }
    if (btn.hasAttribute('data-import-mode')) {
      state.importMode = btn.getAttribute('data-import-mode');
      render();
      return;
    }
    if (btn.hasAttribute('data-restore-snap')) {
      var sid = parseInt(btn.getAttribute('data-restore-snap'), 10);
      if (confirm('确定要恢复该快照数据吗？当前状态会自动保存为新快照。')) {
        S.getSnapshotById(sid).then(function (snap) {
          if (!snap || !snap.data) return;
          return S.createSnapshot(state.store, '恢复快照前自动备份').then(function () {
            state.store = S.normalizeStore(snap.data);
            state.selectedCharacterId = state.store.characters[0] ? state.store.characters[0].id : null;
            refreshEnriched();
            return persistNow();
          }).then(function () {
            state.dataNotice = { type: 'success', text: '已成功恢复快照（当前共 ' + state.store.transactions.length + ' 笔账单）。' };
            return refreshSnapshots();
          }).then(function () { render(); });
        });
      }
      return;
    }
    if (btn.hasAttribute('data-del-snap')) {
      var dsid = parseInt(btn.getAttribute('data-del-snap'), 10);
      S.deleteSnapshotById(dsid).then(refreshSnapshots);
      return;
    }
  });

  /* Form submissions */
  appEl.addEventListener('submit', function (e) {
    var form = e.target;
    var kind = form.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();

    if (kind === 'save-tx') {
      syncTxModalDraftFromDOM();
      var m = state.txModal;
      var amt = parseFloat(m.amount);
      if (Number.isNaN(amt) || amt <= 0 || !m.accountId) return;
      var ts = (m.timestamp && m.timestamp.length === 16) ? m.timestamp + ':00' : m.timestamp;

      if (m.editingId) {
        var existing = state.store.transactions.find(function (t) { return t.id === m.editingId; });
        if (existing) {
          applyTxEffect(existing, -1);
          var updated = Object.assign({}, existing, {
            amount: amt,
            type: m.type,
            category: m.category || '其他',
            timestamp: ts,
            account_id: Number(m.accountId),
            note: (m.note || '').trim(),
            goal_id: m.goalId
          });
          applyTxEffect(updated, 1);
          state.store.transactions = state.store.transactions.map(function (t) {
            return t.id === m.editingId ? updated : t;
          });
        }
      } else {
        var created = {
          id: state.store.nextIds.transactions++,
          amount: amt,
          type: m.type,
          category: m.category || '其他',
          timestamp: ts,
          account_id: Number(m.accountId),
          note: (m.note || '').trim(),
          goal_id: m.goalId
        };
        applyTxEffect(created, 1);
        state.store.transactions.unshift(created);
      }
      state.txModal = null;
      refreshEnriched();
      persistNow();
      render();
    } else if (kind === 'add-budget') {
      var cat = String(form.elements.category.value || '').trim();
      var bAmt = parseFloat(form.elements.amount.value);
      if (!cat || Number.isNaN(bAmt) || bAmt < 0) return;
      state.store.budgets.push({ id: state.store.nextIds.budgets++, category: cat, amount: bAmt });
      state.budgetAdding = false;
      persistNow(); render();
    } else if (kind === 'edit-budget') {
      var ebId = parseInt(form.getAttribute('data-id'), 10);
      var ebCat = String(form.elements.category.value || '').trim();
      var ebAmt = parseFloat(form.elements.amount.value);
      if (!ebCat || Number.isNaN(ebAmt) || ebAmt < 0) return;
      state.store.budgets = state.store.budgets.map(function (b) {
        return b.id === ebId ? { id: b.id, category: ebCat, amount: ebAmt } : b;
      });
      state.budgetEditingId = null;
      persistNow(); render();
    } else if (kind === 'save-goal') {
      var gName = String(form.elements.name.value || '').trim();
      var gTarget = parseFloat(form.elements.target.value);
      var gCurrent = Math.max(0, parseFloat(form.elements.current.value) || 0);
      var gDeadline = String(form.elements.deadline.value || '') || undefined;
      if (!gName || Number.isNaN(gTarget) || gTarget <= 0) return;
      if (state.goalModal && state.goalModal.editingId) {
        var egId = state.goalModal.editingId;
        state.store.goals = state.store.goals.map(function (g) {
          return g.id === egId ? Object.assign({}, g, {
            name: gName,
            target_amount: gTarget,
            current_amount: gCurrent,
            deadline: gDeadline,
            status: gCurrent >= gTarget ? 'completed' : 'active'
          }) : g;
        });
      } else {
        state.store.goals.unshift({
          id: state.store.nextIds.goals++,
          name: gName,
          target_amount: gTarget,
          current_amount: gCurrent,
          deadline: gDeadline,
          icon: 'Fish',
          status: gCurrent >= gTarget ? 'completed' : 'active',
          created_at: new Date().toISOString()
        });
      }
      state.goalModal = null;
      refreshEnriched(); persistNow(); render();
    } else if (kind === 'add-account') {
      var aName = String(form.elements.name.value || '').trim();
      if (!aName) return;
      state.store.accounts.push({
        id: state.store.nextIds.accounts++,
        name: aName,
        balance: parseFloat(form.elements.balance.value) || 0,
        icon: state.newAccountIcon || 'Wallet',
        created_at: new Date().toISOString()
      });
      state.accountAdding = false;
      refreshEnriched(); persistNow(); render();
    } else if (kind === 'add-cost') {
      var listKey = form.getAttribute('data-cost-list');
      var cName = String(form.elements.name.value || '').trim();
      if (!cName) return;
      state.store.homePlan[listKey].push({
        id: state.store.nextIds.costItems++,
        name: cName,
        amount: 0,
        note: ''
      });
      persistNow(); render();
    } else if (kind === 'chat-send') {
      var text = String(form.elements.text.value || '');
      form.elements.text.value = '';
      sendChatMessage(text);
    } else if (kind === 'save-char') {
      var cn = String(form.elements.name.value || '').trim();
      if (!cn) return;
      var payload = {
        name: cn,
        description: String(form.elements.description.value || ''),
        personality: String(form.elements.personality.value || ''),
        greeting: String(form.elements.greeting.value || '喵~')
      };
      if (state.charModalMode === 'edit' && state.selectedCharacterId) {
        state.store.characters = state.store.characters.map(function (c) {
          if (c.id !== state.selectedCharacterId) return c;
          return Object.assign({}, c, payload, { avatar: state.charDraftAvatar || c.avatar });
        });
      } else {
        var newCharId = state.store.nextIds.characters++;
        state.store.characters.push(Object.assign({}, payload, {
          id: newCharId,
          avatar: state.charDraftAvatar || ('https://api.dicebear.com/7.x/bottts/svg?seed=' + encodeURIComponent(cn)),
          created_at: new Date().toISOString()
        }));
        state.selectedCharacterId = newCharId;
      }
      state.charModalOpen = false;
      state.charDraftAvatar = '';
      persistNow(); render();
    } else if (kind === 'save-settings') {
      state.store.settings.GEMINI_API_KEY = String(form.elements.apiKey.value || '').trim();
      state.store.settings.GEMINI_MODEL = String(form.elements.model.value || 'gemini-3-flash-preview');
      state.settingsSavedMsg = '已保存到本地';
      persistNow(); render();
      setTimeout(function () {
        state.settingsSavedMsg = '';
        if (state.activeTab === 'settings') render();
      }, 2800);
    }
  });

  /* Live input & change handlers (keeps mobile keyboard focused smoothly) */
  appEl.addEventListener('input', function (e) {
    var el = e.target;
    if (el.id === 'tx-goal' && state.txModal && el.value) {
      var catEl = document.getElementById('tx-category');
      if (catEl) {
        var opt = Array.prototype.find.call(catEl.options, function (o) { return o.value === '攒钱'; });
        if (opt) catEl.value = '攒钱';
      }
    }
    if (el.hasAttribute('data-hp-field')) {
      var f = el.getAttribute('data-hp-field');
      state.store.homePlan[f] = numVal(el.value);
      persistDebounced();
    } else if (el.hasAttribute('data-cost-list')) {
      var lk = el.getAttribute('data-cost-list');
      var cid = parseInt(el.getAttribute('data-cost-id'), 10);
      var cf = el.getAttribute('data-cost-field');
      state.store.homePlan[lk] = state.store.homePlan[lk].map(function (it) {
        if (it.id !== cid) return it;
        var next = Object.assign({}, it);
        next[cf] = cf === 'amount' ? numVal(el.value) : el.value;
        return next;
      });
      persistDebounced();
    } else if (el.hasAttribute('data-mortgage-field')) {
      var mf = el.getAttribute('data-mortgage-field');
      if (mf === 'firstPaymentMonth') {
        state.store.mortgage.firstPaymentMonth = el.value;
        state.store.mortgage.autoCalcPaidMonths = el.value ? (state.store.mortgage.autoCalcPaidMonths !== false) : false;
      } else if (mf === 'paymentDay') {
        state.store.mortgage.paymentDay = Math.min(31, Math.max(1, Math.round(numVal(el.value) || 1)));
      } else if (mf === 'totalMonths') {
        state.store.mortgage.totalMonths = Math.max(1, numVal(el.value));
      } else {
        state.store.mortgage[mf] = numVal(el.value);
      }
      persistDebounced();
    } else if (el.hasAttribute('data-unemp-field')) {
      var uf = el.getAttribute('data-unemp-field');
      state.store.unemployment[uf] = uf === 'safetyMonths' ? parseInt(el.value, 10) : numVal(el.value);
      persistDebounced();
    }
  });

  appEl.addEventListener('change', function (e) {
    var el = e.target;

    /* File imports */
    if (el.id === 'backup-json-input' && el.files && el.files[0]) {
      readFileAsText(el.files[0]).then(function (txt) {
        var parsed = JSON.parse(txt);
        if (!parsed || typeof parsed !== 'object') throw new Error('JSON 格式不正确');
        var mode = state.importMode || 'merge';
        return S.createSnapshot(state.store, mode === 'merge' ? '合并导入前自动备份' : '覆盖恢复前自动备份').then(function () {
          state.store = mode === 'merge' ? S.mergeImportedStore(state.store, parsed) : S.normalizeStore(parsed);
          state.selectedCharacterId = state.store.characters[0] ? state.store.characters[0].id : null;
          refreshEnriched();
          return persistNow();
        }).then(function () {
          state.dataNotice = {
            type: 'success',
            text: mode === 'merge'
              ? '导入成功！已合并保留原有记录，当前共 ' + state.store.transactions.length + ' 笔账单。'
              : '已覆盖恢复备份，当前共 ' + state.store.transactions.length + ' 笔账单。'
          };
          return refreshSnapshots();
        }).then(function () { render(); });
      }).catch(function () {
        state.dataNotice = { type: 'error', text: '导入失败：请确认选择的是有效的 JSON 备份文件。' };
        render();
      }).then(function () { el.value = ''; });
      return;
    }

    if (el.id === 'char-json-input' && el.files && el.files[0]) {
      readFileAsText(el.files[0]).then(function (txt) {
        var json = JSON.parse(txt);
        var nid = state.store.nextIds.characters++;
        state.store.characters.push({
          id: nid,
          name: json.name || json.char_name || '小黑猫',
          description: json.description || json.char_persona || '',
          personality: json.personality || '',
          greeting: json.first_mes || '喵~',
          avatar: json.avatar || ('https://api.dicebear.com/7.x/bottts/svg?seed=' + encodeURIComponent(json.name || 'cat')),
          created_at: new Date().toISOString()
        });
        state.selectedCharacterId = nid;
        persistNow(); render();
      }).catch(function () {}).then(function () { el.value = ''; });
      return;
    }

    if (el.id === 'char-img-input' && el.files && el.files[0]) {
      readFileAsDataUrl(el.files[0]).then(function (dataUrl) {
        state.charModalMode = 'create';
        state.charDraftAvatar = dataUrl;
        state.charModalOpen = true;
        render();
      }).then(function () { el.value = ''; });
      return;
    }

    if (el.id === 'char-avatar-input' && el.files && el.files[0]) {
      readFileAsDataUrl(el.files[0]).then(function (dataUrl) {
        state.charDraftAvatar = dataUrl;
        render();
      }).then(function () { el.value = ''; });
      return;
    }

    /* Re-render calculated summaries cleanly after field edit commits */
    if (el.hasAttribute('data-hp-field') || el.hasAttribute('data-cost-list') || el.hasAttribute('data-mortgage-field') || el.hasAttribute('data-unemp-field')) {
      persistNow();
      render();
    }
  });

  /* Connectivity & PWA events */
  window.addEventListener('online', function () { state.isOnline = true; render(); });
  window.addEventListener('offline', function () { state.isOnline = false; render(); });
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (state.activeTab === 'settings') render();
  });
  window.addEventListener('appinstalled', function () {
    state.pwaInstalled = true;
    state.deferredInstallPrompt = null;
    if (state.activeTab === 'settings') render();
  });

  if (window.matchMedia) {
    var mql = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () {
      if (state.themePref === 'system') {
        state.isDark = S.applyTheme('system');
        render();
      }
    };
    if (mql.addEventListener) mql.addEventListener('change', onScheme);
    else if (mql.addListener) mql.addListener(onScheme);
  }

  /* Bind interactive chart tooltip readouts once */
  C.bindChartInteractions(appEl);

  /* Boot sequence */
  function boot() {
    var ua = (navigator.userAgent || '').toLowerCase();
    state.isIOS = /iphone|ipad|ipod/.test(ua);
    state.pwaInstalled = Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      navigator.standalone === true
    );
    state.isDark = S.applyTheme(state.themePref);

    S.loadInitialStore().then(function (loaded) {
      state.store = loaded;
      state.selectedCharacterId = loaded.characters[0] ? loaded.characters[0].id : null;
      refreshEnriched();
      global.__knBooted = true;
      render();
      refreshSnapshots();
    }).catch(function (err) {
      if (global.showKnError) {
        global.showKnError(err && err.message ? err.message : '初始化数据库失败');
      }
    });

    /* Safe Service Worker registration scoped strictly to current relative path (works under /Cat/) */
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        try {
          navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
        } catch (e) {}
      });
    }
  }

  boot();
})(window);
