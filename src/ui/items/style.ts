/** Экраны вещей. Панель занимает почти всё окно и не прыгает между вкладками, внутри прокручиваются только сетки и лист. */
export const itemsCss = `
.screen{container-type:size}
.panel.items{width:min(140rem,calc(100vw - 3rem));height:min(80rem,calc(100vh - 3rem));max-width:none;max-height:none}
.items>.head{padding:0 1rem var(--s2)}
.items>.head p{margin-top:.1rem}
.items>.body{display:flex;flex-direction:column;gap:var(--s2);overflow:hidden;padding:0 .4rem}
.items>.more{display:none}
.ui .items>.away{position:absolute;right:2.2rem;top:1.8rem}
.items>.foot{display:flex;flex-wrap:nowrap;justify-content:space-between;align-items:center;gap:var(--s3);padding:var(--s3) .4rem 0;min-height:7.4rem}
.items h3{font-size:var(--t-m);line-height:1.2;color:var(--brass-light)}
.items .paper h3{color:inherit;font-size:var(--t-l)}
.items .deeds{display:flex;align-items:stretch;justify-content:flex-end;gap:var(--s2)}
.items .about{text-wrap:pretty}
.items .deed .label{max-width:27rem;line-height:1.15}
/* Щелчок по погасшей кнопке Chromium молча отдаёт странице, и выбор пропадает: пусть его поймает доска под ней. */
.items .deed:disabled{pointer-events:none}
.items .deed.main{min-width:18rem}
.items .deed:disabled .label small{color:var(--straw)}
.items .have{display:grid;gap:.2rem;flex:none;max-width:44rem}
.purses{display:flex;gap:var(--s4)}
.items .size{color:var(--straw)}
.items .size.full,.items h3.full{color:var(--bad);font-weight:700}
.items .hint{color:var(--straw)}
.items .paper .hint{padding:.4rem;text-align:center;text-wrap:balance;color:var(--ink-soft)}
.items .page{flex:1;min-height:0;display:grid}
.items [data-play^=pop]{animation:pop-a .3s}.items [data-play=pop-b]{animation-name:pop-b}
@keyframes pop-a{30%{transform:scale(1.16);filter:brightness(1.6)}}@keyframes pop-b{30%{transform:scale(1.16);filter:brightness(1.6)}}
.calm .items [data-play]{animation:none}

/* Сетки и лист */
.things{display:grid;grid-template-columns:minmax(0,1fr) 38rem;gap:var(--s3);min-height:0}
.stores{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.22fr) 37rem;gap:var(--s3);min-height:0}
.store{display:flex;flex-direction:column;gap:var(--s2);min-height:0;min-width:0}
.items .store>.list{flex:0 1 auto;min-height:0;overflow:auto;padding:.8rem .8rem 1rem;scrollbar-width:thin;scrollbar-color:var(--brass) transparent;background:#130c1155;border-radius:1rem;align-content:start}
.items .store:not(.relics .store)>.list{flex:1}
.items .side{min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--brass) transparent;align-self:start;max-height:100%}
.side .empty{padding:var(--s4) 1rem;text-align:center;text-wrap:balance;color:var(--ink-soft)}
.side .beside{margin-top:var(--s3);padding-top:var(--s2);border-top:.2rem dashed var(--ink-soft);color:var(--ink-soft)}
.remark{display:flex;gap:1rem;align-items:center;margin-top:var(--s3)!important;padding:.6rem .9rem!important;border-radius:.8rem;background:#33200f1c;font-weight:700}
.filters{display:flex;gap:.6rem;flex:none}
.ui .filters .button{flex:1;min-width:0;max-width:22rem;padding:0 .2rem;white-space:nowrap}
.filters .narrow{color:var(--brass-light)}
.items .tile.picked{filter:brightness(1.2)}
.items .tile.picked::before{content:'';position:absolute;left:1rem;right:1rem;bottom:-.7rem;height:.45rem;border-radius:.2rem;background:var(--lamp)}
.items .tile.waits>:not(.power){opacity:.35}
.items .tile .marked{position:absolute;inset:.6rem;padding:.6rem;background:#130c11aa;border-radius:.8rem}
.glance{display:grid}
[data-spot=lens-heat] svg{filter:hue-rotate(165deg) saturate(2.5)}[data-spot=lens-tide] svg{filter:hue-rotate(-40deg) saturate(1.4)}[data-spot=lens-prism] svg{filter:hue-rotate(80deg) saturate(1.6)}[data-spot=lens-rime] svg{filter:saturate(.35) brightness(1.2)}[data-spot=lens-sunrise] svg{filter:hue-rotate(200deg) saturate(2) brightness(1.15)}

/* Герой */
.items.bag>.body{display:grid;grid-template-columns:32rem minmax(0,1fr);gap:var(--s4)}
.work{display:flex;flex-direction:column;gap:var(--s2);min-height:0;min-width:0}
.hero-side{display:flex;flex-direction:column;gap:var(--s2);min-height:0}
.doll{flex:1;min-height:0;display:grid;grid-template-columns:6rem minmax(0,1fr) 6rem;border-radius:1.4rem;background:radial-gradient(60% 50% at 50% 55%,#ffb04a30,#ffb04a00),#130c1166;padding:1.2rem 1rem}
.gear{display:flex;flex-direction:column;justify-content:space-around;z-index:1}
.stand{position:relative;min-width:0;min-height:0;margin:0 -1rem}
.stand .drawn{position:absolute;inset:0}
.nest .from{position:absolute;left:-.4rem;right:-.4rem;bottom:.1rem;font-size:var(--t-s);line-height:1.2;text-align:center;color:var(--straw);text-shadow:0 0 .3rem var(--night),0 0 .2rem var(--night)}
.spot.vacant .picture{opacity:.25;filter:grayscale(1)}
.body-facts{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;padding:0 .6rem}
.body-facts>div{display:grid;justify-items:center}
.body-facts span{color:var(--straw);font-size:var(--t-s)}
.body-facts b{font-size:var(--t-l);line-height:1.1}

/* Чары */
.charm-board{display:flex;flex-direction:column;gap:var(--s2);min-height:0}
.charm-head{display:flex;align-items:center;gap:var(--s3)}
.charm-head p{color:var(--straw)}
.charm-head h3{font-size:var(--t-l)!important}
.charm-head .state{margin-left:auto;max-width:36rem;text-align:right;text-wrap:balance}
.charm-head .state.works{color:var(--good)}
.places{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--s2);overflow:auto;align-content:start}
.places>:only-child{grid-column:2}
.items .place{display:flex;flex-direction:column;gap:var(--s2)}
.items .place h3{text-align:center;font-size:var(--t-m)}
.options,.steps{display:grid;gap:.6rem}
.ui .option,.ui .step{position:relative;display:grid;gap:0 .8rem;width:100%;padding:.7rem 1rem;border-radius:.9rem;border:.2rem solid #6a4a2a66;background:#fff3d255;text-align:left;line-height:1.2}
.option{grid-template-columns:1fr auto;align-content:start}
.option>span:not(.tick),.option>small{grid-column:1/-1}
.ui .option.on{border-color:var(--hood);background:#fff3d2;box-shadow:inset 0 0 0 .1rem var(--hood)}
.option .tick{grid-area:1/2;width:1.8rem;height:1.8rem}
.option.off,.step.off{color:var(--ink-soft)}
.step{grid-template-columns:auto auto 1fr;align-items:center}
.step b{font-size:var(--t-l);line-height:1;white-space:nowrap}
.step small{font-weight:700;text-align:right}
.step .gem{width:1.7rem;height:1.7rem;margin:.3rem;border:.25rem solid var(--ink);transform:rotate(45deg)}
.step.off .gem{border-color:#6a4a2a88}
.step.full .gem{background:var(--flame)}
.ui .step.full{background:#ffbe5855}
.option:focus::after,.step:focus::after,.ware:focus::after{content:'';position:absolute;inset:-.5rem;pointer-events:none;border:.35rem solid var(--ink);outline:.25rem solid var(--lamp);border-radius:1.2rem}
.charm-board>.empty{margin:auto;color:var(--straw)}

/* Кузница */
.work-order{display:grid;gap:.6rem;margin-top:var(--s3);padding-top:var(--s3);border-top:.2rem dashed var(--ink-soft)}
.change{display:flex;align-items:center;gap:1rem;font-size:var(--t-l)}
.change span{margin-right:auto}
.change b{font-size:var(--t-xl);line-height:1}
.change .was{color:var(--ink-soft)}
.change .now{color:var(--good-ink)}
.change .now.less{color:var(--ink)}
.change .to{border:.8rem solid transparent;border-left:1rem solid var(--ink-soft);border-right:0}
.pegs{display:grid;grid-template-columns:repeat(12,1fr);gap:.4rem}
.pegs i{height:1rem;border:.2rem solid var(--ink);border-radius:.3rem}
.pegs .full{background:var(--flame)}
.price{display:flex;align-items:center;gap:.8rem}
.price b{font-size:var(--t-l)}
.price.dear b{color:var(--bad-ink)}
.items .side .about{margin-top:var(--s2)}
.line-item{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.3rem 0}
.line-item+.line-item{border-top:.1rem solid #6a4a2a44}
.line-item b{white-space:nowrap}
.line-item.now{padding-bottom:var(--s2);margin-bottom:var(--s2);border-bottom:.2rem dashed var(--ink-soft)}
.line-item.now span:nth-child(2){flex:1}
.line-item.now small{display:block}
.line-item.now>b{white-space:normal;text-align:right;max-width:14rem;line-height:1.15}
.line-item .no{color:var(--bad-ink)}
.sum{display:flex;justify-content:space-between;align-items:baseline;gap:1rem}
.ledger{margin:.4rem 0}

/* Прилавок, склянки, камни */
.counter-top{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 40rem;gap:var(--s4)}
.shelf{display:grid;gap:1rem;align-content:start;min-height:0}
.counter-top .shelf{overflow:auto;padding:.4rem}
.shelf>.empty{padding:var(--s5);text-align:center;color:var(--straw)}
.stores:has(.tabs) .store>h3{padding-top:1.7rem}
.ui .ware{position:relative;display:flex;align-items:center;gap:var(--s3);width:100%;padding:1rem 1.4rem;border-radius:1.2rem;border:.2rem solid var(--night);background:linear-gradient(#6d432799,#4a2b1b99);min-height:9.4rem}
.ui .ware:focus::after{inset:-.4rem;border:.25rem solid var(--brass-light);outline:0}
.ui .ware.picked{background:linear-gradient(#a8713fcc,#6d4327cc);border-color:var(--brass)}
.ware .what{flex:1;display:grid;justify-items:start}
.ware .what>b{font-size:var(--t-l);line-height:1.15}
.ware .what small{color:var(--straw)}
.ware.picked .what small{color:var(--cream)}
.ware.rare .what>b{color:#a9ccff}
.ware.legendary .what>b{color:var(--brass-light)}
.ware.sold .what{color:var(--straw)}
.cost{display:grid;grid-template-columns:auto auto;align-items:center;gap:0 .7rem;justify-items:end}
.cost b{font-size:var(--t-l)}
.cost small{grid-column:1/-1}
.cost.dear b,.cost.dear small{color:var(--bad)}
.ware .versus.same{color:var(--cream)}
.gem-side{display:flex;flex-direction:column;gap:var(--s2);min-height:0}
.gem-side .side{align-self:stretch;flex:0 1 auto}
.gem-side .shelf{flex:none;gap:.7rem}
.ui .charm-row{min-height:6rem;padding:.6rem 1.4rem}
.charm-row .pips i{border-color:var(--straw)}
.final{display:grid;align-content:center;justify-items:center;gap:var(--s5)}
.what-line{display:flex;align-items:center;gap:var(--s3)}
.what-line b{display:block;font-size:var(--t-l)}
.what-line small{color:var(--straw)}
.three{display:grid;grid-template-columns:repeat(3,27rem);gap:var(--s4)}
.ui .stone{flex-direction:column;justify-content:start;text-align:center;gap:var(--s2);min-height:24rem;padding:2rem 1.6rem}
.stone b{font-size:var(--t-l)}
.stone small{color:var(--straw)}
.ware.picked small{color:var(--cream)}

/* Крупный масштаб в маленьком окне: та же раскладка, буквы всё равно крупнее обычных. */
@container (max-height:60rem){
.items .place h3,.items .charm-head .nest{display:none}
.ui .option,.ui .step{padding:.35rem .9rem}
.options,.steps{gap:.4rem}
.items .place{gap:.6rem}
.gem-side .card .nest.big{zoom:.6}
.ui .gem-side .charm-row{min-height:0;padding:.3rem 1.2rem}
.gem-side .shelf{gap:.4rem}
.ui .bag .filters .button{font-size:var(--t-s);flex:auto}
.items.bag>.body{grid-template-columns:28rem minmax(0,1fr)}
.panel.items{zoom:.74;width:calc((100vw - 2rem)/.74);height:calc((100vh - 2rem)/.74)}}
`;
