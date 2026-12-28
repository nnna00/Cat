/* Pure JS Date Utilities (replaces date-fns, 100% iOS Safari safe) */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /**
   * Safari-safe ISO / local datetime parser.
   * Avoids `new Date('YYYY-MM-DD HH:mm:ss')` which returns Invalid Date on iOS Safari.
   */
  function parseISO(input) {
    if (input instanceof Date) {
      return isNaN(input.getTime()) ? new Date() : new Date(input.getTime());
    }
    if (!input || typeof input !== 'string') return new Date();
    var str = input.trim();

    /* Match YYYY-MM-DD with optional time */
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?)?/.exec(str);
    if (m) {
      var year = Number(m[1]);
      var month = Number(m[2]) - 1;
      var day = Number(m[3]);
      var hour = Number(m[4] || 0);
      var minute = Number(m[5] || 0);
      var second = Number(m[6] || 0);
      var tz = m[8];
      if (tz) {
        /* Let native Date parse explicit timezone strings after normalizing T */
        var normalized = str.replace(' ', 'T');
        var dTz = new Date(normalized);
        if (!isNaN(dTz.getTime())) return dTz;
      }
      return new Date(year, month, day, hour, minute, second, 0);
    }

    var fallback = new Date(str.replace(' ', 'T'));
    return isNaN(fallback.getTime()) ? new Date() : fallback;
  }

  function startOfDay(date) {
    var d = parseISO(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  }

  function startOfMonth(date) {
    var d = parseISO(date);
    return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
  }

  function endOfMonth(date) {
    var d = parseISO(date);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  }

  function getDaysInMonth(date) {
    var d = parseISO(date);
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  }

  function addMonths(date, count) {
    var d = parseISO(date);
    var day = d.getDate();
    var target = new Date(d.getFullYear(), d.getMonth() + count, 1, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
    var maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, maxDay));
    return target;
  }

  function subMonths(date, count) {
    return addMonths(date, -count);
  }

  function subDays(date, count) {
    var d = parseISO(date);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - count, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  }

  function eachDayOfInterval(start, end) {
    var cur = startOfDay(start);
    var last = startOfDay(end);
    var list = [];
    while (cur.getTime() <= last.getTime()) {
      list.push(new Date(cur.getTime()));
      cur.setDate(cur.getDate() + 1);
    }
    return list;
  }

  function isWithinInterval(date, start, end) {
    var t = parseISO(date).getTime();
    return t >= parseISO(start).getTime() && t <= parseISO(end).getTime();
  }

  function isToday(date) {
    var d = parseISO(date);
    var now = new Date();
    return d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
  }

  function differenceInCalendarDays(dateLeft, dateRight) {
    var a = startOfDay(dateLeft);
    var b = startOfDay(dateRight);
    var utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcA - utcB) / 86400000);
  }

  function formatDate(input, pattern) {
    var d = parseISO(input);
    var yyyy = String(d.getFullYear());
    var MM = pad2(d.getMonth() + 1);
    var M = String(d.getMonth() + 1);
    var dd = pad2(d.getDate());
    var day = String(d.getDate());
    var HH = pad2(d.getHours());
    var mm = pad2(d.getMinutes());
    var ss = pad2(d.getSeconds());

    if (pattern === 'yyyy-MM-dd') return yyyy + '-' + MM + '-' + dd;
    if (pattern === 'yyyy-MM') return yyyy + '-' + MM;
    if (pattern === 'yyyy年MM月dd日') return yyyy + '年' + MM + '月' + dd + '日';
    if (pattern === 'yyyy年MM月') return yyyy + '年' + MM + '月';
    if (pattern === 'yyyy年M月') return yyyy + '年' + M + '月';
    if (pattern === 'yyyy年M月d日') return yyyy + '年' + M + '月' + day + '日';
    if (pattern === 'M月') return M + '月';
    if (pattern === 'MM-dd') return MM + '-' + dd;
    if (pattern === 'MM/dd HH:mm') return MM + '/' + dd + ' ' + HH + ':' + mm;
    if (pattern === 'HH:mm') return HH + ':' + mm;
    if (pattern === 'd') return day;
    if (pattern === 'datetime-local') return yyyy + '-' + MM + '-' + dd + 'T' + HH + ':' + mm;
    return yyyy + '-' + MM + '-' + dd + ' ' + HH + ':' + mm + ':' + ss;
  }

  function toLocalDateTimeInput(iso) {
    if (!iso) return formatDate(new Date(), 'datetime-local');
    return formatDate(parseISO(iso), 'datetime-local');
  }

  KN.dates = {
    pad2: pad2,
    parseISO: parseISO,
    startOfDay: startOfDay,
    startOfMonth: startOfMonth,
    endOfMonth: endOfMonth,
    getDaysInMonth: getDaysInMonth,
    addMonths: addMonths,
    subMonths: subMonths,
    subDays: subDays,
    eachDayOfInterval: eachDayOfInterval,
    isWithinInterval: isWithinInterval,
    isToday: isToday,
    differenceInCalendarDays: differenceInCalendarDays,
    formatDate: formatDate,
    toLocalDateTimeInput: toLocalDateTimeInput
  };
})(window);
