/* Additional Views: Reports, ChatInterface (direct REST Gemini API, zero SDK), SettingsView (with IndexedDB Snapshot Restore) */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var D = KN.dates;
  var F = KN.finance;
  var I = KN.icons;
  var C = KN.charts;
  var S = KN.storage;

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderReports(state) {
    var month = state.reportMonth;
    var txList = state.enrichedTransactions;
    var mStart = D.startOfMonth(month);
    var mEnd = D.endOfMonth(month);

    var monthTx = txList.filter(function (t) { return D.isWithinInterval(t.timestamp, mStart, mEnd); });
    var income = monthTx.filter(function (t) { return t.type === 'income'; }).reduce(function (s, t) { return s + t.amount; }, 0);
    var expense = monthTx.filter(function (t) { return t.type === 'expense'; }).reduce(function (s, t) { return s + t.amount; }, 0);

    var catMap = {};
    monthTx.filter(function (t) { return t.type === 'expense'; }).forEach(function (t) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    });
    var categoryData = Object.keys(catMap).map(function (k) {
      return { name: k, value: Number(catMap[k].toFixed(2)) };
    }).sort(function (a, b) { return b.value - a.value; });

    var trendMap = {};
    var now = new Date();
    var order = [];
    for (var i = 29; i >= 0; i--) {
      var key = D.formatDate(D.subDays(now, i), 'MM-dd');
      order.push(key);
      trendMap[key] = { date: key, income: 0, expense: 0 };
    }
    txList.forEach(function (t) {
      var key = D.formatDate(t.timestamp, 'MM-dd');
      if (trendMap[key]) {
        if (t.type === 'income') trendMap[key].income += t.amount;
        else trendMap[key].expense += t.amount;
      }
    });
    var trendData = order.map(function (k) { return trendMap[k]; });

    var donutHtml = C.renderDonutChart(categoryData);
    var trendHtml = C.renderLineChart({
      data: trendData,
      xKey: 'date',
      yFormatter: function (v) { return Math.round(v).toString(); },
      tooltipDecimals: 2,
      series: [
        { key: 'expense', name: '支出', color: '#FF3B30' },
        { key: 'income', name: '收入', color: '#34C759' }
      ],
      height: 230
    });

    return '<div class="page-stack">' +
      '<div class="page-header">' +
      '<div><h2 class="page-title">收支报表</h2><p class="page-subtitle">查看月度分类支出占比与近 30 天收支走势</p></div>' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn" data-report-month="-1" aria-label="上个月">' + I.icon('chevronLeft', 15, 2) + '</button>' +
      '<span class="hig-num" style="padding:0 8px;font-size:13px;font-weight:500;">' + D.formatDate(month, 'yyyy年M月') + '</span>' +
      '<button type="button" class="hig-segmented-btn" data-report-month="1" aria-label="下个月">' + I.icon('chevronRight', 15, 2) + '</button>' +
      '</div></div>' +

      '<div class="grid-3">' +
      '<div class="hig-card"><p class="kpi-label">当月收入</p><p class="kpi-value-lg hig-num text-green">' + F.formatCurrency(income) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">当月支出</p><p class="kpi-value-lg hig-num">' + F.formatCurrency(expense) + '</p></div>' +
      '<div class="hig-card"><p class="kpi-label">当月结余</p><p class="kpi-value-lg hig-num ' + (income - expense >= 0 ? 'text-label' : 'text-red') + '">' + F.formatCurrency(income - expense) + '</p></div>' +
      '</div>' +

      '<div class="grid-2">' +
      '<div class="hig-card chart-card"><h3 class="section-title-sm">支出分类占比</h3>' + donutHtml + '</div>' +
      '<div class="hig-card chart-card"><h3 class="section-title-sm">近 30 天收支趋势</h3>' + trendHtml + '</div>' +
      '</div></div>';
  }

  function renderChat(state) {
    var chars = state.store.characters;
    var selected = chars.find(function (c) { return c.id === state.selectedCharacterId; }) || chars[0] || null;
    var msgs = state.store.messages.filter(function (m) { return selected && m.character_id === selected.id; });

    var pills = chars.map(function (c) {
      var active = selected && selected.id === c.id;
      return '<button type="button" class="char-pill ' + (active ? 'active' : '') + '" data-select-char="' + c.id + '">' +
        (c.avatar ? '<img src="' + esc(c.avatar) + '" alt="" class="char-avatar-sm" referrerpolicy="no-referrer" />' : '') +
        '<span class="whitespace-nowrap">' + esc(c.name) + '</span></button>';
    }).join('') +
      '<button type="button" class="char-pill char-pill-action" data-action="open-add-char">' + I.icon('plus', 14, 2) + '<span>新增角色</span></button>' +
      '<button type="button" class="char-pill char-pill-action" data-action="import-char-json">' + I.icon('upload', 14, 1.8) + '<span>导入JSON</span></button>' +
      '<button type="button" class="char-pill char-pill-action" data-action="import-char-img">' + I.icon('image', 14, 1.8) + '<span>图片卡</span></button>';

    var msgHtml = '';
    if (msgs.length === 0 && selected) {
      msgHtml = '<div class="empty-state" style="padding:40px 16px;">' +
        '<div style="width:62px;height:62px;border-radius:999px;background:var(--hig-fill);display:flex;align-items:center;justify-content:center;">' + I.catLogo(38) + '</div>' +
        '<strong class="text-label" style="font-size:16px;">' + esc(selected.name) + '</strong>' +
        '<p class="meta-text" style="max-width:280px;line-height:1.5;">' + esc(selected.greeting) + '</p>' +
        '</div>';
    } else {
      msgHtml = msgs.map(function (msg) {
        return '<div class="msg-row ' + (msg.role === 'user' ? 'user' : 'assistant') + '">' +
          '<div class="msg-bubble ' + (msg.role === 'user' ? 'user' : 'assistant') + '">' +
          '<div>' + esc(msg.content) + '</div>' +
          '<div class="msg-time hig-num">' + D.formatDate(msg.timestamp, 'HH:mm') + '</div>' +
          '</div></div>';
      }).join('');
    }
    if (state.chatLoading) {
      msgHtml += '<div class="msg-row assistant"><div class="msg-bubble assistant text-label-2">正在思考…</div></div>';
    }

    return '<div class="chat-shell">' +
      '<div class="chat-pills">' + pills +
      '<input id="char-json-input" type="file" accept=".json,application/json" class="hidden" />' +
      '<input id="char-img-input" type="file" accept="image/*" class="hidden" />' +
      '</div>' +
      '<div class="hig-card flush" style="flex:1 1 0%;display:flex;flex-direction:column;">' +
      '<div class="row-between" style="padding:12px 16px;border-bottom:0.5px solid var(--hig-sep);">' +
      '<div class="row-gap-md min-w-0">' +
      (selected && selected.avatar ? '<img src="' + esc(selected.avatar) + '" alt="" class="char-avatar-md" referrerpolicy="no-referrer" />' : '') +
      '<div class="min-w-0"><h3 class="truncate" style="font-size:15px;font-weight:600;">' + esc(selected ? selected.name : '') + '</h3><p class="meta-text truncate">' + esc(selected ? selected.description : '') + '</p></div>' +
      '</div>' +
      (selected ? '<div class="row-gap-sm" style="gap:2px;">' +
        '<button type="button" class="icon-btn-sm" data-action="open-edit-char" aria-label="编辑角色">' + I.icon('edit', 16, 1.8) + '</button>' +
        '<button type="button" class="icon-btn-sm danger" data-action="del-char" aria-label="删除角色">' + I.icon('trash', 16, 1.8) + '</button>' +
        '</div>' : '') +
      '</div>' +
      '<div class="chat-messages" id="chat-messages-box">' + msgHtml + '</div>' +
      '<form class="chat-input-bar" data-form="chat-send">' +
      '<input name="text" type="text" class="hig-input" style="border-radius:999px;padding:10px 16px;" placeholder="给 ' + esc(selected ? selected.name : '小黑猫') + ' 发消息" />' +
      '<button type="submit" class="chat-send-btn" ' + (state.chatLoading ? 'disabled' : '') + ' aria-label="发送消息">' + I.icon('send', 17, 2) + '</button>' +
      '</form></div></div>';
  }

  function renderSettings(state) {
    var store = state.store;
    var pref = state.themePref;
    var importMode = state.importMode || 'merge';
    var snapshots = state.snapshots || [];

    var noticeHtml = '';
    if (state.dataNotice) {
      noticeHtml = '<div class="notice ' + state.dataNotice.type + '">' +
        (state.dataNotice.type === 'success' ? I.icon('check', 15, 2.2) : '') +
        '<span>' + esc(state.dataNotice.text) + '</span></div>';
    }

    var installContent = '';
    if (state.pwaInstalled) {
      installContent = '<div class="row-gap-sm text-green" style="font-size:13px;font-weight:500;">' + I.icon('checkCircle', 16, 2) + '<span>已安装到主屏幕，支持离线使用</span></div>';
    } else if (state.deferredInstallPrompt) {
      installContent = '<button type="button" class="hig-btn-primary" data-action="pwa-install">' + I.icon('download', 16, 2) + '<span>安装到桌面 / 主屏幕</span></button>';
    } else if (state.isIOS) {
      installContent = '<button type="button" class="hig-btn-secondary" data-action="open-ios-guide">' + I.icon('share', 15, 1.9) + '<span>添加到主屏幕（离线用）</span></button>';
    } else {
      installContent = '<p class="meta-text" style="max-width:340px;">首次联网打开后资源会自动缓存；在浏览器菜单选择「安装应用 / 添加到主屏幕」即可离线使用。</p>';
    }

    var snapshotsHtml = snapshots.length === 0
      ? '<p class="hint-text">暂无历史快照。每次导入覆盖、重置或点击「创建快照」时会自动保存。</p>'
      : '<div class="divide-list">' + snapshots.map(function (snap) {
        return '<div class="snapshot-row">' +
          '<div class="min-w-0">' +
          '<p style="font-size:13px;font-weight:500;" class="truncate">' + esc(snap.reason) + '</p>' +
          '<p class="hint-text hig-num">' + D.formatDate(snap.createdAt, 'yyyy-MM-dd HH:mm') + ' · ' + snap.txCount + ' 笔账单 · ' + snap.accountCount + ' 个账户</p>' +
          '</div>' +
          '<div class="row-gap-sm shrink-0">' +
          '<button type="button" class="hig-btn-secondary btn-sm" data-restore-snap="' + snap.id + '">恢复</button>' +
          '<button type="button" class="icon-btn-sm danger" data-del-snap="' + snap.id + '" aria-label="删除快照">' + I.icon('trash', 14, 1.8) + '</button>' +
          '</div></div>';
      }).join('') + '</div>';

    var resetArea = !state.confirmReset ? (
      '<button type="button" class="hig-btn-danger-soft" data-action="ask-reset">' + I.icon('trash', 15, 1.9) + '<span>清空本地数据并重置</span></button>'
    ) : (
      '<div class="stack-md" style="padding:14px;background:var(--hig-red-soft);border-radius:14px;">' +
      '<p class="text-red" style="font-size:14px;font-weight:600;">确认清空所有本地记录吗？重置前会自动为你保存一份快照备份。</p>' +
      '<div class="row-gap-sm">' +
      '<button type="button" class="hig-btn-danger" data-action="confirm-reset">确认清空</button>' +
      '<button type="button" class="hig-btn-secondary btn-sm" data-action="cancel-reset">取消</button>' +
      '</div></div>'
    );

    return '<div class="page-stack" style="max-width:760px;">' +
      '<div><h2 class="page-title">数据与设置</h2><p class="page-subtitle">零依赖原生静态版 · 数据保存在当前浏览器 IndexedDB 本地数据库</p></div>' +

      '<section class="hig-card row-between-wrap">' +
      '<div><h3 class="section-title-sm" style="font-size:16px;">外观</h3><p class="meta-text" style="margin-top:2px;">切换浅色、深色或跟随系统主题</p></div>' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn ' + (pref === 'light' ? 'active' : '') + '" data-theme="light">' + I.icon('sun', 14, 1.8) + '<span>浅色</span></button>' +
      '<button type="button" class="hig-segmented-btn ' + (pref === 'dark' ? 'active' : '') + '" data-theme="dark">' + I.icon('moon', 14, 1.8) + '<span>深色</span></button>' +
      '<button type="button" class="hig-segmented-btn ' + (pref === 'system' ? 'active' : '') + '" data-theme="system">' + I.icon('monitor', 14, 1.8) + '<span>跟随系统</span></button>' +
      '</div></section>' +

      '<section class="hig-card row-between-wrap">' +
      '<div><h3 class="section-title-sm" style="font-size:16px;">离线安装</h3><p class="meta-text" style="margin-top:2px;">安装到手机主屏幕或电脑桌面，无网络也能打开记账与测算</p></div>' +
      '<div>' + installContent + '</div></section>' +

      '<section class="hig-card stack-lg">' +
      '<div class="row-between-wrap">' +
      '<h3 class="section-title-sm" style="font-size:16px;">备份、导出与导入</h3>' +
      '<span class="meta-text hig-num">' + store.transactions.length + ' 笔账单 · ' + store.accounts.length + ' 个账户 · ' + store.goals.length + ' 个目标 · ' + store.budgets.length + ' 项预算</span>' +
      '</div>' +
      '<div class="grid-2">' +
      '<button type="button" class="hig-btn-primary" data-action="export-json">' + I.icon('download', 16, 2) + '<span>导出 JSON 备份</span></button>' +
      '<button type="button" class="hig-btn-secondary" data-action="export-csv">' + I.icon('sheet', 16, 1.8) + '<span>导出 CSV 明细</span></button>' +
      '</div>' +
      '<div class="divider-t stack-md">' +
      '<div class="row-between-wrap">' +
      '<div><p style="font-size:14px;font-weight:500;">导入 JSON 备份</p><p class="hint-text" style="margin-top:2px;">默认合并保留原有记录，不清空现有数据</p></div>' +
      '<div class="hig-segmented">' +
      '<button type="button" class="hig-segmented-btn ' + (importMode === 'merge' ? 'active' : '') + '" data-import-mode="merge">合并保留</button>' +
      '<button type="button" class="hig-segmented-btn ' + (importMode === 'replace' ? 'active' : '') + '" data-import-mode="replace">覆盖恢复</button>' +
      '</div></div>' +
      '<input id="backup-json-input" type="file" accept=".json,application/json" class="hidden" />' +
      '<button type="button" class="hig-btn-secondary btn-full" style="min-height:46px;" data-action="trigger-import-json">' + I.icon('upload', 16, 1.9) + '<span>选择 JSON 文件并' + (importMode === 'merge' ? '合并导入' : '覆盖恢复') + '</span></button>' +
      '</div>' +
      noticeHtml +
      '<p class="hint-text" style="font-size:12px;line-height:1.6;">存储引擎：<strong class="text-label-2">' + esc(S.getStorageBackendLabel()) + '</strong> · 数据库：<span class="font-mono">' + esc(S.DB_NAME) + '</span>' +
      (store.migratedFromLocalStorage ? ' · 已自动从旧版 localStorage 迁移历史数据。' : '') + '</p>' +
      '</section>' +

      '<section class="hig-card stack-md">' +
      '<div class="row-between-wrap">' +
      '<div class="row-gap-sm">' + I.icon('history', 16, 1.8, 'text-label-2') + '<h3 class="section-title-sm" style="font-size:16px;">本地快照恢复</h3></div>' +
      '<button type="button" class="hig-btn-secondary btn-sm" data-action="create-snapshot">创建快照</button>' +
      '</div>' +
      snapshotsHtml +
      '</section>' +

      '<section class="hig-card stack-lg">' +
      '<h3 class="section-title-sm" style="font-size:16px;">AI 伴侣设置（可选）</h3>' +
      '<form class="stack-lg" data-form="save-settings">' +
      '<div class="field"><label class="field-label">' + I.icon('key', 13, 1.8) + ' 自定义 Gemini API Key</label><input name="apiKey" type="password" class="hig-input" value="' + esc(store.settings.GEMINI_API_KEY || '') + '" placeholder="仅保存在当前浏览器本地，离线记账无需填写" /></div>' +
      '<div class="field"><label class="field-label">' + I.icon('cpu', 13, 1.8) + ' 模型选择</label><select name="model" class="hig-input">' +
      '<option value="gemini-3-flash-preview" ' + (store.settings.GEMINI_MODEL === 'gemini-3-flash-preview' ? 'selected' : '') + '>Gemini 3 Flash（推荐）</option>' +
      '<option value="gemini-3.1-pro-preview" ' + (store.settings.GEMINI_MODEL === 'gemini-3.1-pro-preview' ? 'selected' : '') + '>Gemini 3.1 Pro</option>' +
      '<option value="gemini-2.5-flash-latest" ' + (store.settings.GEMINI_MODEL === 'gemini-2.5-flash-latest' ? 'selected' : '') + '>Gemini 2.5 Flash</option>' +
      '</select></div>' +
      '<div class="row-gap-md"><button type="submit" class="hig-btn-primary">' + I.icon('save', 15, 2) + '<span>保存设置</span></button>' +
      (state.settingsSavedMsg ? '<span class="text-green" style="font-size:13px;font-weight:500;">' + esc(state.settingsSavedMsg) + '</span>' : '') +
      '</div></form></section>' +

      '<section class="hig-card stack-md">' +
      '<h3 class="text-red" style="font-size:16px;font-weight:600;">重置数据</h3>' +
      '<p class="meta-text" style="font-size:13px;">将清空当前浏览器中的全部账单、账户、预算、目标、新房与房贷数据。操作前建议先导出 JSON 备份。</p>' +
      resetArea +
      '</section></div>';
  }

  KN.viewsMore = {
    renderReports: renderReports,
    renderChat: renderChat,
    renderSettings: renderSettings
  };
})(window);
