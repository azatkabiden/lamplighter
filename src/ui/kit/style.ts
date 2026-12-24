/** Вид деталей. Размеры в rem: 1rem = 10 точек при 1280 × 720, растёт с окном и настройкой масштаба. */
export const kitCss = `
.ui{position:fixed;inset:0;overflow:hidden;pointer-events:none;font:500 var(--t-m)/1.3 var(--font);color:var(--cream);font-variant-numeric:lining-nums;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;cursor:default}
.ui *{box-sizing:border-box}
.ui [hidden]{display:none!important}
.ui h2,.ui h3,.ui p,.ui ul{margin:0;padding:0}
.ui ul{list-style:none}
.ui b,.ui h2,.ui h3{font-weight:700}
.ui small{font-size:var(--t-s);font-weight:500}
.ui button,.ui input{font:inherit;color:inherit;margin:0}
.ui button{border:0;background:none;padding:0;text-align:inherit}
.ui svg{display:block;width:100%;height:100%;overflow:visible}
.ui :focus{outline:none}
.glyph{flex:none;width:2.4rem;height:2.4rem}
.picture{display:block;width:4.8rem;height:4.8rem}
.picture.p96{width:9.6rem;height:9.6rem}
.picture img{width:100%;height:100%;object-fit:contain}

/* Клавиша */
.key{display:inline-flex;align-items:center;justify-content:center;min-width:2.2rem;padding:0 .5rem .1rem;font:700 var(--t-s)/1.35 var(--font);white-space:nowrap;color:var(--ink);background:linear-gradient(var(--paper),var(--paper-dark));border:.15rem solid var(--night);border-bottom-width:.35rem;border-radius:.6rem .5rem .7rem .5rem}

/* Кнопка */
.button{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:var(--s2);min-height:4.6rem;font-weight:700;text-shadow:0 .15rem 0 var(--night)}
.ui .button{border:solid transparent;border-width:1rem 1.2rem 1.2rem;border-image:var(--m-button) 30 36 36 fill/1rem 1.2rem 1.2rem;padding:.1rem 1.2rem .2rem;text-align:center}
.ui .button.main{border-image-source:var(--m-button-main)}
.button .label small{display:block;color:var(--straw)}
.button.main .label small{color:var(--cream)}
.button .key{text-shadow:none;margin-left:var(--s1)}
.ui .button:focus{border-image-source:var(--m-button-lit)}
.ui .button.main:focus{border-image-source:var(--m-button-main-lit)}
.button:focus::after,.tile:focus::after,.row:focus::after,.row:focus-within::after,.tab:focus::after{content:'';position:absolute;inset:-1.4rem;pointer-events:none;border:.25rem solid var(--brass-light);border-radius:1.2rem 1rem 1.3rem .9rem;filter:drop-shadow(0 0 .5rem var(--lamp)) drop-shadow(0 0 0 var(--night))}
.button:hover:not(:disabled),.tile:hover,.ui .row:hover,.tab:hover{filter:brightness(1.18)}
.button:active .label{transform:translateY(.2rem)}
.ui .button:disabled{border-image-source:var(--m-button-off);color:var(--faint);text-shadow:none}
.button:disabled .glyph{opacity:.5}
.ui .button.quiet{min-height:3.8rem}
.button .fill{position:absolute;left:-.6rem;right:-.6rem;bottom:-.5rem;height:.6rem;border-radius:.3rem;background:var(--brass-light);transform:scaleX(0);transform-origin:left}
.button.holding .fill{transform:none;transition:transform var(--hold) linear}

/* Полоса */
.bar{position:relative;display:grid;place-items:center;height:2.6rem}
.bar::before{content:'';position:absolute;inset:0;border:solid transparent;border-width:.55rem 1rem;border-image:var(--m-trough) 17 30 fill/.55rem 1rem}
.bar .pipe{position:absolute;inset:.55rem 1rem;overflow:hidden}
.bar .fill,.bar .wound{position:absolute;inset:0;background-size:16rem 100%;transform:translateX(-100%)}
.bar .wound{background-image:var(--m-fill-wound);transition:transform .45s ease-in .25s}
.bar .fill{box-shadow:.2rem 0 0 var(--night)}
.fill-health{background-image:var(--m-fill-health)}
.fill-boss{background-image:var(--m-fill-boss)}
.fill-lamp{background-image:var(--m-fill-lamp)}
.fill-shield{background-image:var(--m-fill-shield)}
.bar .notch{position:absolute;top:0;bottom:0;width:.4rem;margin-left:-.2rem;background:var(--brass-light);border:solid var(--night);border-width:0 .1rem}
.bar .value{position:relative;color:var(--cream);font-weight:800;line-height:1;white-space:nowrap;-webkit-text-stroke:.45rem var(--night);paint-order:stroke fill}

.counter{display:inline-flex;align-items:center;gap:.6rem;font-size:var(--t-l);line-height:1;white-space:nowrap}
.counter .glyph{width:2.8rem;height:2.8rem}

/* Щит */
.panel{position:relative;display:flex;flex-direction:column;max-height:calc(100vh - 4rem);max-width:calc(100vw - 4rem);border:solid transparent;border-width:2.6rem;border-image:var(--m-frame) 78/2.6rem;filter:drop-shadow(0 1.2rem 2rem #0009)}
.panel::before{content:'';position:absolute;inset:-1.4rem;z-index:-1;background:radial-gradient(120% 90% at 50% -10%,#ffb04a38,#ffb04a00 60%),var(--m-boards) 0 0/32rem auto}
.panel .head{flex:none;padding:.4rem 1rem var(--s3);text-align:center}
.panel h2{font-size:var(--t-xl);line-height:1.1;font-weight:800;color:var(--brass-light);text-shadow:0 .2rem 0 var(--night);text-wrap:balance}
.panel .head p{margin-top:.4rem;color:var(--straw);text-wrap:balance}
.panel .body{flex:1 1 auto;min-height:0;overflow:auto;padding:.4rem 1rem;scrollbar-width:thin;scrollbar-color:var(--brass) transparent}
.panel>.more{flex:none;position:relative;height:0;opacity:0;pointer-events:none;transition:opacity .1s}
.panel>.more.on{opacity:1}
.panel>.more::before{content:'';position:absolute;left:0;right:0;bottom:0;height:5rem;background:linear-gradient(#24150f00,#24150f)}
.panel>.more::after{content:'';position:absolute;left:50%;bottom:.3rem;margin-left:-1rem;border:1rem solid transparent;border-top:1.1rem solid var(--brass-light);border-bottom:0}
.panel .foot{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:var(--s4);padding:var(--s4) 1rem .4rem}
.panel.small{width:52rem}
.panel.small .body{text-align:center;text-wrap:pretty}

/* Лист */
.paper{color:var(--ink);border:solid transparent;border-width:1.4rem;border-image:var(--m-paper) 42 fill/1.4rem}
.paper small,.paper .kind,.paper .joke{color:var(--ink-soft)}

/* Гнездо вещи */
.nest{position:relative;display:grid;place-items:center;flex:none;width:6rem;height:6rem;background:var(--m-nest-common) center/100% 100%}
.nest.rare{background-image:var(--m-nest-rare)}
.nest.legendary{background-image:var(--m-nest-legendary)}
.nest.empty{background-image:var(--m-nest-empty)}
.nest.empty .picture{opacity:.35}
.nest .picture{width:4.2rem;height:4.2rem}
.nest.big{width:11rem;height:11rem}
.nest.big .picture{width:8rem;height:8rem}
.ui button.tile{background:var(--m-nest-common) center/100% 100%;text-align:center}
.ui button.tile.rare{background-image:var(--m-nest-rare)}
.ui button.tile.legendary{background-image:var(--m-nest-legendary)}
.ui button.tile.empty{background-image:var(--m-nest-empty)}
.tile:focus::after{inset:-.5rem}
.tile .power{position:absolute;left:.4rem;top:.2rem;padding:0 .4rem;font-size:var(--t-s);line-height:1.3;background:var(--night);border-radius:.5rem}
.tile .fresh{position:absolute;right:.1rem;top:.1rem;width:1.4rem;height:1.4rem;border-radius:50%;background:var(--flame);border:.2rem solid var(--night)}
.tile .locked,.tile .on{position:absolute;left:.2rem;bottom:.2rem;width:2rem;height:2rem}
.tile .trend{position:absolute;right:.3rem;bottom:.3rem;width:1.9rem;height:1.9rem}

/* Карточка вещи */
.versus{display:inline-flex;align-items:center;gap:.5rem;font-weight:700;white-space:nowrap}
.versus svg{width:1.8rem;height:1.8rem;flex:none}
.versus>span{width:1.8rem;height:1.8rem}
.versus.up{color:var(--good)}
.versus.down{color:var(--bad)}
.paper .versus.up{color:var(--good-ink)}
.paper .versus.down{color:var(--bad-ink)}
.card header{display:flex;gap:var(--s4);align-items:center;margin-bottom:var(--s2)}
.card h3{font-size:var(--t-l);line-height:1.15;overflow-wrap:anywhere}
.card .force b{font-size:var(--t-xl);line-height:1}
.card .worth{line-height:1.1}
.card .worth .up{color:var(--good-ink)}
.card .worth .down{color:var(--bad-ink)}
.card .about{margin-top:var(--s2)}
.card .about.legend{font-weight:700}
.card .joke{margin-top:var(--s2);font-style:italic}
.card .charms{margin-top:var(--s3);border-top:.2rem dashed var(--ink-soft)}
.charm{display:grid;grid-template-columns:1fr auto;gap:0 1rem;padding-top:var(--s2)}
.charm>span:last-child{grid-column:1/-1;color:var(--ink-soft)}
.pips{display:inline-flex;gap:.4rem;align-items:center}
.pips i{width:1.2rem;height:1.2rem;border:.2rem solid var(--ink);transform:rotate(45deg) scale(.8)}
.pips .full{background:var(--flame)}

/* Прокрутка внутри экрана */
[data-roll]{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--brass) transparent;--up:0rem;--low:0rem;--mark:0rem;mask:conic-gradient(from -45deg at 50% 100%,#000 90deg,#0000 0) 50% 100%/var(--mark) 1.1rem no-repeat padding-box,linear-gradient(#0000,#000 var(--up),#000 calc(100% - var(--low)),#0000)}
[data-roll].more-above{--up:3rem}
[data-roll].more-below{--low:3rem;--mark:2.2rem}
/* Стрелка под краем: ниже есть ещё. Вырез в маске той же формы, чтобы её не съело затухание. */
[data-roll].more-below::after{content:'';position:sticky;bottom:calc(-1*var(--pad,0px));z-index:2;grid-column:1/-1;display:block;flex:none;width:2.2rem;height:1.1rem;margin:-1.1rem auto 0;background:var(--brass-light);clip-path:polygon(0 0,100% 0,50% 100%);pointer-events:none}
.paper [data-roll].more-below::after,.paper[data-roll].more-below::after{background:var(--ink)}
.places[data-roll].more-below::after{background:var(--flame)}

/* Вкладки, списки, строки настроек */
.tabs{display:flex;flex-wrap:wrap;gap:.4rem;padding:0 var(--s2);border-bottom:.4rem solid var(--plank)}
.tab{position:relative;padding:.6rem 1.6rem .8rem!important;font-weight:700;color:var(--straw)!important;background:linear-gradient(#4a2b1bcc,#24150fcc)!important;border-radius:1rem .8rem 0 0;white-space:nowrap}
.tab[aria-selected=true]{color:var(--ink)!important;background:linear-gradient(var(--brass-light),var(--brass))!important}
.tab:focus::after{inset:-.3rem;border-radius:1rem}
.badge{display:inline-block;min-width:2rem;margin-left:.7rem;padding:0 .5rem;text-align:center;font-size:var(--t-s);line-height:1.4;color:var(--cream);background:var(--hood);border-radius:1rem}
.list{display:grid;gap:var(--s2)}
.list.grid{grid-template-columns:repeat(auto-fill,6rem);gap:var(--s2);justify-content:start;padding:.6rem}
.list>.hole{opacity:.55}
.list>p.empty{grid-column:1/-1;padding:var(--s3) 0;color:var(--straw);text-align:center}
.paper .list>p.empty{color:var(--ink-soft)}
.ui .row{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;align-items:center;gap:0 var(--s3);width:100%;min-height:4.4rem;padding:.4rem 1.2rem;background:#130c1166;border-radius:.8rem}
.row .label small{display:block;color:var(--straw)}
.row .value{min-width:7ch;text-align:right;font-weight:700}
.row:focus::after,.row:focus-within::after{inset:0;border-radius:.8rem}
.ui .row.slider{grid-template-columns:minmax(0,1fr) minmax(12rem,40%) auto}
.row input{-webkit-appearance:none;appearance:none;width:100%;height:2.6rem;background:none}
.row input::-webkit-slider-runnable-track{height:1rem;border-radius:.5rem;border:.2rem solid var(--night);background:linear-gradient(90deg,var(--lamp) calc(var(--at)*100%),var(--bark) calc(var(--at)*100%))}
.row input::-webkit-slider-thumb{-webkit-appearance:none;width:1.8rem;height:2.4rem;margin-top:-.9rem;border:.2rem solid var(--night);border-radius:.6rem;background:linear-gradient(var(--brass-light),var(--brass))}
.switch{position:relative;width:5.4rem;height:2.8rem;border-radius:1.4rem;background:var(--night);border:.2rem solid var(--brass-dark)}
.switch span{position:absolute;top:-.1rem;width:2.6rem;height:2.6rem}
.switch .off{left:.1rem}.switch .on{right:.1rem}
[aria-checked=true]>.switch{background:var(--brass-dark);border-color:var(--brass-light)}
[aria-checked=true]>.switch .off,[aria-checked=false]>.switch .on{display:none}
.toggle .value{min-width:4ch}
.choice .value{min-width:12ch;text-align:center}
.arrow{width:0;height:0;border:.8rem solid transparent;border-right-color:var(--brass);border-left:0}
.arrow.next{border-right:0;border-left:.8rem solid var(--brass)}

/* Подсказка и сообщения */
.tip{position:absolute;z-index:30;max-width:36rem;color:var(--ink);border:solid transparent;border-width:1.4rem;border-image:var(--m-paper) 42 fill/1.4rem;animation:ui-in .08s ease-out}
/* В бою левее героя, над полкой: --floor ставит экран боя. */
.notices{position:absolute;z-index:40;left:8rem;bottom:calc(var(--floor,12rem) + 1rem);display:grid;gap:var(--s2);justify-items:start;width:min(38rem,50vw - 15rem)}
/* Без экрана боя (заставка) ни полки, ни находок: места больше. */
.ui:not(:has(.hud)):not(:has(.screen)) .notices{left:var(--s3);bottom:var(--s3);width:min(60rem,100vw - 3.2rem)}
/* Над открытым экраном место выбирает makeNotices: туда, где не закрыты заголовки и кнопки. */
.ui:has(.screen) .notices{width:min(44rem,100vw - 3.2rem);left:50%;top:var(--s3);bottom:auto;transform:translateX(-50%);justify-items:center}
.ui:has(.screen) .notices[data-at*='-']{width:min(34rem,50vw - 2rem);left:auto;right:var(--s3);transform:none;justify-items:end}
.ui:has(.screen) .notices[data-at*=left]{left:var(--s3);right:auto;justify-items:start}
.ui:has(.screen) .notices[data-at^=low]{top:auto;bottom:var(--s3)}
.ui:has(.screen) .notices[data-at$=slim]{width:min(26rem,50vw - 2rem)}
.notice{position:relative;display:flex;align-items:center;gap:var(--s3);pointer-events:auto;border:solid transparent;border-width:1rem 1.4rem;border-image:var(--m-shelf) 24 42 fill/1rem 1.4rem;padding:.2rem .4rem;animation:ui-in .12s ease-out;text-shadow:0 .1rem .2rem var(--night)}
.notice .words b{display:block;color:var(--brass-light)}
.notice.error .words b{color:var(--bad)}
.notice .button{flex:none}
.notice .left{position:absolute;left:0;right:0;bottom:-.4rem;height:.4rem;background:var(--lamp);transform-origin:left;animation:ui-left linear forwards}

/* Экран */
.screens{position:absolute;inset:0;z-index:20;pointer-events:none}
.screen{isolation:isolate;position:absolute;inset:0;display:grid;place-items:center;pointer-events:auto;background:radial-gradient(90% 90% at 50% 45%,#130c1180,#130c11e0);animation:ui-fade .08s ease-out}
.screen>.panel{animation:ui-in .1s ease-out}
.screen.leaving{opacity:0;transition:opacity .08s;pointer-events:none}
@keyframes ui-fade{from{opacity:0}}
@keyframes ui-in{from{opacity:0;transform:translateY(1rem)}}
@keyframes ui-left{to{transform:scaleX(0)}}
.calm .screen,.calm .panel,.calm .tip,.calm .notice{animation:none}
.calm .screen.leaving{display:none}
.calm .bar .wound{transition:none}
`;
