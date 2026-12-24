/** Итоги выше окна, когда масштаб больше 110%: щит ужимается ровно до вида при 110%, мельче обычного не бывает. Ступени по 1 rem. */
const SNUG = Array.from({ length: 14 }, (_, i) => 65 - i).map((h) => { const z = (h / 65.5).toFixed(3); return `@container (max-height:${h}rem){.panel.results{zoom:${z};max-width:calc((100vw - 3rem)/${z});max-height:calc((100vh - 3rem)/${z})}}`; }).join('\n');

export const hudCss = `
.hud,.marks{position:absolute;inset:0}
.hud{z-index:1}
.hud .top{position:absolute;left:0;right:0;top:1.2rem;display:grid;justify-items:center;gap:.6rem}

/* В бою досок нет: мир виден, картинку и число держит тёмная обводка. Часть в покое тает до --rest, своё событие делает её плотной. */
.ui{--rest:var(--panels);--firm:min(1,calc(var(--panels) + .15));--rim:0 0 .1rem var(--night),0 0 .2rem var(--night),0 0 .3rem var(--night),0 .1rem .5rem #130c11cc}
.ui.less{--rest:0;--firm:0}
.part{opacity:var(--rest);transition:opacity .5s ease-in}
.life .part.bar,.part.boss{opacity:var(--firm)}
.less .part.busy{opacity:var(--panels)}
.hud .part.awake{opacity:1;transition:opacity .15s ease-out}

/* Полка */
.dock{position:absolute;left:50%;width:calc(100%/var(--fit,1));transform:translateX(-50%) scale(var(--fit,1));transform-origin:50% 100%;bottom:1rem;display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:0 1.8rem}
.dock .wing{display:flex;gap:.8rem;align-items:flex-end}
.dock .weapons{justify-self:end}.dock .arts{justify-self:start}
.hud .slot.nest{--ring:#e0ac52d0;width:4rem;height:4rem;margin-bottom:.8rem;border-radius:50%;background:radial-gradient(#2a1a12c0,#130c11a0);box-shadow:0 0 0 .13rem var(--ring),0 0 0 .25rem #130c11b0,0 .2rem .8rem #130c1190}
.hud .slot.rare{--ring:var(--rare)}.hud .slot.legendary{--ring:var(--legendary)}
.hud .slot.empty{--ring:#cf973966}
.slot .pic{display:grid;place-items:center;filter:drop-shadow(0 0 .1rem var(--night)) drop-shadow(0 .1rem .1rem var(--night))}
.hud .slot .picture{width:3.1rem;height:3.1rem;filter:brightness(1.15)}
.dock .key{position:absolute;left:50%;bottom:-1rem;transform:translateX(-50%);min-width:0;padding:0;font-size:max(14px,1.2rem);line-height:1.2;color:var(--cream);background:none;border:0;border-radius:0;-webkit-text-stroke:.36rem var(--night);paint-order:stroke fill}
.dock .key.long{font-size:max(14px,1rem)}
.slot .veil,.slot .left,.glass .veil,.glass .left{display:none}
.wait>.veil{display:block;position:absolute;inset:0;background:#130c11a8;transform-origin:top}
.slot.wait>.veil{clip-path:none;border-radius:50%}
.wait>.left{display:grid;place-items:center;position:absolute;inset:0;font-size:max(14px,calc(1.7rem*var(--big)));font-weight:800;color:var(--cream);-webkit-text-stroke:.4rem var(--night);paint-order:stroke fill}
.wait>.pic{opacity:.55}
.slot.empty .pic{opacity:.6}
.slot.closed{filter:saturate(.4)}
.ammo{position:absolute;right:-.5rem;top:-.7rem;font-size:max(14px,calc(1.5rem*var(--big)));font-weight:800;line-height:1.1;color:var(--cream);-webkit-text-stroke:.4rem var(--night);paint-order:stroke fill}
.ammo:empty{display:none}
.ammo.few{color:var(--lamp)}
.ammo.dry{color:#ff9478}
.middle{position:relative}
.life{position:relative;display:flex;align-items:center;gap:1rem}
.life .bar{width:calc(18rem*var(--big));height:1.7rem;margin-bottom:.8rem}
.hud .bar::before{inset:0;border:0;border-image:none;border-radius:1rem;background:#130c1199;box-shadow:0 0 0 .13rem #cf9739b0,0 0 0 .25rem #130c11b0,0 .2rem .8rem #130c1190}
.hud .bar .pipe{inset:.15rem;border-radius:.8rem}
.hud .bar .value{font-size:max(14px,calc(1.5rem*var(--big)));-webkit-text-stroke-width:.4rem}
.bar .ward{position:absolute;left:0;right:0;top:0;height:40%;background-size:16rem 100%;border-bottom:.15rem solid var(--night)}
.bar.low .value{color:var(--wound)}
.bar.low .pipe{animation:hud-beat .9s ease-in-out infinite}

/* Фонарь */
.flash{position:relative;width:4.6rem;height:5.1rem;margin:0 0 .7rem}
.flash .cage{position:absolute;inset:0;filter:drop-shadow(0 .1rem .3rem #130c11b0)}
.flash .glass{position:absolute;left:11%;right:11%;top:22%;height:70%;border-radius:50%;overflow:hidden;background:radial-gradient(#3a2418c0,#160d10a0)}
.flash .glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 60%,#fff3c4,#ffbe58 45%,#e0762a);transform:translateY(100%);transition:transform .2s}
.flash.full::before{content:'';position:absolute;inset:-1.2rem -1.5rem -1.5rem;background:radial-gradient(closest-side,#ffd98acc,#ffb54a55 55%,#ffb54a00)}
.flash.full.awake::before{animation:hud-glow 1.2s ease-in-out infinite}

/* Состояния: над полосой, пока их нет, места не занимают. */
.statuses{position:absolute;left:0;bottom:calc(100% + .5rem);width:calc(18rem*var(--big));display:flex;justify-content:center;gap:.7rem}
.status{position:relative;width:2.8rem;height:2.8rem;padding:.35rem;border-radius:50%;background:#130c1199;box-shadow:0 0 0 .15rem var(--tint),0 0 0 .27rem #130c11b0;overflow:visible}
.status>span{position:relative;display:block;height:100%}
.status .drain{position:absolute;inset:0;border-radius:50%;background:var(--tint);opacity:.38;transform-origin:bottom}
.status .pile{position:absolute;right:-.6rem;bottom:-.7rem;font-size:var(--t-s);font-weight:800;line-height:1.1;-webkit-text-stroke:.4rem var(--night);paint-order:stroke fill}
.status .pile:empty{display:none}
.status.fire{--tint:var(--fire)}.status.cold,.status.frozen{--tint:var(--cold)}.status.poison{--tint:var(--poison)}.status.slow{--tint:var(--slow)}.status.chill-immune{--tint:var(--lamp)}

/* Босс */
.boss{position:relative;display:grid;grid-template-columns:1fr auto 1fr;justify-items:center;align-items:center;width:min(39rem,46vw)}
.boss>*{grid-column:1/-1}
.boss h2{grid-area:1/2;font-size:max(14px,calc(1.8rem*var(--big)));line-height:1;font-weight:800;color:var(--cream);text-shadow:var(--rim)}
.boss .bar{width:100%;height:1.1rem;margin-top:.4rem}
.hud .boss .notch{width:.2rem;margin-left:-.1rem}
.gems{grid-area:1/3;justify-self:start;display:flex;gap:.6rem;margin-left:1rem}
.gems i{width:.95rem;height:.95rem;transform:rotate(45deg);background:var(--brass);box-shadow:0 0 0 .15rem var(--night)}
.gems .past{background:var(--bark);box-shadow:inset 0 0 0 .13rem var(--brass),0 0 0 .15rem var(--night)}
.gems .now{background:var(--brass-light);box-shadow:0 0 0 .15rem var(--night),0 0 .7rem var(--lamp)}
.boss .traits,.boss .line{font-size:var(--t-s);font-weight:700;line-height:1.2;text-shadow:var(--rim)}
.boss .traits{margin-top:.3rem;color:var(--brass-light)}
.boss p:empty{display:none}
.boss.safe .fill-boss{filter:grayscale(1) brightness(1.3)}
.boss.away .bar{opacity:.6}

/* Карта и угольки */
.corner{position:absolute;right:1.4rem;top:1.4rem;display:grid;grid-template-columns:100%;justify-items:center;width:11.6rem}
.compass{position:relative;width:11.6rem;height:11.6rem;border-radius:50%;padding:.25rem;background:conic-gradient(from 20deg,var(--brass-light),var(--brass) 20%,var(--brass-dark) 45%,var(--brass) 70%,var(--brass-light));box-shadow:0 0 0 .13rem var(--night),0 .3rem 1rem #130c1190}
.compass::after{content:'';position:absolute;inset:.25rem;border-radius:50%;box-shadow:inset 0 0 0 .13rem var(--night),inset 0 0 1.6rem #6b4220b0}
.compass canvas{display:block;width:100%;height:100%;border-radius:50%}
.nomap .compass{display:none}
.purse{margin-top:.4rem}
.hud .purse .counter{gap:.4rem;font-size:max(14px,calc(1.6rem*var(--big)));font-weight:800;color:var(--cream)}
.purse b{-webkit-text-stroke:.4rem var(--night);paint-order:stroke fill}
.purse .glyph{width:2rem;height:2rem;filter:drop-shadow(0 0 .1rem var(--night)) drop-shadow(0 .1rem .1rem var(--night))}
.nomap .purse{margin-top:0}
.corner .note{margin-top:.5rem;width:max-content;justify-self:end;font-size:var(--t-s);font-weight:700;color:var(--brass-light);text-shadow:var(--rim);padding:.35rem .9rem;border-radius:1rem;background:#130c11a8}
.corner .note:empty{display:none}

/* Метки */
.edge,.prompt,.dodges{position:absolute;left:0;top:0;will-change:transform}
.edge>span{position:absolute;left:-1.6rem;top:-1.6rem;width:3.2rem;height:3.2rem;padding:.5rem;border-radius:50%;background:#130c1199;box-shadow:0 0 0 .13rem #cf9739c0,0 0 0 .25rem #130c11b0}
.edge.goal,.edge.camp{opacity:min(1,calc(var(--panels) + .15))}
.edge .arrow{position:absolute;left:0;top:0;width:0;height:0;border:0;transform:rotate(var(--turn))}
.edge .arrow::before{content:'';position:absolute;left:1.8rem;top:-.75rem;border:.75rem solid transparent;border-left:1rem solid var(--brass-light);border-right:0;filter:drop-shadow(0 0 .1rem var(--night)) drop-shadow(0 0 .2rem var(--night))}
.edge.foe>span{background:var(--hood);box-shadow:0 0 0 .2rem var(--wound),0 0 0 .35rem var(--night);animation:hud-beat .3s ease-in-out infinite}
.edge.foe .arrow::before{border-left-color:var(--wound)}
.prompt{display:flex;align-items:center;gap:.8rem;font-size:max(14px,calc(1.5rem*var(--big)));font-weight:700;white-space:nowrap}
.prompt>span:last-child{padding:.15rem 1rem .2rem 1.2rem;margin-left:-.8rem;background:#130c11b8;border-radius:0 .8rem .8rem 0}
.prompt .cap{position:relative;z-index:1;margin-left:-1.4rem}
.prompt .key{min-width:2.8rem;height:2.8rem;font-size:var(--t-m)}
.prompt .hold{position:absolute;left:0;right:0;bottom:-.9rem;height:.7rem;background:var(--lamp);border:.2rem solid var(--night);border-radius:.4rem;transform-origin:left;display:none}
.prompt.long .hold{display:block}
.dodges{display:flex;gap:.45rem;width:0;justify-content:center}
.dodges i{flex:none;width:1.2rem;height:1.2rem;border-radius:50%;background:var(--night);border:.2rem solid var(--night);overflow:hidden;box-shadow:0 0 0 .1rem #fdf0d255;transition:opacity .3s}
.dodges b{display:block;height:100%;border-radius:50%;background:var(--faint);transform:scale(0)}
.dodges .full b{background:var(--cream);transform:none!important}
.dodges.quiet{opacity:.7}
.less .dodges.quiet{opacity:0}

/* Находки и строка событий: две строки на мягкой тени. */
.loot{position:absolute;left:6rem;top:24vh;display:grid;gap:.5rem;justify-items:start;width:min(30rem,50vw - 13rem)}
.find.spare{visibility:hidden}
.find{max-width:100%;display:flex;align-items:center;gap:.9rem;padding:.4rem 2.4rem .4rem .5rem;border-radius:2.4rem 0 0 2.4rem;background:radial-gradient(100% 72% at 0 50%,#130c11c0 20%,#130c1188 60%,#130c1100);animation:hud-from-left .18s ease-out}
.find .nest{width:3.8rem;height:3.8rem}
.find .nest .picture{width:2.7rem;height:2.7rem}
.find>div{display:grid;min-width:0}
.find b,.find .rest{line-height:1.2;text-shadow:var(--rim)}
.find b{font-size:max(14px,calc(1.5rem*var(--big)));overflow-wrap:anywhere}
.find .rest{display:flex;flex-wrap:wrap;gap:0 .8rem;font-size:var(--t-s)}
.find small{color:var(--straw)}
.versus.away{color:var(--brass-light)}
.find .versus>span,.find .versus svg{width:1.5rem;height:1.5rem}
.find.rare b{color:var(--rare)}.find.legendary b{color:var(--legendary)}
.leaving{opacity:0;transition:opacity .22s}
.herald{display:grid;justify-items:center;gap:.1rem;max-width:min(80rem,100vw - 32rem);padding:.5rem 4rem .6rem;background:radial-gradient(50% 58% at 50% 50%,#130c11c0 25%,#130c1188 65%,#130c1100);animation:hud-from-top .18s ease-out;text-shadow:var(--rim)}
.herald .title{font-size:var(--t-s);color:var(--brass-light);line-height:1.2}
.herald .rows{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.2rem 1.8rem;font-size:max(14px,calc(1.5rem*var(--big)))}
.herald .more{white-space:nowrap}
/* Дело уровня: одна тонкая строка, мир под ней виден. */
.order{display:flex;flex-wrap:wrap;justify-content:center;gap:0 .9rem;max-width:min(60rem,100vw - 34rem);padding:.3rem 1.6rem .4rem;border-radius:1.2rem;background:#130c1180;font-size:var(--t-s);line-height:1.3;color:var(--cream);text-shadow:var(--rim);opacity:.85;transition:opacity .3s}
.order[hidden]{display:none}
.order.leaving{opacity:0}
.order b{color:var(--brass-light)}
.order b:empty{display:none}
.line{display:flex;align-items:center;gap:.8rem}
.line .picture{width:3.4rem;height:3.4rem;flex:none}
.line>span:last-child{display:grid;line-height:1.2}
.line small{color:var(--straw)}
.herald .line{gap:.6rem}
.herald .line .picture{width:2.2rem;height:2.2rem;filter:drop-shadow(0 0 .1rem var(--night))}
.herald .line>span:last-child{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .8rem}
.herald.many .line small{display:none}
.herald .more{color:var(--straw)}

/* Сообщение в бою: плотное, но без доски. Над открытым экраном остаётся деревянным. */
.ui:has(.hud):not(:has(.screen)) .notices{left:6rem;width:min(33rem,50vw - 13rem)}
.ui:has(.hud):not(:has(.screen)) .notice{padding:.8rem 1.4rem;border:0;border-image:none;border-radius:1rem;font-size:max(14px,calc(1.5rem*var(--big)));line-height:1.25;background:#1c110dd9;box-shadow:0 0 0 .13rem #cf9739b0,0 0 0 .25rem #130c11b0,0 .3rem 1rem #130c1190}
.ui:has(.hud):not(:has(.screen)) .notice .left{bottom:0;border-radius:0 0 1rem 1rem;height:.3rem}

/* Тесно: крупный масштаб в маленьком окне. Верх и левый столбец плотнее, событие одной строкой. */
.tight .top{transform:scale(.85);transform-origin:50% 0;top:.8rem}
.tight .loot{gap:.4rem;transform:scale(.85);transform-origin:0 0;width:calc((50vw - 13rem)/.85)}
.ui:has(.tight):not(:has(.screen)) .notices{transform:scale(.8);transform-origin:0 100%;width:calc((50vw - 13rem)/.8)}
.tight .boss{width:min(39rem,52vw)}
.tight .herald{grid-auto-flow:column;align-items:center;gap:1.2rem}
.tight .herald .line small{display:none}

/* Мало здоровья и гибель */
.pulse{position:absolute;inset:0;opacity:0;background:radial-gradient(75% 75% at 50% 50%,#a8331f00 60%,#a8331fb0)}
.pulse.on{animation:hud-pulse 1.4s ease-in-out infinite}
.fallen{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(60% 60% at 50% 50%,#130c1199,#130c11e6);animation:hud-dim .5s ease-out}
body:has(.fallen:not([hidden])) .aim-cursor{visibility:hidden}
.fallen .scroll{display:grid;justify-items:center;gap:var(--s4);text-align:center;margin-top:-6rem}
.fallen h2{font-size:var(--t-xxl);line-height:1.05;font-weight:800;color:var(--brass-light);text-shadow:0 .3rem 0 var(--night),0 0 3rem #ff9d3a88}
.fallen.last h2{color:var(--straw);text-shadow:0 .3rem 0 var(--night)}
.lamps{display:flex;gap:1.2rem}
.fallen .lamp{width:6.4rem;height:6.4rem}
.fallen .lamp.lost{animation:hud-lost .8s ease-out}
.fallen p{font-size:var(--t-l);max-width:60rem;text-wrap:balance}

/* Пауза и итоги */
.halves{display:grid;grid-template-columns:32rem 30rem;gap:var(--s5);align-items:start}
.halves .stack:only-child{grid-column:1/-1;width:32rem;justify-self:center}
.panel.pause .halves:has(.stack:only-child){grid-template-columns:32rem}
.stack{display:grid;gap:1rem}
.facts{display:grid;gap:.7rem;align-content:start}
.fact{display:grid;grid-template-columns:2.6rem 1fr auto;align-items:center;gap:.9rem}
.fact b{font-size:var(--t-l);line-height:1.1;white-space:nowrap}
.fact.tries{grid-template-columns:1fr auto}
.fact .lamps{gap:.4rem}
.facts .bar{margin-top:.4rem}
.facts .grown{font-weight:700;color:var(--good-ink)}
/* Высота одна на все находки: щит, который рос под курсором, уводил вещь из-под второго щелчка. Длинная карточка листается сама. */
.panel.results{width:112rem}
.panel.results:not(.bare){height:66rem}
.panel.results:not(.bare)>.body{display:flex;flex-direction:column}
.results:not(.bare) .columns{flex:1 0 auto;height:0;min-height:100%}
.results:not(.bare) .side{height:100%;min-height:0}
.results:not(.bare) .detail{max-height:100%}
.panel.results.lost h2,.panel.results.left h2{color:var(--straw)}
.columns{display:grid;grid-template-columns:29rem minmax(0,1fr) 36rem;grid-template-rows:auto 1fr;gap:var(--s3) var(--s4);align-items:start}
.columns .side{grid-column:3;grid-row:1/3}
/* Вещей нет: числа слева, совет и новости справа, без пустой середины. */
.panel.results.bare{width:86rem}
.bare .columns{grid-template-columns:32rem minmax(0,1fr)}
.bare .columns .finds{grid-column:2;grid-row:1}
.bare .columns .side{grid-column:2;grid-row:2}
.bare .finds .list>p.empty{padding:.4rem 0 0;text-align:left}
.bare .columns .facts{grid-row:1/3}
.bare .columns .fresh-news{grid-column:1/-1;grid-row:3}
.finds h3,.fresh-news h3{font-size:var(--t-m);color:var(--brass-light);margin-bottom:.2rem}
.finds .list{max-height:32rem}
.columns:has(.fresh-news) .finds .list{max-height:21rem}
.tile.picked{filter:brightness(1.18)}
.tile.picked::before{content:'';position:absolute;left:1rem;right:1rem;bottom:-.7rem;height:.4rem;border-radius:.2rem;background:var(--lamp)}
.tile.waits{opacity:.45}
.finds .missing{margin-top:.6rem;color:var(--straw)}
.detail .empty{padding:1rem 0;text-wrap:pretty}
.panel.results .foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:center}
.panel.results .foot>:nth-child(2){grid-column:2}
.acts{grid-column:3;display:flex;gap:.8rem;justify-content:flex-end}
.screen{container-type:size}
/* Крупный масштаб в маленьком окне: предупреждение своей строкой, панель плотнее. */
${SNUG}
@container (max-height:60rem){.panel.results .wagon{grid-column:1/-1!important}.panel.results .foot{gap:1rem;padding-top:1rem}.panel.results .head{padding:0 0 .6rem}}
/* Карточка находки самая высокая колонка: в невысоком окне гнездо меньше, иначе щит прокручивается уже при 110%. */
@container (max-height:66rem){.panel.results .nest.big{width:8rem;height:8rem}.panel.results .nest.big .picture{width:6rem;height:6rem}.panel.results .card header{margin-bottom:var(--s2)}.panel.results .joke{display:none}}
.wagon{display:flex;align-items:center;gap:1rem;padding:.6rem 1.2rem!important;border-radius:.8rem;background:#130c1199}
.fresh-news{grid-column:1/3;grid-row:2}
.fresh-news .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(28rem,1fr));gap:.8rem 1.6rem}

.camp .weapons,.camp .life,.camp .arts{visibility:hidden}
.closed .top,.closed .loot,.closed .marks,.closed .dock,.closed .corner{visibility:hidden}
.still *{animation-play-state:paused!important}

[data-play^=deny]{animation:deny-a .28s}[data-play=deny-b]{animation-name:deny-b}
@keyframes deny-a{25%{transform:translateX(-.5rem)}75%{transform:translateX(.5rem)}}@keyframes deny-b{25%{transform:translateX(-.5rem)}75%{transform:translateX(.5rem)}}
@keyframes hud-beat{50%{filter:brightness(1.45)}}
@keyframes hud-glow{50%{opacity:.55}}
@keyframes hud-pulse{0%,100%{opacity:.35}50%{opacity:.9}}
@keyframes hud-dim{from{opacity:0}}
@keyframes hud-lost{from{filter:brightness(4)}}
@keyframes hud-from-left{from{opacity:0;transform:translateX(-2rem)}}
@keyframes hud-from-top{from{opacity:0;transform:translateY(-1.4rem)}}
.calm .find,.calm .herald,.calm .fallen,.calm .fallen .lamp,.calm .edge.foe>span,.calm .bar.low .pipe,.calm .flash.full.awake::before{animation:none}
.calm .pulse.on{animation:none;opacity:.7}
/* Без движения отказ виден вспышкой: гаснет сама, вторая загорается заново. */
.calm [data-play^=deny]{animation:deny-lit-a .5s}.calm [data-play=deny-b]{animation-name:deny-lit-b}
@keyframes deny-lit-a{0%,60%{filter:brightness(1.7)}}@keyframes deny-lit-b{0%,60%{filter:brightness(1.7)}}
`;
