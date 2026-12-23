/** Всё своё начинается с talk-: у меню и экранов вещей есть свои подсказки. Доски в бою нет, как и у экрана боя: тёмная тень и обводка. */
export const talkCss = `
.talk{position:absolute;inset:0;z-index:2;--say:max(14px,calc(1.4rem*var(--big)));--line:max(14px,calc(1.2rem*var(--big)));--rim:0 0 .1rem var(--night),0 0 .2rem var(--night),0 .1rem .4rem var(--night)}
.ui:has(.tight) .talk{--say:max(14px,calc(1.15rem*var(--big)));--line:max(14px,calc(1.08rem*var(--big)))}
.ui:has(.screen) .talk{visibility:hidden}

/* Подсказка у места */
.talk-hint{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.7rem;width:max-content;padding:.25rem 1rem .25rem .3rem;font-size:var(--say);font-weight:700;line-height:1.2;white-space:nowrap;text-shadow:var(--rim);background:#130c11b8;border-radius:.8rem;will-change:transform;animation:talk-in .18s ease-out}
.talk-hint .key{font-size:var(--say);text-shadow:none}
.talk-hint .talk-keys{display:flex;gap:.25rem}
.talk-hint .talk-tail{position:absolute;left:50%;top:100%;margin-left:-.6rem;border:.6rem solid transparent;border-top-color:#130c11b8;border-bottom:0}
.talk-hint .talk-tail.up{top:auto;bottom:100%;border:.6rem solid transparent;border-bottom-color:#130c11b8;border-top:0}
.talk-hint .talk-tick{width:1.8rem;height:1.8rem;display:none}
.talk-hint.done{color:var(--brass-light)}
.talk-hint.done .talk-tick{display:block;animation:talk-pop .2s ease-out}

/* Реплика и записка: справа внизу, зеркально сообщениям. Героя и метки у края не трогает. */
.talk-line{position:absolute;right:6rem;bottom:calc(var(--floor,9rem) + 1rem);width:max-content;max-width:min(33rem,50vw - 13rem);display:flex;align-items:center;gap:.6rem;padding:.35rem .7rem;border-radius:1rem;background:#130c11c4;font-size:var(--line);line-height:1.2;text-shadow:var(--rim);animation:talk-in .18s ease-out}
.talk-line .picture{flex:none;width:2.6rem;height:2.6rem}
.talk-line p{min-width:0;font-weight:600;text-wrap:pretty;overflow-wrap:anywhere}
.talk-line b{color:var(--brass-light);margin-right:.6rem}
.talk-line .key{margin-left:.6rem;padding:0 .4rem;font-size:1em;line-height:1;min-width:1.8rem;border-bottom-width:.25rem;text-shadow:none;vertical-align:baseline}
.talk-line.note{color:var(--ink);text-shadow:none;background:linear-gradient(#f1dfb6f0,#e2cb99f0);box-shadow:0 .2rem .8rem #130c1190}
.talk-line.note p{font-style:italic}

/* Разговор */
.panel.talk-chat{width:60rem}
.talk-chat .talk-who{display:grid;grid-template-columns:auto minmax(0,1fr);gap:var(--s4);align-items:center}
.talk-chat .talk-said{min-height:10rem;display:grid;align-content:center;font-size:var(--t-l);line-height:1.3}
.talk-chat .talk-said p{text-wrap:pretty}
.talk-beads{display:flex;gap:.6rem;justify-content:center;height:1rem;margin-top:var(--s2)}
.talk-beads i{width:1rem;height:1rem;transform:rotate(45deg);background:var(--bark);border:.2rem solid var(--brass-dark)}
.talk-beads .on{background:var(--brass-light);border-color:var(--brass)}

@keyframes talk-in{from{opacity:0}}
@keyframes talk-pop{from{transform:scale(.4)}}
.calm .talk-hint,.calm .talk-line,.calm .talk-hint.done .talk-tick{animation:none}
`;
