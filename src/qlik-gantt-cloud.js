define([
  "qlik",
  "./properties",
  "./data-engine",
  "./renderer",
  "text!./style.css"
], function (qlik, properties, dataEngine, renderer, cssContent) {
  "use strict";

  // Inietta il CSS una sola volta nel documento senza dipendere da jQuery o CDN esterni (conforme CSP Qlik Cloud)
  if (typeof document !== "undefined" && !document.getElementById("qgc-cloud-style")) {
    var styleEl = document.createElement("style");
    styleEl.id = "qgc-cloud-style";
    styleEl.type = "text/css";
    styleEl.appendChild(document.createTextNode(cssContent));
    document.head.appendChild(styleEl);
  }

  /**
   * Scarica tutte le pagine necessarie dell'ipercubo oltre la prima pagina da 10.000 celle.
   */
  function fetchAllMatrixRows(backendApi, hyperCube, maxRows) {
    var pages = (hyperCube && hyperCube.qDataPages) || [];
    var matrix = [];
    for (var p = 0; p < pages.length; p++) {
      if (pages[p] && pages[p].qMatrix) {
        matrix = matrix.concat(pages[p].qMatrix);
      }
    }

    var totalAvailable =
      (hyperCube && hyperCube.qSize && hyperCube.qSize.qcy) || matrix.length;
    var targetRows = Math.min(totalAvailable, maxRows);
    var colCount = Math.max(
      1,
      ((hyperCube && hyperCube.qDimensionInfo && hyperCube.qDimensionInfo.length) || 0) +
        ((hyperCube && hyperCube.qMeasureInfo && hyperCube.qMeasureInfo.length) || 0)
    );

    if (
      matrix.length >= targetRows ||
      !backendApi ||
      typeof backendApi.getData !== "function"
    ) {
      return Promise.resolve(matrix.slice(0, targetRows));
    }

    var pageHeight = Math.max(100, Math.floor(9900 / colCount));

    function loadNextChunk(currentMatrix) {
      if (currentMatrix.length >= targetRows) {
        return Promise.resolve(currentMatrix.slice(0, targetRows));
      }
      var remaining = targetRows - currentMatrix.length;
      var reqHeight = Math.min(pageHeight, remaining);
      var requestPage = [
        {
          qTop: currentMatrix.length,
          qLeft: 0,
          qWidth: colCount,
          qHeight: reqHeight
        }
      ];

      return backendApi.getData(requestPage).then(function (newPages) {
        var added = 0;
        if (newPages && newPages.length) {
          for (var i = 0; i < newPages.length; i++) {
            if (newPages[i] && newPages[i].qMatrix && newPages[i].qMatrix.length) {
              currentMatrix = currentMatrix.concat(newPages[i].qMatrix);
              added += newPages[i].qMatrix.length;
            }
          }
        }
        if (added === 0) {
          return currentMatrix;
        }
        return loadNextChunk(currentMatrix);
      });
    }

    return loadNextChunk(matrix);
  }

  return {
    initialProperties: {
      qHyperCubeDef: {
        qDimensions: [],
        qMeasures: [],
        qInitialDataFetch: [
          {
            qTop: 0,
            qLeft: 0,
            qWidth: 11,
            qHeight: 900
          }
        ],
        qSuppressZero: false,
        qSuppressMissing: true
      },
      props: {
        defaultDurationUnit: "days",
        inclusiveEndDate: true,
        progressScale: "auto",
        maxRows: 3000,
        stackMode: "compact",
        twoLevelLayout: "phase_children",
        initialExpand: "expanded",
        showPhaseBar: true,
        treeWidth: 220,
        barShape: "rounded",
        barHeight: 24,
        showProgressText: true,
        showTodayLine: true,
        colorMode: "byBranch",
        defaultBarColor: "#3b7ddd",
        locale: "en"
      }
    },

    definition: properties,

    // Abilita esportazione immagine, PDF e snapshot Storytelling su Qlik Sense Cloud
    support: {
      snapshot: true,
      export: true,
      exportData: true
    },

    paint: function ($element, layout) {
      var self = this;
      var container = $element && $element[0] ? $element[0] : $element;
      if (!container) {
        return qlik && qlik.Promise ? qlik.Promise.resolve() : undefined;
      }

      self._paintSeq = (self._paintSeq || 0) + 1;
      var currentSeq = self._paintSeq;

      var hc = layout && layout.qHyperCube;
      var props = (layout && layout.props) || {};
      var maxRows = Math.max(100, Math.min(10000, Number(props.maxRows) || 3000));
      var instanceId = (layout && layout.qInfo && layout.qInfo.qId) || "default";

      if (
        !hc ||
        !hc.qDimensionInfo ||
        hc.qDimensionInfo.length === 0 ||
        !hc.qMeasureInfo ||
        hc.qMeasureInfo.length === 0
      ) {
        renderer.render(container, { hasData: false }, props, instanceId);
        return qlik && qlik.Promise ? qlik.Promise.resolve() : undefined;
      }

      var donePromise = fetchAllMatrixRows(self.backendApi, hc, maxRows)
        .then(function (fullMatrix) {
          if (currentSeq !== self._paintSeq) {
            return;
          }
          var model = dataEngine.buildModel(
            fullMatrix,
            hc.qDimensionInfo,
            hc.qMeasureInfo,
            props
          );
          renderer.render(container, model, props, instanceId);
        })
        .catch(function (err) {
          if (typeof console !== "undefined" && console.error) {
            console.error("[Hierarchical Gantt] Render error:", err);
          }
        });

      if (qlik && qlik.Promise) {
        return qlik.Promise.resolve(donePromise);
      }
      return donePromise;
    },

    beforeDestroy: function () {
      renderer.hideTooltip();
    },

    destroy: function () {
      renderer.hideTooltip();
    }
  };
});
