/** Стили экранов вещей. Всё внутри .items: чужих экранов не касается. Прокручиваются только сетки, полки и лист, низ с кнопками стоит. */
export const itemsCss = `
.panel.items{width:min(128rem,100vw - 3rem);height:min(76rem,100vh - 3rem);max-width:none;max-height:none}
.panel.items>.head{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:.2rem var(--s3);padding:0 .4rem .2rem}
.items>.head>h2{grid-area:1/2}
.items>.head>p{grid-area:2/2;margin:0!important;max-width:56rem}
.items .have{grid-area:1/1/3/2;display:flex;align-items:flex-start;gap:var(--s3);text-align:left}
.items .sums{display:grid;gap:.4rem;justify-items:start}
.items .have p{margin:0}
.items .undo{margin:-.6rem 0;overflow:visible}
.items .undo .label{line-height:1.1;text-align:left}
.items .undo .left{position:absolute;left:0;right:0;bottom:-.6rem;height:.4rem;border-radius:.2rem;background:var(--lamp);transform-origin:left;animation:ui-left linear forwards}
.items .relics .store>*{flex:none}
.items .away{grid-area:1/3/3/4;justify-self:end;align-self:start}
.items>.body{display:flex;flex-direction:column;gap:var(--s2);overflow:hidden;padding:.6rem .4rem 0}
.items>.more{display:none}
.items>.foot{flex-wrap:nowrap;justify-content:flex-end;align-items:center;gap:var(--s3);padding:var(--s3) .4rem 0;min-height:7rem}
.items>.foot>p{margin-right:auto;flex:0 1 26rem;min-width:12rem;text-wrap:balance}
.items>.foot>.deeds{flex:0 1 auto}
.items>.foot>.promise{flex:1 1 40rem}
.items>.foot>p:empty{display:none}
.items h3{font-size:var(--t-m);line-height:1.2;color:var(--brass-light)}
.items .paper h3{color:inherit;font-size:var(--t-l)}
.items .deeds{display:flex;align-items:stretch;justify-content:flex-end;gap:var(--s2);min-width:0}
.items .about{text-wrap:pretty}
.items .deed{flex:0 1 auto;min-width:0}
.items .deed .label{line-height:1.15;text-wrap:balance}
.items .deed.main{min-width:18rem}
/* Нельзя, но нажать можно: кнопка скажет почему. Выбор с неё не уходит. */
.ui .items .deed[aria-disabled]{border-image-source:var(--m-button-off);color:var(--faint);text-shadow:none;filter:none}
.items .deed[aria-disabled] .glyph{opacity:.5}
.items .deed[aria-disabled] .label small{color:var(--straw)}
.items .purses{display:flex;gap:var(--s4)}
.items .size{color:var(--straw)}
.panel.items .size.full,.items h3.full{color:var(--bad);font-weight:700}
.items .clue{color:var(--straw)}
.items .clue.keys{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.items .paper .clue{padding:.4rem;text-align:center;text-wrap:balance;color:var(--ink-soft)}
.items .page{flex:1;min-height:0;display:grid}
.items [data-play^=pop]{animation:pop-a .3s}.items [data-play=pop-b]{animation-name:pop-b}
@keyframes pop-a{30%{transform:scale(1.16);filter:brightness(1.6)}}@keyframes pop-b{30%{transform:scale(1.16);filter:brightness(1.6)}}
.calm .items [data-play]{animation:none}

/* Сетки и лист */
.items .things{display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr) 38rem;gap:var(--s2) var(--s3);min-height:0}
.items .things>.list{grid-area:2/1}
.items .things>.side,.items .things>.gem-side{grid-area:1/2/3/3}
.items .things>.store{grid-area:1/1/3/2}
.items .stores{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.22fr) 36rem;gap:var(--s3);min-height:0}
.items .store{display:flex;flex-direction:column;gap:var(--s2);min-height:0;min-width:0}
.items .things>.list,.items .store>.list{min-height:0;padding:.8rem .8rem 1rem;background:#130c1155;border-radius:1rem;align-content:start}
.items .stores .store>.list{flex:1}
.items [data-roll] :is(button,.tile){scroll-margin:3.4rem 0}
.items .side{min-height:0}
.items .card .force small{white-space:nowrap}
.items .side .empty{padding:var(--s4) 1rem;text-align:center;text-wrap:balance;color:var(--ink-soft)}
.items .side .beside{margin-top:var(--s3);padding-top:var(--s2);border-top:.2rem dashed var(--ink-soft);color:var(--ink-soft)}
.items .remark{display:flex;gap:1rem;align-items:center;margin-top:var(--s3)!important;padding:.6rem .9rem!important;border-radius:.8rem;background:#33200f1c;font-weight:700;text-align:left}
.items .remark>svg{flex:none}
.items .filters{display:flex;flex-wrap:wrap;gap:.4rem .6rem;flex:none;min-width:0}
.ui .items .filters .button{flex:1 0 0;min-width:max-content;max-width:22rem;padding:0 .2rem;white-space:nowrap}
.items .filters .label::after{content:attr(data-wide);display:block;height:0;overflow:hidden;visibility:hidden}
.items .filters .narrow{color:var(--brass-light)}
.items .tile.picked{filter:brightness(1.2)}
.items .tile.picked::before{content:'';position:absolute;left:1rem;right:1rem;bottom:-.7rem;height:.45rem;border-radius:.2rem;background:var(--lamp)}
.items .tile.waits>:not(.power){opacity:.35}
.items .tile .marked{position:absolute;inset:.6rem;padding:.6rem;background:#130c11aa;border-radius:.8rem}
.items .glance{display:grid}
.items [data-spot=lens-heat] svg{filter:hue-rotate(165deg) saturate(2.5)}.items [data-spot=lens-tide] svg{filter:hue-rotate(-40deg) saturate(1.4)}.items [data-spot=lens-prism] svg{filter:hue-rotate(80deg) saturate(1.6)}.items [data-spot=lens-rime] svg{filter:saturate(.35) brightness(1.2)}.items [data-spot=lens-sunrise] svg{filter:hue-rotate(200deg) saturate(2) brightness(1.15)}

/* Герой */
.items.in-bag>.body{display:grid;grid-template-columns:32rem minmax(0,1fr);gap:var(--s4)}
.items .work{display:flex;flex-direction:column;gap:var(--s2);min-height:0;min-width:0}
.items .hero-side{display:flex;flex-direction:column;gap:var(--s2);min-height:0}
.items .doll{flex:1;min-height:0;display:grid;grid-template-columns:6rem minmax(0,1fr) 6rem;border-radius:1.4rem;background:radial-gradient(60% 50% at 50% 55%,#ffb04a30,#ffb04a00),#130c1166;padding:1.2rem 1rem}
.items .gear{display:flex;flex-direction:column;justify-content:space-around;z-index:1}
.items .stand{position:relative;min-width:0;min-height:0;margin:0 -1rem}
.items .stand .drawn{position:absolute;inset:0}
.items .nest .from{position:absolute;left:-.4rem;right:-.4rem;bottom:.1rem;font-size:var(--t-s);line-height:1.2;text-align:center;color:var(--straw);text-shadow:0 0 .3rem var(--night),0 0 .2rem var(--night)}
.items .spot.vacant .picture{opacity:.25;filter:grayscale(1)}
.items .body-facts{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;padding:0 .6rem}
.items .body-facts>div{display:grid;justify-items:center}
.items .body-facts span{color:var(--straw);font-size:var(--t-s)}
.items .body-facts b{font-size:var(--t-l);line-height:1.1}

/* Чары */
.items .charm-board{display:flex;flex-direction:column;gap:var(--s2);min-height:0}
.items .charm-head{display:flex;align-items:center;gap:var(--s3)}
.items .charm-head p{color:var(--straw)}
.items .charm-head h3{font-size:var(--t-l)!important}
.items .charm-head .state{margin-left:auto;max-width:36rem;text-align:right;text-wrap:balance}
.items .charm-head .state.works{color:var(--good)}
.items .places{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--s2);align-content:start}
.items .places>:only-child{grid-column:2}
.items .places:has(>:nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
.items .place{display:flex;flex-direction:column;gap:var(--s2)}
.items .place h3{text-align:center;font-size:var(--t-m)}
.items .pair,.items .steps{display:grid;gap:.6rem}
.ui .items .option,.ui .items .step{position:relative;display:grid;gap:0 .8rem;width:100%;padding:.7rem 1rem;border-radius:.9rem;border:.2rem solid #6a4a2a66;background:#fff3d255;text-align:left;line-height:1.2}
.items .option{grid-template-columns:1fr auto;align-content:start}
.items .option>span:not(.tick),.items .option>small{grid-column:1/-1}
.ui .items .option.on{border-color:var(--hood);background:#fff3d2;box-shadow:inset 0 0 0 .1rem var(--hood)}
.items .option .tick{grid-area:1/2;width:1.8rem;height:1.8rem}
.items .option.off,.items .step.off{color:var(--ink-soft)}
.items .step{grid-template-columns:auto auto 1fr;align-items:center}
.items .step b{font-size:var(--t-l);line-height:1;white-space:nowrap}
.items .step small{font-weight:700;text-align:right}
.items .step .gem{width:1.7rem;height:1.7rem;margin:.3rem;border:.25rem solid var(--ink);transform:rotate(45deg)}
.items .step.off .gem{border-color:#6a4a2a88}
.items .step.full .gem{background:var(--flame)}
.ui .items .step.full{background:#ffbe5855}
.items .option:focus::after,.items .step:focus::after,.items .ware:focus::after{content:'';position:absolute;inset:-.5rem;pointer-events:none;border:.35rem solid var(--ink);outline:.25rem solid var(--lamp);border-radius:1.2rem}
.items .charm-board>.empty{margin:auto;color:var(--straw)}

/* Кузница */
.items .work-order{display:grid;gap:.6rem;margin-top:var(--s3);padding-top:var(--s3);border-top:.2rem dashed var(--ink-soft)}
.items .change{display:flex;align-items:center;gap:1rem;font-size:var(--t-l)}
.items .change span{margin-right:auto}
.items .change b{font-size:var(--t-xl);line-height:1}
.items .change .was{color:var(--ink-soft)}
.items .change .now{color:var(--good-ink)}
.items .change .now.less{color:var(--ink)}
.items .change .to{border:.8rem solid transparent;border-left:1rem solid var(--ink-soft);border-right:0}
.items .pegs{display:grid;grid-template-columns:repeat(12,1fr);gap:.4rem}
.items .pegs i{height:1rem;border:.2rem solid var(--ink);border-radius:.3rem}
.items .pegs .full{background:var(--flame)}
.items .price{display:flex;align-items:center;gap:.8rem}
.items .price b{font-size:var(--t-l)}
.items .price.dear b{color:var(--bad-ink)}
.items .side .about{margin-top:var(--s2)}
.items .line-item{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.3rem 0}
.items .line-item+.line-item{border-top:.1rem solid #6a4a2a44}
.items .line-item b{white-space:nowrap}
.items .line-item.now{padding-bottom:var(--s2);margin-bottom:var(--s2);border-bottom:.2rem dashed var(--ink-soft)}
.items .line-item.now span:nth-child(2){flex:1}
.items .line-item.now small{display:block}
.items .line-item.now>b{white-space:normal;text-align:right;max-width:14rem;line-height:1.15}
.items .line-item .no{color:var(--bad-ink)}
.items .sum{display:flex;justify-content:space-between;align-items:baseline;gap:1rem}
.items .ledger{margin:.4rem 0}

/* Прилавок, склянки, камни */
.items .counter-top{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 38rem;gap:var(--s4)}
.items .shelf{display:grid;grid-auto-rows:max-content;gap:1rem;align-content:start;min-height:0}
.items .counter-top .shelf{padding:.4rem}
.items .shelf>.empty{text-wrap:balance;padding:var(--s5);text-align:center;color:var(--straw)}
.items .stores:has(.tabs) .store>h3{padding-top:1.7rem}
.ui .items .ware{position:relative;display:flex;align-items:center;gap:var(--s3);width:100%;padding:1rem 1.4rem;border-radius:1.2rem;border:.2rem solid var(--night);background:linear-gradient(#6d432799,#4a2b1b99);min-height:9.4rem}
.ui .items .ware:focus::after{inset:-.4rem;border:.25rem solid var(--brass-light);outline:0}
.ui .items .ware.picked{background:linear-gradient(#5f3c22,#4a2d1a);border-color:var(--brass)}
.items .ware .what{flex:1;display:grid;justify-items:start}
.items .ware .what>b{font-size:var(--t-l);line-height:1.15}
.items .ware .what small{color:var(--straw)}
.items .ware.picked .what small{color:var(--cream)}
.items .ware.rare .what>b{color:#a9ccff}
.items .ware.legendary .what>b{color:var(--brass-light)}
.items .ware.sold .what{color:var(--straw)}
.items .cost{display:grid;grid-template-columns:auto auto;align-items:center;gap:0 .7rem;justify-items:end}
.items .cost b{font-size:var(--t-l)}
.items .cost small{grid-column:1/-1}
.items .cost.dear b,.items .cost.dear small{color:var(--bad)}
.items .ware .versus.same{color:var(--cream)}
.items .gem-side{display:flex;flex-direction:column;gap:var(--s2);min-height:0;padding:0 .4rem .4rem}
.items .gem-side .side{flex:none}
.items .gem-side .shelf{flex:none;gap:.7rem}
.ui .items .charm-row{min-height:6rem;padding:.6rem 1.4rem}
.items .charm-row .pips i{border-color:var(--straw)}
.items .final{padding:.6rem;display:grid;align-content:center;justify-items:center;gap:var(--s5)}
.items .what-line{display:flex;align-items:center;gap:var(--s3)}
.items .what-line b{display:block;font-size:var(--t-l)}
.items .what-line small{color:var(--straw)}
.items .three{display:grid;grid-template-columns:repeat(3,minmax(0,27rem));gap:var(--s4)}
.ui .items .stone{flex-direction:column;justify-content:start;text-align:center;gap:var(--s2);min-height:24rem;padding:2rem 1.6rem}
.items .stone b{font-size:var(--t-l)}
.items .stone small{color:var(--straw)}
.items .ware.picked small{color:var(--cream)}

/* Тесно: крупный масштаб или маленькое окно. Размер надписей не трогаем: уже столбцы, остальное прокручивается. */
.screen{container-type:size}
@container (max-width:110rem){
.items.in-bag>.body{grid-template-columns:27rem minmax(0,1fr);gap:var(--s3)}
.items .things{grid-template-columns:minmax(0,1fr) 32rem}
.items .stores{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) 30rem}
.items .counter-top{grid-template-columns:minmax(0,1fr) 34rem;gap:var(--s3)}
.items .deed .glyph{display:none}
.items .side .nest.big,.items .gem-side .nest.big{width:8rem;height:8rem}
.items .side .nest.big .picture,.items .gem-side .nest.big .picture{width:6rem;height:6rem}
.items .stores .side .nest.big{width:6.4rem;height:6.4rem}
.items .stores .side .nest.big .picture{width:4.6rem;height:4.6rem}
.items.in-bag .things>.filters{grid-area:1/1/2/3}
.items.in-bag .things>.side{grid-area:2/2}
}
@container (max-width:98rem){
.items .undo small{display:none!important}
.items .have{gap:var(--s2)}
.items .undo{padding-inline:.2rem!important;border-left-width:.8rem!important;border-right-width:.8rem!important;min-width:max-content}
.items .deed.main{min-width:0}
.items .deeds{gap:.4rem}
.items.in-bag>.body{grid-template-columns:14rem minmax(0,1fr)}
.items .doll{grid-template-columns:repeat(2,6rem);padding:.6rem .4rem;gap:.4rem;justify-content:center}
.items .stand{display:none}
.items .body-facts{grid-template-columns:auto auto;gap:0 .6rem}
.items .body-facts>div{display:contents}
.items .body-facts b{line-height:1.2;justify-self:end}
.items .deed{border-left-width:.8rem!important;border-right-width:.8rem!important;padding-inline:.3rem!important}
.items .things{grid-template-columns:minmax(0,1fr) 30rem}
.items .things>.filters{grid-area:1/1/2/3}
.items .things>.side,.items .things>.gem-side{grid-area:2/2}
.items .stores{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) 28rem;gap:var(--s2)}
.items .far-bar .tabs{flex-wrap:nowrap;padding:0}
.items .far-bar .tab{padding-inline:.9rem!important}
.items .counter-top{grid-template-columns:minmax(0,1fr) 30rem}
.items .side .nest.big{width:7rem;height:7rem}
.items .side .nest.big .picture{width:5rem;height:5rem}
.items .card header{gap:var(--s2)}
.items .card header>:last-child{min-width:0}
.items .gem-side .shelf{order:-1}
}
@container (max-height:74rem){
.items .side .card :is(.about,.charms,.joke){margin-top:var(--s1)}
.items .side .card .charm{padding-top:.5rem}
}
@container (max-height:62rem){
.panel.items{width:calc(100vw - 2rem);height:calc(100vh - 2rem)}
.items>.foot{min-height:0;padding-top:var(--s2)}
.items .place{gap:.6rem}
}
@container (max-height:54rem){
.items>.head>p,.items .place h3,.items .charm-head .nest,.items .charm-head div>p,.items .side .card .nest,.items .line-item.now>:first-child,.items.in-forge .side .card :is(.about,.kind,.joke){display:none}
.items .side .card .force,.items .side .card .worth{display:inline-block;margin-right:1.2rem}
.items .have,.items .sums{display:flex;align-items:center;gap:0 var(--s3)}
.items .have{padding-top:.4rem}
.items .have:has(.undo:not([hidden])) .sums{flex-direction:column;align-items:start}
.items>.head{padding-bottom:0!important}
.items .final{gap:var(--s2)}
.items .final .what-line .nest{display:none}
.ui .items .stone{min-height:0;gap:.6rem;padding:1rem}
}
`;
