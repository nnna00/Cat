/* IndexedDB primary storage with automatic non-destructive migration from localStorage,
   versioned snapshots for restore, JSON/CSV import-export, and theme preference sync. */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var D = KN.dates;

  var DB_NAME = 'KuroNekoLedgerDB';
  var DB_VERSION = 1;
  var STORE_KV = 'kv';
  var STORE_BACKUPS = 'backups';
  var KV_KEY = 'ledger_store';
  var LEGACY_LS_KEY = 'kuroneko_ledger_store_v1';
  var THEME_KEY = 'kuroneko_theme_pref';
  var CURRENT_SCHEMA_VERSION = 2;
  var MAX_SNAPSHOTS = 10;

  var DEFAULT_EXPENSE_CATEGORIES = [
    '餐饮', '服装', '氪金', '交通', '购物', '娱乐', '医疗', '教育', '住房', '攒钱', '装修', '物业', '还贷', '其他'
  ];
  var DEFAULT_INCOME_CATEGORIES = [
    '工资', '奖金', '投资', '理财', '副业', '报销', '攒钱', '其他'
  ];

  function createDefaultStore() {
    var nowIso = new Date().toISOString();
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      accounts: [{ id: 1, name: '现金', balance: 0, icon: 'Wallet', created_at: nowIso }],
      transactions: [],
      characters: [{
        id: 1,
        name: 'Kuro',
        description: '一只超级可爱的卡通小黑猫，喜欢帮你数钱。',
        personality: '活泼、软萌、偶尔会撒娇。是你的贴心财务管家。',
        greeting: '喵~ 我是你的卡通财务小助手！今天也要元气满满地记账哦！',
        avatar: 'https://img.icons8.com/bubbles/200/cat.png',
        created_at: nowIso
      }],
      messages: [],
      goals: [],
      budgets: [
        { id: 1, category: '餐饮', amount: 1500 },
        { id: 2, category: '交通', amount: 300 },
        { id: 3, category: '购物', amount: 800 },
        { id: 4, category: '娱乐', amount: 400 }
      ],
      customCategories: { expense: [], income: [] },
      homePlan: {
        housePrice: 0,
        parkingPrice: 0,
        area: 0,
        moveInCosts: [
          { id: 1, name: '装修费用', amount: 0, note: '硬装/施工/材料' },
          { id: 2, name: '家电费用', amount: 0, note: '空调/冰箱/洗衣机等' },
          { id: 3, name: '家具软装', amount: 0, note: '沙发/床/窗帘等' },
          { id: 4, name: '其他费用', amount: 0, note: '税费/中介/开荒保洁等' }
        ],
        monthlyFixedCosts: [
          { id: 101, name: '物业费', amount: 0, note: '每月固定' },
          { id: 102, name: '车位管理费', amount: 0, note: '每月固定' },
          { id: 103, name: '水电燃气费', amount: 0, note: '月均预估' }
        ]
      },
      mortgage: {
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
        relativeLoanPaid: 0
      },
      unemployment: {
        useLiveSavings: true,
        customSavings: 0,
        monthlyLiving: 2500,
        useLiveMortgage: true,
        customMortgage: 0,
        useLiveFixed: true,
        customFixed: 0,
        safetyMonths: 6
      },
      settings: {
        GEMINI_API_KEY: '',
        GEMINI_MODEL: 'gemini-3-flash-preview'
      },
      nextIds: {
        accounts: 2,
        transactions: 1,
        characters: 2,
        messages: 1,
        goals: 1,
        budgets: 5,
        costItems: 200
      },
      migratedFromBackend: false,
      migratedFromLocalStorage: false,
      updatedAt: nowIso
    };
  }

  function maxIdPlusOne(items, fallback) {
    var fb = fallback === undefined ? 1 : fallback;
    if (!Array.isArray(items) || items.length === 0) return fb;
    var m = fb - 1;
    for (var i = 0; i < items.length; i++) {
      var id = Number(items[i] && items[i].id) || 0;
      if (id > m) m = id;
    }
    return m + 1;
  }

  function normalizeStore(raw) {
    var defaults = createDefaultStore();
    if (!raw || typeof raw !== 'object') return defaults;

    var accounts = (Array.isArray(raw.accounts) && raw.accounts.length > 0) ? raw.accounts : defaults.accounts;
    var transactions = Array.isArray(raw.transactions) ? raw.transactions : [];
    var characters = (Array.isArray(raw.characters) && raw.characters.length > 0) ? raw.characters : defaults.characters;
    var messages = Array.isArray(raw.messages) ? raw.messages : [];
    var goals = Array.isArray(raw.goals) ? raw.goals : [];
    var budgets = Array.isArray(raw.budgets) ? raw.budgets : defaults.budgets;

    var rawHP = raw.homePlan || {};
    var moveInCosts = Array.isArray(rawHP.moveInCosts) ? rawHP.moveInCosts : defaults.homePlan.moveInCosts;
    var monthlyFixedCosts = Array.isArray(rawHP.monthlyFixedCosts) ? rawHP.monthlyFixedCosts : defaults.homePlan.monthlyFixedCosts;

    var costMaxId = Math.max(
      maxIdPlusOne(moveInCosts, 200),
      maxIdPlusOne(monthlyFixedCosts, 200)
    );

    var rawM = raw.mortgage || {};
    var rawU = raw.unemployment || {};
    var rawCC = raw.customCategories || {};
    var rawS = raw.settings || {};
    var rawN = raw.nextIds || {};

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      accounts: accounts,
      transactions: transactions,
      characters: characters,
      messages: messages,
      goals: goals,
      budgets: budgets,
      customCategories: {
        expense: Array.isArray(rawCC.expense) ? rawCC.expense : [],
        income: Array.isArray(rawCC.income) ? rawCC.income : []
      },
      homePlan: {
        housePrice: Number(rawHP.housePrice) || 0,
        parkingPrice: Number(rawHP.parkingPrice) || 0,
        area: Number(rawHP.area) || 0,
        moveInCosts: moveInCosts,
        monthlyFixedCosts: monthlyFixedCosts
      },
      mortgage: {
        principal: rawM.principal !== undefined ? Number(rawM.principal) : defaults.mortgage.principal,
        totalMonths: rawM.totalMonths !== undefined ? Number(rawM.totalMonths) : defaults.mortgage.totalMonths,
        annualRate: rawM.annualRate !== undefined ? Number(rawM.annualRate) : defaults.mortgage.annualRate,
        paidMonths: rawM.paidMonths !== undefined ? Number(rawM.paidMonths) : defaults.mortgage.paidMonths,
        firstPaymentMonth: typeof rawM.firstPaymentMonth === 'string' ? rawM.firstPaymentMonth : '',
        paymentDay: rawM.paymentDay !== undefined
          ? Math.min(31, Math.max(1, Math.round(Number(rawM.paymentDay) || 20)))
          : defaults.mortgage.paymentDay,
        autoCalcPaidMonths: rawM.autoCalcPaidMonths !== undefined ? Boolean(rawM.autoCalcPaidMonths) : defaults.mortgage.autoCalcPaidMonths,
        providentFundOffset: rawM.providentFundOffset !== undefined ? Number(rawM.providentFundOffset) : defaults.mortgage.providentFundOffset,
        monthlyExtra: rawM.monthlyExtra !== undefined ? Number(rawM.monthlyExtra) : defaults.mortgage.monthlyExtra,
        annualExtra: rawM.annualExtra !== undefined ? Number(rawM.annualExtra) : defaults.mortgage.annualExtra,
        relativeLoanTotal: rawM.relativeLoanTotal !== undefined ? Number(rawM.relativeLoanTotal) : defaults.mortgage.relativeLoanTotal,
        relativeLoanPaid: rawM.relativeLoanPaid !== undefined ? Number(rawM.relativeLoanPaid) : defaults.mortgage.relativeLoanPaid
      },
      unemployment: {
        useLiveSavings: rawU.useLiveSavings !== undefined ? Boolean(rawU.useLiveSavings) : defaults.unemployment.useLiveSavings,
        customSavings: Number(rawU.customSavings) || 0,
        monthlyLiving: rawU.monthlyLiving !== undefined ? Number(rawU.monthlyLiving) : defaults.unemployment.monthlyLiving,
        useLiveMortgage: rawU.useLiveMortgage !== undefined ? Boolean(rawU.useLiveMortgage) : defaults.unemployment.useLiveMortgage,
        customMortgage: Number(rawU.customMortgage) || 0,
        useLiveFixed: rawU.useLiveFixed !== undefined ? Boolean(rawU.useLiveFixed) : defaults.unemployment.useLiveFixed,
        customFixed: Number(rawU.customFixed) || 0,
        safetyMonths: rawU.safetyMonths !== undefined ? Number(rawU.safetyMonths) : defaults.unemployment.safetyMonths
      },
      settings: {
        GEMINI_API_KEY: rawS.GEMINI_API_KEY || '',
        GEMINI_MODEL: rawS.GEMINI_MODEL || 'gemini-3-flash-preview'
      },
      nextIds: {
        accounts: Math.max(Number(rawN.accounts) || 1, maxIdPlusOne(accounts, 2)),
        transactions: Math.max(Number(rawN.transactions) || 1, maxIdPlusOne(transactions, 1)),
        characters: Math.max(Number(rawN.characters) || 1, maxIdPlusOne(characters, 2)),
        messages: Math.max(Number(rawN.messages) || 1, maxIdPlusOne(messages, 1)),
        goals: Math.max(Number(rawN.goals) || 1, maxIdPlusOne(goals, 1)),
        budgets: Math.max(Number(rawN.budgets) || 1, maxIdPlusOne(budgets, 5)),
        costItems: Math.max(Number(rawN.costItems) || 200, costMaxId)
      },
      migratedFromBackend: Boolean(raw.migratedFromBackend),
      migratedFromLocalStorage: Boolean(raw.migratedFromLocalStorage),
      updatedAt: raw.updatedAt || new Date().toISOString()
    };
  }

  /* -------- IndexedDB Engine with Graceful Fallback -------- */
  var _dbPromise = null;
  var storageBackend = 'indexeddb'; // 'indexeddb' | 'localstorage' | 'memory'
  var _memoryBackup = null;

  function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error('IndexedDB open timeout'));
        }
      }, 2500);
      function doneResolve(val) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      }
      function doneReject(err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      }
      var req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        doneReject(err);
        return;
      }
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
          db.createObjectStore(STORE_BACKUPS, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = function () {
        doneResolve(req.result);
      };
      req.onerror = function () {
        doneReject(req.error || new Error('Failed to open IndexedDB'));
      };
      req.onblocked = function () {
        doneReject(new Error('IndexedDB blocked'));
      };
    });
    return _dbPromise;
  }

  function idbGet(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_KV, 'readonly');
        var store = tx.objectStore(STORE_KV);
        var req = store.get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function idbSet(key, val) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_KV, 'readwrite');
        var store = tx.objectStore(STORE_KV);
        var req = store.put(val, key);
        req.onsuccess = function () { resolve(true); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function readLegacyLocalStorage() {
    try {
      var raw = localStorage.getItem(LEGACY_LS_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function loadInitialStore() {
    return idbGet(KV_KEY).then(function (data) {
      storageBackend = 'indexeddb';
      if (data && typeof data === 'object') {
        return normalizeStore(data);
      }

      /* Automatic non-destructive migration from legacy localStorage */
      var legacy = readLegacyLocalStorage();
      if (legacy && typeof legacy === 'object') {
        var migrated = normalizeStore(legacy);
        migrated.migratedFromLocalStorage = true;
        return saveStore(migrated).then(function () {
          return createSnapshot(migrated, '从旧版 localStorage 自动迁移').then(function () {
            return migrated;
          });
        });
      }

      var fresh = createDefaultStore();
      return saveStore(fresh).then(function () {
        return fresh;
      });
    }).catch(function () {
      /* Fallback if IndexedDB is disabled (e.g., restricted private mode) */
      var legacy = readLegacyLocalStorage();
      if (legacy && typeof legacy === 'object') {
        storageBackend = 'localstorage';
        return normalizeStore(legacy);
      }
      storageBackend = 'localstorage';
      try {
        localStorage.setItem('__kn_test', '1');
        localStorage.removeItem('__kn_test');
      } catch (e) {
        storageBackend = 'memory';
      }
      return createDefaultStore();
    });
  }

  function saveStore(store) {
    var payload = Object.assign({}, store, {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString()
    });
    _memoryBackup = payload;

    /* Always attempt IndexedDB first, and silently fall back to localStorage */
    return idbSet(KV_KEY, payload).then(function () {
      storageBackend = 'indexeddb';
      return true;
    }).catch(function () {
      try {
        localStorage.setItem(LEGACY_LS_KEY, JSON.stringify(payload));
        storageBackend = 'localstorage';
        return true;
      } catch (e) {
        storageBackend = 'memory';
        return false;
      }
    });
  }

  /* -------- Snapshot Backups (Restore History inside IndexedDB) -------- */
  function createSnapshot(store, reason) {
    var snap = {
      createdAt: new Date().toISOString(),
      reason: reason || '手动快照备份',
      txCount: Array.isArray(store.transactions) ? store.transactions.length : 0,
      accountCount: Array.isArray(store.accounts) ? store.accounts.length : 0,
      data: JSON.parse(JSON.stringify(store))
    };
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_BACKUPS, 'readwrite');
        var os = tx.objectStore(STORE_BACKUPS);
        os.add(snap);
        var getAllReq = os.getAllKeys();
        getAllReq.onsuccess = function () {
          var keys = getAllReq.result || [];
          if (keys.length > MAX_SNAPSHOTS) {
            var removeCount = keys.length - MAX_SNAPSHOTS;
            for (var i = 0; i < removeCount; i++) {
              os.delete(keys[i]);
            }
          }
        };
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      return false;
    });
  }

  function listSnapshots() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_BACKUPS, 'readonly');
        var req = tx.objectStore(STORE_BACKUPS).getAll();
        req.onsuccess = function () {
          var arr = req.result || [];
          arr.sort(function (a, b) { return (b.id || 0) - (a.id || 0); });
          resolve(arr);
        };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      return [];
    });
  }

  function getSnapshotById(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_BACKUPS, 'readonly');
        var req = tx.objectStore(STORE_BACKUPS).get(Number(id));
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      return null;
    });
  }

  function deleteSnapshotById(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_BACKUPS, 'readwrite');
        tx.objectStore(STORE_BACKUPS).delete(Number(id));
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      return false;
    });
  }

  function getStorageBackendLabel() {
    if (storageBackend === 'indexeddb') return 'IndexedDB（已启用）';
    if (storageBackend === 'localstorage') return 'localStorage（兼容降级）';
    return '内存临时模式（请及时导出备份）';
  }

  /* -------- Enrich / Merge / Export -------- */
  function enrichTransactions(store) {
    var accMap = {};
    for (var i = 0; i < store.accounts.length; i++) {
      accMap[store.accounts[i].id] = store.accounts[i].name;
    }
    var goalMap = {};
    for (var j = 0; j < store.goals.length; j++) {
      goalMap[store.goals[j].id] = store.goals[j].name;
    }
    return store.transactions.slice().sort(function (a, b) {
      return D.parseISO(b.timestamp).getTime() - D.parseISO(a.timestamp).getTime();
    }).map(function (t) {
      return Object.assign({}, t, {
        account_name: accMap[t.account_id] || t.account_name || '已删除账户',
        goal_name: t.goal_id ? (goalMap[t.goal_id] || t.goal_name) : undefined
      });
    });
  }

  function mergeById(existing, added) {
    var map = {};
    var order = [];
    for (var i = 0; i < existing.length; i++) {
      var e = existing[i];
      if (!(e.id in map)) order.push(e.id);
      map[e.id] = e;
    }
    for (var j = 0; j < added.length; j++) {
      var a = added[j];
      if (!(a.id in map)) order.push(a.id);
      map[a.id] = a;
    }
    return order.map(function (id) { return map[id]; });
  }

  function uniqueStrings(arr) {
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if (s && !seen[s]) {
        seen[s] = true;
        out.push(s);
      }
    }
    return out;
  }

  function mergeImportedStore(current, incomingRaw) {
    var incoming = normalizeStore(incomingRaw);
    return normalizeStore({
      accounts: mergeById(current.accounts, incoming.accounts),
      transactions: mergeById(current.transactions, incoming.transactions),
      characters: mergeById(current.characters, incoming.characters),
      messages: mergeById(current.messages, incoming.messages),
      goals: mergeById(current.goals, incoming.goals),
      budgets: mergeById(current.budgets, incoming.budgets),
      customCategories: {
        expense: uniqueStrings(current.customCategories.expense.concat(incoming.customCategories.expense)),
        income: uniqueStrings(current.customCategories.income.concat(incoming.customCategories.income))
      },
      homePlan: incomingRaw.homePlan ? incoming.homePlan : current.homePlan,
      mortgage: incomingRaw.mortgage ? incoming.mortgage : current.mortgage,
      unemployment: incomingRaw.unemployment ? incoming.unemployment : current.unemployment,
      settings: {
        GEMINI_API_KEY: incoming.settings.GEMINI_API_KEY || current.settings.GEMINI_API_KEY,
        GEMINI_MODEL: incoming.settings.GEMINI_MODEL || current.settings.GEMINI_MODEL
      },
      migratedFromBackend: current.migratedFromBackend || incoming.migratedFromBackend,
      migratedFromLocalStorage: current.migratedFromLocalStorage || incoming.migratedFromLocalStorage
    });
  }

  function triggerDownload(content, filename, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function exportStoreAsJson(store) {
    var payload = Object.assign({}, store, {
      exportedAt: new Date().toISOString(),
      app: 'KuroNeko Ledger'
    });
    var dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(JSON.stringify(payload, null, 2), 'kuroneko-ledger-backup-' + dateTag + '.json', 'application/json;charset=utf-8');
  }

  function exportTransactionsAsCsv(store) {
    var enriched = enrichTransactions(store);
    function esc(val) {
      var s = String(val === undefined || val === null ? '' : val);
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }
    var headers = ['ID', '日期时间', '类型', '分类', '金额', '账户', '关联目标', '备注'];
    var rows = enriched.map(function (t) {
      var amt = Number(t.amount) || 0;
      return [
        t.id,
        String(t.timestamp || '').replace('T', ' '),
        t.type === 'income' ? '收入' : '支出',
        t.category,
        t.type === 'income' ? amt.toFixed(2) : (-amt).toFixed(2),
        t.account_name || '',
        t.goal_name || '',
        t.note || ''
      ];
    });
    var csv = '\uFEFF' + [headers].concat(rows).map(function (r) {
      return r.map(esc).join(',');
    }).join('\n');
    var dateTag = new Date().toISOString().slice(0, 10);
    triggerDownload(csv, 'kuroneko-transactions-' + dateTag + '.csv', 'text/csv;charset=utf-8;');
  }

  /* -------- Theme Preference Manager -------- */
  function getThemePreference() {
    try {
      var v = localStorage.getItem(THEME_KEY);
      if (v === 'light' || v === 'dark' || v === 'system') return v;
    } catch (e) {}
    return 'system';
  }

  function resolveIsDark(pref) {
    if (pref === 'dark') return true;
    if (pref === 'light') return false;
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {
      return false;
    }
  }

  function applyTheme(pref) {
    var isDark = resolveIsDark(pref);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch (e) {}
    return isDark;
  }

  KN.storage = {
    DB_NAME: DB_NAME,
    LEGACY_LS_KEY: LEGACY_LS_KEY,
    CURRENT_SCHEMA_VERSION: CURRENT_SCHEMA_VERSION,
    DEFAULT_EXPENSE_CATEGORIES: DEFAULT_EXPENSE_CATEGORIES,
    DEFAULT_INCOME_CATEGORIES: DEFAULT_INCOME_CATEGORIES,
    createDefaultStore: createDefaultStore,
    normalizeStore: normalizeStore,
    loadInitialStore: loadInitialStore,
    saveStore: saveStore,
    createSnapshot: createSnapshot,
    listSnapshots: listSnapshots,
    getSnapshotById: getSnapshotById,
    deleteSnapshotById: deleteSnapshotById,
    getStorageBackendLabel: getStorageBackendLabel,
    enrichTransactions: enrichTransactions,
    mergeImportedStore: mergeImportedStore,
    exportStoreAsJson: exportStoreAsJson,
    exportTransactionsAsCsv: exportTransactionsAsCsv,
    getThemePreference: getThemePreference,
    resolveIsDark: resolveIsDark,
    applyTheme: applyTheme,
    uniqueStrings: uniqueStrings
  };
})(window);
