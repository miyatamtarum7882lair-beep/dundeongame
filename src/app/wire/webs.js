// File: src/app/wire/webs.js
// 配線：スキルウェブの進み・女の子の成長・技を覚えた知らせ（2026-12-27。src/main.js から切り出し）
import { createWebMini } from '../../ui/webMini.js';
import { B } from '../../data/balance.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { DEFEAT_SKILLS } from '../../data/defeatSkills.js';
import { MARK_TIER_NAMES } from '../../battle/learning.js';
import { app } from '../state.js';
import { combat, save, audio, exploration, later, floatLog } from '../core.js';
import { boundCharm, webToast, girlGrowth } from '../battleViews.js';
import { densityFeed, densityGauge, heroWebHud } from '../gaugeViews.js';

// 2026-12-11：拘束している子のウェブが進んだときは、右上ではなく、その子の絵の横（拘束している側）に出す
combat.on('webProgress', (info) => {
  const binder = combat.bound?.binders?.find((b) => b.unit?.speciesId === info.speciesId)?.unit;
  const make = {
    create: () => createWebMini({ p: save.persistent, B, speciesId: info.speciesId, before: info.before, after: info.after, rank: info.rank, playSE: (id, o) => audio.playSE(id, o), font: B.ui.fontFamily }),
    merge: (mini) => { mini.merge({ after: info.after, rank: info.rank }); return true; }
  };
  densityFeed.refresh(info.speciesId);   // 管の上のその子のウェブも、描き直す（2026-12-15）
  if (densityFeed.takeClimaxSeen(info.speciesId)) return;   // 絶頂の拍ごとに、管の上で見せた子（2026-12-22）
  if (binder && boundCharm.addWebShow(binder, make)) return;
  if (info.carded) return;   // 上の真ん中の「強くなった」カードに、同じウェブが出る（捧げの泉など。2026-12-25）
  webToast.push(info);
});
// 2026-12-11：自分のスキルウェブのノードが無くなった（こぼれた・吸われた・拾われた・書き換えられた）：左に、そのノードのまわりを拡大して見せる
// 2026-12-15：右下の別の枠はやめた。左下の勇者のウェブの窓から、そのノードが抜き取られて、枝管 → 濃さの管 → ぴゅっと、その子のウェブへ
combat.on('heroWebLoss', (info) => {
  audio.playSE(info.mode === 'rewrite' ? 'webRewrite' : 'webAbsorbed');
  const sid = info.by?.speciesId ?? null;
  const ids = info.ids ?? [];
  const onArrive = () => {
    if (!sid || exploration.base) return;
    app.spurtSid = sid;
    app.spurtBloom = Math.max(1, ids.length);
    densityGauge.spurt(25, false);
    app.spurtSid = null;
    app.spurtBloom = 0;
  };
  // 拾われた（taken）：もう床にこぼれていたもの。ウェブの窓からは抜かずに、そのまま、その子のウェブへ（2026-12-15）
  if (info.mode === 'taken') { later(0.35, onArrive); return; }
  heroWebHud.loseNodes({ ids, mode: info.mode, color: info.by?.color ?? info.partColor ?? '#ff4fa3', onArrive });
});

combat.on('girlGrowth', (info) => girlGrowth.push(info));

export function announceLearning(events) {
  if (events?.some((ev) => ev.kind === 'rememberSkill' || ev.kind === 'markTierUp')) later(0.6, () => audio.playSE('skillEvolve', { gain: 0.7 }));   // 2026-12-11：敵が覚えた・印が深まった（敵が強くなった音）
  for (const ev of events) {
    const name = ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId;
    if (ev.kind === 'rememberSkill') {
      floatLog.pushKind('rememberSkill', { name, skill: DEFEAT_SKILLS[ev.skillId].name });
    } else if (ev.kind === 'markTierUp') {
      floatLog.pushKind('markTierUp', { name, tierName: MARK_TIER_NAMES[ev.tier] });
    }
  }
}
