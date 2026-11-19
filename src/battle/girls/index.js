// File: src/battle/girls/index.js
// 女の子ごとのしくみの一覧。新しい子は、battle/girls/<子のID>.js を作って、ここに足す
import { thiefKit } from './thiefChan.js';
import { kissKit } from './kissDevil.js';
import { peachKit } from './peachGal.js';
import { maidKit } from './jitoMaid.js';
import { sweetKit } from './sweetOnee.js';
import { sisterKit } from './fallenSister.js';
import { dancerKit } from './fallenDancer.js';
import { impKit } from './pinkBreathImp.js';
import { succKit } from './bustSuccubus.js';
import { plumpKit } from './plumpGal.js';

export const GIRL_KITS = {
  thiefChan: thiefKit,
  kissDevil: kissKit,
  peachGal: peachKit,
  jitoMaid: maidKit,
  sweetOnee: sweetKit,
  fallenSister: sisterKit,
  fallenDancer: dancerKit,
  pinkBreathImp: impKit,
  bustSuccubus: succKit,
  plumpGal: plumpKit
};
