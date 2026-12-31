// File: src/data/girlDirs.js
// 攻撃の向き（2026-11-29。battle/combatDirection.js）。主人公の向きに対して、技を当てた子がどこにいるか（正面・横・背後）で、技の効き方が変わる。
//   DIR_TABLE：部位 × 向き → 追加の効果。文言は、どの子の技でも合うように、ふるまいを言いすぎない（「目の前で、胸が揺れる」など）
//     kind  mp：我慢をさらに削る（果てない）／weak：弱さを足す（id）／status：状態異常（id・turns）／spill：経験値がこぼれる／bind：次のターン、拘束されやすい
//   得意な向き（favDir）：その子が得意な向き。名前の横に出る。その向きで当てると、効果が必ず・強く出て、吸う量も大きい（スキルウェブが進むほど）
import { ENEMIES_BY_ID } from './enemies.js';

export const DIR_LABEL = { front: '正面', side: '横', back: '背後' };
export const DIR_ICON = { front: '前', side: '横', back: '後' };

export const DIR_TABLE = {
  mouth: {
    front: { kind: 'mp', label: '正面から、唇が近い……' },
    side: { kind: 'weak', id: 'ear', label: '耳もとで……' },
    back: { kind: 'spill', label: 'うしろから、首すじに……' }
  },
  bust: {
    front: { kind: 'status', id: 'gazeLocked', turns: 1, label: '目の前で、胸が揺れる……' },
    side: { kind: 'status', id: 'handLed', turns: 1, label: '腕に、胸が当たる……' },
    back: { kind: 'bind', label: '背中に、胸が当たる……' }
  },
  hip: {
    front: { kind: 'weak', id: 'hip', label: '目の前で、お尻が揺れる……' },
    side: { kind: 'status', id: 'footTamed', turns: 1, label: '腰と腰が、ぶつかる……' },
    back: { kind: 'spill', label: 'うしろから、お尻が当たる……' }
  },
  hand: {
    front: { kind: 'status', id: 'manaLeak', turns: 2, label: '見つめられながら、触れられる……' },
    side: { kind: 'status', id: 'handLed', turns: 1, label: '横から、指がなぞる……' },
    back: { kind: 'status', id: 'weakExposed', turns: 1, label: 'うしろから、そっと触れられる……' }
  },
  foot: {
    front: { kind: 'mp', label: '正面から、足が……' },
    side: { kind: 'status', id: 'footTamed', turns: 1, label: '足を、からめられる……' },
    back: { kind: 'spill', label: 'うしろから、足が……' }
  }
};

// 得意な向き：部位から決めて、その子らしい向きで上書き
const BY_ATTR = { mouth: 'side', bust: 'front', hip: 'back', foot: 'front', hand: 'side' };
const FAV = {
  // 背後：シーフ系統・うしろから抱きつく子
  thiefChan: 'back', hipThief: 'back', nekoMaid: 'back', backBunny: 'back', clingBunny: 'back', fallenDancer: 'back',
  // 横：耳もとでささやく・寄りそう子
  kissDevil: 'side', twinAngel: 'side', twinDevil: 'side', sweetOnee: 'side', traineeSuccubus: 'side', thighBunny: 'side', pamperOnee: 'side',
  // 正面：見せつける・見つめる子
  pinkBreathImp: 'front', kissBunny: 'front', sexyBunny: 'front', loveBunny: 'front', hypnoSister: 'front', pleadBunny: 'front', nigiIdol: 'front',
  bustSuccubus: 'front', plumpGal: 'front', bustOnee: 'front', witchSuccubus: 'front', gooGirl: 'front', jitoMaid: 'front', fallenSister: 'front', soleImp: 'front',
  shrinkWitch: 'front', meltBunny: 'back', bigHipBunny: 'back', peachGal: 'back', hipOnee: 'back', casinoBunny: 'front',
  // ステージ 4（2026-12-01）
  headMaid: 'front', brattyMaid: 'front', wetMaid: 'side', skirtMaid: 'front', maskedNun: 'back', glassSaint: 'front', tamer: 'back', hoseOnee: 'front',
  milkMama: 'front', secretarySucc: 'front', latexDoll: 'front', smugAngel: 'side', veilDancer: 'front', bustFox: 'front', peonyFox: 'front', oldFox: 'front',
  // 最後のステージ（2026-12-05）
  queenSucc: 'front', hushCat: 'side', dragonMiko: 'front', lickOnee: 'side', dropoutMage: 'front', crestGal: 'front', fallingAngel: 'front', scentBunny: 'front',
  squatBunny: 'back', whiteSucc: 'front', bellGirl: 'front', crowdOnee: 'back', copyImp: 'side', prefect: 'front', clawFiend: 'front', collarImp: 'side',
  rainOnee: 'front', pirate: 'side', seniorWitch: 'front', bully: 'front', peachHorn: 'front', violetHorn: 'side', pinkSaint: 'front',
  // 召喚の子（2026-12-12）
  tongueFiend: 'front', hornNun: 'front', goldEmpress: 'front', throneHips: 'back', roseBride: 'front', moonWolf: 'side', tailMaw: 'back',
  // 東洋の町の子（2026-12-15）
  sealNymph: 'back', yuFox: 'front', fallenPaladin: 'front', nurseImp: 'front', pandaMaid: 'front', goldBikini: 'front',
  // サキュバス学園の子（2026-12-18）
  hipSwayDancer: 'back', brushSensei: 'side', cleavageWitch: 'front', kissmarkCheer: 'front', toeGymnast: 'front', padlockMaid: 'front',
  heartHandsMaid: 'front', hipDropNurse: 'back', lickClerk: 'front', candyBunny: 'front', stockingHonor: 'side', flickRunner: 'front',
  fanserviceIdol: 'front', pressChemist: 'front', pafuMaid: 'front', thighSensei: 'front', heartbeatLibrarian: 'front', stringSensei: 'front',
  bustPresident: 'front', kneadKickSwimmer: 'front', bosomMiko: 'front', thighClampAdventurer: 'front', liftGal: 'front',
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----
  sweetsBunny: 'front', shoeCat: 'back', beddingOnee: 'front', powderImp: 'side', jewelSeer: 'front', rougeVampire: 'side', tapeCat: 'back', windupLady: 'front',
  nailArtist: 'front', ferryCaptain: 'front', roseWitch: 'front', wrapBunny: 'side', railingGal: 'side', flowerWolf: 'front', parasolSuccubus: 'back',
  // もと仲間の 4 人（2026-12-31）：だーれだ・うしろからぎゅーの 2 人は、背後
  maidAlly: 'back', gyaruAlly: 'front', chinaAlly: 'side', loverAlly: 'back'
};

/** その子の得意な向き（front・side・back） */
export function favDir(speciesId) {
  return FAV[speciesId] ?? BY_ATTR[ENEMIES_BY_ID[speciesId]?.attr] ?? 'front';
}
