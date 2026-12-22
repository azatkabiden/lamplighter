// Проверка всех поз героя: bun test.js. Любое нарушение правил docs/GRIP.md даёт код выхода 1.
import { POSE, hero } from '../F1/a2/hero.js';
const only = process.argv.slice(2); let bad = 0;
for (const n of Object.keys(POSE)) { if (only.length && !only.includes(n)) continue; const c = hero({ pose: POSE[n] }).check; if (!c.ok) bad++;
  console.log(`\n${n}: ${c.ok ? 'годно' : 'НАРУШЕНИЕ: ' + c.errors.join('; ')}`); for (const [s, h] of Object.entries(c.hands)) console.log(`  ${s} ${h.вещь || 'пусто'}: угол ${h.угол}, сгиб ${h.сгиб}, откл ${h.отклонение}, поворот ${h.поворот}, локоть ${h.локоть}, кости ${h.плечо}/${h.предплечье}` + (h.зазор === undefined ? '' : `, зазор ${h.зазор}, вход ${h.вход}, хвост ${h.хвост ?? '-'}, пальцы ${h.сгибПальцев}, рука-тело ${h.рукаОтТела}`)); console.log('  вещи', JSON.stringify(c.items)); }
process.exitCode = bad ? 1 : 0;
