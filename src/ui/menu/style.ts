/** Экраны меню. Размеры в rem, цвета из tokens. */
export const menuCss = `
.screen{container-type:size}
.screen h1{margin:0;font-weight:800}
.screen .bad{color:var(--bad)}
.paper .bad{color:var(--bad-ink)}
.panel .say{display:flex;justify-content:center;align-items:center;gap:.8rem;margin-bottom:var(--s3);color:var(--straw);text-align:center}
.panel .say.bad{color:var(--bad)}

/* Главное меню: слева кнопки, справа живой вид */
.screen[data-screen=title]{place-items:stretch;background:linear-gradient(90deg,#130c11f0 0,#130c11c8 26%,#130c1100 58%),linear-gradient(0deg,#130c1199,#130c1100 30%)}
.title{display:grid;grid-template-rows:1fr auto auto 1.2fr;justify-items:start;gap:var(--s5);padding:3rem 0 3rem 7rem;min-height:0}
.title header{align-self:end;max-width:60rem}
.title h1{font-size:calc(var(--t-xxl)*1.9);line-height:1;letter-spacing:-.01em;color:var(--brass-light);text-shadow:0 .4rem 0 var(--night),0 0 4rem #ff9d3a99}
.title header p{margin-top:1rem;font-size:var(--t-l);color:var(--straw);text-shadow:0 .1rem .3rem var(--night)}
.title .stack{width:34rem}
.title .trouble{display:flex;gap:1rem;align-items:center;max-width:44rem;padding:.8rem 1.4rem;border-radius:.8rem;background:#130c11c8;color:var(--cream)}
.title.gone{display:grid;grid-template-rows:1fr;padding:0;place-items:center;background:var(--night)}
.farewell{display:grid;justify-items:center;gap:var(--s4)}
.farewell>span{width:9rem;height:9rem}
@container (max-height:60rem){.title{gap:1.4rem;padding:1.4rem 0 1.4rem 4rem}.title .stack{gap:.4rem}.title h1{font-size:calc(var(--t-xxl)*1.4)}}

/* Сохранения */
.panel.saves{width:112rem}
.slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--s4)}
.slot-card{display:flex;flex-direction:column;gap:.9rem;min-height:46rem;padding:.8rem 1rem 1rem;border-radius:1.2rem;background:#130c1180}
.slot-card .number{color:var(--brass-light);text-align:center}
.view{display:block;position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:1rem .8rem 1.1rem .9rem;border:.3rem solid var(--night);box-shadow:0 0 0 .2rem var(--brass-dark)}
.view img{display:block;width:100%;height:100%;object-fit:cover}
.view.blank{display:grid;place-items:center;background:radial-gradient(#3a2116,#1a0f0c)}
.view.blank svg{width:7rem;height:7rem;opacity:.8}
.slot-card .view{aspect-ratio:21/9}
.slot-card .about{display:grid;gap:.3rem;align-content:start}
.slot-card h3{font-size:var(--t-l);line-height:1.15;color:var(--cream)}
.slot-card .kind,.slot-card .saved{color:var(--straw)}
.fact-line{display:flex;align-items:center;gap:.8rem}
.fact-line .glyph{width:2rem;height:2rem}
.slot-card .mark{display:flex;gap:.8rem;align-items:center;padding:.5rem .9rem;border-radius:.8rem;background:#130c1199;line-height:1.2}
.acts-col{display:grid;gap:.6rem;margin-top:auto}

/* Настройки: высота одна на все вкладки, чтобы панель не прыгала */
.panel.settings{width:92rem;height:min(64rem,calc(100vh - 3rem))}
.panel.settings>.tabs{flex:none;justify-content:center}
.panel.settings .body{padding-top:var(--s3)}
.options{display:grid;gap:.8rem;align-content:start;width:100%;max-width:76rem;margin:0 auto}
.options .row{min-height:5.2rem}
.options .choice .value{min-width:18ch}
.options.keys{max-width:none}
.binds{display:grid;grid-template-columns:1fr 1fr;gap:0 var(--s4)}
.binds section{display:grid;gap:.4rem;align-content:start}
.binds h3{font-size:var(--t-m);color:var(--brass-light);padding:0 1.2rem}
.ui .key-row{grid-template-columns:minmax(0,1fr) auto;min-height:4rem;padding:.2rem 1.2rem}
.key-row .label{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .8rem}
.key-row.twin .label small{color:var(--bad)}
.ui .key-row.twin{box-shadow:inset .4rem 0 0 var(--bad)}
.ui .key-row.waits{background:var(--brass-dark)}
.key-row .press{color:var(--brass-light)}

/* Карта мира */
.panel.world{width:122rem}
.top-row{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:var(--s4);margin-bottom:var(--s2)}
.top-row .tabs{align-self:end}
.top-row .light{display:flex;align-items:center;gap:.6rem;font-size:var(--t-l);white-space:nowrap}
.tab-lock{display:inline-block;width:1.5rem;height:1.5rem;margin-right:.6rem;vertical-align:-.1rem}
.world-row{display:grid;grid-template-columns:minmax(0,1fr) 34rem;gap:var(--s3);align-items:stretch}
.atlas-box{position:relative;align-self:start;aspect-ratio:1000/560;border-radius:1.2rem;background:radial-gradient(#e9cf98,#cfae74 75%,#a8824c);box-shadow:0 0 0 .3rem var(--night),0 0 0 .5rem var(--brass-dark)}
.atlas-box .art{position:absolute;inset:0;border-radius:1.2rem;overflow:hidden}
.land{position:absolute;transform:translate(-50%,-50%);padding:.1rem 1.2rem;white-space:nowrap;color:var(--ink);background:#f1dfb6e0;border-radius:.8rem;pointer-events:none}
.ui .pin{position:absolute;width:5rem;height:5rem;margin:-2.5rem 0 0 -2.5rem;border-radius:50%;display:grid;place-items:center;background:var(--bark);box-shadow:0 0 0 .3rem var(--night),inset 0 0 0 .3rem var(--brass)}
.ui .pin.big{width:6.2rem;height:6.2rem;margin:-3.1rem 0 0 -3.1rem}
.pin .fire{width:64%;height:64%}
.pin b{position:absolute;left:50%;bottom:-1.3rem;transform:translateX(-50%);padding:0 .6rem;white-space:nowrap;font-size:var(--t-s);line-height:1.3;color:var(--cream);background:var(--night);border-radius:.6rem}
.pin[data-way=done]{background:radial-gradient(var(--brass-light),var(--flame))!important;box-shadow:0 0 0 .3rem var(--night),0 0 1.8rem .4rem var(--lamp)!important}
.pin[data-way=next]::before{content:'';position:absolute;inset:-.9rem;border-radius:50%;border:.35rem solid var(--hood-light);animation:menu-ring 1.6s ease-in-out infinite}
.pin[data-way=closed] .fire{filter:grayscale(1) brightness(.6)}
.pin.picked{outline:.35rem solid var(--cream);outline-offset:.35rem}
.pin:hover{filter:brightness(1.18)}
.ui .pin:focus{outline:.4rem solid var(--brass-light);outline-offset:.35rem;filter:brightness(1.12) drop-shadow(0 0 .6rem var(--lamp))}
.world .side{display:flex;flex-direction:column;gap:.7rem;min-width:0;line-height:1.25}
.world .side h3{font-size:calc(var(--t-l)*1.15);line-height:1.1}
.world .side h4{margin:0 0 .4rem;font-size:var(--t-m)}
.world .state{display:flex;gap:.8rem;align-items:center;font-weight:700}
.world .force{display:grid;grid-template-columns:auto 1.8rem 1fr;gap:.6rem;font-weight:700;white-space:normal}
.world .force>span{width:auto;height:auto}
.world .paper .button:not(:disabled){color:var(--cream)}
.world .force .need{color:var(--ink);font-weight:500}
.world .force .need b{font-size:var(--t-l)}
.gifts{padding-top:.6rem;border-top:.2rem dashed var(--ink-soft)}
.gifts ul{display:grid;gap:.4rem}
.gifts .picture{width:2.8rem;height:2.8rem;flex:none}
.gifts .line{display:flex;align-items:center;gap:.8rem}
.gifts .line>span:last-child{display:grid;line-height:1.15}
.gifts .line small{color:var(--ink-soft)}
.world .why.bad{display:flex;gap:.8rem;align-items:center;font-weight:700}
.world .go{margin-top:auto;display:grid;padding-top:.4rem}

/* Карта уровня */
.panel.level-map{width:112rem}
.map-row{display:grid;grid-template-columns:minmax(0,1fr) 30rem;gap:var(--s4);align-items:stretch}
.sheet{height:min(46rem,calc(100vh - 25rem));border-radius:1.2rem;background:radial-gradient(#dcc08c,#b8935a);box-shadow:0 0 0 .3rem var(--night),0 0 0 .5rem var(--brass-dark)}
.sheet canvas{display:block;width:100%;height:100%}
.level-map .side{display:grid;gap:var(--s4);align-content:start}
.level-map .facts{display:grid;gap:.7rem}
.level-map .fact{display:grid;grid-template-columns:2.6rem 1fr auto;align-items:center;gap:.9rem}
.level-map .fact b{font-size:var(--t-l);white-space:nowrap}
.legend{display:grid;gap:.6rem;padding-top:var(--s3)!important;border-top:.2rem dashed var(--ink-soft)}
.legend li{display:flex;align-items:center;gap:.9rem}

/* Загрузка */
.screen[data-screen=loading]{background:none;animation:none;cursor:progress}
.screen[data-screen=loading]:has(.on){background:var(--night);animation:ui-fade .12s ease-out}
.loading{display:none}
.loading.on{display:grid;justify-items:center;gap:var(--s4);width:min(84rem,86vw)}
.loading .view{width:min(84rem,86vw,calc((100vh - 22rem)*1.7778))}
.loading .under{display:grid;justify-items:center;gap:var(--s2);width:100%;text-align:center}
.loading h2{font-size:var(--t-xl);line-height:1.1;color:var(--brass-light)}
.loading .said{color:var(--straw);min-height:2.6em;text-wrap:balance}
.loading .said b{color:var(--cream)}
.loading .bar{width:min(48rem,80%)}
.loading .bar .fill{transition:transform .15s linear}

/* Ошибки */
.panel.message{width:58rem}
.message .sign{width:6rem;height:6rem;margin:0 auto var(--s3)}
.message .more-words{margin-top:var(--s2);color:var(--straw)}

@keyframes menu-ring{50%{transform:scale(1.14);opacity:.45}}
.calm .pin::before{animation:none!important}
.calm .loading .fill{transition:none}
/* Крупный масштаб в маленьком окне: панель целиком чуть мельче, надписи всё равно крупнее обычных. */
@container (max-height:62rem){.panel.saves,.panel.world,.panel.level-map{zoom:.8;max-width:calc((100vw - 2rem)/.8);max-height:calc((100vh - 2rem)/.8)}.slot-card{min-height:0}.sheet{height:calc((100vh - 24rem)/.8)}}
`;
