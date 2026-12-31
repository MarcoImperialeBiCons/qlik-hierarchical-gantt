define([], function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var HOUR_MS = 3600000;
  var DAY_MS = 86400000;
  var MIN_SPAN_MS = 2 * HOUR_MS; // Zoom massimo: finestra di 2 ore
  var MAX_SPAN_MS = 50 * 365.25 * DAY_MS; // Zoom minimo: 50 anni

  var LOCALES = {
    it: {
      monthsLong: [
        "Gennaio",
        "Febbraio",
        "Marzo",
        "Aprile",
        "Maggio",
        "Giugno",
        "Luglio",
        "Agosto",
        "Settembre",
        "Ottobre",
        "Novembre",
        "Dicembre"
      ],
      monthsShort: [
        "Gen",
        "Feb",
        "Mar",
        "Apr",
        "Mag",
        "Giu",
        "Lug",
        "Ago",
        "Set",
        "Ott",
        "Nov",
        "Dic"
      ],
      daysShort: ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"],
      ttPhase: "Gruppo",
      ttGroup: "Task",
      ttStart: "Inizio",
      ttEnd: "Fine",
      ttDuration: "Durata",
      ttProgress: "Completamento",
      ttTasksCount: "Attivita",
      btnHome: "Inquadra tutto il periodo",
      btnZoomIn: "Ingrandisci scala temporale",
      btnZoomOut: "Riduci scala temporale",
      btnExpandAll: "Espandi tutti i livelli",
      btnCollapseAll: "Comprimi tutti i livelli",
      emptyTitle: "Configura dimensioni e misure per comporre il Gantt",
      emptyHint:
        "Aggiungi 3 dimensioni (Livello 1 Gruppo, Livello 2 Task, Livello 3 Operatore) e le misure per Data/Ora inizio e Data/Ora fine oppure Durata in giorni o ore."
    },
    en: {
      monthsLong: [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
      ],
      monthsShort: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec"
      ],
      daysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      ttPhase: "Group",
      ttGroup: "Task",
      ttStart: "Start",
      ttEnd: "End",
      ttDuration: "Duration",
      ttProgress: "Progress",
      ttTasksCount: "Tasks",
      btnHome: "Reset full timeline",
      btnZoomIn: "Zoom in",
      btnZoomOut: "Zoom out",
      btnExpandAll: "Expand all levels",
      btnCollapseAll: "Collapse all levels",
      emptyTitle: "Configure dimensions and measures to build the Gantt",
      emptyHint:
        "Add 3 dimensions (Level 1 Group, Level 2 Task, Level 3 Operator) and measures for Start Date/Time and End Date/Time or Duration in days/hours."
    }
  };

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /**
   * Calcola il numero di settimana ISO 8601 (1..53).
   */
  function getISOWeek(date) {
    var d = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
    );
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d - yearStart) / DAY_MS + 1) / 7);
  }

  /**
   * Parsifica un colore CSS (#hex o rgb/rgba) in [r, g, b] per generare tinte chiare e bordi.
   */
  function parseToRgb(colorStr) {
    if (!colorStr) {
      return [59, 125, 221];
    }
    var s = colorStr.trim();
    if (s.charAt(0) === "#") {
      var hex = s.slice(1);
      if (hex.length === 3) {
        return [
          parseInt(hex.charAt(0) + hex.charAt(0), 16),
          parseInt(hex.charAt(1) + hex.charAt(1), 16),
          parseInt(hex.charAt(2) + hex.charAt(2), 16)
        ];
      }
      if (hex.length >= 6) {
        return [
          parseInt(hex.slice(0, 2), 16),
          parseInt(hex.slice(2, 4), 16),
          parseInt(hex.slice(4, 6), 16)
        ];
      }
    }
    var m = s.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) {
      return [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
    }
    return [59, 125, 221];
  }

  function mixWithWhite(colorStr, whiteRatio) {
    var rgb = parseToRgb(colorStr);
    var r = Math.round(rgb[0] + (255 - rgb[0]) * whiteRatio);
    var g = Math.round(rgb[1] + (255 - rgb[1]) * whiteRatio);
    var b = Math.round(rgb[2] + (255 - rgb[2]) * whiteRatio);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function darkenColor(colorStr, factor) {
    var rgb = parseToRgb(colorStr);
    var r = Math.round(rgb[0] * (1 - factor));
    var g = Math.round(rgb[1] * (1 - factor));
    var b = Math.round(rgb[2] * (1 - factor));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function isLightColor(colorStr) {
    var rgb = parseToRgb(colorStr);
    var lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    return lum > 0.66;
  }

  function formatDateTime(ms, includeTime) {
    var d = new Date(ms);
    var base =
      pad2(d.getDate()) +
      "/" +
      pad2(d.getMonth() + 1) +
      "/" +
      d.getFullYear();
    if (
      includeTime ||
      d.getHours() !== 0 ||
      d.getMinutes() !== 0
    ) {
      return base + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    }
    return base;
  }

  function formatDurationHuman(msSpan, localeKey) {
    var totalHours = msSpan / HOUR_MS;
    if (totalHours < 24) {
      var hVal = Math.round(totalHours * 10) / 10;
      return hVal + (localeKey === "en" ? " h" : " ore");
    }
    var days = totalHours / 24;
    var dVal = Math.round(days * 10) / 10;
    return dVal + (localeKey === "en" ? " days" : " gg");
  }

  /**
   * Genera le tacche della fascia superiore e inferiore del calendario in base al livello di zoom.
   * Supporta zoom continuo da decenni/anni fino a singole ore.
   */
  function computeCalendarTiers(startMs, endMs, widthPx, i18n) {
    var spanMs = Math.max(MIN_SPAN_MS, endMs - startMs);
    var pxPerDay = widthPx / (spanMs / DAY_MS);
    var pxPerHour = pxPerDay / 24;

    var topTicks = [];
    var bottomTicks = [];

    function pushClipped(arr, tStart, tEnd, label, index) {
      if (tEnd <= startMs || tStart >= endMs) {
        return;
      }
      var x1 = ((Math.max(startMs, tStart) - startMs) / spanMs) * widthPx;
      var x2 = ((Math.min(endMs, tEnd) - startMs) / spanMs) * widthPx;
      arr.push({
        startMs: tStart,
        endMs: tEnd,
        left: x1,
        width: Math.max(0, x2 - x1),
        label: label,
        shaded: index % 2 === 1
      });
    }

    var d0 = new Date(startMs);
    var cursor;
    var idx = 0;

    // 1) Livello Orario (1h, 3h o 6h)
    if (pxPerDay >= 140) {
      var hourStep = pxPerHour >= 28 ? 1 : pxPerHour >= 11 ? 3 : 6;

      // Fascia superiore: Giorni
      cursor = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), 0, 0, 0);
      var topIdx = 0;
      while (cursor.getTime() < endMs) {
        var dayStart = cursor.getTime();
        var nextDay = new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate() + 1,
          0,
          0,
          0
        );
        var dayLabel =
          i18n.daysShort[cursor.getDay()] +
          " " +
          cursor.getDate() +
          " " +
          i18n.monthsShort[cursor.getMonth()] +
          " " +
          cursor.getFullYear();
        pushClipped(topTicks, dayStart, nextDay.getTime(), dayLabel, topIdx++);
        cursor = nextDay;
      }

      // Fascia inferiore: Ore
      var alignedHour = Math.floor(d0.getHours() / hourStep) * hourStep;
      cursor = new Date(
        d0.getFullYear(),
        d0.getMonth(),
        d0.getDate(),
        alignedHour,
        0,
        0
      );
      idx = Math.floor(cursor.getTime() / (hourStep * HOUR_MS));
      while (cursor.getTime() < endMs) {
        var hStart = cursor.getTime();
        var nextH = new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate(),
          cursor.getHours() + hourStep,
          0,
          0
        );
        var hLabel = pad2(cursor.getHours()) + ":00";
        pushClipped(bottomTicks, hStart, nextH.getTime(), hLabel, idx++);
        cursor = nextH;
      }
      return { top: topTicks, bottom: bottomTicks };
    }

    // 2) Livello Giornaliero (1 giorno o passo di 2 giorni come schermata 2)
    if (pxPerDay >= 12) {
      var dayStep = pxPerDay >= 24 ? 1 : 2;

      // Fascia superiore: Mese Anno
      cursor = new Date(d0.getFullYear(), d0.getMonth(), 1, 0, 0, 0);
      var mIdx = 0;
      while (cursor.getTime() < endMs) {
        var mStart = cursor.getTime();
        var nextM = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        var mLabel =
          i18n.monthsLong[cursor.getMonth()] + " " + cursor.getFullYear();
        pushClipped(topTicks, mStart, nextM.getTime(), mLabel, mIdx++);
        cursor = nextM;
      }

      // Fascia inferiore: Giorni (1..31 oppure a passo 2)
      if (dayStep === 1) {
        cursor = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate());
        idx = Math.floor(cursor.getTime() / DAY_MS);
        while (cursor.getTime() < endMs) {
          var gStart = cursor.getTime();
          var nextG = new Date(
            cursor.getFullYear(),
            cursor.getMonth(),
            cursor.getDate() + 1
          );
          pushClipped(
            bottomTicks,
            gStart,
            nextG.getTime(),
            String(cursor.getDate()),
            idx++
          );
          cursor = nextG;
        }
      } else {
        // Passo di 2 giorni allineato ai dispari del mese (1, 3, 5... 15, 17, 19... come schermata 2)
        var startDay = d0.getDate();
        if (startDay % 2 === 0 && startDay > 1) {
          startDay -= 1;
        }
        cursor = new Date(d0.getFullYear(), d0.getMonth(), startDay);
        idx = 0;
        while (cursor.getTime() < endMs) {
          var curMonth = cursor.getMonth();
          var curDay = cursor.getDate();
          var bStart = cursor.getTime();
          var next2 = new Date(
            cursor.getFullYear(),
            curMonth,
            curDay + 2
          );
          // Non scavalcare il primo del mese successivo per mantenere i numeri puliti
          var firstOfNextMonth = new Date(
            cursor.getFullYear(),
            curMonth + 1,
            1
          );
          if (next2.getTime() > firstOfNextMonth.getTime()) {
            next2 = firstOfNextMonth;
          }
          pushClipped(
            bottomTicks,
            bStart,
            next2.getTime(),
            String(curDay),
            idx++
          );
          cursor = next2;
        }
      }
      return { top: topTicks, bottom: bottomTicks };
    }

    // 3) Livello Settimane ISO (come schermata 1: Mese Anno sopra, numero settimana ISO 27..36 sotto)
    if (pxPerDay >= 3.6) {
      cursor = new Date(d0.getFullYear(), d0.getMonth(), 1);
      var wmIdx = 0;
      while (cursor.getTime() < endMs) {
        var wmStart = cursor.getTime();
        var wmNext = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        pushClipped(
          topTicks,
          wmStart,
          wmNext.getTime(),
          i18n.monthsLong[cursor.getMonth()] + " " + cursor.getFullYear(),
          wmIdx++
        );
        cursor = wmNext;
      }

      // Allinea al lunedi precedente
      var dow = d0.getDay() || 7; // 1=Lun .. 7=Dom
      cursor = new Date(
        d0.getFullYear(),
        d0.getMonth(),
        d0.getDate() - (dow - 1)
      );
      idx = Math.floor(cursor.getTime() / (7 * DAY_MS));
      while (cursor.getTime() < endMs) {
        var wStart = cursor.getTime();
        var wNext = new Date(
          cursor.getFullYear(),
          cursor.getMonth(),
          cursor.getDate() + 7
        );
        var isoWeek = getISOWeek(cursor);
        pushClipped(
          bottomTicks,
          wStart,
          wNext.getTime(),
          String(isoWeek),
          idx++
        );
        cursor = wNext;
      }
      return { top: topTicks, bottom: bottomTicks };
    }

    // 4) Livello Mensile (come schermata 3: Anno sopra, Mese abbreviato sotto)
    if (pxPerDay >= 0.85) {
      cursor = new Date(d0.getFullYear(), 0, 1);
      var yIdx = 0;
      while (cursor.getTime() < endMs) {
        var yStart = cursor.getTime();
        var yNext = new Date(cursor.getFullYear() + 1, 0, 1);
        pushClipped(
          topTicks,
          yStart,
          yNext.getTime(),
          String(cursor.getFullYear()),
          yIdx++
        );
        cursor = yNext;
      }

      cursor = new Date(d0.getFullYear(), d0.getMonth(), 1);
      idx = cursor.getFullYear() * 12 + cursor.getMonth();
      while (cursor.getTime() < endMs) {
        var moStart = cursor.getTime();
        var moNext = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        pushClipped(
          bottomTicks,
          moStart,
          moNext.getTime(),
          i18n.monthsShort[cursor.getMonth()],
          idx++
        );
        cursor = moNext;
      }
      return { top: topTicks, bottom: bottomTicks };
    }

    // 5) Livello Pluriennale: Anno sopra, Trimestri (Q1..Q4) o Anni sotto
    cursor = new Date(d0.getFullYear(), 0, 1);
    var yrIdx = 0;
    while (cursor.getTime() < endMs) {
      var yrStart = cursor.getTime();
      var yrNext = new Date(cursor.getFullYear() + 1, 0, 1);
      pushClipped(
        topTicks,
        yrStart,
        yrNext.getTime(),
        String(cursor.getFullYear()),
        yrIdx++
      );
      for (var q = 0; q < 4; q++) {
        var qStart = new Date(cursor.getFullYear(), q * 3, 1).getTime();
        var qNext = new Date(cursor.getFullYear(), (q + 1) * 3, 1).getTime();
        pushClipped(bottomTicks, qStart, qNext, "Q" + (q + 1), yrIdx * 4 + q);
      }
      cursor = yrNext;
    }

    return { top: topTicks, bottom: bottomTicks };
  }

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return el;
  }

  /**
   * Gestisce un singolo elemento tooltip condiviso nel body per evitare problemi di overflow nei contenitori Qlik.
   */
  function getSharedTooltip() {
    var tt = document.getElementById("qgc-shared-tooltip");
    if (!tt) {
      tt = document.createElement("div");
      tt.id = "qgc-shared-tooltip";
      tt.className = "qgc-tooltip";
      document.body.appendChild(tt);
    }
    return tt;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showTooltip(evt, html) {
    var tt = getSharedTooltip();
    tt.innerHTML = html;
    tt.style.display = "block";
    positionTooltip(evt, tt);
  }

  function positionTooltip(evt, ttEl) {
    var tt = ttEl || getSharedTooltip();
    if (tt.style.display === "none") {
      return;
    }
    var pad = 14;
    var rect = tt.getBoundingClientRect();
    var x = evt.clientX + pad;
    var y = evt.clientY + pad;
    if (x + rect.width > window.innerWidth - 8) {
      x = Math.max(8, evt.clientX - rect.width - pad);
    }
    if (y + rect.height > window.innerHeight - 8) {
      y = Math.max(8, evt.clientY - rect.height - pad);
    }
    tt.style.left = x + "px";
    tt.style.top = y + "px";
  }

  function hideTooltip() {
    var tt = document.getElementById("qgc-shared-tooltip");
    if (tt) {
      tt.style.display = "none";
    }
  }

  /**
   * Calcola la finestra temporale iniziale con un margine laterale del 3.5%.
   */
  function computeDefaultBounds(model) {
    var rawSpan = Math.max(HOUR_MS * 4, model.maxMs - model.minMs);
    var pad = rawSpan * 0.035;
    return {
      startMs: model.minMs - pad,
      endMs: model.maxMs + pad
    };
  }

  function collectCollapsibleKeys(nodes, targetMap) {
    if (!nodes || !nodes.length) {
      return;
    }
    nodes.forEach(function (n) {
      if (
        n.type === "branch" ||
        n.type === "phase" ||
        n.type === "inline_group"
      ) {
        targetMap[n.key] = true;
      }
      if (n.children && n.children.length) {
        collectCollapsibleKeys(n.children, targetMap);
      }
    });
  }

  /**
   * Appiattisce i nodi gerarchici visibili in righe con altezza e posizione Y calcolata in pixel.
   */
  function buildVisibleRows(nodes, collapsedMap, cfg) {
    var barHeight = cfg.barHeight || 24;
    var laneGap = 6;
    var rowPadY = 9;
    var phaseRowHeight = Math.max(40, barHeight + 18);

    var rows = [];
    var currentY = 0;

    function visitNode(node) {
      if (node.type === "branch") {
        var bCollapsed = Boolean(collapsedMap[node.key]);
        rows.push({
          rowType: "branch",
          level: node.level || 1,
          key: node.key,
          label: node.label,
          collapsed: bCollapsed,
          collapsible: true,
          summary: node.summary,
          taskCount: node.taskCount || 0,
          top: currentY,
          height: phaseRowHeight
        });
        currentY += phaseRowHeight;

        if (!bCollapsed && node.children && node.children.length) {
          node.children.forEach(visitNode);
        }
      } else if (node.type === "leaf") {
        var leafLanes = Math.max(1, node.laneCount || 1);
        var leafH =
          rowPadY * 2 + leafLanes * barHeight + (leafLanes - 1) * laneGap;
        rows.push({
          rowType: "leaf",
          level: node.level || 3,
          key: node.key,
          label: node.label,
          collapsible: false,
          tasks: node.tasks,
          laneCount: leafLanes,
          top: currentY,
          height: leafH
        });
        currentY += leafH;
      } else if (node.type === "phase") {
        var isCollapsed = Boolean(collapsedMap[node.key]);
        rows.push({
          rowType: "phase",
          level: 1,
          key: node.key,
          label: node.label,
          collapsed: isCollapsed,
          collapsible: true,
          summary: node.summary,
          taskCount: node.children.reduce(function (acc, c) {
            return acc + c.tasks.length;
          }, 0),
          top: currentY,
          height: phaseRowHeight
        });
        currentY += phaseRowHeight;

        if (!isCollapsed) {
          node.children.forEach(function (child) {
            var lanes = Math.max(1, child.laneCount || 1);
            var h = rowPadY * 2 + lanes * barHeight + (lanes - 1) * laneGap;
            rows.push({
              rowType: "group",
              level: 2,
              key: child.key,
              label: child.label,
              collapsible: false,
              tasks: child.tasks,
              laneCount: lanes,
              top: currentY,
              height: h
            });
            currentY += h;
          });
        }
      } else if (node.type === "inline_group") {
        var inlineCollapsed = Boolean(collapsedMap[node.key]);
        if (inlineCollapsed) {
          rows.push({
            rowType: "inline_collapsed",
            level: 1,
            key: node.key,
            label: node.label,
            collapsed: true,
            collapsible: true,
            summary: node.summary,
            taskCount: node.tasks.length,
            top: currentY,
            height: phaseRowHeight
          });
          currentY += phaseRowHeight;
        } else {
          var gLanes = Math.max(1, node.laneCount || 1);
          var gH = rowPadY * 2 + gLanes * barHeight + (gLanes - 1) * laneGap;
          rows.push({
            rowType: "inline_expanded",
            level: 1,
            key: node.key,
            label: node.label,
            collapsed: false,
            collapsible: true,
            tasks: node.tasks,
            laneCount: gLanes,
            top: currentY,
            height: gH
          });
          currentY += gH;
        }
      } else {
        // flat_task (1 sola dimensione)
        var tLanes = Math.max(1, node.laneCount || 1);
        var tH = rowPadY * 2 + tLanes * barHeight + (tLanes - 1) * laneGap;
        rows.push({
          rowType: "flat_task",
          level: 1,
          key: node.key,
          label: node.label,
          collapsible: false,
          tasks: node.tasks,
          laneCount: tLanes,
          top: currentY,
          height: tH
        });
        currentY += tH;
      }
    }

    nodes.forEach(visitNode);

    return {
      rows: rows,
      totalHeight: currentY,
      barHeight: barHeight,
      laneGap: laneGap,
      rowPadY: rowPadY
    };
  }

  /**
   * Inizializza o aggiorna l'istanza DOM/SVG del Gantt dentro il contenitore dell'oggetto Qlik.
   */
  function render(container, model, props, instanceId) {
    var cfg = props || {};
    var localeKey = cfg.locale === "it" ? "it" : "en";
    var i18n = LOCALES[localeKey];

    if (!model || !model.hasData) {
      hideTooltip();
      container.innerHTML =
        '<div class="qgc-root">' +
        '<div class="qgc-empty">' +
        '<div class="qgc-empty-title">' +
        escapeHtml(i18n.emptyTitle) +
        "</div>" +
        '<div class="qgc-empty-hint">' +
        escapeHtml(i18n.emptyHint) +
        "</div>" +
        "</div>" +
        "</div>";
      container.__ganttState = null;
      return;
    }

    var state = container.__ganttState;
    var dataSig =
      instanceId +
      "|" +
      model.minMs +
      "|" +
      model.maxMs +
      "|" +
      model.taskCount;

    if (!state || state.instanceId !== instanceId) {
      var initBounds = computeDefaultBounds(model);
      var initCollapsed = {};
      if (cfg.initialExpand === "collapsed") {
        collectCollapsibleKeys(model.nodes, initCollapsed);
      }
      state = {
        instanceId: instanceId,
        viewStartMs: initBounds.startMs,
        viewEndMs: initBounds.endMs,
        collapsed: initCollapsed,
        initialExpandApplied: cfg.initialExpand || "expanded",
        dataSig: dataSig,
        scrollTop: 0
      };
      container.__ganttState = state;
    } else {
      // Se cambia l'impostazione stato iniziale nel pannello proprieta, riallinea i nodi
      var curInitMode = cfg.initialExpand || "expanded";
      if (state.initialExpandApplied !== curInitMode) {
        state.collapsed = {};
        if (curInitMode === "collapsed") {
          collectCollapsibleKeys(model.nodes, state.collapsed);
        }
        state.initialExpandApplied = curInitMode;
      }

      // Se selezioni esterne su Qlik hanno cambiato i limiti temporali dei dati, reinquadra il nuovo periodo filtrato
      if (state.dataSig !== dataSig) {
        var newBounds = computeDefaultBounds(model);
        state.viewStartMs = newBounds.startMs;
        state.viewEndMs = newBounds.endMs;
        state.dataSig = dataSig;
      }
    }

    state.model = model;
    state.cfg = cfg;
    state.i18n = i18n;
    state.localeKey = localeKey;

    // Costruisce lo scheletro DOM una sola volta per evitare sfarfallii durante zoom e pan
    if (!state.dom || !container.contains(state.dom.root)) {
      buildDomShell(container, state);
    }

    updateView(state, false);
  }

  function buildDomShell(container, state) {
    container.innerHTML = "";

    var root = document.createElement("div");
    root.className = "qgc-root";

    var header = document.createElement("div");
    header.className = "qgc-header";

    var toolbar = document.createElement("div");
    toolbar.className = "qgc-toolbar";

    var btnHome = document.createElement("button");
    btnHome.type = "button";
    btnHome.className = "qgc-btn";
    btnHome.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h5.5v-6h3v6H19V9.5"/></svg>';

    var btnZoomIn = document.createElement("button");
    btnZoomIn.type = "button";
    btnZoomIn.className = "qgc-btn";
    btnZoomIn.innerHTML =
      '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';

    var btnZoomOut = document.createElement("button");
    btnZoomOut.type = "button";
    btnZoomOut.className = "qgc-btn";
    btnZoomOut.innerHTML =
      '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';

    var toolbarSep = document.createElement("span");
    toolbarSep.className = "qgc-toolbar-sep";

    var btnExpandAll = document.createElement("button");
    btnExpandAll.type = "button";
    btnExpandAll.className = "qgc-btn";
    btnExpandAll.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M7 6l5 5 5-5"/><path d="M7 13l5 5 5-5"/></svg>';

    var btnCollapseAll = document.createElement("button");
    btnCollapseAll.type = "button";
    btnCollapseAll.className = "qgc-btn";
    btnCollapseAll.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M7 11l5-5 5 5"/><path d="M7 18l5-5 5 5"/></svg>';

    toolbar.appendChild(btnHome);
    toolbar.appendChild(btnZoomIn);
    toolbar.appendChild(btnZoomOut);
    toolbar.appendChild(toolbarSep);
    toolbar.appendChild(btnExpandAll);
    toolbar.appendChild(btnCollapseAll);

    var timeHeader = document.createElement("div");
    timeHeader.className = "qgc-time-header";

    var tierTop = document.createElement("div");
    tierTop.className = "qgc-time-tier-top";
    var tierBottom = document.createElement("div");
    tierBottom.className = "qgc-time-tier-bottom";

    timeHeader.appendChild(tierTop);
    timeHeader.appendChild(tierBottom);

    header.appendChild(toolbar);
    header.appendChild(timeHeader);

    var body = document.createElement("div");
    body.className = "qgc-body";

    var treeCol = document.createElement("div");
    treeCol.className = "qgc-tree-col";

    var canvasWrap = document.createElement("div");
    canvasWrap.className = "qgc-canvas-wrap";

    var svg = createSvgEl("svg", { class: "qgc-svg" });
    canvasWrap.appendChild(svg);

    body.appendChild(treeCol);
    body.appendChild(canvasWrap);

    root.appendChild(header);
    root.appendChild(body);
    container.appendChild(root);

    state.dom = {
      root: root,
      toolbar: toolbar,
      btnHome: btnHome,
      btnZoomIn: btnZoomIn,
      btnZoomOut: btnZoomOut,
      btnExpandAll: btnExpandAll,
      btnCollapseAll: btnCollapseAll,
      timeHeader: timeHeader,
      tierTop: tierTop,
      tierBottom: tierBottom,
      body: body,
      treeCol: treeCol,
      canvasWrap: canvasWrap,
      svg: svg
    };

    bindInteractions(state);
  }

  function zoomTimeline(state, factor, anchorRatio) {
    var ratio = isFinite(anchorRatio) ? Math.max(0, Math.min(1, anchorRatio)) : 0.5;
    var curSpan = state.viewEndMs - state.viewStartMs;
    var newSpan = Math.max(MIN_SPAN_MS, Math.min(MAX_SPAN_MS, curSpan * factor));
    var anchorMs = state.viewStartMs + curSpan * ratio;
    state.viewStartMs = anchorMs - newSpan * ratio;
    state.viewEndMs = state.viewStartMs + newSpan;
    updateView(state, true);
  }

  function bindInteractions(state) {
    var dom = state.dom;

    dom.btnHome.addEventListener("click", function (e) {
      e.stopPropagation();
      var b = computeDefaultBounds(state.model);
      state.viewStartMs = b.startMs;
      state.viewEndMs = b.endMs;
      updateView(state, true);
    });

    dom.btnZoomIn.addEventListener("click", function (e) {
      e.stopPropagation();
      zoomTimeline(state, 0.65, 0.5);
    });

    dom.btnZoomOut.addEventListener("click", function (e) {
      e.stopPropagation();
      zoomTimeline(state, 1.5, 0.5);
    });

    dom.btnExpandAll.addEventListener("click", function (e) {
      e.stopPropagation();
      hideTooltip();
      state.collapsed = {};
      state.layoutRows = null;
      updateView(state, false);
    });

    dom.btnCollapseAll.addEventListener("click", function (e) {
      e.stopPropagation();
      hideTooltip();
      state.collapsed = {};
      collectCollapsibleKeys(state.model.nodes, state.collapsed);
      state.layoutRows = null;
      updateView(state, false);
    });

    // Zoom con rotellina sulla testata calendario (sempre attivo)
    dom.timeHeader.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        var rect = dom.timeHeader.getBoundingClientRect();
        var ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
        var factor = e.deltaY < 0 ? 0.8 : 1.25;
        zoomTimeline(state, factor, ratio);
      },
      { passive: false }
    );

    // Sull'area grafico: Ctrl+rotellina (o assenza di scroll verticale) fa zoom; Shift+rotellina o swipe orizzontale trasla
    dom.canvasWrap.addEventListener(
      "wheel",
      function (e) {
        var hasVerticalOverflow =
          dom.body.scrollHeight > dom.body.clientHeight + 2;

        if (e.ctrlKey || e.metaKey || !hasVerticalOverflow) {
          e.preventDefault();
          var rect = dom.canvasWrap.getBoundingClientRect();
          var ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
          var factor = e.deltaY < 0 ? 0.82 : 1.22;
          zoomTimeline(state, factor, ratio);
        } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault();
          var rectPan = dom.canvasWrap.getBoundingClientRect();
          var deltaPx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (rectPan.width > 0) {
            var span = state.viewEndMs - state.viewStartMs;
            var shiftMs = (deltaPx / rectPan.width) * span;
            state.viewStartMs += shiftMs;
            state.viewEndMs += shiftMs;
            updateView(state, true);
          }
        }
      },
      { passive: false }
    );

    // Trascinamento orizzontale (pan) sia sulla testata del calendario sia sull'area barre
    function attachDragPan(el) {
      el.addEventListener("mousedown", function (e) {
        if (e.button !== 0) {
          return;
        }
        hideTooltip();
        var startX = e.clientX;
        var origStart = state.viewStartMs;
        var origEnd = state.viewEndMs;
        var widthPx = Math.max(1, el.getBoundingClientRect().width);
        var rafPending = false;
        var latestX = startX;

        el.classList.add("qgc-dragging");

        function onMove(ev) {
          latestX = ev.clientX;
          if (!rafPending) {
            rafPending = true;
            window.requestAnimationFrame(function () {
              rafPending = false;
              var dx = latestX - startX;
              var span = origEnd - origStart;
              var dt = -(dx / widthPx) * span;
              state.viewStartMs = origStart + dt;
              state.viewEndMs = origEnd + dt;
              updateView(state, true);
            });
          }
        }

        function onUp() {
          el.classList.remove("qgc-dragging");
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        }

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      });
    }

    attachDragPan(dom.timeHeader);
    attachDragPan(dom.canvasWrap);
  }

  /**
   * Ridisegna testata temporale, albero sinistro (se necessario) e barre SVG.
   * Se fastTimelineOnly = true (durante zoom o pan), aggiorna solo calendario e SVG senza ricreare la colonna albero.
   */
  function updateView(state, fastTimelineOnly) {
    var dom = state.dom;
    var cfg = state.cfg;
    var i18n = state.i18n;
    var treeWidth = Math.max(120, Math.min(480, Number(cfg.treeWidth) || 220));

    dom.btnHome.title = i18n.btnHome;
    dom.btnZoomIn.title = i18n.btnZoomIn;
    dom.btnZoomOut.title = i18n.btnZoomOut;
    dom.btnExpandAll.title = i18n.btnExpandAll;
    dom.btnCollapseAll.title = i18n.btnCollapseAll;

    dom.toolbar.style.width = treeWidth + "px";
    dom.treeCol.style.width = treeWidth + "px";

    if (!fastTimelineOnly || !state.layoutRows) {
      state.layoutRows = buildVisibleRows(
        state.model.nodes,
        state.collapsed,
        cfg
      );
      renderTreeColumn(state);
    }

    var bodyHeight = dom.body.clientHeight || 300;
    var totalSvgHeight = Math.max(bodyHeight, state.layoutRows.totalHeight);
    var timelineWidth = Math.max(
      120,
      dom.timeHeader.clientWidth ||
        dom.root.clientWidth - treeWidth - 2 ||
        500
    );

    var tiers = computeCalendarTiers(
      state.viewStartMs,
      state.viewEndMs,
      timelineWidth,
      i18n
    );

    renderTimeHeader(dom, tiers);
    renderSvgCanvas(state, tiers, timelineWidth, totalSvgHeight);
  }

  function renderTimeHeader(dom, tiers) {
    var topHtml = "";
    var i;
    for (i = 0; i < tiers.top.length; i++) {
      var t = tiers.top[i];
      if (t.width < 2) {
        continue;
      }
      topHtml +=
        '<div class="qgc-tick-top" style="left:' +
        t.left.toFixed(1) +
        "px;width:" +
        t.width.toFixed(1) +
        'px">' +
        (t.width >= 28 ? escapeHtml(t.label) : "") +
        "</div>";
    }
    dom.tierTop.innerHTML = topHtml;

    var botHtml = "";
    for (i = 0; i < tiers.bottom.length; i++) {
      var b = tiers.bottom[i];
      if (b.width < 1.5) {
        continue;
      }
      var cls = b.shaded
        ? "qgc-tick-bottom qgc-tick-shaded"
        : "qgc-tick-bottom";
      botHtml +=
        '<div class="' +
        cls +
        '" style="left:' +
        b.left.toFixed(1) +
        "px;width:" +
        b.width.toFixed(1) +
        'px">' +
        (b.width >= 16 ? escapeHtml(b.label) : "") +
        "</div>";
    }
    dom.tierBottom.innerHTML = botHtml;
  }

  function renderTreeColumn(state) {
    var treeCol = state.dom.treeCol;
    treeCol.innerHTML = "";

    var rows = state.layoutRows.rows;
    rows.forEach(function (row) {
      var rowEl = document.createElement("div");
      var cls = "qgc-tree-row";
      if (row.rowType === "branch") {
        cls += row.level === 2 ? " qgc-level-2" : " qgc-level-1 qgc-level-phase";
      } else if (row.rowType === "leaf") {
        cls += " qgc-level-3";
      } else if (
        row.rowType === "phase" ||
        row.rowType === "inline_collapsed" ||
        row.rowType === "inline_expanded"
      ) {
        cls += " qgc-level-1 qgc-level-phase";
      } else if (row.rowType === "group") {
        cls += " qgc-level-group";
      } else {
        cls += " qgc-level-task";
      }
      if (row.collapsible) {
        cls += " qgc-collapsible";
      }
      rowEl.className = cls;
      rowEl.style.height = row.height + "px";
      rowEl.title = row.label;

      if (row.collapsible) {
        var caret = document.createElement("span");
        caret.className = "qgc-caret";
        caret.textContent = row.collapsed ? "\u25B6" : "\u25BC";
        rowEl.appendChild(caret);

        rowEl.addEventListener("click", function (e) {
          e.stopPropagation();
          hideTooltip();
          state.collapsed[row.key] = !state.collapsed[row.key];
          state.layoutRows = null;
          updateView(state, false);
        });
      }

      var labelSpan = document.createElement("span");
      labelSpan.className = "qgc-tree-label";
      labelSpan.textContent = row.label;
      rowEl.appendChild(labelSpan);

      treeCol.appendChild(rowEl);
    });
  }

  function buildSummaryTooltipHtml(row, sum, i18n, localeKey) {
    var html =
      '<div class="qgc-tt-title">' + escapeHtml(row.label) + "</div>";
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttTasksCount) +
      '</span><span class="qgc-tt-val">' +
      row.taskCount +
      "</span></div>";
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttStart) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(formatDateTime(sum.startMs, false)) +
      "</span></div>";
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttEnd) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(formatDateTime(sum.endMs, false)) +
      "</span></div>";
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttDuration) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(formatDurationHuman(sum.endMs - sum.startMs, localeKey)) +
      "</span></div>";
    if (sum.progress !== null) {
      var pRound = Math.round(sum.progress * 10) / 10;
      html +=
        '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
        escapeHtml(i18n.ttProgress) +
        '</span><span class="qgc-tt-val">' +
        pRound +
        "%</span></div>";
    }
    return html;
  }

  function buildTaskTooltipHtml(task, i18n, localeKey) {
    var html =
      '<div class="qgc-tt-title">' + escapeHtml(task.taskName) + "</div>";
    if (task.phaseName) {
      html +=
        '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
        escapeHtml(i18n.ttPhase) +
        '</span><span class="qgc-tt-val">' +
        escapeHtml(task.phaseName) +
        "</span></div>";
    }
    if (task.groupName) {
      html +=
        '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
        escapeHtml(i18n.ttGroup) +
        '</span><span class="qgc-tt-val">' +
        escapeHtml(task.groupName) +
        "</span></div>";
    }
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttStart) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(formatDateTime(task.startMs, task.hasTime)) +
      "</span></div>";
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttEnd) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(formatDateTime(task.endMs, task.hasTime)) +
      "</span></div>";
    var durStr =
      task.durationLabel ||
      formatDurationHuman(task.endMs - task.startMs, localeKey);
    html +=
      '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
      escapeHtml(i18n.ttDuration) +
      '</span><span class="qgc-tt-val">' +
      escapeHtml(durStr) +
      "</span></div>";
    if (task.progress !== null) {
      var pRound = Math.round(task.progress * 10) / 10;
      html +=
        '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
        escapeHtml(i18n.ttProgress) +
        '</span><span class="qgc-tt-val">' +
        pRound +
        "%</span></div>";
    }
    if (task.extras && task.extras.length) {
      for (var i = 0; i < task.extras.length; i++) {
        html +=
          '<div class="qgc-tt-row"><span class="qgc-tt-key">' +
          escapeHtml(task.extras[i].label) +
          '</span><span class="qgc-tt-val">' +
          escapeHtml(task.extras[i].value) +
          "</span></div>";
      }
    }
    return html;
  }

  function attachTooltipEvents(svgGroup, getHtmlFn) {
    svgGroup.addEventListener("mouseenter", function (e) {
      showTooltip(e, getHtmlFn());
    });
    svgGroup.addEventListener("mousemove", function (e) {
      positionTooltip(e);
    });
    svgGroup.addEventListener("mouseleave", function () {
      hideTooltip();
    });
  }

  function renderSvgCanvas(state, tiers, widthPx, heightPx) {
    var svg = state.dom.svg;
    var cfg = state.cfg;
    var i18n = state.i18n;
    var localeKey = state.localeKey;
    var viewStart = state.viewStartMs;
    var viewEnd = state.viewEndMs;
    var spanMs = Math.max(MIN_SPAN_MS, viewEnd - viewStart);

    svg.setAttribute("width", String(widthPx));
    svg.setAttribute("height", String(heightPx));
    svg.setAttribute("viewBox", "0 0 " + widthPx + " " + heightPx);
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }

    var defs = createSvgEl("defs");
    svg.appendChild(defs);

    var bgLayer = createSvgEl("g");
    var rowLinesLayer = createSvgEl("g");
    var barsLayer = createSvgEl("g");
    var overlayLayer = createSvgEl("g");
    svg.appendChild(bgLayer);
    svg.appendChild(rowLinesLayer);
    svg.appendChild(barsLayer);
    svg.appendChild(overlayLayer);

    // 1) Colonne verticali alternate (come nelle schermate Vizlib)
    var i;
    for (i = 0; i < tiers.bottom.length; i++) {
      var col = tiers.bottom[i];
      if (col.shaded && col.width > 0.5) {
        bgLayer.appendChild(
          createSvgEl("rect", {
            x: col.left.toFixed(1),
            y: 0,
            width: col.width.toFixed(1),
            height: heightPx,
            fill: "#f3f4f6"
          })
        );
      }
      bgLayer.appendChild(
        createSvgEl("line", {
          x1: col.left.toFixed(1),
          y1: 0,
          x2: col.left.toFixed(1),
          y2: heightPx,
          stroke: "#e5e7eb",
          "stroke-width": 1
        })
      );
    }
    // Linee piu marcate ai confini della fascia superiore (es. cambio mese o cambio giorno)
    for (i = 0; i < tiers.top.length; i++) {
      var topCol = tiers.top[i];
      if (topCol.left > 0.5) {
        bgLayer.appendChild(
          createSvgEl("line", {
            x1: topCol.left.toFixed(1),
            y1: 0,
            x2: topCol.left.toFixed(1),
            y2: heightPx,
            stroke: "#d1d5db",
            "stroke-width": 1
          })
        );
      }
    }

    var layout = state.layoutRows;
    var barHeight = layout.barHeight;
    var laneGap = layout.laneGap;
    var rowPadY = layout.rowPadY;
    var showPhaseBar = cfg.showPhaseBar !== false;
    var showProgressText = cfg.showProgressText !== false;
    var shape = cfg.barShape || "rounded";
    var rx =
      shape === "pill"
        ? Math.round(barHeight / 2)
        : shape === "square"
        ? 0
        : 3;

    var clipCounter = 0;
    var uidPrefix = "qgc_" + state.instanceId + "_";

    function timeToX(ms) {
      return ((ms - viewStart) / spanMs) * widthPx;
    }

    function appendBarLabels(
      parentGroup,
      clipId,
      bx1,
      bTop,
      bWidth,
      bHeight,
      startMs,
      hasTime,
      progress,
      hasProg,
      barColor,
      barShape
    ) {
      if (bWidth < 30) {
        return;
      }

      var textGroup = createSvgEl("g", {
        "clip-path": "url(#" + clipId + ")"
      });

      var leftPad = barShape === "pill" ? 9 : 7;
      var textY = bTop + bHeight / 2 + 4;
      var pctStr =
        hasProg && showProgressText
          ? Math.round(progress * 10) / 10 + "%"
          : "";
      var showPct = Boolean(pctStr) && bWidth >= 34;

      var txtFill = hasProg
        ? isLightColor(barColor)
          ? "#111827"
          : "#ffffff"
        : isLightColor(barColor)
        ? "#111827"
        : "#ffffff";
      var needsHalo = txtFill === "#ffffff";

      var pctReserve = showPct ? pctStr.length * 7 + leftPad + 6 : leftPad;
      var availStartW = bWidth - leftPad - pctReserve;

      if (availStartW >= 32) {
        var startLabel = formatDateTime(startMs, hasTime);
        var startClipId = uidPrefix + "stcp_" + clipCounter++;
        var stCp = createSvgEl("clipPath", { id: startClipId });
        stCp.appendChild(
          createSvgEl("rect", {
            x: bx1,
            y: bTop,
            width: Math.max(8, bWidth - pctReserve),
            height: bHeight
          })
        );
        defs.appendChild(stCp);

        var startEl = createSvgEl("text", {
          x: Math.max(leftPad, bx1 + leftPad),
          y: textY,
          fill: txtFill,
          stroke: needsHalo ? "rgba(17, 24, 39, 0.42)" : "none",
          "stroke-width": needsHalo ? "2.2px" : "0",
          "paint-order": "stroke",
          "font-size": "11px",
          "font-weight": "500",
          "clip-path": "url(#" + startClipId + ")"
        });
        startEl.textContent = startLabel;
        textGroup.appendChild(startEl);
      }

      if (showPct) {
        var pctEl = createSvgEl("text", {
          x: bx1 + bWidth - leftPad,
          y: textY,
          "text-anchor": "end",
          fill: txtFill,
          stroke: needsHalo ? "rgba(17, 24, 39, 0.42)" : "none",
          "stroke-width": needsHalo ? "2.2px" : "0",
          "paint-order": "stroke",
          "font-size": "11px",
          "font-weight": "600"
        });
        pctEl.textContent = pctStr;
        textGroup.appendChild(pctEl);
      }

      parentGroup.appendChild(textGroup);
    }

    // 2) Righe orizzontali e barre
    layout.rows.forEach(function (row) {
      var bottomY = row.top + row.height;
      rowLinesLayer.appendChild(
        createSvgEl("line", {
          x1: 0,
          y1: bottomY - 0.5,
          x2: widthPx,
          y2: bottomY - 0.5,
          stroke: "#c9cdd2",
          "stroke-width": 1
        })
      );

      // Riga riepilogativa di Livello 1 / Livello 2 (o gruppo inline compresso)
      if (
        (row.rowType === "branch" ||
          row.rowType === "phase" ||
          row.rowType === "inline_collapsed") &&
        showPhaseBar &&
        row.summary
      ) {
        var sum = row.summary;
        if (sum.endMs >= viewStart && sum.startMs <= viewEnd) {
          var sx1 = Math.max(-4, timeToX(sum.startMs));
          var sx2 = Math.min(widthPx + 4, timeToX(sum.endMs));
          var sWidth = Math.max(4, sx2 - sx1);
          var sBarH = Math.max(18, Math.min(26, barHeight));
          var sTop = row.top + Math.round((row.height - sBarH) / 2);

          var phaseGroup = createSvgEl("g", { class: "qgc-bar-group" });
          var clipId = uidPrefix + "cp_" + clipCounter++;
          var cp = createSvgEl("clipPath", { id: clipId });
          cp.appendChild(
            createSvgEl("rect", {
              x: sx1,
              y: sTop,
              width: sWidth,
              height: sBarH,
              rx: 2,
              ry: 2
            })
          );
          defs.appendChild(cp);

          var hasProg = sum.progress !== null;
          var baseFill = hasProg
            ? mixWithWhite(sum.color, 0.52)
            : sum.color;

          phaseGroup.appendChild(
            createSvgEl("rect", {
              class: "qgc-bar-outline",
              x: sx1,
              y: sTop,
              width: sWidth,
              height: sBarH,
              rx: 2,
              ry: 2,
              fill: baseFill,
              stroke: darkenColor(sum.color, 0.14),
              "stroke-width": 1
            })
          );

          if (hasProg && sum.progress > 0) {
            var pWidth = (sWidth * Math.min(100, sum.progress)) / 100;
            phaseGroup.appendChild(
              createSvgEl("rect", {
                x: sx1,
                y: sTop,
                width: pWidth,
                height: sBarH,
                fill: sum.color,
                "clip-path": "url(#" + clipId + ")"
              })
            );
          }

          // Dentino triangolare inferiore sinistro tipico delle barre riepilogative
          if (sum.startMs >= viewStart && sWidth > 14) {
            var tipY = sTop + sBarH;
            var pts =
              sx1.toFixed(1) +
              "," +
              (tipY - 1).toFixed(1) +
              " " +
              (sx1 + 7).toFixed(1) +
              "," +
              (tipY - 1).toFixed(1) +
              " " +
              sx1.toFixed(1) +
              "," +
              (tipY + 6).toFixed(1);
            phaseGroup.appendChild(
              createSvgEl("polygon", {
                points: pts,
                fill: sum.color
              })
            );
          }

          // Solo data di inizio a sinistra e % completamento a destra nella banda
          appendBarLabels(
            phaseGroup,
            clipId,
            sx1,
            sTop,
            sWidth,
            sBarH,
            sum.startMs,
            false,
            sum.progress,
            hasProg,
            sum.color,
            "rounded"
          );

          attachTooltipEvents(phaseGroup, function () {
            return buildSummaryTooltipHtml(row, sum, i18n, localeKey);
          });

          barsLayer.appendChild(phaseGroup);
        }
        return;
      }

      // Righe foglia con barre (impilate in corsie orizzontali se presenti piu periodi)
      if (row.tasks && row.tasks.length) {
        row.tasks.forEach(function (task) {
          if (task.endMs < viewStart || task.startMs > viewEnd) {
            return;
          }

          var rawX1 = timeToX(task.startMs);
          var rawX2 = timeToX(task.endMs);
          var bx1 = Math.max(-6, rawX1);
          var bx2 = Math.min(widthPx + 6, rawX2);
          var bWidth = Math.max(5, bx2 - bx1);
          var bTop =
            row.top + rowPadY + (task.lane || 0) * (barHeight + laneGap);

          var tGroup = createSvgEl("g", { class: "qgc-bar-group" });
          var tClipId = uidPrefix + "tcp_" + clipCounter++;
          var tcp = createSvgEl("clipPath", { id: tClipId });
          tcp.appendChild(
            createSvgEl("rect", {
              x: bx1,
              y: bTop,
              width: bWidth,
              height: barHeight,
              rx: rx,
              ry: rx
            })
          );
          defs.appendChild(tcp);

          var tHasProg = task.progress !== null;
          var tBaseFill = tHasProg
            ? mixWithWhite(task.color, 0.52)
            : mixWithWhite(task.color, 0.24);
          var tBorder = darkenColor(task.color, 0.16);

          tGroup.appendChild(
            createSvgEl("rect", {
              class: "qgc-bar-outline",
              x: bx1,
              y: bTop,
              width: bWidth,
              height: barHeight,
              rx: rx,
              ry: rx,
              fill: tBaseFill,
              stroke: tBorder,
              "stroke-width": 1.1
            })
          );

          if (tHasProg && task.progress > 0) {
            var fillW = (bWidth * Math.min(100, task.progress)) / 100;
            tGroup.appendChild(
              createSvgEl("rect", {
                x: bx1,
                y: bTop,
                width: fillW,
                height: barHeight,
                fill: task.color,
                "clip-path": "url(#" + tClipId + ")"
              })
            );
          }

          // Solo data di inizio a sinistra e % completamento a destra nella banda
          appendBarLabels(
            tGroup,
            tClipId,
            bx1,
            bTop,
            bWidth,
            barHeight,
            task.startMs,
            task.hasTime,
            task.progress,
            tHasProg,
            task.color,
            shape
          );

          attachTooltipEvents(tGroup, function () {
            return buildTaskTooltipHtml(task, i18n, localeKey);
          });

          barsLayer.appendChild(tGroup);
        });
      }
    });

    // 3) Linea verticale "Oggi / Adesso" con pallino superiore (come linea blu schermata 1)
    if (cfg.showTodayLine !== false) {
      var nowMs = Date.now();
      if (nowMs >= viewStart && nowMs <= viewEnd) {
        var nowX = timeToX(nowMs);
        overlayLayer.appendChild(
          createSvgEl("line", {
            x1: nowX.toFixed(1),
            y1: 0,
            x2: nowX.toFixed(1),
            y2: heightPx,
            stroke: "#2563eb",
            "stroke-width": 1.4
          })
        );
        overlayLayer.appendChild(
          createSvgEl("circle", {
            cx: nowX.toFixed(1),
            cy: 4,
            r: 3.5,
            fill: "#2563eb"
          })
        );
      }
    }
  }

  return {
    render: render,
    hideTooltip: hideTooltip
  };
});
