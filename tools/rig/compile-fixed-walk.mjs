// Offline atlas build. Existing pixels only, no runtime image processing for heroes.
// Run from a full checkout with sharp installed. See FIXED-APPEARANCE.md.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { CHARS, CHAR_ORIGIN, CHAR_CELL as C } from '../../js/data/chars.js';

const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../../', import.meta.url));
const BASE = '8cba0f4c68fef6bc4eba54ccd2072cd9f6c9e545';
const CARRY = '7db656562b46760ca64a2882a755f8b287f61ef0';
const BOOTS = '15926be51638bfa214239e80f1f6691a61e8d790';
const W = C * 8, ground = CHAR_ORIGIN[1] - 1;
const path = (key, name) => 'assets/chars/' + key + '/' + name + '.webp';

async function source(ref, key, name) {
  const file = path(key, name);
  // A pre-extracted source tree is useful on build hosts without a Git checkout.
  const bytes = process.argv[2] ? readFileSync(join(process.argv[2], ref, file))
    : execFileSync('git', ['show', ref + ':' + file], { cwd: root });
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W || info.height !== (name === 'idle' ? C : W)) throw Error(file);
  return data;
}

function pixel(x, y) { return 4 * (y * W + x); }
function brightness(r, g, b) { return .299 * r + .587 * g + .114 * b; }

// Use the same class + gender palette for every pose. Match midtones as well
// as hue so gold trim doesn't become gray and the original dark outline survives.
function paletteLookup(idle, src) {
  function histogram(img) {
    const bins = new Uint32Array(256);
    for (let p = 0; p < img.length; p += 4) if (img[p+3] >= 128)
      bins[Math.round(brightness(img[p],img[p+1],img[p+2]))]++;
    const total = bins.reduce((a,b)=>a+b);
    let n=0;
    return Array.from(bins, count => { const mid=(n+count/2)/total; n+=count; return mid; });
  }
  const target=histogram(idle), input=histogram(src);
  const levels=input.map((v,i)=>{
    let j=0;
    while (j < 255 && target[j] < v) j++;
    return Math.max(-26, Math.min(26, j-i)) * .72;
  });
  const palette = new Map(), cache = new Map();
  for (let p=0;p<idle.length;p+=4) if (idle[p+3]) {
    const r=idle[p],g=idle[p+1],b=idle[p+2];
    palette.set(idle.readUInt32LE(p),[r,g,b,brightness(r,g,b)]);
  }
  return (img,p) => {
    const r=img[p],g=img[p+1],b=img[p+2], code=(r<<16)|(g<<8)|b;
    if (cache.has(code)) return cache.get(code);
    const l=brightness(r,g,b), delta=levels[Math.round(l)];
    let best=Infinity, value;
    for(const [color,[cr,cg,cb,cl]] of palette){
      const d=(cr-r-delta)**2 + (cg-g-delta)**2 + (cb-b-delta)**2 + 2*(cl-l-delta)**2;
      if (d < best) { best=d; value=color; }
    }
    cache.set(code,value);
    return value;
  };
}

// The rear sword, fingers and red waist panels of the fixed carry stay intact.
// Use the complete greave track from the same warrior, below the belt only.
// Source bounds exclude the retired pose's blade and scabbard on either side.
function restoreGreaves(src, boots, female) {
  for (let frame=0;frame<8;frame++) {
    const start=frame*C;
    // Alternate the leading greave after four contacts. Only the matching
    // pair of boots is exchanged, never the actor, weapon or direction.
    const step = (female ? [0,1,5,6] : [1,0,5,6])[frame % 4];
    const swap = (frame >= 4) !== female;
    // The receding boot is planted at the hand-off and lifts at mid-stride.
    const swing = [-3, 0, 2, 0][frame % 4];
    for (let y=87;y<111;y++) for (let x=66;x<=94;x++) {
      const p=pixel(start+x,y);
      if (y>=96) src.writeUInt32LE(0,p);
      const sourceX = swap ? 160-x : x;
      if (sourceX<(female?72:70) || sourceX>88 || y>ground) continue;
      const rear = female ? sourceX < 78 : sourceX > 80;
      const q=pixel(step*C+sourceX,y+(female?3:5)+(rear?swing:0));
      if (boots[q+3] && (y>=95 || src[p+3]<128)) src.writeUInt32LE(boots.readUInt32LE(q),p);
    }
  }
}

// Ignore isolated matte specks below the hem when finding planted feet.
// Do not delete detached accessories, weapon trails or spell particles.
function walkContact(src, at) {
  const seen = new Uint8Array(C*C);
  let bottom=-1;
  for(let y=1;y<C-1;y++) for(let x=1;x<C-1;x++){
    const n=y*C+x;
    if(seen[n] || src[at(x,y)+3]<128)continue;
    const group=[n];
    seen[n]=1;
    for(let i=0;i<group.length;i++){
      const p=group[i];
      for(const next of [p-C-1,p-C,p-C+1,p-1,p+1,p+C-1,p+C,p+C+1]){
        if(seen[next])continue;
        const nx=next%C, ny=Math.floor(next/C);
        if(nx<0 || nx>=C || ny<0 || ny>=C || src[at(nx,ny)+3]<128)continue;
        if(nx===0 || nx===C-1 || ny===0 || ny===C-1)throw Error('Walk touches cell edge');
        seen[next]=1;
        group.push(next);
      }
    }
    if(y>=85 && group.length<=9){
      for(const p of group)src[at(p%C,Math.floor(p/C))+3]=0;
    } else {
      for (const p of group)bottom=Math.max(bottom,Math.floor(p/C));
    }
  }
  return bottom;
}

for (const [key, info] of Object.entries(CHARS)) {
  const idle = await source(BASE,key,'idle');
  for (const action of ['fixed-walk','normal','skill']) {
    const walk = action === 'fixed-walk';
    // Restore the original one-handed swords and the purple staff/orb.
    const carry = walk && ['knight','mage'].includes(info.classId);
    const src = carry ? await source(CARRY,key,'walk') : await source(BASE,key,action);
    if (walk && info.classId==='warrior')
      restoreGreaves(src,await source(BOOTS,key,'walk'),key==='warrior_female');
    const color = paletteLookup(idle,src);
    const out = Buffer.alloc(W*W*4);
    for (let row=0;row<8;row++) for(let col=0;col<8;col++){
      const at=(x,y)=>pixel(col*C+x,row*C+y);
      let foot=walk?walkContact(src,at):-1;
      if(!walk)for(let y=0;y<C;y++)for(let x=0;x<C;x++)if(src[at(x,y)+3]>=128)foot=y;
      if(foot<0)throw Error('Empty pose '+key+'/'+action+'/'+row+'/'+col);
      // All walking contacts share the idle baseline. Combat uses a constant
      // strip offset to preserve lunges and intentionally airborne poses.
      const shift=walk ? ground-foot : -2;
      for(let y=0;y<C;y++)for(let x=0;x<C;x++){
        const p=at(x,y);
        if(src[p+3]<128)continue;
        if(x===0 || x===C-1 || y+shift<1 || y+shift>=C-1)throw Error('Clipped pose '+key);
        out.writeUInt32LE(color(src,p),at(x,y+shift));
      }
    }
    await sharp(out,{raw:{width:W,height:W,channels:4}}).webp({lossless:true,effort:4})
      .toFile(join(root,path(key,action)));
  }
  console.log(key);
}

