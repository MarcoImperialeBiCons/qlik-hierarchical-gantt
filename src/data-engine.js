define([], function () {
  "use strict";

  var PALETTE = [
    "#3b7ddd",
    "#d9480f",
    "#2b9e44",
    "#0c8599",
    "#7048e8",
    "#e67700",
    "#c2255c",
    "#4c6ef5",
    "#099268",
    "#b02a37"
  ];

  var DAY_MS = 86400000;
  var HOUR_MS = 3600000;

  function isFiniteNum(v) {
    return typeof v === "number" && !isNaN(v) && isFinite(v);
  }

  /**
   * Converte una cella dell'ipercubo Qlik (seriale data/timestamp o testo) in millisecondi locali,
   * evitando slittamenti di fuso orario tra seriale Qlik (base 1899-12-30) e calendario JS locale.
   */
  function parseQlikDate(cell) {
    if (!cell) {
      return null;
    }

    var num = cell.qNum;
    if (isFiniteNum(num)) {
      // Seriale Qlik / Excel (tra anno ~1927 e anno ~2173)
      if (num >= 10000 && num <= 100000) {
        var utcMs = Math.round((num - 25569) * DAY_MS);
        var dUtc = new Date(utcMs);
        var localDate = new Date(
          dUtc.getUTCFullYear(),
          dUtc.getUTCMonth(),
          dUtc.getUTCDate(),
          dUtc.getUTCHours(),
          dUtc.getUTCMinutes(),
          dUtc.getUTCSeconds(),
          dUtc.getUTCMilliseconds()
        );
        var hasTime = Math.abs(num - Math.round(num)) > 0.00001;
        return { ms: localDate.getTime(), hasTime: hasTime };
      }
      // Timestamp millisecondi JS
      if (num > 1e11) {
        var dMs = new Date(num);
        var htMs =
          dMs.getHours() !== 0 || dMs.getMinutes() !== 0 || dMs.getSeconds() !== 0;
        return { ms: num, hasTime: htMs };
      }
      // Timestamp Unix in secondi
      if (num > 1e8 && num <= 1e11) {
        var msFromSec = num * 1000;
        var dSec = new Date(msFromSec);
        var htSec =
          dSec.getHours() !== 0 || dSec.getMinutes() !== 0 || dSec.getSeconds() !== 0;
        return { ms: msFromSec, hasTime: htSec };
      }
    }

    var txt = (cell.qText || "").trim();
    if (!txt || txt === "-") {
      return null;
    }

    // Formato italiano/europeo DD/MM/YYYY [hh:mm[:ss]]
    var euMatch = txt.match(
      /^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})(?:[ T]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/
    );
    if (euMatch) {
      var day = parseInt(euMatch[1], 10);
      var month = parseInt(euMatch[2], 10) - 1;
      var year = parseInt(euMatch[3], 10);
      var hh = euMatch[4] ? parseInt(euMatch[4], 10) : 0;
      var mm = euMatch[5] ? parseInt(euMatch[5], 10) : 0;
      var ss = euMatch[6] ? parseInt(euMatch[6], 10) : 0;
      return {
        ms: new Date(year, month, day, hh, mm, ss).getTime(),
        hasTime: Boolean(euMatch[4]) && (hh !== 0 || mm !== 0 || ss !== 0)
      };
    }

    // Formato ISO YYYY-MM-DD [hh:mm[:ss]]
    var isoMatch = txt.match(
      /^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[ T]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
    );
    if (isoMatch) {
      var iYear = parseInt(isoMatch[1], 10);
      var iMonth = parseInt(isoMatch[2], 10) - 1;
      var iDay = parseInt(isoMatch[3], 10);
      var iHh = isoMatch[4] ? parseInt(isoMatch[4], 10) : 0;
      var iMm = isoMatch[5] ? parseInt(isoMatch[5], 10) : 0;
      var iSs = isoMatch[6] ? parseInt(isoMatch[6], 10) : 0;
      return {
        ms: new Date(iYear, iMonth, iDay, iHh, iMm, iSs).getTime(),
        hasTime: Boolean(isoMatch[4]) && (iHh !== 0 || iMm !== 0 || iSs !== 0)
      };
    }

    var fallback = Date.parse(txt);
    if (!isNaN(fallback)) {
      var dFb = new Date(fallback);
      return {
        ms: fallback,
        hasTime:
          dFb.getHours() !== 0 || dFb.getMinutes() !== 0 || dFb.getSeconds() !== 0
      };
    }

    return null;
  }

  /**
   * Normalizza la percentuale di completamento restituendo un numero tra 0 e 100 (o null se assente).
   */
  function parseProgress(cell, scaleMode) {
    if (!cell) {
      return null;
    }
    var num = cell.qNum;
    var txt = (cell.qText || "").trim();

    if (!isFiniteNum(num)) {
      if (!txt || txt === "-") {
        return null;
      }
      var cleaned = txt.replace("%", "").replace(",", ".").trim();
      num = parseFloat(cleaned);
      if (isNaN(num)) {
        return null;
      }
      return Math.max(0, Math.min(100, num));
    }

    var pct;
    if (scaleMode === "0to1") {
      pct = num * 100;
    } else if (scaleMode === "0to100") {
      pct = num;
    } else {
      // Automatica: se il testo formattato Qlik contiene "%" e num <= 1.0001, o se 0 < num < 1, scala 0..1
      if (txt.indexOf("%") !== -1 && Math.abs(num) <= 1.5) {
        pct = num * 100;
      } else if (num > 0 && num < 1) {
        pct = num * 100;
      } else if (num === 1 && txt === "100%") {
        pct = 100;
      } else {
        pct = num;
      }
    }
    return Math.max(0, Math.min(100, pct));
  }

  /**
   * Interpreta un colore proveniente da Qlik (#RRGGBB, #AARRGGBB, RGB(), ARGB(), nome CSS o categoria testuale).
   */
  function resolveColor(cell, categoryColorMap) {
    if (!cell) {
      return null;
    }
    var txt = (cell.qText || "").trim();

    // Se Qlik restituisce un intero ARGB negativo/positivo senza testo CSS valido
    if ((!txt || /^-?\d+$/.test(txt)) && isFiniteNum(cell.qNum)) {
      var intVal = cell.qNum >>> 0;
      if (intVal > 0) {
        var r = (intVal >> 16) & 255;
        var g = (intVal >> 8) & 255;
        var b = intVal & 255;
        return "rgb(" + r + "," + g + "," + b + ")";
      }
    }

    if (!txt || txt === "-") {
      return null;
    }

    // #RRGGBB o #RGB
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(txt)) {
      return txt;
    }

    // #AARRGGBB tipico delle funzioni colore Qlik Sense -> converte in #RRGGBB
    var argbHex = txt.match(/^#([0-9a-fA-F]{2})([0-9a-fA-F]{6})$/);
    if (argbHex) {
      return "#" + argbHex[2];
    }

    // RGB(r, g, b) o ARGB(a, r, g, b) case-insensitive di Qlik
    var rgbMatch = txt.match(/^rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
    if (rgbMatch) {
      return "rgb(" + rgbMatch[1] + "," + rgbMatch[2] + "," + rgbMatch[3] + ")";
    }
    var argbMatch = txt.match(
      /^argb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i
    );
    if (argbMatch) {
      var alpha = Math.max(0.2, Math.min(1, parseInt(argbMatch[1], 10) / 255));
      return (
        "rgba(" +
        argbMatch[2] +
        "," +
        argbMatch[3] +
        "," +
        argbMatch[4] +
        "," +
        alpha.toFixed(2) +
        ")"
      );
    }

    if (/^(rgba|hsl|hsla)\s*\(/i.test(txt)) {
      return txt;
    }

    // Colori CSS base comuni
    var cssNamed = {
      red: "#dc2626",
      blue: "#2563eb",
      green: "#16a34a",
      orange: "#ea580c",
      purple: "#7c3aed",
      teal: "#0d9488",
      gray: "#6b7280",
      grey: "#6b7280",
      yellow: "#ca8a04",
      cyan: "#0891b2",
      magenta: "#db2777"
    };
    var lower = txt.toLowerCase();
    if (cssNamed[lower]) {
      return cssNamed[lower];
    }

    // Altrimenti tratta il valore come categoria (es. "Reparto A", "Critico") e assegna un colore fisso dalla palette
    if (!categoryColorMap[txt]) {
      var keysCount = Object.keys(categoryColorMap).length;
      categoryColorMap[txt] = PALETTE[keysCount % PALETTE.length];
    }
    return categoryColorMap[txt];
  }

  /**
   * Mappa gli indici delle dimensioni e delle misure in base ai ruoli scelti nel pannello proprietà.
   */
  function resolveColumnMapping(dimInfos, measInfos) {
    var mapping = {
      phaseDim: -1,
      groupDim: -1,
      taskDim: -1,
      colorDim: -1,
      progressDim: -1,
      extraDims: [],
      startMeas: -1,
      endMeas: -1,
      durDaysMeas: -1,
      durHoursMeas: -1,
      autoEndOrDurMeas: -1,
      progressMeas: -1,
      colorMeas: -1,
      extraMeas: []
    };

    var autoDims = [];
    var i;
    for (i = 0; i < dimInfos.length; i++) {
      var dRole = (dimInfos[i] && dimInfos[i].ganttRole) || "auto";
      if (dRole === "phase" && mapping.phaseDim === -1) {
        mapping.phaseDim = i;
      } else if (dRole === "group" && mapping.groupDim === -1) {
        mapping.groupDim = i;
      } else if (dRole === "task" && mapping.taskDim === -1) {
        mapping.taskDim = i;
      } else if (dRole === "color" && mapping.colorDim === -1) {
        mapping.colorDim = i;
      } else if (dRole === "progress" && mapping.progressDim === -1) {
        mapping.progressDim = i;
      } else if (dRole === "extra") {
        mapping.extraDims.push(i);
      } else {
        autoDims.push(i);
      }
    }

    // Assegnazione automatica delle dimensioni rimanenti
    var needTask = mapping.taskDim === -1;
    var needGroup = mapping.groupDim === -1;
    var needPhase = mapping.phaseDim === -1;

    if (autoDims.length === 1) {
      if (needTask) {
        mapping.taskDim = autoDims[0];
      } else if (needGroup) {
        mapping.groupDim = autoDims[0];
      } else if (needPhase) {
        mapping.phaseDim = autoDims[0];
      } else if (mapping.colorDim === -1) {
        mapping.colorDim = autoDims[0];
      } else {
        mapping.extraDims.push(autoDims[0]);
      }
    } else if (autoDims.length === 2) {
      if (needGroup && needTask && !needPhase) {
        mapping.groupDim = autoDims[0];
        mapping.taskDim = autoDims[1];
      } else if (needGroup && needTask) {
        mapping.groupDim = autoDims[0];
        mapping.taskDim = autoDims[1];
      } else if (needPhase && needGroup) {
        mapping.phaseDim = autoDims[0];
        mapping.groupDim = autoDims[1];
      } else if (needTask) {
        mapping.taskDim = autoDims[0];
        if (mapping.colorDim === -1) {
          mapping.colorDim = autoDims[1];
        } else {
          mapping.extraDims.push(autoDims[1]);
        }
      } else {
        for (i = 0; i < autoDims.length; i++) {
          mapping.extraDims.push(autoDims[i]);
        }
      }
    } else if (autoDims.length >= 3) {
      var ptr = 0;
      if (needPhase && ptr < autoDims.length) {
        mapping.phaseDim = autoDims[ptr++];
      }
      if (needGroup && ptr < autoDims.length) {
        mapping.groupDim = autoDims[ptr++];
      }
      if (needTask && ptr < autoDims.length) {
        mapping.taskDim = autoDims[ptr++];
      }
      if (mapping.colorDim === -1 && ptr < autoDims.length) {
        mapping.colorDim = autoDims[ptr++];
      }
      while (ptr < autoDims.length) {
        mapping.extraDims.push(autoDims[ptr++]);
      }
    }

    // Fallback: se nessuna dimensione e diventata taskDim, usa l'ultima gerarchica disponibile
    if (mapping.taskDim === -1) {
      if (mapping.groupDim !== -1) {
        mapping.taskDim = mapping.groupDim;
        mapping.groupDim = -1;
      } else if (mapping.phaseDim !== -1) {
        mapping.taskDim = mapping.phaseDim;
        mapping.phaseDim = -1;
      } else if (dimInfos.length > 0) {
        mapping.taskDim = 0;
      }
    }

    // Mappatura misure
    var autoMeas = [];
    for (i = 0; i < measInfos.length; i++) {
      var mRole = (measInfos[i] && measInfos[i].measureRole) || "auto";
      if (mRole === "start" && mapping.startMeas === -1) {
        mapping.startMeas = i;
      } else if (mRole === "end" && mapping.endMeas === -1) {
        mapping.endMeas = i;
      } else if (mRole === "duration_days" && mapping.durDaysMeas === -1) {
        mapping.durDaysMeas = i;
      } else if (mRole === "duration_hours" && mapping.durHoursMeas === -1) {
        mapping.durHoursMeas = i;
      } else if (mRole === "progress" && mapping.progressMeas === -1) {
        mapping.progressMeas = i;
      } else if (mRole === "color" && mapping.colorMeas === -1) {
        mapping.colorMeas = i;
      } else if (mRole === "extra") {
        mapping.extraMeas.push(i);
      } else {
        autoMeas.push(i);
      }
    }

    var mPtr = 0;
    if (mapping.startMeas === -1 && mPtr < autoMeas.length) {
      mapping.startMeas = autoMeas[mPtr++];
    }
    if (
      mapping.endMeas === -1 &&
      mapping.durDaysMeas === -1 &&
      mapping.durHoursMeas === -1 &&
      mPtr < autoMeas.length
    ) {
      mapping.autoEndOrDurMeas = autoMeas[mPtr++];
    }
    if (
      mapping.progressMeas === -1 &&
      mapping.progressDim === -1 &&
      mPtr < autoMeas.length
    ) {
      mapping.progressMeas = autoMeas[mPtr++];
    }
    if (
      mapping.colorMeas === -1 &&
      mapping.colorDim === -1 &&
      mPtr < autoMeas.length
    ) {
      mapping.colorMeas = autoMeas[mPtr++];
    }
    while (mPtr < autoMeas.length) {
      mapping.extraMeas.push(autoMeas[mPtr++]);
    }

    return mapping;
  }

  /**
   * Impila le barre di un gruppo in corsie orizzontali (lanes).
   * In modalita "compact", affianca sulla stessa corsia i task che non si sovrappongono nel tempo.
   */
  function packGroupLanes(tasks, stackMode) {
    if (!tasks || !tasks.length) {
      return 1;
    }
    if (stackMode === "stacked") {
      for (var s = 0; s < tasks.length; s++) {
        tasks[s].lane = s;
      }
      return tasks.length;
    }

    // Ordina per data inizio crescente mantenendo l'ordine originale a parita
    var indexed = tasks.map(function (t, idx) {
      return { task: t, idx: idx };
    });
    indexed.sort(function (a, b) {
      if (a.task.startMs !== b.task.startMs) {
        return a.task.startMs - b.task.startMs;
      }
      return a.idx - b.idx;
    });

    var laneEndMs = [];
    for (var i = 0; i < indexed.length; i++) {
      var item = indexed[i].task;
      var placedLane = -1;
      for (var l = 0; l < laneEndMs.length; l++) {
        if (item.startMs >= laneEndMs[l]) {
          placedLane = l;
          laneEndMs[l] = item.endMs;
          break;
        }
      }
      if (placedLane === -1) {
        placedLane = laneEndMs.length;
        laneEndMs.push(item.endMs);
      }
      item.lane = placedLane;
    }

    return Math.max(1, laneEndMs.length);
  }

  /**
   * Calcola inizio minimo, fine massima e avanzamento ponderato sulla durata per un nodo riepilogativo.
   */
  function summarizeTasks(tasks, fallbackColor) {
    var minStart = Infinity;
    var maxEnd = -Infinity;
    var weightedProgressSum = 0;
    var weightSum = 0;
    var hasAnyProgress = false;
    var firstColor = null;

    for (var i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.startMs < minStart) {
        minStart = t.startMs;
      }
      if (t.endMs > maxEnd) {
        maxEnd = t.endMs;
      }
      if (!firstColor && t.color) {
        firstColor = t.color;
      }
      if (t.progress !== null && isFiniteNum(t.progress)) {
        hasAnyProgress = true;
        var dur = Math.max(HOUR_MS, t.endMs - t.startMs);
        weightedProgressSum += t.progress * dur;
        weightSum += dur;
      }
    }

    return {
      startMs: minStart,
      endMs: maxEnd,
      progress: hasAnyProgress && weightSum > 0 ? weightedProgressSum / weightSum : null,
      color: firstColor || fallbackColor
    };
  }

  /**
   * Trasforma la matrice dell'ipercubo Qlik in una struttura gerarchica pronta per il rendering.
   */
  function buildModel(matrix, dimInfos, measInfos, props) {
    var cfg = props || {};
    var defaultDurUnit = cfg.defaultDurationUnit || "days";
    var inclusiveEnd = cfg.inclusiveEndDate !== false;
    var progressScale = cfg.progressScale || "auto";
    var stackMode = cfg.stackMode || "compact";
    var twoLevelLayout = cfg.twoLevelLayout || "phase_children";
    var colorMode = cfg.colorMode || "byBranch";
    var defaultBarColor = cfg.defaultBarColor || "#3b7ddd";
    var isIt = cfg.locale === "it";
    var daysSuffix = isIt ? " gg" : " days";

    var dimCount = dimInfos.length;
    var mapping = resolveColumnMapping(dimInfos, measInfos);
    var categoryColorMap = {};
    var branchColorMap = {};

    function getBranchColor(branchKey) {
      if (colorMode === "single") {
        return defaultBarColor;
      }
      if (!branchColorMap[branchKey]) {
        var idx = Object.keys(branchColorMap).length;
        branchColorMap[branchKey] = PALETTE[idx % PALETTE.length];
      }
      return branchColorMap[branchKey];
    }

    var parsedTasks = [];
    var globalMinMs = Infinity;
    var globalMaxMs = -Infinity;

    for (var r = 0; r < matrix.length; r++) {
      var row = matrix[r];
      if (!row || row.length < dimCount) {
        continue;
      }

      var startCell =
        mapping.startMeas !== -1 ? row[dimCount + mapping.startMeas] : null;
      var startParsed = parseQlikDate(startCell);
      if (!startParsed || !isFiniteNum(startParsed.ms)) {
        continue;
      }

      var startMs = startParsed.ms;
      var endMs = null;
      var durationLabel = "";

      if (mapping.endMeas !== -1) {
        var endCell = row[dimCount + mapping.endMeas];
        var endParsed = parseQlikDate(endCell);
        if (endParsed && isFiniteNum(endParsed.ms)) {
          endMs = endParsed.ms;
          if (
            inclusiveEnd &&
            !startParsed.hasTime &&
            !endParsed.hasTime &&
            endMs >= startMs
          ) {
            endMs += DAY_MS;
          }
        }
      } else if (mapping.durDaysMeas !== -1) {
        var ddCell = row[dimCount + mapping.durDaysMeas];
        var ddVal = ddCell && isFiniteNum(ddCell.qNum) ? ddCell.qNum : parseFloat((ddCell && ddCell.qText) || "0");
        if (isFiniteNum(ddVal)) {
          endMs = startMs + Math.max(0, ddVal) * DAY_MS;
          durationLabel = (ddCell && ddCell.qText) ? ddCell.qText + daysSuffix : ddVal + daysSuffix;
        }
      } else if (mapping.durHoursMeas !== -1) {
        var dhCell = row[dimCount + mapping.durHoursMeas];
        var dhVal = dhCell && isFiniteNum(dhCell.qNum) ? dhCell.qNum : parseFloat((dhCell && dhCell.qText) || "0");
        if (isFiniteNum(dhVal)) {
          endMs = startMs + Math.max(0, dhVal) * HOUR_MS;
          durationLabel = (dhCell && dhCell.qText) ? dhCell.qText + " h" : dhVal + " h";
        }
      } else if (mapping.autoEndOrDurMeas !== -1) {
        var autoCell = row[dimCount + mapping.autoEndOrDurMeas];
        if (autoCell) {
          var isSerialDate = isFiniteNum(autoCell.qNum) && autoCell.qNum >= 10000;
          var asDate = isSerialDate ? parseQlikDate(autoCell) : null;
          if (!asDate && !isFiniteNum(autoCell.qNum)) {
            asDate = parseQlikDate(autoCell);
          }
          if (asDate && isFiniteNum(asDate.ms) && asDate.ms >= startMs - DAY_MS) {
            endMs = asDate.ms;
            if (
              inclusiveEnd &&
              !startParsed.hasTime &&
              !asDate.hasTime &&
              endMs >= startMs
            ) {
              endMs += DAY_MS;
            }
          } else {
            var durNum = isFiniteNum(autoCell.qNum)
              ? autoCell.qNum
              : parseFloat(((autoCell.qText || "").replace(",", ".")));
            if (isFiniteNum(durNum)) {
              var unitMs = defaultDurUnit === "hours" ? HOUR_MS : DAY_MS;
              endMs = startMs + Math.max(0, durNum) * unitMs;
              durationLabel =
                durNum + (defaultDurUnit === "hours" ? " h" : daysSuffix);
            }
          }
        }
      }

      // Se manca la fine (es. 1 sola misura Inizio), assegna durata predefinita di 1 giorno (o 1 ora se c'e orario)
      if (endMs === null || !isFiniteNum(endMs) || endMs < startMs) {
        endMs = startMs + (startParsed.hasTime ? HOUR_MS : DAY_MS);
      }
      // Garantisce larghezza minima visibile di almeno 15 minuti
      if (endMs - startMs < 900000) {
        endMs = startMs + 900000;
      }

      var taskCell = mapping.taskDim !== -1 ? row[mapping.taskDim] : null;
      var groupCell = mapping.groupDim !== -1 ? row[mapping.groupDim] : null;
      var phaseCell = mapping.phaseDim !== -1 ? row[mapping.phaseDim] : null;

      var taskName = (taskCell && taskCell.qText) || (isIt ? "(Senza descrizione)" : "(Untitled)");
      var groupName = groupCell ? groupCell.qText || "-" : null;
      var phaseName = phaseCell ? phaseCell.qText || "-" : null;

      // Avanzamento
      var progCell =
        mapping.progressMeas !== -1
          ? row[dimCount + mapping.progressMeas]
          : mapping.progressDim !== -1
          ? row[mapping.progressDim]
          : null;
      var progress = parseProgress(progCell, progressScale);

      // Colore esplicito o automatico per ramo gerarchico
      var colorCell =
        mapping.colorMeas !== -1
          ? row[dimCount + mapping.colorMeas]
          : mapping.colorDim !== -1
          ? row[mapping.colorDim]
          : null;
      var explicitColor = resolveColor(colorCell, categoryColorMap);
      var branchKey = phaseName || groupName || taskName;
      var finalColor = explicitColor || getBranchColor(branchKey);

      // Campi extra per tooltip
      var extras = [];
      var eIdx;
      for (eIdx = 0; eIdx < mapping.extraDims.length; eIdx++) {
        var dCol = mapping.extraDims[eIdx];
        var dLabel = (dimInfos[dCol] && dimInfos[dCol].qFallbackTitle) || (isIt ? "Campo" : "Field");
        var dVal = row[dCol] && row[dCol].qText;
        if (dVal && dVal !== "-") {
          extras.push({ label: dLabel, value: dVal });
        }
      }
      for (eIdx = 0; eIdx < mapping.extraMeas.length; eIdx++) {
        var mCol = mapping.extraMeas[eIdx];
        var mLabel = (measInfos[mCol] && measInfos[mCol].qFallbackTitle) || (isIt ? "Valore" : "Value");
        var mVal = row[dimCount + mCol] && row[dimCount + mCol].qText;
        if (mVal && mVal !== "-") {
          extras.push({ label: mLabel, value: mVal });
        }
      }

      if (startMs < globalMinMs) {
        globalMinMs = startMs;
      }
      if (endMs > globalMaxMs) {
        globalMaxMs = endMs;
      }

      parsedTasks.push({
        id: "t_" + r,
        taskName: taskName,
        groupName: groupName,
        phaseName: phaseName,
        startMs: startMs,
        endMs: endMs,
        hasTime: startParsed.hasTime,
        startRawText: (startCell && startCell.qText) || "",
        durationLabel: durationLabel,
        progress: progress,
        color: finalColor,
        extras: extras,
        lane: 0
      });
    }

    if (!parsedTasks.length) {
      return {
        hasData: false,
        nodes: [],
        minMs: 0,
        maxMs: 0,
        taskCount: 0
      };
    }

    // Costruzione albero gerarchico a 3 livelli, 2 livelli o 1 livello
    var hasPhase = mapping.phaseDim !== -1;
    var hasGroup = mapping.groupDim !== -1;
    var nodes = [];

    if (hasPhase && hasGroup) {
      // 3 livelli comprimibili a sinistra:
      // Livello 1 (Gruppo / phaseDim) -> Livello 2 (Task / groupDim) -> Livello 3 (Operatore / taskDim)
      var level1Order = [];
      var level1Map = {};

      parsedTasks.forEach(function (t) {
        var l1Key = "L1::" + t.phaseName;
        if (!level1Map[l1Key]) {
          level1Map[l1Key] = {
            key: l1Key,
            label: t.phaseName,
            tasks: [],
            l2Order: [],
            l2Map: {}
          };
          level1Order.push(level1Map[l1Key]);
        }
        var l1Obj = level1Map[l1Key];
        l1Obj.tasks.push(t);

        var l2Key = l1Key + "||L2::" + t.groupName;
        if (!l1Obj.l2Map[l2Key]) {
          l1Obj.l2Map[l2Key] = {
            key: l2Key,
            label: t.groupName,
            tasks: [],
            l3Order: [],
            l3Map: {}
          };
          l1Obj.l2Order.push(l1Obj.l2Map[l2Key]);
        }
        var l2Obj = l1Obj.l2Map[l2Key];
        l2Obj.tasks.push(t);

        var l3Key = l2Key + "||L3::" + t.taskName;
        if (!l2Obj.l3Map[l3Key]) {
          l2Obj.l3Map[l3Key] = {
            key: l3Key,
            label: t.taskName,
            tasks: []
          };
          l2Obj.l3Order.push(l2Obj.l3Map[l3Key]);
        }
        l2Obj.l3Map[l3Key].tasks.push(t);
      });

      level1Order.forEach(function (l1Obj) {
        var l1Summary = summarizeTasks(l1Obj.tasks, getBranchColor(l1Obj.label));
        var l2Children = l1Obj.l2Order.map(function (l2Obj) {
          var l2Summary = summarizeTasks(l2Obj.tasks, l1Summary.color);
          var l3Children = l2Obj.l3Order.map(function (l3Obj) {
            var laneCount = packGroupLanes(l3Obj.tasks, stackMode);
            return {
              type: "leaf",
              level: 3,
              key: l3Obj.key,
              label: l3Obj.label,
              tasks: l3Obj.tasks,
              laneCount: laneCount
            };
          });
          return {
            type: "branch",
            level: 2,
            key: l2Obj.key,
            label: l2Obj.label,
            summary: l2Summary,
            taskCount: l2Obj.tasks.length,
            children: l3Children
          };
        });
        nodes.push({
          type: "branch",
          level: 1,
          key: l1Obj.key,
          label: l1Obj.label,
          summary: l1Summary,
          taskCount: l1Obj.tasks.length,
          children: l2Children
        });
      });
    } else if (hasGroup || hasPhase) {
      // 2 livelli: (Gruppo o Fase) + Task
      var parentField = hasGroup ? "groupName" : "phaseName";
      var grpOrder = [];
      var grpMap = {};

      parsedTasks.forEach(function (t) {
        var label = t[parentField] || "-";
        var gKey = "G2::" + label;
        if (!grpMap[gKey]) {
          grpMap[gKey] = {
            key: gKey,
            label: label,
            tasks: []
          };
          grpOrder.push(grpMap[gKey]);
        }
        grpMap[gKey].tasks.push(t);
      });

      if (twoLevelLayout === "group_inline") {
        // Stile compatto (come schermata 3): riga unica per gruppo comprimibile con tutte le sue barre impilate dentro
        grpOrder.forEach(function (gObj) {
          var summary = summarizeTasks(gObj.tasks, getBranchColor(gObj.label));
          var laneCount = packGroupLanes(gObj.tasks, stackMode);
          nodes.push({
            type: "inline_group",
            key: gObj.key,
            label: gObj.label,
            summary: summary,
            tasks: gObj.tasks,
            laneCount: laneCount
          });
        });
      } else {
        // Stile riga riepilogo comprimibile + una sotto-riga per ciascuna descrizione task (impilando eventuali occorrenze multiple dello stesso task)
        grpOrder.forEach(function (gObj) {
          var summary = summarizeTasks(gObj.tasks, getBranchColor(gObj.label));
          var subOrder = [];
          var subMap = {};
          gObj.tasks.forEach(function (t) {
            var sKey = gObj.key + "||T::" + t.taskName;
            if (!subMap[sKey]) {
              subMap[sKey] = { key: sKey, label: t.taskName, tasks: [] };
              subOrder.push(subMap[sKey]);
            }
            subMap[sKey].tasks.push(t);
          });
          var children = subOrder.map(function (sObj) {
            var laneCount = packGroupLanes(sObj.tasks, stackMode);
            return {
              type: "group",
              key: sObj.key,
              label: sObj.label,
              tasks: sObj.tasks,
              laneCount: laneCount
            };
          });
          nodes.push({
            type: "phase",
            key: gObj.key,
            label: gObj.label,
            summary: summary,
            children: children
          });
        });
      }
    } else {
      // 1 livello: solo Descrizione Task (se la stessa descrizione compare piu volte con periodi diversi, le barre si affiancano/impilano sulla riga)
      var tOrder = [];
      var tMap = {};
      parsedTasks.forEach(function (t) {
        var tKey = "T1::" + t.taskName;
        if (!tMap[tKey]) {
          tMap[tKey] = { key: tKey, label: t.taskName, tasks: [] };
          tOrder.push(tMap[tKey]);
        }
        tMap[tKey].tasks.push(t);
      });
      tOrder.forEach(function (tObj) {
        var laneCount = packGroupLanes(tObj.tasks, stackMode);
        nodes.push({
          type: "flat_task",
          key: tObj.key,
          label: tObj.label,
          tasks: tObj.tasks,
          laneCount: laneCount
        });
      });
    }

    return {
      hasData: true,
      nodes: nodes,
      minMs: globalMinMs,
      maxMs: globalMaxMs,
      taskCount: parsedTasks.length
    };
  }

  return {
    parseQlikDate: parseQlikDate,
    parseProgress: parseProgress,
    resolveColor: resolveColor,
    buildModel: buildModel
  };
});
