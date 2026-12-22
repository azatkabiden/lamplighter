export const hudCss = `
.hud,.marks{position:absolute;inset:0}
.hud{z-index:1}
.hud .top{position:absolute;left:0;right:0;top:1.4rem;display:grid;justify-items:center;gap:var(--s2)}

/* Полка */
.dock{position:absolute;left:50%;width:calc(100%/var(--fit,1));transform:translateX(-50%) scale(var(--fit,1));transform-origin:50% 100%;bottom:1.4rem;display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:0 1.4rem}
.dock .wing{display:flex;gap:.8rem;align-items:flex-end;padding:0 1.6rem .4rem;border:solid transparent;border-width:0 1.4rem;position:relative}
.dock .weapons{justify-self:end}.dock .arts{justify-self:start}
.dock .wing::before,.dock .life::before{content:'';position:absolute;left:0;right:0;bottom:-.4rem;height:4.4rem;border:solid transparent;border-width:1.2rem 1.6rem;border-image:var(--m-shelf) 36 48 fill/1.2rem 1.6rem;filter:drop-shadow(0 .4rem .6rem #0009)}
.dock .wing::before{left:-1.4rem;right:-1.4rem}
.slot{width:6.4rem;height:6.4rem;margin-bottom:1.6rem}
.slot .pic{display:grid;place-items:center}
.slot .picture{width:4.4rem;height:4.4rem}
.slot .key{position:absolute;left:50%;bottom:-1.5rem;transform:translateX(-50%)}
.slot .key{max-width:7rem}
.slot .key.long{font-size:max(14px,1.4rem);padding:0 .2rem .1rem}
.slot .veil,.slot .left,.glass .veil,.glass .left{display:none}
.wait>.veil{display:block;position:absolute;inset:.7rem;background:#130c11c4;transform-origin:top;border-radius:.5rem}
.wait>.left{display:grid;place-items:center;position:absolute;inset:0;font-size:var(--t-l);text-shadow:0 0 .3rem var(--night),0 0 .3rem var(--night),0 .1rem 0 var(--night)}
.wait>.pic{opacity:.6}
.slot.empty .pic{opacity:.6}
.slot.closed{filter:saturate(.4)}
.ammo{position:absolute;right:-.3rem;top:-.5rem;min-width:2.6rem;padding:0 .6rem;text-align:center;font-size:var(--t-m);line-height:1.35;color:var(--ink);background:linear-gradient(var(--brass-light),var(--brass));border:.2rem solid var(--night);border-radius:.8rem .6rem .8rem .6rem}
.ammo:empty{display:none}
.ammo.dry{color:var(--cream);background:var(--hood)}
.middle{position:relative;display:grid;justify-items:center;gap:.6rem}
.life{position:relative;display:flex;align-items:center;gap:1rem;padding:0 1.6rem .4rem}
.life .bar{width:30rem;height:3.8rem;margin-bottom:.1rem;font-size:var(--t-l)}
.life .slot{margin-top:-.4rem}
.life .bar::before{border-width:.75rem 1.2rem;border-image-width:.75rem 1.2rem}
.life .bar .pipe{inset:.75rem 1.2rem}
.bar .ward{position:absolute;left:0;right:0;top:0;height:36%;background-size:16rem 100%;border-bottom:.2rem solid var(--night)}
.bar.low .value{color:var(--wound)}
.bar.low .pipe{animation:hud-beat .9s ease-in-out infinite}

/* Фонарь */
.flash{position:relative;width:9rem;height:10rem;margin:0 0 1.3rem .4rem}
.flash .cage{position:absolute;inset:0}
.flash .glass{position:absolute;left:1rem;right:1rem;top:2.2rem;height:7rem;border-radius:50%;overflow:hidden;background:radial-gradient(#3a2418,#160d10)}
.flash .glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 60%,#fff3c4,#ffbe58 45%,#e0762a);transform:translateY(100%);transition:transform .2s}
.flash .key{position:absolute;left:50%;bottom:-1.2rem;transform:translateX(-50%)}
.flash.full::before{content:'';position:absolute;inset:-2.2rem -2.6rem -2.6rem;background:radial-gradient(closest-side,#ffd98acc,#ffb54a55 55%,#ffb54a00);animation:hud-glow 1.6s ease-in-out infinite}
.glass.wait .veil{inset:0;border-radius:0}

/* Состояния */
.statuses{display:flex;gap:.6rem;height:4rem}
.status{position:relative;width:4rem;height:4rem;padding:.6rem;border-radius:50%;background:var(--bark);border:.25rem solid var(--night);overflow:visible;box-shadow:inset 0 0 0 .25rem var(--tint)}
.status>span{position:relative;display:block;height:100%}
.status .drain{position:absolute;inset:.25rem;border-radius:50%;background:var(--tint);opacity:.38;transform-origin:bottom}
.status .pile{position:absolute;right:-.7rem;bottom:-.6rem;padding:0 .5rem;font-size:var(--t-s);line-height:1.3;background:var(--night);border-radius:.6rem}
.status .pile:empty{display:none}
.status.fire{--tint:var(--fire)}.status.cold,.status.frozen{--tint:var(--cold)}.status.poison{--tint:var(--poison)}.status.slow{--tint:var(--slow)}.status.chill-immune{--tint:var(--lamp)}

/* Босс */
.boss{position:relative;display:grid;justify-items:center;width:min(60rem,46vw)}
.boss h2{font-size:var(--t-xl);line-height:1;font-weight:800;color:var(--cream);text-shadow:0 .2rem 0 var(--night),0 0 .8rem var(--night),0 0 .3rem var(--night),0 0 1.6rem var(--night)}
.boss .bar{width:100%;height:3rem;margin-top:.5rem}
.boss .bar .pipe{inset:.6rem 1rem}
.boss .bar::before{border-width:.6rem 1rem;border-image-width:.6rem 1rem}
.gems{display:flex;gap:.8rem;margin-top:-.7rem;z-index:1}
.gems i{width:1.6rem;height:1.6rem;transform:rotate(45deg);background:var(--brass);border:.25rem solid var(--night)}
.gems .past{background:var(--bark)}
.gems .now{background:var(--brass-light);box-shadow:0 0 .8rem var(--lamp)}
.boss .traits,.boss .line{font-weight:700;padding:.1rem 1rem;border-radius:.8rem;background:#130c11b8}
.boss .traits{margin-top:.5rem;color:var(--brass-light)}
.boss .line{margin-top:.4rem}
.boss p:empty{display:none}
.boss.safe .fill-boss{filter:grayscale(1) brightness(1.3)}
.boss.away .bar{opacity:.6}

/* Карта и угольки */
.corner{position:absolute;right:1.6rem;top:1.6rem;display:grid;grid-template-columns:100%;justify-items:center;width:18rem}
.compass{position:relative;width:18rem;height:18rem;border-radius:50%;padding:.9rem;background:conic-gradient(from 20deg,var(--brass-light),var(--brass) 20%,var(--brass-dark) 45%,var(--brass) 70%,var(--brass-light));box-shadow:0 0 0 .3rem var(--night),0 .6rem 1.2rem #0009,inset 0 0 0 .3rem var(--brass-dark)}
.compass::after{content:'';position:absolute;inset:.9rem;border-radius:50%;box-shadow:inset 0 0 0 .3rem var(--night),inset 0 0 2.4rem #6b4220b0}
.compass canvas{display:block;width:100%;height:100%;border-radius:50%}
.nomap .compass{display:none}
.purse{position:relative;margin-top:-1.4rem;border:solid transparent;border-width:.8rem 1.6rem;border-image:var(--m-shelf) 24 48 fill/.8rem 1.6rem;padding:0 .2rem;filter:drop-shadow(0 .3rem .5rem #0009)}
.nomap .purse{margin-top:0}
.corner .note{margin-top:.6rem;padding:.3rem 1rem;width:max-content;justify-self:end;font-weight:700;color:var(--brass-light);background:#130c11b8;border-radius:.8rem}
.corner .note:empty{display:none}

/* Метки */
.edge,.prompt,.dodges{position:absolute;left:0;top:0;will-change:transform}
.edge>span{position:absolute;left:-2.4rem;top:-2.4rem;width:4.8rem;height:4.8rem;padding:.7rem;border-radius:50%;background:var(--bark);border:.3rem solid var(--night);box-shadow:inset 0 0 0 .25rem var(--brass)}
.edge .arrow{position:absolute;left:0;top:0;width:0;height:0;border:0;transform:rotate(var(--turn))}
.edge .arrow::before{content:'';position:absolute;left:2.2rem;top:-1.1rem;border:1.1rem solid transparent;border-left:1.4rem solid var(--brass-light);border-right:0;filter:drop-shadow(0 0 .1rem var(--night)) drop-shadow(0 0 .2rem var(--night))}
.edge.foe>span{background:var(--hood);box-shadow:inset 0 0 0 .3rem var(--wound);animation:hud-beat .3s ease-in-out infinite}
.edge.foe .arrow::before{border-left-color:var(--wound)}
.prompt{display:flex;align-items:center;gap:.8rem;font-weight:700;white-space:nowrap}
.prompt>span:last-child{padding:.3rem 1.1rem .3rem .4rem;margin-left:-.8rem;background:#130c11c8;border-radius:0 .8rem .8rem 0;padding-left:1.4rem}
.prompt .cap{position:relative;z-index:1;margin-left:-1.8rem}
.prompt .key{min-width:3.6rem;height:3.6rem;font-size:var(--t-l)}
.prompt .hold{position:absolute;left:0;right:0;bottom:-1rem;height:.8rem;background:var(--lamp);border:.2rem solid var(--night);border-radius:.4rem;transform-origin:left;display:none}
.prompt.long .hold{display:block}
.dodges{display:flex;gap:.5rem;width:0;justify-content:center}
.dodges i{flex:none;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--night);border:.25rem solid var(--night);overflow:hidden;box-shadow:0 0 0 .1rem #fdf0d266;transition:opacity .3s}
.dodges b{display:block;height:100%;border-radius:50%;background:var(--faint);transform:scale(0)}
.dodges .full b{background:var(--cream);transform:none!important}
.dodges.quiet{opacity:.7}

/* Находки и строка событий */
.loot{position:absolute;left:8rem;top:24vh;display:grid;gap:.8rem;justify-items:start;width:min(34rem,50vw - 15rem)}
.find.spare{visibility:hidden}
.find{max-width:100%;display:flex;align-items:center;gap:1rem;padding:0 .6rem 0 0;border:solid transparent;border-width:.7rem 1.4rem .7rem .7rem;border-image:var(--m-shelf) 21 42 21 21 fill/.7rem 1.4rem .7rem .7rem;animation:hud-from-left .18s ease-out;text-shadow:0 .1rem .2rem var(--night)}
.find>div{display:grid;min-width:0}
.find b{line-height:1.15;overflow-wrap:anywhere}
.find small{color:var(--straw)}
.versus.away{color:var(--brass-light)}
.find.rare b{color:var(--rare)}.find.legendary b{color:var(--legendary)}
.leaving{opacity:0;transition:opacity .22s}
.herald{display:grid;justify-items:center;gap:.4rem;max-width:min(110rem,62vw,100vw - 42rem);border:solid transparent;border-width:.9rem 1.8rem;border-image:var(--m-shelf) 27 54 fill/.9rem 1.8rem;animation:hud-from-top .18s ease-out;text-shadow:0 .1rem .2rem var(--night);filter:drop-shadow(0 .4rem .6rem #0009)}
.herald .title{color:var(--brass-light);line-height:1.1}
.herald .rows{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.4rem 2.2rem}
.herald .more{white-space:nowrap}
.line{display:flex;align-items:center;gap:.8rem}
.line .picture{width:3.4rem;height:3.4rem;flex:none}
.line>span:last-child{display:grid;line-height:1.2}
.line small{color:var(--straw)}
.herald .more{color:var(--straw)}

/* Тесно: крупный масштаб в маленьком окне. Верх и левый столбец плотнее, событие одной строкой. */
.tight .top{transform:scale(.8);transform-origin:50% 0;top:.8rem}
.tight .loot{gap:.4rem;transform:scale(.8);transform-origin:0 0;width:calc((50vw - 15rem)/.8)}
.ui:has(.tight):not(:has(.screen)) .notices{transform:scale(.8);transform-origin:0 100%;width:calc((50vw - 15rem)/.8)}
.tight .find{border-width:.5rem 1.2rem .5rem .5rem}
.tight .boss{grid-template-columns:auto auto;justify-content:center;gap:0 .6rem;width:min(60rem,58vw)}
.tight .boss h2,.tight .boss .bar,.tight .boss .gems{grid-column:1/-1}
.tight .boss .traits,.tight .boss .line{margin-top:.5rem}
.tight .herald{grid-auto-flow:column;align-items:center;gap:1.2rem;border-width:.6rem 1.6rem}
.tight .herald .line .picture{width:2.8rem;height:2.8rem}
.tight .herald .line small{display:none}

/* Мало здоровья и гибель */
.pulse{position:absolute;inset:0;opacity:0;background:radial-gradient(75% 75% at 50% 50%,#a8331f00 60%,#a8331fb0)}
.pulse.on{animation:hud-pulse 1.4s ease-in-out infinite}
.fallen{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(60% 60% at 50% 50%,#130c1199,#130c11e6);animation:hud-dim .5s ease-out}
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
.panel.results{width:112rem}
.panel.results.lost h2,.panel.results.left h2{color:var(--straw)}
.columns{display:grid;grid-template-columns:29rem minmax(0,1fr) 36rem;grid-template-rows:auto 1fr;gap:var(--s3) var(--s4);align-items:start}
.columns .side{grid-column:3;grid-row:1/3}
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
@container (max-height:60rem){.panel.results{zoom:.8;max-width:calc((100vw - 3rem)/.8);max-height:calc((100vh - 3rem)/.8)}.panel.results .wagon{grid-column:1/-1!important}.panel.results .foot{gap:1rem;padding-top:1rem}.panel.results .head{padding:0 0 .6rem}}
.wagon{display:flex;align-items:center;gap:1rem;padding:.6rem 1.2rem!important;border-radius:.8rem;background:#130c1199}
.fresh-news{grid-column:1/3;grid-row:2}
.fresh-news .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(28rem,1fr));gap:.8rem 1.6rem}

.camp .weapons,.camp .life,.camp .arts{visibility:hidden}
.closed .top,.closed .loot,.closed .marks,.closed .dock,.closed .corner{visibility:hidden}
.less .quiet .dock,.less .quiet .compass,.less .quiet .dodges{opacity:0}
.less .dock,.less .compass{transition:opacity .3s}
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
.calm .find,.calm .herald,.calm .fallen,.calm .fallen .lamp,.calm .edge.foe>span,.calm .bar.low .pipe,.calm .flash.full::before,.calm [data-play^=deny]{animation:none}
.calm .pulse.on{animation:none;opacity:.7}
.calm [data-play^=deny]{filter:brightness(1.5)}
`;
