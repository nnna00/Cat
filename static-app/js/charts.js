/* Zero-dependency responsive pure SVG chart engine (replaces Recharts) */
(function (global) {
  var KN = global.KuroNeko = global.KuroNeko || {};
  var F = KN.finance;

  var PALETTE = ['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#5AC8FA', '#FF2D55', '#8E8E93', '#A2845E'];

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function niceMax(val) {
    if (!Number.isFinite(val) || val <= 0) return 100;
    var pow = Math.pow(10, Math.floor(Math.log10(val)));
    var norm = val / pow;
    if (norm <= 1) return 1 * pow;
    if (norm <= 2) return 2 * pow;
    if (norm <= 5) return 5 * pow;
    return 10 * pow;
  }

  /**
   * Line / Area Chart
   * options: { data, xKey, series: [{key, name, color, fill?}], yFormatter, referenceLine?: {value, label, color}, height }
   */
  function renderLineChart(options) {
    var data = options.data || [];
    var series = options.series || [];
    var height = options.height || 230;
    var width = 560;
    var padL = 48;
    var padR = 16;
    var padT = 16;
    var padB = 28;
    var plotW = width - padL - padR;
    var plotH = height - padT - padB;

    if (data.length === 0) {
      return '<div class="empty-state">暂无图表数据</div>';
    }

    var rawMax = 0;
    for (var i = 0; i < data.length; i++) {
      for (var s = 0; s < series.length; s++) {
        var v = Number(data[i][series[s].key]) || 0;
        if (v > rawMax) rawMax = v;
      }
    }
    if (options.referenceLine && Number(options.referenceLine.value) > rawMax) {
      rawMax = Number(options.referenceLine.value);
    }
    var yMax = niceMax(rawMax);
    var yFmt = options.yFormatter || function (v) { return String(Math.round(v)); };

    function xPos(idx) {
      if (data.length === 1) return padL + plotW / 2;
      return padL + (idx / (data.length - 1)) * plotW;
    }
    function yPos(val) {
      return padT + plotH - (Math.max(0, Number(val) || 0) / yMax) * plotH;
    }

    var gradId = 'kn-area-' + Math.floor(Math.random() * 1e6);
    var defs = '';
    var grid = '';
    var ticks = 4;
    for (var t = 0; t <= ticks; t++) {
      var val = (yMax / ticks) * t;
      var y = yPos(val);
      grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--hig-chart-grid)" stroke-dasharray="3 3" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" fill="var(--hig-chart-axis)">' + esc(yFmt(val)) + '</text>';
    }

    /* X labels thinned nicely */
    var maxLabels = 7;
    var step = Math.max(1, Math.ceil(data.length / maxLabels));
    var xLabels = '';
    for (var xi = 0; xi < data.length; xi += step) {
      var x = xPos(xi);
      xLabels += '<text x="' + x.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="10" fill="var(--hig-chart-axis)">' + esc(data[xi][options.xKey]) + '</text>';
    }
    if ((data.length - 1) % step !== 0 && data.length > 1) {
      var lastX = xPos(data.length - 1);
      xLabels += '<text x="' + lastX.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="middle" font-size="10" fill="var(--hig-chart-axis)">' + esc(data[data.length - 1][options.xKey]) + '</text>';
    }

    var linesHtml = '';
    for (var si = 0; si < series.length; si++) {
      var ser = series[si];
      var pts = [];
      for (var pi = 0; pi < data.length; pi++) {
        pts.push(xPos(pi).toFixed(1) + ',' + yPos(data[pi][ser.key]).toFixed(1));
      }
      if (ser.fill) {
        defs += '<linearGradient id="' + gradId + '-' + si + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="5%" stop-color="' + ser.color + '" stop-opacity="0.24"/>' +
          '<stop offset="95%" stop-color="' + ser.color + '" stop-opacity="0.01"/>' +
          '</linearGradient>';
        var areaPts = xPos(0).toFixed(1) + ',' + (padT + plotH).toFixed(1) + ' ' + pts.join(' ') + ' ' + xPos(data.length - 1).toFixed(1) + ',' + (padT + plotH).toFixed(1);
        linesHtml += '<polygon points="' + areaPts + '" fill="url(#' + gradId + '-' + si + ')" />';
      }
      linesHtml += '<polyline fill="none" stroke="' + ser.color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="' + pts.join(' ') + '" />';
    }

    var refHtml = '';
    if (options.referenceLine && Number(options.referenceLine.value) > 0) {
      var ry = yPos(options.referenceLine.value);
      refHtml += '<line x1="' + padL + '" y1="' + ry.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + ry.toFixed(1) + '" stroke="' + options.referenceLine.color + '" stroke-width="1.5" stroke-dasharray="5 4" />';
      refHtml += '<text x="' + (width - padR - 2) + '" y="' + Math.max(padT + 10, ry - 5).toFixed(1) + '" text-anchor="end" font-size="10" font-weight="600" fill="' + options.referenceLine.color + '">' + esc(options.referenceLine.label) + '</text>';
    }

    /* Interactive invisible hover/tap bands */
    var bandW = data.length > 0 ? plotW / data.length : plotW;
    var hitRects = '';
    for (var hi = 0; hi < data.length; hi++) {
      var tipParts = [esc(data[hi][options.xKey])];
      for (var hs = 0; hs < series.length; hs++) {
        tipParts.push(esc(series[hs].name) + ' ' + esc(F.formatCurrency(Number(data[hi][series[hs].key]) || 0, options.tooltipDecimals === undefined ? 0 : options.tooltipDecimals)));
      }
      var hx = data.length === 1 ? padL : Math.max(padL, xPos(hi) - bandW / 2);
      hitRects += '<rect x="' + hx.toFixed(1) + '" y="' + padT + '" width="' + bandW.toFixed(1) + '" height="' + plotH + '" fill="transparent" data-chart-tip="' + esc(tipParts.join(' · ')) + '" />';
    }

    var legendHtml = '';
    if (series.length > 1) {
      legendHtml = '<div class="chart-legend">' + series.map(function (s) {
        return '<span class="chart-legend-item"><span class="chart-swatch" style="background:' + s.color + '"></span>' + esc(s.name) + '</span>';
      }).join('') + '</div>';
    }

    return '<div class="chart-container" data-chart-box="1">' +
      '<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="xMidYMid meet">' +
      (defs ? '<defs>' + defs + '</defs>' : '') +
      grid + refHtml + linesHtml + xLabels + hitRects +
      '</svg>' +
      legendHtml +
      '<div class="chart-readout hig-num" data-chart-readout="1">轻触或悬停图表查看数值</div>' +
      '</div>';
  }

  /**
   * Stacked Bar Chart (used for Mortgage Principal vs Interest)
   */
  function renderStackedBarChart(options) {
    var data = options.data || [];
    var stacks = options.stacks || [];
    var height = options.height || 230;
    var width = 520;
    var padL = 48;
    var padR = 16;
    var padT = 18;
    var padB = 30;
    var plotW = width - padL - padR;
    var plotH = height - padT - padB;

    if (data.length === 0) return '<div class="empty-state">暂无图表数据</div>';

    var rawMax = 0;
    for (var i = 0; i < data.length; i++) {
      var sum = 0;
      for (var s = 0; s < stacks.length; s++) {
        sum += Number(data[i][stacks[s].key]) || 0;
      }
      if (sum > rawMax) rawMax = sum;
    }
    var yMax = niceMax(rawMax);
    var yFmt = options.yFormatter || function (v) { return String(Math.round(v)); };

    var grid = '';
    for (var t = 0; t <= 4; t++) {
      var val = (yMax / 4) * t;
      var y = padT + plotH - (val / yMax) * plotH;
      grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--hig-chart-grid)" stroke-dasharray="3 3" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" fill="var(--hig-chart-axis)">' + esc(yFmt(val)) + '</text>';
    }

    var slotW = plotW / data.length;
    var barW = Math.min(64, slotW * 0.42);
    var barsHtml = '';
    for (var bi = 0; bi < data.length; bi++) {
      var cx = padL + slotW * bi + slotW / 2;
      var curY = padT + plotH;
      var tipParts = [esc(data[bi][options.xKey])];
      for (var si = 0; si < stacks.length; si++) {
        var st = stacks[si];
        var v = Math.max(0, Number(data[bi][st.key]) || 0);
        var h = (v / yMax) * plotH;
        curY -= h;
        var isTop = si === stacks.length - 1;
        barsHtml += '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + curY.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="' + (isTop ? 5 : 0) + '" fill="' + st.color + '" data-chart-tip="' + esc(data[bi][options.xKey] + ' · ' + st.name + ' ' + F.formatCurrency(v, 0)) + '" />';
        tipParts.push(esc(st.name) + ' ' + esc(F.formatCurrency(v, 0)));
      }
      barsHtml += '<text x="' + cx.toFixed(1) + '" y="' + (height - 10) + '" text-anchor="middle" font-size="11" fill="var(--hig-chart-axis)">' + esc(data[bi][options.xKey]) + '</text>';
      barsHtml += '<rect x="' + (cx - slotW / 2).toFixed(1) + '" y="' + padT + '" width="' + slotW.toFixed(1) + '" height="' + plotH + '" fill="transparent" data-chart-tip="' + esc(tipParts.join(' · ')) + '" />';
    }

    var legendHtml = '<div class="chart-legend">' + stacks.map(function (st) {
      return '<span class="chart-legend-item"><span class="chart-swatch" style="background:' + st.color + '"></span>' + esc(st.name) + '</span>';
    }).join('') + '</div>';

    return '<div class="chart-container" data-chart-box="1">' +
      '<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="xMidYMid meet">' +
      grid + barsHtml +
      '</svg>' +
      legendHtml +
      '<div class="chart-readout hig-num" data-chart-readout="1">轻触或悬停柱状图查看明细</div>' +
      '</div>';
  }

  /**
   * Donut Chart (used for Reports Category Breakdown)
   */
  function renderDonutChart(items) {
    if (!items || items.length === 0) {
      return '<div class="empty-state">当月暂无支出数据</div>';
    }
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      total += Math.max(0, Number(items[i].value) || 0);
    }
    if (total <= 0) {
      return '<div class="empty-state">当月暂无支出数据</div>';
    }

    var size = 210;
    var cx = size / 2;
    var cy = size / 2;
    var r = 72;
    var strokeW = 28;
    var circumference = 2 * Math.PI * r;
    var offset = 0;
    var slices = '';
    var legend = '';

    for (var j = 0; j < items.length; j++) {
      var item = items[j];
      var val = Math.max(0, Number(item.value) || 0);
      var frac = val / total;
      var dash = Math.max(0, frac * circumference);
      var color = PALETTE[j % PALETTE.length];
      var pct = (frac * 100).toFixed(1);
      var tip = esc(item.name + ' · ' + F.formatCurrency(val, 2) + '（' + pct + '%）');

      slices += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + strokeW + '"' +
        ' stroke-dasharray="' + dash.toFixed(2) + ' ' + (circumference - dash).toFixed(2) + '"' +
        ' stroke-dashoffset="' + (-offset).toFixed(2) + '"' +
        ' transform="rotate(-90 ' + cx + ' ' + cy + ')"' +
        ' data-chart-tip="' + tip + '" style="cursor:pointer;" />';

      legend += '<span class="chart-legend-item" data-chart-tip="' + tip + '" style="cursor:pointer;">' +
        '<span class="chart-swatch" style="background:' + color + '"></span>' +
        '<span>' + esc(item.name) + ' ' + pct + '%</span></span>';

      offset += dash;
    }

    var centerText = '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="11" fill="var(--hig-label-3)">总支出</text>' +
      '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" font-size="14" font-weight="700" fill="var(--hig-label)">' + esc(F.formatCurrency(total, 0)) + '</text>';

    return '<div class="chart-container" data-chart-box="1">' +
      '<svg class="chart-svg" style="max-width:220px;margin:0 auto;" viewBox="0 0 ' + size + ' ' + size + '">' +
      slices + centerText +
      '</svg>' +
      '<div class="chart-legend" style="margin-top:10px;">' + legend + '</div>' +
      '<div class="chart-readout hig-num" data-chart-readout="1" style="margin-top:8px;">轻触色块或分类查看金额</div>' +
      '</div>';
  }

  /* Bind delegated interactive tooltip readouts */
  function bindChartInteractions(root) {
    function updateTip(e) {
      var target = e.target;
      while (target && target !== root) {
        if (target.getAttribute && target.getAttribute('data-chart-tip')) {
          var box = target.closest('[data-chart-box]');
          if (box) {
            var readout = box.querySelector('[data-chart-readout]');
            if (readout) readout.textContent = target.getAttribute('data-chart-tip');
          }
          break;
        }
        target = target.parentNode;
      }
    }
    root.addEventListener('pointerover', updateTip);
    root.addEventListener('click', updateTip);
  }

  KN.charts = {
    PALETTE: PALETTE,
    renderLineChart: renderLineChart,
    renderStackedBarChart: renderStackedBarChart,
    renderDonutChart: renderDonutChart,
    bindChartInteractions: bindChartInteractions
  };
})(window);
