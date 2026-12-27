import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { shadow } from '../../data/bosses.ts';
import { data } from '../../data/index.ts';
import { bar, cell, classCell, el, textCell } from '../kit/index.ts';
import type { Bar } from '../kit/index.ts';
import { makeWake } from './wake.ts';

/** Guardian or boss bar: name, traits, phase thresholds, shield, intro, "waiting". */
export function makeBoss() {
  const name = el('h2'), traits = el('p', 'traits'), gems = el('span', 'gems'), line = el('p', 'line'), root = el('div', 'boss');
  let strip: Bar = bar('boss', t('Health')), ward = el('i', 'ward fill-shield'), key = '', phases = 0;
  root.append(name, strip.root, gems, traits, line);
  root.hidden = true;
  const show = cell((on: boolean) => { root.hidden = !on; }), say = textCell(line), safe = classCell(root, 'safe'), away = classCell(root, 'away');
  const wake = makeWake(root), phaseNews = cell((_: number) => wake.poke()), moodNews = cell((_: string) => wake.poke());
  const guard = cell((v: number) => { ward.style.transform = `translateX(${(v - 1000) / 10}%)`; });
  const stage = cell((n: number) => { [...gems.children].forEach((g, i) => { g.className = i < n ? 'past' : i === n ? 'now' : ''; }); gems.setAttribute('aria-label', t`Phase ${n + 1} of ${phases}`); });

  function build(s: Sim, def: string, props: string[]): void {
    const row = s.abyss.shadow(def) ? shadow : data.bosses[def] ?? data.guards[def], marks = s.reg.bosses[def]?.phases ?? data.bosses[def]?.phases ?? [];
    phases = marks.length + 1;
    name.textContent = row?.name ?? t('Guardian');
    traits.textContent = props.map((p) => data.elites[p.replace('elite.', '')]?.name).filter(Boolean).join(' · ');
    const next = bar('boss', t`Health: ${row?.name ?? t('guardian')}`, marks);
    ward = el('i', 'ward fill-shield');
    ward.style.transform = 'translateX(-100%)';
    next.root.querySelector('.fill')!.after(ward);
    strip.root.replaceWith(next.root);
    strip = next;
    gems.replaceChildren(...(phases > 1 ? Array.from({ length: phases }, () => el('i')) : []));
    gems.setAttribute('role', 'img');
    stage(-1);
  }

  return {
    root,
    /** Another world: the same id may go to another. */
    reset(): void { key = ''; },
    /** Solid on appearance, phase change and while the shield holds. Fight ended in peace: no bar. */
    update(s: Sim, dt: number): void {
      const f = s.w.mod.boss, a = f?.id ? s.actor(f.id) : null, on = !!a && !a.dead && a.hp > 0 && !a.data.peace;
      show(on);
      if (!on) return;
      const props = f.props?.[a.def], id = `${a.id}:${a.def}:${props?.length ?? 0}`;
      if (id !== key) { key = id; build(s, a.def, props ?? []); wake.poke(); }
      const now = s.w.time, intro = f.introUntil > now;
      strip.set(a.hp / a.maxHp);
      const shield = a.shieldUntil > now ? a.shield : 0, sealed = a.wardUntil > now;
      guard(Math.round(Math.min(1, shield / a.maxHp) * 1000));
      stage(a.data.phase ?? 0);
      phaseNews(a.data.phase ?? 0); moodNews(f.away ? 'away' : sealed ? 'ward' : shield > 0 ? 'shield' : '');
      wake.tick(dt, intro || (!f.away && (sealed || shield > 0)));
      away(f.away);
      safe(!intro && !f.away && sealed);
      say(f.away ? t('Waiting at its post') : intro ? ((s.abyss.shadow(a.def) ? shadow : data.bosses[a.def])?.intro ?? '') : sealed ? t('Invulnerable') : '');
    },
  };
}
