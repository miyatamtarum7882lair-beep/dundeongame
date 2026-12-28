// File: src/app/gaugeViews.js
// 左下の管・オーブ・ウェブと、そこに出る演出の部品（2026-12-27。src/main.js から切り出し）
import { DensityGauge } from '../ui/densityGauge.js';
import { B } from '../data/balance.js';
import { HeroWebHud } from '../ui/heroWebHud.js';
import { heroOwnedIds } from '../battle/heroWeb.js';
import { DensityFeedFx } from '../ui/densityFeedFx.js';
import { OnomaLayer } from '../ui/onoma.js';
import { loadGameFonts } from '../ui/fonts.js';
import { LossAudio } from '../ui/lossAudio.js';
import { StatSqueezeFx } from '../ui/statSqueezeFx.js';
import { DuoPinchFx } from '../ui/duoPinchFx.js';
import { KneadFx } from '../ui/kneadFx.js';
import { KickFx } from '../ui/kickFx.js';
import { OtamaFx } from '../ui/otamaFx.js';
import { TentacleFx } from '../ui/tentacleFx.js';
import { SealTagFx } from '../ui/sealTagFx.js';
import { RingStrokeFx } from '../ui/ringStrokeFx.js';
import { SyringeFx } from '../ui/syringeFx.js';
import { TipScratchFx } from '../ui/tipScratchFx.js';
import { AcademyFx } from '../ui/academyFx.js';
import { SlimeSleeveFx } from '../ui/slimeSleeveFx.js';
import { OfferDrainFx } from '../ui/offerDrainFx.js';
import { HudBarFx } from '../ui/hudBarFx.js';
import { DefenseShield } from '../ui/hud/defenseShield.js';
import { save, exploration, audio } from './core.js';
import { levelHud } from './battleViews.js';

// 経験値の濃さ（画面の左側。上限なし）
export const densityGauge = new DensityGauge(B);
// 2026-12-16：getStart＝冒険の始めに持っていたノード（save.currentRun.heroWebStart。冒険に出て最初に見たときに写す。resetRun で消える）。吸われたノードを割れた台座で見せる
export const heroWebHud = new HeroWebHud({ getP: () => save.persistent, getStart: () => (exploration.base || !save.currentRun?.hero ? null : (save.currentRun.heroWebStart ??= heroOwnedIds(save.persistent))), font: B.ui.fontFamily });   // 2026-12-15：レベルの横の、勇者のウェブ
// 2026-12-14：ぴゅっぴゅの雫が、相手にかかる（ふだんはその子のスキルウェブへ・一枚絵の絶頂ではチャームポイントへ → 吸いこんで、その子のウェブへ）
export const densityFeed = new DensityFeedFx({ getP: () => save.persistent, getB: () => B });
 densityFeed.font = B.ui.fontFamily;
export const onomaLayer = new OnomaLayer();   // 画面の座標のオノマトペ（ぴゅっぴゅ。2026-12-16）

void loadGameFonts();

// 2026-12-11：失うときの音（我慢の段・削れ・HP・濃さ。ui/lossAudio.js）
export const lossAudio = new LossAudio({ B, playSE: (id, o) => audio.playSE(id, o) });

// 耐性・攻撃力を搾り取られる（2026-12-12。ui/statSqueezeFx.js）：左の HUD のゲージを取り出して、その子のチャームポイントで搾る
export const statSqueeze = new StatSqueezeFx({ font: B.ui.fontFamily, playSE: (id) => audio.playSE(id) });
// ふたりはさみ（2026-12-23 復活。ui/duoPinchFx.js）：組の 2 人が、濃さの管を左右からはさむ。しくみは combatGirlCombo の duoPinch
export const duoPinchFx = new DuoPinchFx();

// もみほぐし（2026-12-15。battle/combatKnead.js・ui/kneadFx.js）：レベルの宝石と勇者のウェブを、両手でもみもみ。押しきるたびに、管へ雫が送られる
export const kneadFx = new KneadFx({ font: B.ui.fontFamily, onPress: (w) => { if (w === 'web') heroWebHud.onFeed(1); else levelHud.onFeed(1); audio.playSE('expSquish', { gain: 0.35 }); } });

// 金的（2026-12-15。battle/combatKick.js・ui/kickFx.js）：構えると、右から足がのぞく（2026-12-18：下からは出さない）。蹴られると、ぶら下がった宝石とウェブが跳ね上がって揺れ、中身がこぼれる
export const kickFx = new KickFx({ font: B.ui.fontFamily });

// おたま肥大魔法（2026-12-15。battle/combatOtama.js・ui/otamaFx.js）：宝石とウェブ（2 つの玉）が、むくむくっとふくらむ。歩くたびに、こすれ合って管へ雫
export const otamaFx = new OtamaFx({ font: B.ui.fontFamily });

// 触手（2026-12-17。battle/combatTentacle.js・ui/tentacleFx.js）：魔法陣から伸びて、レベルの宝石・勇者のウェブに吸いつく
export const tentacleFx = new TentacleFx();

// 東洋の町の子（2026-12-15。battle/combatEast.js）：HUD に直接。札は管の先端・指わっかは管・注射はウェブの玉と堕ち度のハート・カリカリは管の先っぽ
export const sealTagFx = new SealTagFx({ font: B.ui.fontFamily });

export const ringStrokeFx = new RingStrokeFx({ font: B.ui.fontFamily, onBeat: () => { levelHud.onFeed(1); heroWebHud.onFeed(1); } });

export const syringeFx = new SyringeFx({ font: B.ui.fontFamily, onPierce: () => heroWebHud.onFeed(1) });

export const tipScratchFx = new TipScratchFx({ font: B.ui.fontFamily });

// サキュバス学園の子（2026-12-18。battle/combatAcademy.js・ui/academyFx.js）：続いている搾り取りを、ゲージ・オーブに直接。'aca' の 1 本を、その子の演出へ配る
export const academyFx = new AcademyFx({ font: B.ui.fontFamily });

// 遠隔スライム操作魔法（2026-12-20。battle/girls/slimeSleeve.js・ui/slimeSleeveFx.js）：筒のスライムが、濃さの管を包んで上下する
export const slimeSleeveFx = new SlimeSleeveFx({ font: B.ui.fontFamily, len: B.slimeSleeve?.len ?? 0.7 });

// 管から捧げる（2026-12-20。battle/combatFountain.js・combatPartAltar.js・ui/offerDrainFx.js）：濃さの管から、泉・祭壇の器へ、吸い出される
export const offerDrainFx = new OfferDrainFx({ font: B.ui.fontFamily });

// 2026-12-11：HP・我慢のバーが減ったときの演出（なごり・ふちの光・欠片・「-N」）
export const hudBarFx = new HudBarFx();
export const defenseShield = new DefenseShield();   // 左上の防御力の盾（2026-12-29）
