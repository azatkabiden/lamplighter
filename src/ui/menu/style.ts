/** Menu styles. All inside .menu: other screens untouched. When tight, fewer columns and scroll, labels don't shrink. */
export const menuCss = `
.screen{container-type:size}
.menu .bad{color:var(--bad)}
.menu .paper .bad{color:var(--bad-ink)}
.panel.menu>.head{padding-top:0;padding-bottom:var(--s2)}
.panel.menu>.foot{padding-top:var(--s3)}
.menu .say{display:flex;justify-content:center;align-items:center;gap:.8rem;margin-bottom:var(--s3);color:var(--straw);text-align:center;text-wrap:balance}
.menu .say.bad{color:var(--bad)}
.menu .say .glyph{width:2rem;height:2rem}
.menu [aria-busy=true]{filter:saturate(.5) brightness(.8)}

/* Main menu: the sign with the lantern on the left, a living view on the right */
.screen[data-screen=title]{place-items:stretch;background:linear-gradient(90deg,#130c11f5 0,#130c11e0 24%,#130c1100 62%),linear-gradient(0deg,#130c11b0,#130c1100 34%)}
.menu-title{position:relative;display:grid;grid-template-columns:minmax(0,46rem);justify-items:center;align-content:center;gap:0;margin-left:clamp(2rem,6vw,14rem);min-height:0;height:100%}
.menu-title .lantern{position:absolute;left:50%;top:-1.5rem;width:12rem;height:15rem;margin-left:-6rem;pointer-events:none;transform-origin:50% -14rem;animation:menu-swing 7s ease-in-out infinite}
.menu-title .lantern .glow{transform-origin:60px 104px;animation:menu-flicker 4.3s ease-in-out infinite}
.menu-title header{position:relative;display:grid;justify-items:center;padding-top:14rem;text-align:center}
.menu-title h2{margin:0;font-weight:800;font-size:min(calc(var(--t-xxl)*1.9),12vh,11vw);line-height:1.05;letter-spacing:-.01em;white-space:nowrap;color:var(--brass-light);background:linear-gradient(#fff6d8 18%,#ffd98a 48%,#e29a3e 82%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 .15rem 0 #7a3f14) drop-shadow(0 .3rem 0 var(--night)) drop-shadow(0 0 2.4rem #ff9d3a88)}
.menu-title.cold h2{background-image:linear-gradient(#f3eadb 18%,#cdb898 50%,#94806a 82%);filter:drop-shadow(0 .15rem 0 #4a372c) drop-shadow(0 .3rem 0 var(--night))}
.menu-title header p{display:flex;align-items:center;gap:1.2rem;margin-top:.4rem;font-size:var(--t-l);color:var(--cream);text-shadow:0 .1rem .3rem var(--night);white-space:nowrap}
.menu-title header p::before,.menu-title header p::after{content:'';width:3.4rem;height:.2rem;background:linear-gradient(90deg,#cf973900,var(--brass))}
.menu-title header p::after{transform:scaleX(-1)}
.menu-title .stack{position:relative;isolation:isolate;display:grid;gap:1.1rem;width:36rem;margin-top:2.6rem}
.menu-title .stack::before,.menu-title .stack::after{content:'';position:absolute;z-index:-1;top:.6rem;bottom:1rem;width:.6rem;border-radius:.3rem;border:.1rem solid var(--night);background:repeating-linear-gradient(35deg,#a8713f 0 .4rem,#6d4327 .4rem .7rem)}
.menu-title .stack::before{left:3rem}.menu-title .stack::after{right:3rem}
.menu-title .stack .button{font-size:calc(var(--t-m)*1.12)}
.menu-title .trouble{display:flex;gap:1rem;align-items:center;width:42rem;margin-top:1.6rem;padding:.8rem 1.4rem;border-radius:.8rem;background:#130c11d8;color:var(--cream)}
.menu-title .hints{display:flex;gap:1.6rem;align-items:center;margin-top:2rem;color:var(--straw);text-shadow:0 .1rem .3rem var(--night)}
.menu-title .hints span{display:flex;gap:.5rem;align-items:center;white-space:nowrap}
.menu-title.gone{margin:0;grid-template-columns:1fr;background:var(--night)}
.menu-title .farewell{display:grid;justify-items:center;gap:var(--s3);text-align:center}
.menu-title .farewell>span{width:9rem;height:9rem}
@keyframes menu-swing{0%,100%{transform:rotate(-1.1deg)}50%{transform:rotate(1.1deg)}}
@keyframes menu-flicker{0%,100%{opacity:1}22%{opacity:.82}40%{opacity:.97}63%{opacity:.78}80%{opacity:.94}}
.calm .menu-title .lantern,.calm .menu-title .glow{animation:none}
@container (max-height:68rem){.menu-title .lantern{top:-4rem}.menu-title header{padding-top:11rem}.menu-title .hints{display:none}.menu-title .stack{margin-top:1.6rem;gap:.8rem}.menu-title .trouble{margin-top:1rem}}
@container (max-height:62rem){.menu-title .lantern{display:none}.menu-title header{padding-top:0}}
@container (max-height:54rem){.menu-title .stack{margin-top:.8rem;gap:.3rem}.ui .menu-title .stack .button{min-height:0;padding:0 1.2rem}.menu-title .trouble{margin-top:.6rem;padding:.4rem 1.2rem;line-height:1.15}.menu-title header p{margin-top:0}}

/* Place drawing or shot */
.menu .view,.menu-load .view{display:block;position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:1rem .8rem 1.1rem .9rem;border:.3rem solid var(--night);box-shadow:0 0 0 .2rem var(--brass-dark)}
.menu .view img,.menu-load .view img{display:block;width:100%;height:100%;object-fit:cover}
.menu .view.blank{display:grid;place-items:center;background:radial-gradient(#3a2116,#1a0f0c)}
.menu .view.blank svg{width:7rem;height:7rem;opacity:.8}

/* Saves */
.panel.saves{width:112rem;max-height:calc(100vh - 3rem)}
.panel.saves>.body{display:flex;flex-direction:column;overflow:hidden;padding-bottom:.8rem}
.saves .slots{flex:0 1 49.5rem;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:minmax(0,1fr);gap:var(--s4)}
.saves .place{display:flex;flex-direction:column;gap:.7rem;min-height:0;padding:.6rem 1rem .8rem;border-radius:1.2rem;background:#130c1180}
.saves .place>.number{color:var(--brass-light);text-align:center}
.saves .place .view{flex:none;aspect-ratio:5/2}
.panel.saves>.say{flex:none;margin:0 1rem var(--s2)}
.saves .rest{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:.7rem}
.saves .about{display:grid;gap:.3rem;align-content:start}
.saves h3{font-size:var(--t-l);line-height:1.15;color:var(--cream)}
.saves .kind,.saves .saved{color:var(--straw)}
.saves .fact{display:flex;align-items:center;gap:.8rem}
.saves .fact .glyph{width:2rem;height:2rem}
.saves .mark{display:flex;gap:.8rem;align-items:center;padding:.5rem .9rem;border-radius:.8rem;background:#130c1199;line-height:1.2}
.saves .deeds{display:grid;flex:none;gap:.6rem}
@container (max-height:70rem){.saves .place .view{display:none}.saves .place .rest{display:flex;flex-direction:column}.saves .place .rest>*{flex:none}.saves .place .rest>.mark{order:-1}}
@container (max-width:98rem){.saves .slots{gap:.8rem}.saves .place{padding:.6rem .6rem .8rem}.ui .saves .deeds .button{padding:.1rem .2rem .2rem}}

/* Settings: one height for all tabs so the panel doesn't jump */
.panel.settings{width:92rem;height:min(64rem,100vh - 3rem);max-height:none}
.settings .strip{flex:none;display:flex;justify-content:center;align-items:center;gap:.8rem}
.settings .strip .tabs{flex:0 1 auto;flex-wrap:nowrap}
.panel.settings>.body{padding-top:var(--s3)}
.settings .page{display:grid;gap:.8rem;align-content:start;width:100%;max-width:78rem;margin:0 auto}
.settings .page>.row{min-height:5.2rem}
.settings .choice .value{min-width:18ch}
.panel.settings>.say{flex:none;margin:var(--s3) 1rem 0}
.panel.settings>.say[hidden]{display:none}
.settings .row{scroll-margin:1rem 0 5.4rem}
.settings .page.keys{max-width:none}
.settings .binds{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 var(--s4)}
.settings .binds section{display:grid;gap:.4rem;align-content:start}
.settings .binds h3{font-size:var(--t-m);line-height:1.2;color:var(--brass-light);padding:0 1.2rem}
.ui .settings .bind{grid-template-columns:minmax(0,1fr) auto;min-height:4rem;padding:.2rem 1.2rem}
.settings .bind .label{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .8rem;line-height:1.2}
.settings .bind.twin .label small{color:var(--bad)}
.ui .settings .bind.twin{box-shadow:inset .4rem 0 0 var(--bad)}
.ui .settings .bind.waits{background:var(--brass-dark)}
.settings .bind .press{color:var(--brass-light);white-space:nowrap}
@container (max-height:74rem){.settings .page{gap:.4rem}.settings .page>.row{min-height:4.7rem}}
@container (max-width:98rem){.panel.settings{max-width:calc(100vw - 2rem)}.settings .strip>.key{display:none}.ui .settings .tab{padding:.5rem 1.1rem .6rem!important}.settings .choice .value{min-width:0}.settings .page>.row.choice{grid-template-columns:minmax(0,1fr) .8rem minmax(16rem,auto) .8rem}}

/* World map */
.panel.world{width:126rem;max-width:calc(100vw - 3rem);max-height:calc(100vh - 3rem)}
.panel.world>.body{display:grid;grid-template-columns:minmax(0,1fr) 35rem;grid-template-rows:auto auto;gap:var(--s2) var(--s4);padding:0 .4rem .6rem;overflow:hidden}
.world .strip{display:flex;align-items:center;gap:.8rem;align-self:end}
.world .strip .tabs{flex:0 1 auto;flex-wrap:nowrap}
.world .score{display:flex;align-items:center;gap:.6rem;margin-left:auto;font-weight:700;color:var(--straw);white-space:nowrap}
.world .shut{display:inline-block;width:1.5rem;height:1.5rem;margin-right:.6rem;vertical-align:-.1rem}
.world .atlas{position:relative;align-self:start;aspect-ratio:1000/580;min-height:0;margin:.5rem;border-radius:1rem;background:#a9b39a;box-shadow:0 0 0 .3rem var(--night),0 0 0 .5rem var(--brass-dark)}
.world .atlas .drawing{position:absolute;inset:0;border-radius:1rem;overflow:hidden}
.world .atlas .drawing::after{content:'';position:absolute;inset:0;box-shadow:inset 0 0 5rem 1rem #3a240f8c}
.world .land{position:absolute;transform:translate(-50%,-50%);padding:.1rem 1.6rem;line-height:1.35;white-space:nowrap;color:var(--ink);background:linear-gradient(#f8ebc8,#e3c78e);border:.15rem solid var(--ink);clip-path:polygon(0 0,100% 0,calc(100% - .8rem) 50%,100% 100%,0 100%,.8rem 50%);pointer-events:none}
.world .land.closed{color:var(--ink-soft);font-weight:500}
.ui .world .pin{position:absolute;width:5rem;height:5rem;margin:-2.5rem 0 0 -2.5rem;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#4a3527,#1d120e);box-shadow:0 0 0 .3rem var(--night),inset 0 0 0 .3rem var(--brass),0 .5rem .6rem #0007}
.ui .world .pin.big{width:6.2rem;height:6.2rem;margin:-3.1rem 0 0 -3.1rem}
.world .pin .fire{width:64%;height:64%}
.world .pin b{position:absolute;left:50%;bottom:-1.3rem;transform:translateX(-50%);padding:0 .6rem;white-space:nowrap;font-size:var(--t-s);line-height:1.3;color:var(--cream);background:var(--night);border-radius:.6rem}
.ui .world .pin[data-way=done]{background:radial-gradient(circle at 50% 35%,#fff0bd,#ffb85a 55%,#d4702f);box-shadow:0 0 0 .3rem var(--night),inset 0 0 0 .25rem #fff3cf99,0 0 2rem .5rem #ffbe58cc}
.world .pin[data-way=next]::before{content:'';position:absolute;inset:-.9rem;border-radius:50%;border:.35rem solid var(--hood-light);animation:menu-ring 1.6s ease-in-out infinite}
.ui .world .pin[data-way=closed]{box-shadow:0 0 0 .3rem var(--night),inset 0 0 0 .3rem #7a6248,0 .4rem .5rem #0005}
.world .pin[data-way=closed] .fire{filter:grayscale(1) brightness(.6)}
.world .pin[data-way=closed] b{color:var(--faint)}
.ui .world .pin.picked{outline:.35rem solid var(--cream);outline-offset:.35rem}
.world .pin:hover{filter:brightness(1.18)}
.ui .world .pin:focus{outline:.4rem solid var(--brass-light);outline-offset:.35rem;filter:brightness(1.12) drop-shadow(0 0 .6rem var(--lamp))}
.world .side{position:relative;grid-area:1/2/3/3;min-height:0}
.world .side-in{position:absolute;inset:0;display:flex;flex-direction:column;gap:var(--s3)}
.world .paper{flex:1;min-height:0;display:flex;flex-direction:column;gap:.7rem;line-height:1.25}
.world .paper .rest{flex:1;min-height:0;display:flex;flex-direction:column;gap:.7rem}
.world .paper h3{font-size:calc(var(--t-l)*1.15);line-height:1.1}
.world .paper h4{margin:0 0 .5rem;font-size:var(--t-m)}
.world .state{display:flex;gap:.8rem;align-items:center;font-weight:700;line-height:1.15}
.world .state .glyph{width:2.2rem;height:2.2rem}
.world .power{display:grid;grid-template-columns:repeat(2,auto) minmax(0,1fr);align-items:center;gap:.2rem 1.4rem;padding:.5rem .9rem;border-radius:.7rem;background:#6a4a2a22}
.world .power>span{display:grid;line-height:1.1}
.world .power b{font-size:var(--t-l);line-height:1.1}
.world .power .word{display:flex;align-items:center;gap:.5rem;font-weight:700;line-height:1.1}
.world .power .word>span:first-child{width:1.8rem;height:1.8rem;flex:none}
.world .power.up .word{color:var(--good-ink)}
.world .power.down .word{color:var(--bad-ink)}
.world .gifts{padding-top:.5rem;border-top:.2rem dashed var(--ink-soft)}
.world .gifts ul{display:grid;gap:.35rem}
.world .gifts .picture{width:2.8rem;height:2.8rem;flex:none}
.world .gifts .gift{display:flex;align-items:center;gap:.8rem}
.world .gifts .gift>span:last-child{display:grid;line-height:1.15}
.world .why.bad{display:flex;gap:.8rem;align-items:center;font-weight:700;line-height:1.15}
.world .deeds .label{white-space:nowrap}
.world .deeds{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr);gap:.8rem;padding:0 .2rem .2rem}.world .deeds .button{padding-inline:.8rem}
@container (max-width:108rem){.world .deeds .glyph{display:none}.panel.world>.body{grid-template-columns:minmax(0,1fr) 31rem;column-gap:var(--s3)}.world .land{padding:0 1.2rem;line-height:1.2}.world .deeds .key{display:none}.ui .world .pin{width:4rem;height:4rem;margin:-2rem 0 0 -2rem}.ui .world .pin.big{width:4.8rem;height:4.8rem;margin:-2.4rem 0 0 -2.4rem}}
@container (max-width:98rem){.world .land{display:none}.ui .world .pin{width:3.4rem;height:3.4rem;margin:-1.7rem 0 0 -1.7rem}.ui .world .pin.big{width:4rem;height:4rem;margin:-2rem 0 0 -2rem}.world .pin b{padding:0 .3rem;line-height:1.1}.world .score .glyph{display:none}.ui .world .tab{padding:.5rem .9rem .6rem!important}.world .shut{margin-right:.3rem}.panel.world{height:calc(100vh - 3rem)}.panel.world>.body{grid-template-columns:minmax(0,1fr) 33rem;grid-template-rows:auto minmax(0,1fr)}.world .atlas{align-self:center}}

/* Level map */
.panel.level-map{width:116rem;height:min(68rem,100vh - 3rem);max-height:none}
.panel.level-map>.body{display:grid;grid-template-rows:minmax(0,1fr);overflow:hidden}
.level-map .plan{display:grid;grid-template-columns:minmax(0,1fr) 31rem;gap:var(--s4);min-height:0}
.level-map .field{position:relative;min-height:0;margin:.5rem;border-radius:1rem;background:radial-gradient(#e2c793,#c39d62);box-shadow:0 0 0 .3rem var(--night),0 0 0 .5rem var(--brass-dark)}
.level-map .field::before{content:'';position:absolute;inset:.8rem;border:.15rem solid #6a4a2a88;outline:.1rem solid #6a4a2a55;outline-offset:.35rem;border-radius:.6rem;pointer-events:none}
.level-map .field::after{content:'';position:absolute;inset:0;border-radius:1rem;box-shadow:inset 0 0 5rem #5a3a1c66;pointer-events:none}
.level-map canvas{display:block;width:100%;height:100%}
.level-map .rose{position:absolute;width:7rem;height:7rem;opacity:.6}
.level-map .paper{display:flex;flex-direction:column;min-height:0}
.level-map .rest{flex:1;min-height:0;display:grid;gap:var(--s3);align-content:start}
.level-map .facts{display:grid;gap:.7rem}
.level-map .fact{display:grid;grid-template-columns:2.6rem minmax(0,1fr) auto;align-items:center;gap:.9rem}
.level-map .fact b{font-size:var(--t-l);white-space:nowrap}
.level-map .signs{display:grid;gap:.6rem;padding-top:var(--s3);border-top:.2rem dashed var(--ink-soft)}
.level-map .signs li{display:flex;align-items:center;gap:.9rem}
@container (max-width:98rem){.level-map .plan{grid-template-columns:minmax(0,1fr) 29rem;gap:var(--s3)}}

/* Loading */
.screen[data-screen=loading]{background:none;animation:none;cursor:progress}
.screen[data-screen=loading]:has(.on){background:radial-gradient(#2a1a14,var(--night) 75%);animation:ui-fade .12s ease-out}
.menu-load{display:none}
.menu-load.on{display:grid;justify-items:center;gap:var(--s4);width:min(84rem,86vw)}
.menu-load .view{width:min(84rem,86vw,calc((100vh - 24rem)*1.7778));box-shadow:0 0 0 .2rem var(--brass),0 0 0 .5rem var(--night),0 0 0 .6rem var(--brass-dark),0 1.6rem 4rem #000a}
.menu-load .under{display:grid;justify-items:center;gap:var(--s2);width:100%;text-align:center}
.menu-load h2{font-size:var(--t-xl);line-height:1.1;color:var(--brass-light)}
.menu-load .said{color:var(--straw);min-height:2.6em;text-wrap:balance}
.menu-load .said b{color:var(--cream)}
.menu-load .bar{width:min(48rem,80%)}
.menu-load .bar .fill{transition:transform .15s linear}

/* Errors */
.panel.message{width:58rem}
.message .sign{width:6rem;height:6rem;margin:0 auto var(--s3)}
.message .also{margin-top:var(--s2);color:var(--straw)}

@keyframes menu-ring{50%{transform:scale(1.14);opacity:.45}}
.calm .world .pin::before{animation:none}
.calm .menu-load .fill{transition:none}
`;
