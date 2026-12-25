// File: src/battle/blownKiss.js
// 投げキッスの鳴らし方（2026-12-25）。「ちゅっ」の音そのもの（録音・合成）は変えず、いつ・どの高さ・どの大きさで鳴らすかだけを決める
//   前は、投げる・飛ぶ・当たるが、どれも「ちゅっ」で、耳だけでは区別できなかった。よけた音も、ほとんど聞こえなかった
//   投げる：同じ音を、子ごとの高さ（data/girlShots.js の se.pitch）で。大きいキスほど、低くゆっくり
//   飛ぶ　：「ちゅっ」のかわりに、近づく合図（kissDrift）を、着く leftSec 秒前に。3 つの高さが上がって、いつも同じ間で「ちゅっ」に着く
//   当たる：小さすぎる音だけ、hitGain 倍
//   よけた：missWhoosh を、聞こえる大きさで
//   数値は balance.audio.blownKiss。enabled: false で、前の鳴り方に戻る
import { isBlownKiss } from '../data/girlShots.js';

/** 鳴らし方の数値。切ってあるとき・投げキッスでない弾（D を渡したとき）は null */
export function blownKissCfg(B, D = undefined) {
  const K = B.audio?.blownKiss;
  return K?.enabled && (D === undefined || isBlownKiss(D)) ? K : null;
}

/** 投げた音の高さ：base（その子の高さ）を、キスの大きさ size で低く */
export function kissPitch(K, base = 1, size = 1) {
  return Math.max(K.pitchMin, base * Math.pow(Math.max(1, size), -K.sizePitch));
}

/**
 * 飛んでいるキス：近づく合図を鳴らす。毎コマ呼ぶ（s.t を進めたあと）。
 * @param {object} c Combat（emit を使う）
 * @param {{t:number,dur:number,fx:number,fy:number,tx:number,ty:number,side?:boolean,cue?:number}} s 飛んでいるキス。cue：鳴らし終えた数
 */
export function kissApproach(c, K, s, pitch = 1) {
  const left = s.dur - s.t;
  const last = K.leftSec.length - 1;
  let step = -1;
  while ((s.cue ?? 0) <= last && left <= K.leftSec[s.cue ?? 0]) { step = s.cue ?? 0; s.cue = step + 1; }
  if (step < 0 || left <= 0 || s.t < K.afterThrowSec) return;   // 投げた音に重なるもの（近くから投げた）は、鳴らさない
  if (s.side && step < last) return;   // 一度に何個も飛んでくるとき、まわりの弾は、最後の合図だけ
  const u = s.t / s.dur;
  c.emit('se', { id: 'kissDrift', tx: s.fx + (s.tx - s.fx) * u, ty: s.fy + (s.ty - s.fy) * u, gain: K.nearGain[step] * (s.side ? K.sideMul : 1), pitch, exact: true, params: { step } });
}
