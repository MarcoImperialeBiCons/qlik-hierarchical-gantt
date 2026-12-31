define([], function () {
  "use strict";

  return {
    type: "items",
    component: "accordion",
    items: {
      dimensions: {
        uses: "dimensions",
        min: 1,
        max: 5,
        items: {
          ganttRole: {
            type: "string",
            component: "dropdown",
            label: "Gantt role",
            ref: "qDef.ganttRole",
            defaultValue: "auto",
            options: [
              { value: "auto", label: "Auto (1st=Phase/Group, 2nd=Task, 3rd=Resource)" },
              { value: "phase", label: "Level 1 - Phase / Group (collapsible)" },
              { value: "group", label: "Level 2 - Task / Sub-group (collapsible)" },
              { value: "task", label: "Level 3 - Resource / Leaf item" },
              { value: "color", label: "Bar color (hex, RGB, ARGB or category)" },
              { value: "progress", label: "Completion percentage" },
              { value: "extra", label: "Extra detail in tooltip" }
            ]
          }
        }
      },
      measures: {
        uses: "measures",
        min: 1,
        max: 6,
        items: {
          measureRole: {
            type: "string",
            component: "dropdown",
            label: "Measure role",
            ref: "qDef.measureRole",
            defaultValue: "auto",
            options: [
              { value: "auto", label: "Auto (1st=Start, 2nd=End/Duration, 3rd=%, 4th=Color)" },
              { value: "start", label: "Start Date or Timestamp" },
              { value: "end", label: "End Date or Timestamp" },
              { value: "duration_days", label: "Duration in days (supports decimals)" },
              { value: "duration_hours", label: "Duration in hours (supports decimals)" },
              { value: "progress", label: "Completion percentage" },
              { value: "color", label: "Bar color (hex, RGB, ARGB or category)" },
              { value: "extra", label: "Extra value in tooltip" }
            ]
          }
        }
      },
      sorting: {
        uses: "sorting"
      },
      addons: {
        uses: "addons",
        items: {
          dataHandling: {
            uses: "dataHandling"
          }
        }
      },
      ganttConfig: {
        type: "items",
        label: "Gantt Settings",
        items: {
          dataSection: {
            type: "items",
            label: "Dates, Durations & Progress",
            items: {
              defaultDurationUnit: {
                type: "string",
                component: "dropdown",
                label: "Default duration unit (Auto mode)",
                ref: "props.defaultDurationUnit",
                defaultValue: "days",
                options: [
                  { value: "days", label: "Days" },
                  { value: "hours", label: "Hours" }
                ]
              },
              inclusiveEndDate: {
                type: "boolean",
                component: "switch",
                label: "Inclusive end date (when date has no time)",
                ref: "props.inclusiveEndDate",
                defaultValue: true,
                options: [
                  { value: true, label: "Enabled (e.g. Aug 15 - Aug 15 = 1 day)" },
                  { value: false, label: "Exact (midnight)" }
                ]
              },
              progressScale: {
                type: "string",
                component: "dropdown",
                label: "Progress value scale",
                ref: "props.progressScale",
                defaultValue: "auto",
                options: [
                  { value: "auto", label: "Auto-detect (0-1 or 0-100)" },
                  { value: "0to1", label: "0 - 1 (Qlik % format, e.g. 0.72)" },
                  { value: "0to100", label: "0 - 100 (e.g. 72)" }
                ]
              },
              maxRows: {
                type: "integer",
                label: "Max hypercube rows",
                ref: "props.maxRows",
                defaultValue: 3000,
                min: 100,
                max: 10000
              }
            }
          },
          hierarchySection: {
            type: "items",
            label: "Hierarchy & Stacking",
            items: {
              stackMode: {
                type: "string",
                component: "dropdown",
                label: "Bar stacking inside rows",
                ref: "props.stackMode",
                defaultValue: "compact",
                options: [
                  { value: "compact", label: "Compact (place non-overlapping bars side by side)" },
                  { value: "stacked", label: "Stacked (one lane per bar)" }
                ]
              },
              twoLevelLayout: {
                type: "string",
                component: "dropdown",
                label: "2-dimension layout (Group + Task)",
                ref: "props.twoLevelLayout",
                defaultValue: "phase_children",
                options: [
                  { value: "phase_children", label: "Collapsible summary row + child rows" },
                  { value: "group_inline", label: "Single group row with inline stacked bars" }
                ]
              },
              initialExpand: {
                type: "string",
                component: "dropdown",
                label: "Initial collapsible state",
                ref: "props.initialExpand",
                defaultValue: "expanded",
                options: [
                  { value: "expanded", label: "All expanded" },
                  { value: "collapsed", label: "All collapsed" }
                ]
              },
              showPhaseBar: {
                type: "boolean",
                component: "switch",
                label: "Summary bars on parent levels",
                ref: "props.showPhaseBar",
                defaultValue: true,
                options: [
                  { value: true, label: "Visible" },
                  { value: false, label: "Hidden" }
                ]
              },
              treeWidth: {
                type: "integer",
                component: "slider",
                label: "Left tree column width (px)",
                ref: "props.treeWidth",
                defaultValue: 220,
                min: 130,
                max: 450,
                step: 10
              }
            }
          },
          styleSection: {
            type: "items",
            label: "Bars & Calendar Style",
            items: {
              barShape: {
                type: "string",
                component: "dropdown",
                label: "Task bar shape",
                ref: "props.barShape",
                defaultValue: "rounded",
                options: [
                  { value: "rounded", label: "Rounded rectangle" },
                  { value: "pill", label: "Pill" },
                  { value: "square", label: "Square" }
                ]
              },
              barHeight: {
                type: "integer",
                component: "slider",
                label: "Task bar height (px)",
                ref: "props.barHeight",
                defaultValue: 24,
                min: 16,
                max: 40,
                step: 2
              },
              showProgressText: {
                type: "boolean",
                component: "switch",
                label: "Show progress % label on bar",
                ref: "props.showProgressText",
                defaultValue: true,
                options: [
                  { value: true, label: "Show" },
                  { value: false, label: "Hide" }
                ]
              },
              showTodayLine: {
                type: "boolean",
                component: "switch",
                label: "Current date/time vertical line",
                ref: "props.showTodayLine",
                defaultValue: true,
                options: [
                  { value: true, label: "Show" },
                  { value: false, label: "Hide" }
                ]
              },
              colorMode: {
                type: "string",
                component: "dropdown",
                label: "Default coloring (when no Color field is set)",
                ref: "props.colorMode",
                defaultValue: "byBranch",
                options: [
                  { value: "byBranch", label: "Automatic by Phase / Group" },
                  { value: "single", label: "Single uniform color" }
                ]
              },
              defaultBarColor: {
                type: "string",
                label: "Default single bar color (hex)",
                ref: "props.defaultBarColor",
                defaultValue: "#3b7ddd",
                show: function (data) {
                  return data && data.props && data.props.colorMode === "single";
                }
              },
              locale: {
                type: "string",
                component: "dropdown",
                label: "Calendar & UI language",
                ref: "props.locale",
                defaultValue: "en",
                options: [
                  { value: "en", label: "English" },
                  { value: "it", label: "Italian (Italiano)" }
                ]
              }
            }
          }
        }
      },
      settings: {
        uses: "settings"
      },
      aboutSection: {
        type: "items",
        label: "About",
        items: {
          aboutTitle: {
            component: "text",
            label: "Hierarchical Gantt — Version 1.0.0"
          },
          aboutAuthor: {
            component: "text",
            label: "Developed by Marco Imperiale"
          },
          aboutSummary: {
            component: "text",
            label: "Collapsible 3-level Gantt chart with compact/stacked multi-bar lanes, weighted parent summaries, and continuous zoom from years to hours."
          },
          aboutLicense: {
            component: "text",
            label: "License: MIT (Free & Open Source) — Zero external dependencies, compatible with Qlik Cloud and Qlik Sense On-Premise."
          },
          aboutRepoLink: {
            component: "link",
            label: "GitHub Repository & Documentation",
            url: "https://github.com/MarcoImperialeBiCons/qlik-hierarchical-gantt"
          }
        }
      }
    }
  };
});
