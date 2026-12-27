// File: src/ui/hud/slotTips.js
// 左上の枠（ui/hudSlots.js）にカーソルを合わせたときの、説明の中身：{ title, color, sub, subColor, text }
import { RUN_SKILLS_BY_ID } from '../../data/runSkills.js';
import { relicDef } from '../../battle/relicSystem.js';
import { FORCED_GEAR } from '../../data/forcedGear.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { keyName } from '../../data/keys.js';

/** 「クリックか T キー」。キーを外していれば「クリック」 */
const byKey = (action) => `クリック${keyName(action) && `か ${keyName(action)} キー`}`;

const READY = '#9dffb8';   // いま使える
const WAIT = '#ffcf8a';    // まだ使えない

/** 付けられ物が、ひとりでに外れるまでの階 */
export const gearFloorsLeft = (B, run, gear) => Math.max(0, (B.forcedGear?.floorsToLoosen ?? 2) - ((run.floor ?? 1) - (gear.floor ?? 1)));

export function createSlotTips({ B, save, combat }) {
  const run = () => save.currentRun;

  const TIPS = {
    skill(r) {
      const s = RUN_SKILLS_BY_ID[r.id];
      const wait = combat.skillWait(r.id);
      const cd = combat.skillCooldown(r.id);
      const lv = combat.skillLevel(r.id);
      const left = combat.techUsesLeft?.(r.id);   // 武器技は、使うほどレベルが上がる
      return {
        title: `${s.icon} ${s.name}${s.max > 1 ? `　Lv${lv}` : ''}`, color: s.color ?? '#ffe066',
        sub: wait ? `あと ${wait} ターンで使える（クールダウン ${cd} ターン）` : `${byKey(`skill${r.key}`)}で使う（クールダウン ${cd} ターン）`, subColor: wait ? WAIT : READY,
        text: [s.desc(B.runSkills.values, { ...B.runSkills.active, [r.id]: combat.skillA(r.id) }), left != null ? `あと ${left} 回使うと Lv${lv + 1}` : '']
      };
    },
    finisher() {
      const f = combat.finDef();
      const F = combat.finCfg();
      const wait = combat.finWait();
      const bonus = run().finBonus ?? 0;
      const n = combat.imprintCount?.() ?? 0;
      return {
        title: `${f.icon} ${f.kind}「${f.name}」`, color: f.color, subColor: wait ? WAIT : READY,
        sub: wait ? `必殺ゲージ ${combat.finGauge()}／${combat.finNeed()}（あと ${wait} ターンで満タン）` : `満タン！ ${byKey('finisher')}で放つ${bonus > 0 ? `（威力 +${Math.round(bonus * 100)}%）` : ''}`,
        text: [
          `必殺ゲージは 1 ターンに 1 たまり、${combat.finNeed()} ターンで満タン。満タンなら、${F.range} マス以内の見えている子すべてに、攻撃力 ×${F.mul} の一撃。`,
          '満タンのあいだは、そばの子に誘われることがある（乗るとゲージが空に、振り切ると次の一撃が強くなる）',
          n > 0 ? `刷り込み ×${n}：構えると、我慢が削れる` : ''
        ]
      };
    },
    breath() {
      const D = B.deepBreath ?? {};
      const mode = combat.breathMode?.() ?? 'calm';
      const why = combat.breathBlocked?.();
      const now = { scent: '【いま】まわりが甘い香りでいっぱい……', bound: '【いま】あの子が、すぐそばに……', limit: '【いま】限界……' }[mode];
      return {
        title: '〜 深呼吸', color: mode === 'scent' || mode === 'bound' ? '#ff9fd0' : '#bfe8ff', subColor: why ? WAIT : READY,
        sub: why ? why : `${byKey('breath')}で使う（ターンを使わない。クールダウン ${combat.breathCooldown()} ターン）`,
        text: [
          `我慢が最大値の ${Math.round((D.mpRate ?? 0.15) * 100)}% 戻る。限界のあいだは、息が整わず何も戻らない。甘い香りの中や、拘束されているときに吸うと、香りを吸いこんでしまう（逆効果）`, now ?? ''
        ]
      };
    },
    relicMore: (r) => ({
      title: `ほかのレリック（${r.rest.length} 種類）`, color: '#d9a6ff', sub: 'すべては、ステータス画面で見られる',
      text: r.rest.map((h) => `${h.def.icon} ${h.def.name}${h.n > 1 ? ` ×${h.n}` : ''}${h.def.cursed ? '（呪い）' : ''}`).join('・')
    }),
    /** 付けられ物（2026-12-02）：誰に付けられたか・どうすれば外れるか */
    gear(r) {
      const def = FORCED_GEAR[r.id];
      const by = combat.exp?.units?.find((u) => u.id === r.gear.by && u.hp > 0);
      const name = by?.name ?? ENEMIES_BY_ID[r.gear.sp]?.name ?? '女の子';
      return {
        title: `⛓ ${def.name}（付けられ物）`, color: '#ff4f6a', sub: `${name}に付けられた${by ? '（この階にいる）' : ''}`,
        text: [`代償：${def.cost}`, `外し方：${name}を倒す／あと ${gearFloorsLeft(B, run(), r.gear)} 階進むと、ゆるんで外れる（拠点に戻っても外れる）`]
      };
    },
    relic(r) {
      const def = relicDef(r.id, B);
      const n = (run().relics ?? []).filter((x) => x.id === r.id).length;
      return {
        title: `${def.icon ?? '◇'} ${def.name}${n > 1 ? ` ×${n}` : ''}`, color: def.cursed ? '#ff4fa3' : '#d9a6ff',
        sub: def.cursed ? '呪いのレリック（外せない）' : 'レリック（拠点に戻ると、雪辱ポイントに換わる）',
        text: [def.desc, def.cursed ? `代償：${def.cost}` : '']
      };
    }
  };
  return (r) => TIPS[r.kind]?.(r) ?? null;
}
