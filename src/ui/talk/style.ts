/** Everything own starts with talk-: menu and item screens have their own tooltips. No board in combat, like the combat screen: dark shadow and outline. */
export const talkCss = `
.talk{position:absolute;inset:0;z-index:2;--say:max(14px,calc(1.4rem*var(--big)));--line:max(14px,calc(1.2rem*var(--big)));--rim:0 0 .1rem var(--night),0 0 .2rem var(--night),0 .1rem .4rem var(--night);--board:calc(.634 + .286*var(--panels));--faint:min(1,calc(var(--panels) + .45))}
/* Panels are as visible as on the combat screen, but only the backing fades: words read on snow too. */
.ui.less .talk{--board:.72;--faint:.75}
.talk-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ui:has(.tight) .talk{--say:max(14px,calc(1.15rem*var(--big)));--line:max(14px,calc(1.08rem*var(--big)))}
.ui:has(.screen) .talk{visibility:hidden}

/* Hint at a spot */
.talk-hint{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.7rem;width:max-content;padding:.25rem 1rem .25rem .3rem;font-size:var(--say);font-weight:700;line-height:1.2;white-space:nowrap;text-shadow:var(--rim);background:rgb(19 12 17/var(--board));border-radius:.8rem;will-change:transform;animation:talk-in .18s ease-out}
.talk-hint .key{font-size:var(--say);text-shadow:none}
.talk-hint .talk-keys{display:flex;gap:.25rem}
.talk-hint .talk-tail{position:absolute;left:50%;top:100%;margin-left:-.6rem;border:.6rem solid transparent;border-top-color:rgb(19 12 17/var(--board));border-bottom:0}
.talk-hint .talk-tail.up{top:auto;bottom:100%;border:.6rem solid transparent;border-bottom-color:rgb(19 12 17/var(--board));border-top:0}
.talk-hint .talk-tick{width:1.8rem;height:1.8rem;display:none}
.talk-hint .talk-way{flex:none;width:1.8rem;height:1.8rem;background:var(--brass-light);clip-path:polygon(0 36%,50% 36%,50% 8%,100% 50%,50% 92%,50% 64%,0 64%)}
.talk-hint.done{color:var(--brass-light)}
.talk-hint.done .talk-tick{display:block;animation:talk-pop .2s ease-out}

/* Line and note: bottom right, mirroring messages. Leaves hero and edge marks alone. */
.talk-line{position:absolute;right:6rem;bottom:calc(var(--floor,9rem) + 1rem);width:max-content;max-width:min(33rem,50vw - 13rem);display:flex;align-items:center;gap:.6rem;padding:.35rem .7rem;border-radius:1rem;background:rgb(19 12 17/var(--board));font-size:var(--line);line-height:1.2;text-shadow:var(--rim);animation:talk-in .18s ease-out}
.talk-line .picture{flex:none;width:2.6rem;height:2.6rem;opacity:var(--faint)}
.talk-line p{min-width:0;font-weight:600;text-wrap:pretty;overflow-wrap:anywhere}
.talk-line b{color:var(--brass-light);margin-right:.6rem}
.talk-next{display:inline-flex;align-items:center;gap:.3rem;margin-left:.8rem;flex:none;font-size:max(14px,.9em);font-style:normal;white-space:nowrap;font-weight:600;color:var(--straw)}
.talk-next.off{visibility:hidden}
.talk-line .key{padding:0 .4rem;font-size:1em;line-height:1;min-width:1.8rem;border-bottom-width:.25rem;text-shadow:none;vertical-align:baseline}
.talk-line.note{color:var(--ink);text-shadow:none;background:linear-gradient(rgb(241 223 182/calc(.8 + .2*var(--panels))),rgb(226 203 153/calc(.8 + .2*var(--panels))));box-shadow:0 .2rem .8rem #130c1190}
.talk-line.note p{font-style:italic}
.talk-line.note .talk-next{color:var(--ink)}
.talk-foot{display:flex;align-items:center;justify-content:space-between}
.talk-foot .talk-next{margin-left:0}
.talk-sign{padding:0 .8rem;border-bottom:.15rem solid currentColor;border-radius:0 0 100% 20%/0 0 .5rem .2rem}

/* Conversation */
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
