/** Стили экранов «надолго». Всё внутри .meta: чужих экранов не касается. */
export const metaCss = `
.panel.meta{width:116rem}
.meta h3{font-size:var(--t-m);line-height:1.2;color:var(--brass-light)}
.meta h3 small{color:var(--straw)}
.meta .paper h3{font-size:var(--t-l);line-height:1.15;color:var(--ink);overflow-wrap:anywhere}
.meta .paper small,.meta .paper .glyph+small{color:var(--ink-soft)}
.meta .facts{display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem}
.meta .fact{display:flex;align-items:center;gap:.8rem}
.meta .fact>span:not(.glyph){flex:1 1 0;min-width:min-content}
.ui .meta .fact>b{flex:0 1 auto;min-width:0;white-space:normal}
.meta .fact b{text-align:right}
.panel.meta>.head{padding-top:0}
.meta [aria-busy=true]{filter:saturate(.5) brightness(.8)}
.meta .warning{display:flex;align-items:center;gap:1rem;padding:.6rem 1.2rem;margin-bottom:var(--s3);border-radius:.8rem;background:#130c1199}
.meta .paper .warning{padding:0;margin:0;background:none}
.meta .nothing{display:grid;justify-items:center;gap:var(--s4);padding:var(--s4) 0;text-align:center}
.meta .nothing p{max-width:44rem;text-wrap:balance}
.panel.meta.bare{width:60rem}
.meta .done{display:inline-flex;align-items:center;gap:.6rem;font-weight:700;color:var(--good);white-space:nowrap}
.meta .paper .done{color:var(--good-ink)}
.meta .verdict{display:flex;gap:.8rem;align-items:center;font-weight:700;line-height:1.2}
.meta .verdict.ok{color:var(--good-ink)}
.meta .verdict.hard{color:var(--bad-ink)}
.meta .three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--s4)}

/* Условия */
.conditions{display:grid;gap:.6rem;align-content:start}
.condition{display:grid;grid-template-columns:2.4rem minmax(0,1fr);gap:.9rem;align-items:start;line-height:1.2}
.condition small{display:block;color:var(--straw)}
.paper .condition small{color:var(--ink-soft)}
.conditions.wide{grid-template-columns:repeat(4,minmax(0,1fr));gap:.9rem 1.6rem;margin-top:var(--s2)}

/* Книга */
.panel.book{height:min(68rem,100vh - 4rem)}
.panel.book>.body{display:grid;grid-template-rows:auto minmax(0,1fr);gap:var(--s3);overflow:hidden}
.panel.book>.head{padding-bottom:var(--s2)}
.panel.book>.foot{padding-top:var(--s3)}
.book .strip{display:flex;align-items:center;gap:.8rem}
.book .strip .tabs{flex:0 1 auto}
.book .score{margin-left:auto;font-weight:700;color:var(--straw);white-space:nowrap}
.book .spread{display:grid;grid-template-columns:minmax(0,1fr) 36rem;gap:var(--s4);min-height:0}
.book .shelf{padding:.4rem .8rem 1.2rem;min-height:0}
.book .sheet{display:grid;gap:var(--s4)}
.book .sheet h3{margin-bottom:.6rem}
.book .grid{display:grid;grid-template-columns:repeat(auto-fill,6rem);gap:1rem}
.book .rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem}
.book .lines{display:grid;gap:.6rem}
.book [data-key]{scroll-margin:3.4rem 0 4.4rem}
.meta .nest.unknown{background-image:var(--m-nest-empty)}
.ui .meta button.tile.unknown{background-image:var(--m-nest-empty)}
.meta .unknown>.picture{opacity:.75;transform:scale(.8)}
.ui .meta .row.entry{grid-template-columns:5rem minmax(0,1fr) auto;padding:.3rem 1.2rem .3rem .5rem;text-align:left}
.meta .entry .nest{width:5rem;height:5rem}
.meta .entry .nest .picture{width:3.4rem;height:3.4rem}
.meta .entry .label,.meta .goal .label{line-height:1.2;font-weight:700}
.meta .entry.closed .label{color:var(--straw);font-weight:500}
.ui .meta .row.goal{grid-template-columns:2.4rem minmax(0,1fr) 2.4rem 15rem;text-align:left}
.meta .goal .label{grid-column:2}
.meta .goal .star{grid-column:3}
.meta .goal>.bar,.meta .goal>.done{grid-column:4;justify-self:stretch}
.meta .goal>.done{justify-content:flex-end}
.meta .bar .value{min-width:0}
.meta .goal:not(.got)>.glyph{opacity:.6}
.ui .meta .picked{background-color:#a8713f66}
.meta .tile.picked{filter:brightness(1.25)}
.meta .tile.picked::before{content:'';position:absolute;left:1rem;right:1rem;bottom:-.6rem;height:.4rem;border-radius:.2rem;background:var(--lamp)}
.book .page{display:grid;grid-template-rows:minmax(0,1fr);min-height:0}
.book .detail{display:flex;flex-direction:column;gap:var(--s3);min-height:0}
.book .detail header{display:flex;gap:var(--s3);align-items:center}
.book .detail .nest.big{width:9.6rem;height:9.6rem}
.book .detail .nest.big .picture{width:7rem;height:7rem}
.book .detail .legend{font-weight:700}
.book .detail .joke{font-style:italic;color:var(--ink-soft)}
.book .detail .bar{height:3rem;flex:none}
.book .say b{display:block;font-size:var(--t-s);color:var(--ink-soft)}
.book .letter{font-size:var(--t-l);line-height:1.4;font-style:italic;padding:var(--s4) 0 var(--s2);text-wrap:pretty}
.book .with-star{display:grid;grid-template-columns:2.4rem 1fr;gap:.9rem;align-items:start}

/* Испытания и сундук */
/* Карточка читается внутри себя, кнопка под ней видна всегда. */
.panel.trials>.body,.panel.chest>.body,.trials .days{display:flex;flex-direction:column;min-height:0}
.panel.trials>.body,.panel.chest>.body{overflow:hidden}
.trials .days{gap:var(--s3)}
.trials .three,.chest .three{min-height:0;grid-template-rows:minmax(0,1fr)}
.trials .warning{margin:0}
.trial,.chest .offer{display:grid;grid-template-rows:minmax(0,1fr) auto;min-height:0;gap:var(--s2)}
.chest .card :is(.about,.charms,.joke){margin-top:var(--s1)}
.chest .offer .paper{display:grid;grid-template-rows:minmax(0,1fr);min-height:0}
.trial .text{display:grid;grid-template-rows:auto auto auto auto 1fr auto;gap:var(--s2);align-content:start}
.trial header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 1rem}
.meta .trial h3{overflow-wrap:normal}
.trial .place{font-weight:700}
.trial .lent{display:flex;align-items:center;gap:1rem}
.trial .lent .nest{width:5rem;height:5rem}
.trial .lent .nest .picture{width:3.4rem;height:3.4rem}
.trial .lent small,.trial .lent b,.trial .prize small,.trial .prize b{display:block;line-height:1.2}
.trial .again{margin:.2rem 0 0;font-size:1.4rem;line-height:1.2}
.trial .names{display:none}
.trial .conditions{border-top:.2rem dashed var(--ink-soft);padding-top:var(--s2)}
.trial .button{color:var(--cream)}
.meta .trial .button small{color:var(--straw)}
.trial.passed{filter:saturate(.75) brightness(.94)}
.panel.trials .foot{flex-wrap:nowrap;align-items:center}
.panel.trials.bare .reward{display:none}
.meta .reward{flex:1;display:flex;align-items:center;gap:var(--s3);padding:.6rem 1.4rem;min-height:5.8rem;border-radius:.8rem;background:#130c1166}
.meta .reward .label{flex:1}
.meta .reward .label b{display:block;color:var(--brass-light)}
.meta .reward>.glyph{width:3.2rem;height:3.2rem}

/* Бездна */
.panel.abyss>.body{display:grid;gap:var(--s3);align-content:start}
.abyss .warning{margin:0}
.abyss .facts{gap:.3rem}
.panel.abyss>.body{gap:.9rem}
.abyss .conditions.wide{margin-top:.4rem;gap:.6rem 1.6rem}
.abyss .halls{display:grid;grid-template-columns:32rem minmax(0,1fr) 34rem;gap:var(--s4);align-items:start}
.abyss h3{margin-bottom:.6rem}
.abyss .starts{display:grid;gap:.6rem;max-height:24.6rem;padding:.2rem}
.abyss .later{display:block;margin-top:.6rem;color:var(--straw)}
.ui .meta .row.start{grid-template-columns:2rem minmax(0,1fr) auto;text-align:left}
.meta .start .label{font-weight:700;line-height:1.2}
.meta .start,.meta .ware{scroll-margin:4rem}
.meta .dot{width:1.8rem;height:1.8rem;border-radius:50%;border:.25rem solid var(--brass);background:var(--night)}
.meta .start[aria-checked=true] .dot{background:radial-gradient(var(--lamp) 45%,var(--night) 50%)}
.meta .need{text-align:right;line-height:1.1}
.meta .need small{display:block;color:var(--straw)}
.meta .need.hard b{color:var(--bad)}
.abyss .verdict{margin-top:var(--s2)}
.abyss .medals{display:grid;grid-template-columns:1fr 1fr;gap:.3rem 1rem}
.abyss .medal{display:flex;align-items:center;gap:.8rem;line-height:1.15;min-width:0}
.abyss .medal .nest{width:4.4rem;height:4.4rem}
.abyss .medal .nest .picture{width:3.2rem;height:3.2rem}
.abyss .medal small{display:block;color:var(--straw)}
.abyss .medal.none .nest{filter:saturate(.3) brightness(.8)}
.abyss .medal.none b{color:var(--faint);font-weight:500}
.abyss .law{display:flex;align-items:center;gap:1rem;padding:.6rem 1.2rem;border-radius:.8rem;background:#130c1199}

/* Привал */
.panel.rest{width:100rem}
.rest .two{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:var(--s4)}
.rest .way{display:flex;flex-direction:column;gap:var(--s3)}
.rest .way.dark{padding:1.4rem;border-radius:1rem;background:radial-gradient(120% 100% at 50% 0,#4a2b1b66,#130c11d0);border:.2rem solid var(--night)}
.rest .way.dark h3{font-size:var(--t-l)}
.rest .ahead{display:grid;gap:.4rem}
.rest .floor{display:grid;grid-template-columns:minmax(9rem,max-content) minmax(8rem,max-content) auto 1fr;white-space:nowrap;align-items:center;gap:1rem;padding:.4rem 1rem;border-radius:.6rem;background:#130c1180}
.rest .floor small{color:var(--straw)}
.rest .marks-of{display:flex;gap:.4rem}
.rest .boss-ahead{display:flex;align-items:center;gap:.6rem;justify-self:end;font-weight:700;color:var(--wound)}

/* Украшения */
.decor .purse-row{display:flex;align-items:center;justify-content:flex-end;gap:var(--s4);margin-bottom:var(--s3)}
.decor .gift{display:flex;align-items:center;gap:1rem;margin-right:auto!important;color:var(--brass-light);font-weight:700}
.decor .wares{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--s2)}
.ui .meta .row.ware{grid-template-columns:7rem minmax(0,1fr);grid-template-rows:1fr auto;gap:.2rem 1.2rem;padding:.8rem 1.2rem .8rem .8rem;text-align:left;align-items:start}
.meta .ware .nest{grid-row:1/3;width:7rem;height:7rem;align-self:center}
.meta .ware .nest .picture{width:5rem;height:5rem}
.meta .ware .label{line-height:1.2}
.meta .ware .deal{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem 1.2rem;line-height:1.2}
.meta .ware .price{display:inline-flex;align-items:center;gap:.4rem;font-weight:700}
.meta .ware .state{display:inline-flex;align-items:center;gap:.5rem;color:var(--straw)}
.meta .ware .deal .glyph{width:2rem;height:2rem}
.meta .ware.owned .state{color:var(--good)}
.meta .ware.buy .state,.meta .ware.free .state{color:var(--brass-light);font-weight:700}
.meta .ware.free .price{text-decoration:line-through;opacity:.6}
.meta .ware.poor .nest,.meta .ware.later .nest{filter:saturate(.4) brightness(.85)}
.meta .ware.poor .state{color:var(--bad)}

.screen{container-type:size}
/* Тесно: крупный масштаб или маленькое окно. Размер надписей не трогаем: колонок меньше, остальное прокручивается. */
@container (max-width:110rem){
.abyss .halls{grid-template-columns:minmax(0,4fr) minmax(0,5fr)}
.abyss .halls>:last-child{grid-column:1/-1}
.abyss .medals{grid-template-columns:repeat(4,minmax(0,1fr))}
.conditions.wide{grid-template-columns:repeat(3,minmax(0,1fr))}
.book .spread{grid-template-columns:minmax(0,1fr) 32rem}
}
@container (max-width:98rem){
.abyss .medals,.conditions.wide,.decor .wares{grid-template-columns:repeat(2,minmax(0,1fr))}
.book .rows{grid-template-columns:minmax(0,1fr)}
.book .tab{padding-inline:1rem!important}
.panel.rest>.foot{gap:var(--s2)}
.panel.rest .button{padding-inline:.2rem}
.rest .boss-ahead{grid-column:1/-1;justify-self:start}
.chest .card header{gap:var(--s2)}
.chest .card header>:last-child{min-width:0}
.chest .nest.big{width:6.4rem;height:6.4rem}
.chest .nest.big .picture{width:4.4rem;height:4.4rem}
}
@container (max-height:62rem){
.panel.meta{max-width:calc(100vw - 2rem);max-height:calc(100vh - 2rem)}
.panel.book{height:calc(100vh - 2rem)}
.panel.meta>.head{padding-bottom:.4rem}
.panel.meta>.foot{padding-top:.8rem;gap:var(--s2) var(--s4)}
/* Испытание: сначала всё, что решает, строками; описания условий последними. */
.trial .text{gap:.4rem;grid-template-rows:none}
.trial .lent .nest{display:none}
.trial .lent small,.trial .lent b,.trial .prize small,.trial .prize b{display:inline}
.trial .lent small::after,.trial .prize small::after{content:' '}
.trial .lent{display:block}
.trial .lent small span,.trial:not(.passed) .prize small{display:none!important}
.trial .conditions{order:1;padding-top:.6rem}
.trial .text::after{order:2}
/* Бездна: условия раньше рекордов. */
.panel.abyss>.body{grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:.8rem var(--s4)}
.panel.abyss>.body>*{grid-column:1/-1}
.abyss .halls{display:contents}
.abyss .halls>:nth-child(2){align-self:start}
.abyss .halls>:last-child{order:1}
.abyss .about-start h3{display:none}
.abyss .starts{max-height:18.4rem}
.panel.abyss>.head>p,.abyss .halls>:first-child h3{display:none}
}
/* Крупный масштаб с крупным текстом: Сила, оружие и условия видны без прокрутки, остальное ниже. */
@container (max-height:56rem){
/* Нижняя граница в rem: с ростом масштаба надпись не становится мельче. */
.panel.trials>.head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:0 var(--s4)}
.panel.trials .head p{margin:0}
.panel.trials .head .extra,.panel.trials:not(.bare) .foot .label b{display:none}
.panel.trials>.foot{padding-top:var(--s2)}
.panel.trials .reward{min-height:0;padding-block:.4rem}
.panel.trials .foot .button,.trial .button{min-height:0}
.trials .days{gap:var(--s2)}
.trials .warning{padding-block:.2rem;font-size:max(var(--t-s),1.6rem)}
.trial{gap:.3rem}
.trial .button .label small{display:inline;margin-left:.8rem}
.trial .text{position:relative;gap:0}
.trial .text>:is(.place,.names,.lent),.trial .verdict{line-height:1.2}
.meta .trial h3{font-size:max(var(--t-m),2rem)}
.trial:not(.passed) .place small{position:absolute;top:0;right:0}
.trial .facts{gap:0}
.trial .fact{line-height:1.15}
.trial .verdict{gap:.4rem;font-size:max(var(--t-s),1.6rem);letter-spacing:-.02em}
.trial .verdict .glyph{width:2rem;height:2rem}
.trial .names,.trial .lent{font-size:max(var(--t-s),1.6rem)}
.trial .names{display:block}
}
`;
