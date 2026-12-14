import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_MOTIONS,PLAYER_ACTION_SECONDS,PLAYER_IMPACT_SECONDS,skillMotion,playerMotionPose} from '../js/data/skill-motions.js';
import {SKILLS} from '../js/data/skills.js';
import {CHARS,CHAR_ANGLES,actionDur,frameAt,hitTimes} from '../js/data/chars.js';
import {drawHeroSheet,preloadHeroActions,heroFrame} from '../js/game/hero-sheets.js';
import {charFiles} from '../js/game/chars.js';
import {Game} from '../js/game/game.js';
import {CLASSES} from '../js/data/classes.js';

globalThis.Image=class{set src(url){this.url=url;queueMicrotask(()=>this.onload());}};
const context=()=>({draws:[],transforms:[],save(){},restore(){},translate(...v){this.transforms.push(['translate',...v]);},rotate(...v){this.transforms.push(['rotate',...v]);},scale(){assert.fail('motion must never resize or mirror character artwork');},drawImage(...v){this.draws.push(v);}});

test('all current skills choose a compatible motion, keeping the dedicated shield charge',()=>{
 for(const sk of Object.values(SKILLS)){
  const motion=skillMotion(sk);
  for(const [key,ch] of Object.entries(CHARS).filter(([,c])=>c.classId===sk.classId)){
   assert.ok(ch.actions[motion],`${sk.id}/${key}`);
   assert.ok(['normal','skill'].includes(ch.actions[motion].source));
  }
 }
 assert.equal(skillMotion(SKILLS.shield_bash),'shield_bash');
 assert.equal(skillMotion(SKILLS.heal),'motion_heal');
 assert.equal(skillMotion(SKILLS.meditation),'motion_heal');
 assert.equal(skillMotion(SKILLS.iron_wall),'motion_guard');
 assert.equal(skillMotion(SKILLS.quake),'motion_leap');
 assert.equal(skillMotion(SKILLS.whirl_slash),'motion_sweep');
 assert.equal(skillMotion(SKILLS.triple_shot),'motion_shoot');
});

test('eight 80ms motion keys align damage and recovery independently of the 15 image frames',()=>{
 for(const key of Object.keys(CHARS))for(const [name,motion] of Object.entries(PLAYER_MOTIONS)){
  assert.equal(actionDur(key,name),PLAYER_ACTION_SECONDS);
  assert.equal(motion.frames.length,8);assert.equal(motion.durations.length,8);
  assert.deepEqual(hitTimes(key,name),[PLAYER_IMPACT_SECONDS]);
  for(let i=0;i<8;i++)assert.equal(frameAt(key,name,i*.08+.001),motion.frames[i]);
  assert.equal(frameAt(key,name,3),7,'recovery holds instead of looping');
  assert.deepEqual(playerMotionPose(name,PLAYER_ACTION_SECONDS),{lift:0,reach:0,lean:0});
 }
 assert.ok(playerMotionPose('motion_leap',.24).lift < -8);
 assert.equal(playerMotionPose('motion_guard',.24).lift,2);
});

test('all 40 skills draw their own 15 frames in all eight directions for each appearance',async()=>{
 for(const [key,ch] of Object.entries(CHARS)){
  await preloadHeroActions(ch);
  const clips=new Set(),cells=new Set();
  for(const id of CLASSES[ch.classId].skills)for(let row=0;row<8;row++)for(let f=0;f<15;f++){
   const q=(f+.5)/15;
   const t=id==='shield_bash'?(q<.5?q*.64:.32+(q-.5)*1.36):q;
   const ctx=context(),state={classId:ch.classId,gender:ch.gender,castAction:skillMotion(SKILLS[id]),castSkillId:id,cast:1-t,facing:{x:Math.cos(CHAR_ANGLES[row]),y:Math.sin(CHAR_ANGLES[row])}};
   drawHeroSheet(ctx,80,109,{...state,equipment:{weapon:'steel_blade',shield:'orb_5'}});
   assert.equal(ctx.draws.length,1);
   const [sheet,sx,sy,sw,sh,,,dw,dh]=ctx.draws[0];
   assert.ok(sheet.url.endsWith(charFiles(key)[1]));
   const frame=heroFrame(state);
   assert.equal(frame.column,f);
   assert.equal(frame.skill,ch.skills[id]);
   assert.deepEqual([sw,sh],[dw,dh]);
   cells.add(sx+','+sy);clips.add(frame.skill);
   const bare=context();drawHeroSheet(bare,80,109,{...state,equipment:{}});
   assert.deepEqual(bare.draws,ctx.draws);assert.deepEqual(bare.transforms,ctx.transforms);
  }
  assert.equal(clips.size,8);assert.equal(cells.size,8*8*15);
 }
});

