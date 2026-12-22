export const talkCss = `
.talk{position:absolute;inset:0;z-index:2}
.talk.away{visibility:hidden}

/* Подсказка: дощечка с клавишей. Хвостик показывает место. */
.hint{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.hint .plate{position:absolute;display:flex;align-items:center;gap:.8rem;width:max-content;transform:translate(-50%,-100%);border:solid transparent;border-width:.8rem 1.4rem;border-image:var(--m-shelf) 24 42 fill/.8rem 1.4rem;padding:0 .2rem;font-size:var(--t-l);font-weight:700;line-height:1.2;white-space:nowrap;text-shadow:0 .1rem .2rem var(--night);filter:drop-shadow(0 .4rem .6rem #0009);animation:talk-in .22s ease-out}
.hint.under .plate{transform:translate(-50%,0)}
.hint .key{min-width:3.2rem;height:3.2rem;font-size:var(--t-m);text-shadow:none}
.hint .keys{display:flex;gap:.3rem}
.hint .tail{position:absolute;left:-1rem;top:-.35rem;border:1rem solid transparent;border-top:1.1rem solid var(--brass);border-bottom:0;filter:drop-shadow(0 .2rem 0 var(--night))}
.hint.under .tail{top:-.75rem;border-top:0;border-bottom:1.1rem solid var(--brass)}
.hint .tick{width:2.6rem;height:2.6rem;display:none}
.hint.done .tick{display:block;animation:talk-pop .2s ease-out}
.hint.done .keys{opacity:.55}
.hint.done .plate{color:var(--brass-light)}

/* Реплика и записка */
.speech{position:absolute;left:50%;bottom:14.6rem;transform:translateX(-50%);width:max-content;max-width:min(58rem,calc(100vw - 4rem));display:flex;align-items:center;gap:1.2rem;border:solid transparent;border-width:1rem 1.6rem;border-image:var(--m-shelf) 30 48 fill/1rem 1.6rem;padding:0;text-shadow:0 .1rem .2rem var(--night);filter:drop-shadow(0 .5rem .8rem #0009);animation:talk-in .2s ease-out}
.ui:has(.notice) .speech{left:auto;right:1.6rem;transform:none;max-width:min(58rem,calc(100vw - 48.5rem))}
.ui:has(.notice) .speech p{font-size:var(--t-m)}
.ui:has(.notice) .speech .face{display:none}
.ui:has(.panel) .speech{visibility:hidden}
.speech .face{flex:none;width:7rem;height:7rem;margin:-1.6rem 0 -.4rem -.6rem}
.speech .face .picture{width:5.4rem;height:5.4rem}
.speech .words{min-width:0}
.speech .name{display:block;line-height:1.1;color:var(--brass-light)}
.speech p{font-size:var(--t-l);line-height:1.25;text-wrap:pretty;overflow-wrap:anywhere}
.speech .next{flex:none;align-self:flex-end;display:grid;justify-items:center;gap:.4rem}
.speech.sheet{color:var(--ink);text-shadow:none;border-width:1.4rem;border-image:var(--m-paper) 42 fill/1.4rem;padding:.2rem .4rem}
.speech.sheet .name{color:var(--ink-soft)}
.speech.sheet p{font-style:italic}
.speech.sheet .face{width:4.8rem;height:4.8rem;margin:0}
.speech.sheet .face .picture{width:4.4rem;height:4.4rem}

/* Разговор */
.panel.chat{width:66rem}
.chat .who{display:grid;grid-template-columns:auto minmax(0,1fr);gap:var(--s4);align-items:center}
.chat .said{min-height:11rem;display:grid;align-content:center;font-size:var(--t-l);line-height:1.3}
.chat .said p{text-wrap:pretty}
.beads{display:flex;gap:.6rem;justify-content:center;height:1rem;margin-top:var(--s2)}
.beads i{width:1rem;height:1rem;transform:rotate(45deg);background:var(--bark);border:.2rem solid var(--brass-dark)}
.beads .on{background:var(--brass-light);border-color:var(--brass)}

@keyframes talk-in{from{opacity:0}}
@keyframes talk-pop{from{transform:scale(.4)}}
.calm .hint .plate,.calm .speech,.calm .hint.done .tick{animation:none}
`;
