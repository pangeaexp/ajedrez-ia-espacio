export const prototypeStyles = `
.chess-app{--ink:#17251f;--muted:#465e51;--paper:#f4f3ec;--green:#315e4c;--line:#d9ded6;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:var(--paper);padding:var(--space);border:1px solid #d8e0d6;border-radius:16px;max-width:1260px;margin:8px auto;box-shadow:none;container:chess / inline-size;--space:16px;--gap:12px;--radius:10px;--control:38px;--font:14px;}
.chess-app *{box-sizing:border-box;}
.chess-app .chess-top{display:flex;justify-content:space-between;align-items:center;gap:6px 10px;margin-bottom:8px;flex-wrap:wrap;}
.chess-app .chess-title{font-family:Georgia,serif;font-size:22px;line-height:1.1;letter-spacing:-.5px;margin:0;}
.chess-app .chess-sub{color:var(--muted);margin:6px 0 0;font-size:14px;margin-top:3px;}
.chess-app .chess-matchup{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;max-width:100%;padding:4px 6px 4px 4px;border:1px solid var(--line);border-radius:999px;background:#fff9;color:var(--ink);font:inherit;font-size:13px;font-weight:700;cursor:pointer;}.chess-app .chess-matchup:hover{border-color:#b9c6b8;background:#fff;}.chess-app .chess-matchup:focus-visible{outline:3px solid #cf8d18;outline-offset:1px;}.chess-app .chess-matchup[aria-expanded=true]{background:#e6ebe2;}.chess-app .matchup-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;background:#e6ebe2;white-space:nowrap;}.chess-app .matchup-chip[data-color=b]{background:#20382f;color:#f4f3ec;}.chess-app .matchup-king{display:block;width:20px;height:20px;margin:-2px 0;flex:none;}.chess-app .matchup-king svg{display:block;width:100%;height:100%;overflow:visible;}.chess-app .matchup-level{display:inline-flex;align-items:flex-end;gap:2px;height:12px;}.chess-app .matchup-level i{display:block;width:3px;border-radius:1px;background:currentColor;opacity:.3;}.chess-app .matchup-level i:nth-child(1){height:5px}.chess-app .matchup-level i:nth-child(2){height:8px}.chess-app .matchup-level i:nth-child(3){height:12px}.chess-app .matchup-level i.on{opacity:1;}.chess-app .matchup-elo{font-size:10px;font-weight:600;opacity:.8;}.chess-app .matchup-vs{color:var(--muted);font-weight:400;}.chess-app .matchup-extra{color:var(--muted);font-size:11px;font-weight:600;}.chess-app .matchup-action{display:grid;place-items:center;width:22px;height:22px;border-radius:999px;background:var(--green);color:#fff;font-size:15px;line-height:1;}.chess-app .side-sections{display:grid;gap:inherit;min-width:0;}.chess-app .side-sections[hidden]{display:none;}.chess-app .setup-panel h4{margin:12px 0 6px;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;}.chess-app .setup-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px;background:#e6ebe2;border:1px solid var(--line);border-radius:11px;}.chess-app .setup-mode{min-height:36px;border:0;border-radius:8px;background:transparent;color:#40574a;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}.chess-app .setup-mode[aria-checked=true]{background:white;color:#244b37;box-shadow:0 1px 4px #20382f20;}.chess-app .setup-mode:focus-visible{outline:3px solid #cf8d18;outline-offset:1px;}.chess-app .setup-player,.chess-app .setup-options{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:8px 12px;margin-bottom:8px;}.chess-app .setup-options{grid-template-columns:repeat(2,minmax(0,1fr));}.chess-app .setup-check{display:flex;align-items:center;gap:8px;margin:10px 0 4px;font-size:13px;}.chess-app .setup-check input{width:18px;height:18px;accent-color:var(--green);}.chess-app .setup-actions{margin-top:12px;}
.chess-app .chess-layout{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:var(--gap);align-items:start;grid-template-rows:auto;}
.chess-app .board-column{display:grid;gap:10px;min-width:0;width:100%;max-width:min(520px,max(286px,calc(100svh - 235px)));justify-self:center;}
.chess-app .chess-board-wrap{background:#20382f;padding:8px;border-radius:12px;box-shadow:none;width:100%;container:board / inline-size;}
.chess-app .chess-board{position:relative;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));aspect-ratio:1;overflow:hidden;border-radius:9px;}
.chess-app .square{min-width:0;min-height:0;overflow:hidden;position:relative;border:0;display:grid;place-items:center;padding:0;font-size:clamp(24px, 11cqw, 58px);line-height:1;cursor:pointer;user-select:none;}
.chess-app .square.light{background:#e9e1cb;}
.chess-app .square.dark{background:#73917c;}
.chess-app .square.selected{box-shadow:inset 0 0 0 4px #f4c95d;}
.chess-app .square.last{background-image:linear-gradient(#f5d66c55,#f5d66c55);}
.chess-app .square.check{background-image:radial-gradient(circle,#d94c4caa 0 45%,transparent 48%);}
.chess-app .piece{display:block;width:90%;height:90%;pointer-events:none;}
.chess-app .piece svg{display:block;width:100%;height:100%;overflow:visible;}


.chess-app .dot{position:absolute;width:22%;height:22%;border-radius:50%;background:#284c3988;}
.chess-app .capture-ring{position:absolute;inset:5%;border:4px solid #284c3988;border-radius:50%;}
.chess-app .coord{position:absolute;font-size:10px;font-weight:800;bottom:3px;left:4px;opacity:.75;}
.chess-app .square.light .coord{color:#66806d;}
.chess-app .square.dark .coord{color:#edf0df;}
.chess-app .side-panel{display:grid;gap:10px;min-width:0;container:tools / inline-size;}
.chess-app .panel{background:#fffdf6;border:1px solid var(--line);border-radius:var(--radius);padding:12px;}
.chess-app .panel h3{margin:0 0 11px;font-size:15px;letter-spacing:normal;text-transform:none;color:var(--ink);}
.chess-app .controls{display:grid;gap:10px;}
.chess-app .control-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.chess-app .control-row select{border:1px solid #cbd5ca;background:#fff;color:#27392f;border-radius:10px;padding:9px 11px;font:inherit;font-size:13px;flex:1;min-width:0;max-width:100%;}
.chess-app .control-row button{border:1px solid #cbd5ca;background:#fff;color:#27392f;border-radius:10px;padding:9px 11px;font:inherit;font-size:13px;}
.chess-app .action-button{border:1px solid #cbd5ca;background:#fff;color:#27392f;border-radius:10px;padding:9px 11px;font:inherit;font-size:13px;cursor:pointer;font-weight:650;}
.chess-app .action-button.primary{background:#315e4c;border-color:#315e4c;color:white;}
.chess-app .action-button:disabled{opacity:.45;cursor:not-allowed;}
.chess-app .turnline{font-weight:700;font-size:15px;}
.chess-app .turnline small{display:block;color:var(--muted);font-weight:500;margin-top:4px;}
.chess-app .moves{max-height:210px;overflow:auto;display:grid;grid-template-columns:34px 1fr 1fr;gap:4px 8px;font-variant-numeric:tabular-nums;font-size:13px;position:relative;}
.chess-app .moves span{padding:4px;}
.chess-app .move-no{color:#89968d;}
.chess-app .fen{font:11px ui-monospace,monospace;color:#65756c;word-break:break-all;margin-top:9px;}
.chess-app .helper{font-size:12px;line-height:1.55;color:var(--muted);margin:9px 0 0;}
.chess-app .promotion{position:fixed;inset:0;background:#17251f88;display:grid;place-items:center;z-index:20;}
.chess-app .promotion-card{background:#f8f7ef;padding:20px;border-radius:18px;box-shadow:0 18px 60px #0005;}
.chess-app .promotion-pieces{display:flex;gap:8px;}
.chess-app .promotion-pieces button{display:grid;place-items:center;padding:4px;font-size:40px;border:1px solid var(--line);background:white;border-radius:12px;width:58px;height:58px;cursor:pointer;}
.chess-app .history-nav{margin-bottom:8px;}
.chess-app .history-nav .action-button{padding:7px 9px;}
.chess-app .move-button{font:inherit;color:inherit;background:transparent;border:0;padding:2px 4px;cursor:pointer;border-radius:4px;}
.chess-app .move-button[aria-current="step"]{background:#d8e9d9;font-weight:700;}
.chess-app .square:focus-visible{outline:3px solid #cf8d18;outline-offset:-3px;}
.chess-app .move-button:focus-visible{outline:3px solid #cf8d18;outline-offset:-3px;}
.chess-app .action-button:focus-visible{outline:3px solid #cf8d18;outline-offset:-3px;}
.chess-app .import-text{width:100%;min-height:130px;border:1px solid #cbd5ca;background:white;color:#27392f;border-radius:10px;padding:10px;font:12px ui-monospace,monospace;resize:vertical;}
.chess-app .import-panel{display:grid;gap:8px;}
.chess-app .calculation-arrow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;filter:drop-shadow(0 1px 1px #0006);}
.chess-app .calculation-panel{margin-top:12px;padding:12px;background:#f4f3ec;color:#17251f;border-radius:10px;font-size:13px;line-height:1.5;}
.chess-app .calculation-toggle{display:flex;gap:8px;align-items:center;font-weight:700;cursor:pointer;}
.chess-app .calculation-panel p{margin:8px 0 0;}
.chess-app .calculation-line{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;}
.chess-app .calculation-line span{padding:3px 7px;border-radius:6px;background:#dcebd9;font-weight:700;}
.chess-app .calculation-panel small{display:block;color:#52675c;margin:6px 0;}
.chess-app .calculation-panel button{margin-top:8px;}
.chess-app .training-message{padding:10px 12px;background:#edf4e9;border:1px solid #d5e4ce;border-radius:10px;font-size:13px;line-height:1.5;color:#304d3b;}
.chess-app .training-select{min-width:190px;flex:1;}
.chess-app .status-panel{padding:10px;background:transparent;}
.chess-app .status-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}
.chess-app .status-row .turnline{min-width:0;}
.chess-app .status-action{flex:none;}
.chess-app .section-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:5px;background:#e6ebe2;border:1px solid var(--line);border-radius:13px;}
.chess-app .section-tab{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:9px 3px;border:0;border-radius:9px;background:transparent;color:#40574a;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;}
.chess-app .section-tab[aria-selected=true]{background:white;color:#244b37;box-shadow:0 1px 4px #20382f20;}
.chess-app .section-tab:focus-visible{outline:3px solid #cf8d18;outline-offset:1px;}.chess-app .section-tab svg{display:block;flex:none;width:16px;height:16px;pointer-events:none;}.chess-app .section-tab-label{min-width:0;overflow:hidden;text-overflow:ellipsis;}@container tools (max-width:380px){.chess-app .section-tab-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.chess-app .section-tab svg{width:18px;height:18px}}
.chess-app .section-panel{min-width:0;overflow-wrap:anywhere;}
.chess-app .section-panel[hidden]{display:none;}
.chess-app .section-panel.active{display:block;}
.chess-app .section-panel.panel{padding:14px;}
.chess-app .section-panel h3{font-size:12px;}
.chess-app .help-details{font-size:12px;color:var(--muted);padding:0 4px 8px;}
.chess-app .help-details summary{cursor:pointer;font-weight:700;color:#52675c;}
.chess-app .help-details p{line-height:1.55;}
.chess-app .move-heading{font-weight:700;color:var(--ink);}
.chess-app .common-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:0}
.chess-app .game-control{display:grid;place-items:center;width:40px;height:40px;padding:8px;border-radius:8px;flex:none}
.chess-app .game-control svg{display:block;width:20px;height:20px;pointer-events:none}
.chess-app .status-panel .status-row{margin-top:8px}
.chess-app .status-panel .turnline{font-size:13px;font-weight:600}
.chess-app .game-review{display:grid;gap:8px;margin-top:10px}
.chess-app .review-summary{border-collapse:collapse;font-size:13px;width:100%}
.chess-app .review-summary th,.chess-app .review-summary td{padding:4px 6px;border-bottom:1px solid var(--line);text-align:left;font-variant-numeric:tabular-nums}
.chess-app .review-moments{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.chess-app .review-moment{display:flex;flex-wrap:wrap;gap:4px 10px;width:100%;text-align:left;border:1px solid var(--line);border-radius:8px;background:#fff9;padding:6px 8px;font:inherit;font-size:13px;cursor:pointer}
.chess-app .review-moment span:first-child{font-weight:700;min-width:6em}
.chess-app .review-moment.inaccuracy span:first-child,.chess-app .review-mark.inaccuracy{color:#8c6124;fill:#8c6124}
.chess-app .review-moment.mistake span:first-child,.chess-app .review-mark.mistake{color:#b0521b;fill:#b0521b}
.chess-app .review-moment.blunder span:first-child,.chess-app .review-mark.blunder{color:#9b2c1f;fill:#9b2c1f}
.chess-app .review-mark{font-size:11px;font-weight:800}
.chess-app .variation-hint{margin:6px 0 0}
.chess-app .user-variations{display:grid;gap:6px;margin-top:8px}
.chess-app .user-variation{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;padding:6px 8px;border:1px dashed var(--line);border-radius:8px;background:#fff9}
.chess-app .user-variation.active{border-style:solid;border-color:var(--green);background:#e6efe9}
.chess-app .variation-line{display:flex;flex-wrap:wrap;gap:2px 4px;min-width:0}
.chess-app .variation-move{border:0;background:transparent;padding:2px 4px;border-radius:5px;font:inherit;font-size:13px;color:var(--ink);cursor:pointer}
.chess-app .variation-move[aria-pressed="true"]{background:var(--green);color:#fff}
.chess-app .variation-actions{display:flex;gap:4px;flex:none}
.chess-app .variation-exit{justify-self:start}
.chess-app .clock-pending{grid-column:1/-1;align-self:center;margin:0}
.chess-app .clock-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}
.chess-app .clock{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:#fff9;font-size:12px;color:var(--muted)}
.chess-app .clock strong{font-size:18px;color:var(--ink);font-variant-numeric:tabular-nums}
.chess-app .clock.active{border-color:var(--green);background:#e6efe9}
.chess-app .clock.low strong{color:#9b2c1f}
@media(pointer:coarse){.chess-app .game-control{width:44px;height:44px}}
.chess-app .field{display:grid;gap:5px;flex:1;min-width:120px;font-size:12px;color:var(--muted);font-weight:600}
.chess-app .field select{width:100%;min-height:var(--control)}
.chess-app select{appearance:none;min-height:38px;padding:8px 26px 8px 10px!important;border:1px solid #cbd5ca;border-radius:8px;background-color:#fff;background-image:linear-gradient(45deg,transparent 50%,#315e4c 50%),linear-gradient(135deg,#315e4c 50%,transparent 50%);background-position:calc(100% - 13px) 50%,calc(100% - 8px) 50%;background-size:5px 5px;background-repeat:no-repeat}
.chess-app fieldset{min-width:0;margin:0;padding:10px;border:1px solid var(--line);border-radius:var(--radius);display:grid;gap:10px}
.chess-app legend{font-size:13px;font-weight:700;padding:0 5px}
.chess-app input,.chess-app select,.chess-app button{font-family:inherit}
.chess-app input:not([type=checkbox]){min-width:0;max-width:100%;padding:8px;border:1px solid var(--line);border-radius:8px}
.chess-app :is(button,select,input,textarea,summary):focus-visible{outline:3px solid #8b5b00;outline-offset:2px}
.chess-app details>summary{cursor:pointer;font-weight:700;font-size:13px;padding:8px 0}
.chess-app details>.controls{margin-top:8px}
.chess-app .context-notice:empty{display:none;}
.chess-app .context-notice{overflow-wrap:anywhere;margin:8px 0 0;font-size:12px;color:var(--muted)}
.chess-app .calculation-panel{overflow-wrap:anywhere}
.chess-app .wdl-panel{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);}
.chess-app .wdl-track{display:flex;height:14px;overflow:hidden;border-radius:6px;margin-top:8px;}
.chess-app .wdl-win{background:#dedac3;}.chess-app .wdl-draw{background:#9c998c;}.chess-app .wdl-loss{background:#315d4b;}
.chess-app .elo-panel{margin:12px 0;}.chess-app .elo-row{margin-top:12px;}.chess-app .elo-row p{margin:5px 0;}.chess-app .elo-row select{max-width:100%;}
.chess-app .variant-panel{margin-top:10px;}
.chess-app .variant-row{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin-top:8px;}
.chess-app .variant-row small{flex-basis:100%;}
.chess-app .variant-preview{margin-top:10px;}
.chess-app .evaluation-chart{padding:12px;color:#17251f;background:var(--paper);margin-top:12px;border-radius:10px;}
.chess-app .evaluation-chart svg{display:block;width:100%;height:120px;font-size:12px;}
.chess-app .evaluation-chart circle{cursor:pointer;}
.chess-app .evaluation-chart circle:focus{outline:2px solid #315d4b;}
.chess-app .position-analysis{margin-top:12px;padding-top:8px;border-top:1px solid #b8c7ba;}
.chess-app .evaluation-value{font-weight:700;font-variant-numeric:tabular-nums;}
.chess-app .evaluation-track{height:12px;margin-top:8px;background:#315d4b;border-radius:6px;overflow:hidden;}
.chess-app .evaluation-track>div{height:100%;background:#dedac3;}
.chess-app .search-metrics{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px;font-variant-numeric:tabular-nums;}
.chess-app .analysis-workbench{min-width:0;background:transparent;color:var(--ink);border:0;border-top:1px solid var(--line);border-radius:0;padding:14px 0 0;}
.chess-app .compact-toolbar{display:flex;align-items:center;gap:5px;min-width:0;}
.chess-app .history-nav{display:flex;gap:3px;margin:0;}
.chess-app .icon-button,.chess-app .variant-rank{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:5px;padding:3px 7px;min-height:27px;cursor:pointer;white-space:nowrap;}
.chess-app .icon-button:disabled{opacity:.4;cursor:default;}
.chess-app .review-marker{margin-left:auto;font-variant-numeric:tabular-nums;font-size:12px;}
.chess-app .compact-toggle{display:flex;align-items:center;gap:3px;font-size:12px;cursor:pointer;}
.chess-app .moves{display:block;max-height:160px;overflow:auto;margin:0 0 12px;font-size:13px;line-height:1.6;}
.chess-app .history-table{width:100%;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums;}
.chess-app .history-table th,.chess-app .history-table td{text-align:left;padding:5px 4px;font-weight:400;}
.chess-app .history-table thead th{color:var(--muted);background:var(--paper);position:sticky;top:0;z-index:1;}
.chess-app .history-table th:first-child{width:42px;}
.chess-app .history-table .move-no{color:var(--muted);}
.chess-app .move-button{padding:2px 5px;max-width:100%;overflow-wrap:anywhere;}
.chess-app .evaluation-chart{display:grid;place-items:center;min-height:120px;margin:8px 0;padding:0;border-radius:6px;background:#eaf0e7;}
.chess-app .evaluation-chart svg{font-variant-numeric:tabular-nums;}
.chess-app .calculation-panel{margin:0;padding:0;font-size:12px;line-height:1.4;border-radius:0;}
.chess-app .calculation-panel button{margin-top:0;}
.chess-app .metrics-line{display:flex;flex-wrap:nowrap;gap:9px;white-space:nowrap;overflow-x:auto;align-items:baseline;border-top:1px solid var(--line);margin-top:4px;padding-top:6px;font-variant-numeric:tabular-nums;}
.chess-app .variant-panel{margin-top:6px;min-width:0;}
.chess-app .variant-row{display:grid;grid-template-columns:48px minmax(0,1fr);gap:5px;margin-top:4px;min-width:0;align-items:center;}
.chess-app .variant-rank{padding:1px 4px;min-height:25px;}
.chess-app .variant-rank[aria-pressed=true]{background:#e4e9df;}
.chess-app .variant-score{font-variant-numeric:tabular-nums;white-space:nowrap;}
.chess-app .variant-line{display:flex;align-items:baseline;gap:3px;overflow-x:auto;white-space:nowrap;min-width:0;padding:3px 0;}
.chess-app .variant-number{color:var(--muted);}
.chess-app .variant-move{font:inherit;font-weight:600;padding:2px 3px;border:0;border-radius:3px;background:transparent;color:inherit;cursor:pointer;flex:none;}
.chess-app .variant-move[aria-current=step]{background:#315e4c;color:#fff;outline:1px solid #315e4c;}
.chess-app .preview-marker{font-size:12px;margin-left:auto;white-space:nowrap;}
.chess-app .wdl-panel{display:flex;align-items:center;gap:6px;padding-top:6px;margin-top:6px;font-size:11px;}
.chess-app .wdl-track{margin:0;height:10px;min-width:18px;flex:1;}
.chess-app .wdl-values{display:flex;gap:6px;white-space:nowrap;font-variant-numeric:tabular-nums;}
.chess-app .elo-panel{display:flex;flex-wrap:wrap;gap:5px 14px;margin:6px 0 0;font-size:12px;}
.chess-app .elo-row{display:inline-flex;gap:5px;margin:0;align-items:baseline;}
.chess-app .analysis-help>summary{font-size:12px;padding:4px 0;}
.chess-app .analysis-help p{font-size:12px;}
.chess-app .compact-empty{color:var(--muted);font-size:12px;}
.chess-app .side-panel{min-width:0;}
@media(pointer:coarse){.chess-app .chess-matchup,.chess-app .icon-button,.chess-app .variant-move,.chess-app .variant-rank,.chess-app .move-button{min-height:44px;}}
@container chess (max-width:699.98px){.chess-app .chess-layout{grid-template-columns:minmax(0,1fr)}.chess-app .board-column{max-width:min(520px,max(250px,calc(100svh - 290px)))}.chess-app .square{font-size:clamp(24px,11cqw,58px)}}

.chess-app .analysis-summary{min-width:0;margin-bottom:6px;}
.chess-app .analysis-summary .metrics-line{display:flex;flex-wrap:wrap;gap:4px 10px;overflow:visible;border:0;margin:0;padding:0;align-items:center;}
.chess-app .summary-score{display:flex;gap:6px;align-items:baseline;white-space:nowrap;font-size:12px;}
.chess-app .summary-score strong{font-size:16px;}
.chess-app .search-metrics{display:flex;gap:7px;font-size:11px;white-space:nowrap;overflow-x:auto;min-width:0;}
.chess-app .wdl-panel{min-width:0;flex-wrap:nowrap;}
.chess-app .wdl-empty{background:var(--line);}
@container tools (max-width:340px){.chess-app .wdl-panel{gap:4px;font-size:10px}.chess-app .wdl-values{gap:4px}}
@container chess (min-width:700px){.chess-app .status-panel .action-button{padding:6px 9px}.chess-app .status-panel .context-notice:empty{display:none}}

.chess-app #section-game{padding:4px 0;background:transparent;border:0;}
.chess-app .analysis-summary{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:0 0 10px;}
.chess-app .analysis-summary .position-analysis{order:1;flex:1 1 160px;min-width:0;display:block;white-space:normal;}
.chess-app .analysis-actions{order:2;flex:0 1 auto;min-width:0;max-width:100%;display:flex;gap:5px;align-items:start;flex-wrap:wrap;justify-content:flex-end;}
.chess-app .analysis-actions .icon-button{width:auto;height:auto;flex:none;min-height:34px;padding:6px 8px;}
.chess-app .summary-score{gap:5px;flex-wrap:wrap;color:var(--muted);white-space:normal;}
.chess-app .summary-score strong{font-size:21px;color:var(--ink);}
.chess-app .analysis-engine{font-size:12px;color:var(--muted);margin-top:3px;overflow-wrap:anywhere;}
.chess-app .current-move{font-size:12px;min-width:0;overflow-wrap:anywhere;}
.chess-app .history-nav .icon-button{border:0;background:transparent;padding:3px 5px;}
.chess-app .compact-toolbar{flex-wrap:wrap;}
.chess-app .variant-panel>.compact-toolbar:empty{display:none;}
.chess-app .variant-rank{border:0;background:transparent;text-align:left;padding:2px 0;}
.chess-app .variant-line{padding:2px 0;}
.chess-app .variant-row{margin-top:7px;}
.chess-app .wdl-panel{display:block;border:0;padding:0;margin-top:12px;}
.chess-app .wdl-track{width:100%;height:6px;margin:0;}
.chess-app .wdl-values{display:flex;justify-content:space-between;gap:5px;margin-top:5px;font-size:11px;white-space:normal;}
.chess-app .analysis-help{margin-top:10px;}
.chess-app .analysis-help .search-metrics{flex-wrap:wrap;white-space:normal;overflow:visible;}
@container tools (max-width:300px){.chess-app .analysis-actions{justify-content:flex-start}.chess-app .wdl-values{font-size:11px}}
.chess-app .history-heading{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;margin-bottom:4px;}
.chess-app .history-heading h3{margin:0;flex:1;font-size:13px;}
.chess-app .history-export{display:grid;place-items:center;width:28px;height:28px;padding:5px;}
.chess-app .variant-tb{font-size:10px;white-space:nowrap;color:var(--muted,#506759);padding:0 4px 0 0;}
.chess-app .tb-comparison-note{font-size:11px;margin:4px 0;overflow-wrap:anywhere;}
.chess-app .variant-rank:has(+.variant-line .variant-tb){font-size:10px;}
.chess-app .syzygy-panel{display:flex;flex-wrap:wrap;gap:4px 10px;padding:6px 0;font-size:12px;border-top:1px solid var(--line);}
.chess-app .syzygy-panel details{flex-basis:100%;}
.chess-app .syzygy-panel p{margin:4px 0;overflow-wrap:anywhere;}
.chess-app .history-export svg{width:16px;height:16px;}
.chess-app .history-heading details>summary{padding:4px 0;font-size:12px;}
.chess-app .history-heading details[open]{flex-basis:100%;}
@container chess (min-width:700px){
 .chess-app .side-panel{gap:4px;}
 .chess-app .section-tabs{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:3px;}
 .chess-app .section-tab{padding:4px 2px;}
 .chess-app #section-game{position:relative;padding:0;}
 .chess-app .history-heading{position:absolute;z-index:2;right:0;top:0;height:22px;margin:0;gap:4px;}
 .chess-app .history-heading h3{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}
 .chess-app .history-export{width:24px;height:22px;padding:3px;}
 .chess-app .history-heading details>summary{padding:2px 0;}
 .chess-app .history-table thead th:last-child{padding-right:64px;}
 .chess-app #section-game:has(.history-heading details[open]) .history-heading{position:static;height:auto;}
 .chess-app .history-heading details[open]{flex-basis:100%;}
 .chess-app .analysis-summary .position-analysis{display:flex;align-items:center;flex-wrap:wrap;gap:0 8px;}
 .chess-app .moves{max-height:var(--history-height,88px);margin:0;font-size:12px;line-height:1.4;}
 .chess-app .history-table th,.chess-app .history-table td{padding:2px 3px;}
 .chess-app .move-button{padding:1px 3px;}
 .chess-app .analysis-workbench{padding-top:7px;}
 .chess-app .analysis-summary{gap:4px;margin-bottom:2px;}
 .chess-app .summary-score strong{font-size:18px;}
 .chess-app .evaluation-perspective-prefix{display:none;}
 .chess-app .analysis-engine{font-size:11px;margin-top:0;}
 .chess-app .analysis-actions .icon-button{min-height:28px;padding:3px 6px;font-size:12px;}
 .chess-app .history-nav .icon-button{width:24px;height:23px;min-height:23px;padding:1px 3px;}
 .chess-app .evaluation-chart{height:var(--chart-height,120px);min-height:0;margin:3px 0;}
 .chess-app .evaluation-chart svg{height:100%;}
 .chess-app .variant-panel{margin-top:3px;}
 .chess-app .variant-row{margin-top:2px;}
 .chess-app .variant-rank{min-height:21px;padding:0;}
 .chess-app .variant-line{padding:0;}
 .chess-app .variant-move{padding:1px 3px;}
 .chess-app .wdl-panel{margin-top:4px;}
 .chess-app .wdl-values{margin-top:3px;}
 .chess-app .analysis-help{margin-top:4px;}
}
@media(pointer:coarse){.chess-app .history-heading{position:static;height:auto}.chess-app .history-export,.chess-app .history-nav .icon-button,.chess-app .variant-rank,.chess-app .move-button,.chess-app .variant-move{min-height:44px;}.chess-app .history-export{width:44px;height:44px}}
.chess-app .lab-panel{background:transparent;border:0;padding:4px 0!important;}
.chess-app .lab-panel h3{margin:0 0 8px;font-size:14px;}
.chess-app .lab-color-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;}
.chess-app .lab-color-grid .field{min-width:0;}
.chess-app .lab-panel select{width:100%;max-width:100%;font-size:12px;color:var(--ink);}
.chess-app .lab-actions{margin:8px 0 4px;}
.chess-app .lab-panel .action-button{font-size:12px;padding:6px 9px;}
.chess-app .lab-series>summary{font-size:12px;color:var(--muted);padding:6px 0;}
.chess-app .lab-series-settings{margin-top:6px;}
.chess-app .lab-fixed-field{display:grid;align-content:start;gap:5px;font-size:12px;color:var(--muted);}
.chess-app .lab-fixed-field>span:last-child{min-height:38px;display:flex;align-items:center;color:var(--ink);}
.chess-app .lab-panel .helper{margin:5px 0;font-size:12px;}
.chess-app .lab-series-actions{margin:8px 0;}
.chess-app .lab-advanced>summary,.chess-app .lab-results>summary{font-size:12px;padding:5px 0;}
.chess-app .lab-advanced .lab-color-grid{margin-top:5px;}
@container tools (max-width:320px){.chess-app .lab-color-grid{grid-template-columns:minmax(0,1fr);}}
@media(pointer:coarse){.chess-app .lab-panel .action-button{min-height:44px;}}
.chess-app .training-panel{background:transparent;border:0;padding:4px 0!important;}
.chess-app .training-panel h3{font-size:14px;margin:0 0 8px;}
.chess-app .training-actions{gap:6px;}
.chess-app .training-panel .action-button{font-size:12px;min-height:32px;padding:6px 9px;}
.chess-app .training-panel .training-message{margin:6px 0 0;padding:0;background:transparent;border:0;border-radius:0;font-size:12px;line-height:1.45;overflow-wrap:anywhere;}
.chess-app .training-exercises{margin-top:6px;}
.chess-app .training-exercises>summary{padding:6px 0;font-size:12px;color:var(--muted);}
.chess-app .training-exercises .field{margin-top:4px;min-width:0;}
.chess-app .training-panel .training-select{width:100%;min-width:0;font-size:12px;}
.chess-app .training-exercises .helper{margin:5px 0 0;font-size:12px;}
@media(pointer:coarse){.chess-app .training-panel .action-button{min-height:44px;}}
.chess-app .game-panel{--game-select-height:32px;background:transparent;border:0;padding:4px 0!important;}
.chess-app .game-panel h3{font-size:14px;margin:0 0 8px;}
.chess-app .game-panel>.controls{gap:8px;}
.chess-app .game-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;}
.chess-app .game-panel .field{min-width:0;gap:4px;}
.chess-app .game-panel select{background:#fff!important;background-image:none!important;color:var(--ink);border:1px solid #cbd5ca;border-radius:8px;appearance:none;width:100%;height:var(--game-select-height,32px);min-height:32px;padding:5px 26px 5px 10px!important;font-size:12px;}
.chess-app .game-panel .field:has(select){position:relative;}
.chess-app .game-panel .field:has(select)::after{content:"";position:absolute;width:6px;height:6px;right:11px;bottom:calc(var(--game-select-height,32px)/2 - 2px);border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);pointer-events:none;}
.chess-app .game-panel .action-button{font-size:12px;min-height:32px;max-width:100%;padding:6px 9px;overflow-wrap:anywhere;}
.chess-app .game-grid>.field>.action-button{text-align:left;}
.chess-app .game-disclosures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px;align-items:start;}
.chess-app .game-disclosures>details{min-width:0;}
.chess-app .game-disclosures>details[open]{grid-column:1/-1;}
.chess-app .game-disclosures>details>summary{font-size:12px;padding:5px 0;color:var(--muted);}
.chess-app .game-panel .helper{margin:5px 0;font-size:12px;}
.chess-app .game-engine-summary{font-size:12px;}
.chess-app .game-engine-summary>div{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere;}
.chess-app .game-engine-summary>div>span:first-child{color:var(--muted);}
.chess-app .game-conservation .control-row{gap:6px;}
@container tools (max-width:320px){.chess-app .game-grid{grid-template-columns:minmax(0,1fr);}.chess-app .game-disclosures{grid-template-columns:minmax(0,1fr);}}
@media(pointer:coarse){.chess-app .game-panel{--game-select-height:44px;}.chess-app .game-panel .action-button,.chess-app .game-panel select{min-height:44px;}}
.chess-app .comparison-origin{font-size:11px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums;}
    `