function fixture(classId){
 const ch={classId,level:50,stats:CLASSES[classId].baseStats,mp:100,hp:100,maxHp:100},ent={x:0,y:0,facing:{x:1,y:0}},u={char:ch,ent,buffs:[],cooldowns:{}},g=Object.create(Game.prototype),calls=[];
 Object.assign(g,{time:1,char:ch,player:ent,leader:u,monsters:[],effects:[],pending:[],mouse:{left:true,mode:'move',wx:8,wy:8},derived:()=>({attack:10}),world:{hasLineOfSight:()=>true},floatText(){},fx(...a){calls.push(['fx',...a]);},skillHit(...a){calls.push(['hit',...a]);},damageMonster(...a){calls.push(['damage',...a]);},aggro(){}});
 return {g,u,ch,ent,calls};
}
test('real basic attacks and missiles release on the fourth phase without changing the one-second cooldown',()=>{
 const random=Math.random;Math.random=()=>0;
 try{for(const classId of Object.keys(CLASSES)){
  const {g,u,ent,calls}=fixture(classId),target={x:1,y:0};
  assert.equal(g.tryBasicAttack(u,target),true);
  assert.equal(ent.attackAnim,.64);assert.equal(ent.nextBasicAttackAt,2);
  assert.equal(g.tryBasicAttack(u,target),false);
  if(g.effects.length)assert.equal(g.effects[0].t,-.32);
  const damage=calls.find(c=>c[0]==='damage');assert.ok(damage[4]>=.32);
 }}finally{Math.random=random;}
});
test('targeted and self skills select their own clocks; failed healing starts no motion',()=>{
 for(const [classId,id] of [['mage','fire_bolt'],['elf','triple_shot'],['knight','power_strike'],['warrior','quake']]){
  const {g,u,ent,calls}=fixture(classId),target={x:1,y:0,radius:.3};g.monsters=[target];g.castTargetSkill(SKILLS[id],target,u);
  assert.equal(ent.castAction,skillMotion(SKILLS[id]));assert.equal(ent.castSkillId,id);assert.equal(ent.castAnim,.64);
  assert.ok(Math.abs(ent.skillMotionUntil-1.64)<1e-9);assert.equal(ent.moving,false);
  assert.deepEqual(ent.motionFacing,ent.facing);
  if(g.effects.length)assert.equal(g.effects[0].t,-.32);
  assert.ok(calls.find(c=>c[0]==='hit')[6]>=.32);
 }
 const {g,u,ent,ch}=fixture('priest');g.party=[];
 g.castSelfSkill(SKILLS.heal,u);assert.equal(ent.castAnim,undefined);assert.equal(ch.mp,100);
 ch.hp=1;g.castSelfSkill(SKILLS.heal,u);assert.equal(ent.castAction,'motion_heal');assert.equal(ent.castAnim,.64);
});
test('leader and mercenary finish their planted cast or attack before movement resumes',()=>{
 for(const kind of ['castAnim','attackAnim']){
  const {g,u,ent}=fixture('knight');ent[kind]=.64;
  ent.moveTarget={x:8,y:8};g.navigate=()=>assert.fail('must stay planted during motion');
  g.updatePlayer(.05);assert.equal(ent.x,0);assert.equal(ent.y,0);
  g.mercAI(u,0,.05);assert.equal(ent.moving,false);
 }
});
