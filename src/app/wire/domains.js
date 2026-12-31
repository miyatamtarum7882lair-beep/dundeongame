// File: src/app/wire/domains.js
// 配線：女の子の蜜室の札（2026-12-31。docs/girl-domains.md「効き目が分かるように」）
//   戦闘からの知らせ（battle/combatDomainSense.js）を、画面の右の札（ui/domain/plate.js）へ
import { combat } from '../core.js';
import { domainPlate } from '../gaugeViews.js';

combat.on('domainFire', ({ zone, trait }) => domainPlate.fire(zone, trait));   // 子ごとの効き目が働いた：その行が光る
combat.on('domainTook', ({ zone }) => domainPlate.took(zone));                 // 倍率で、余分に吸われた：数え上がる
