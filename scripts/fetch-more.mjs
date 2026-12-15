
import fs from 'node:fs/promises'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const IDS = process.argv.slice(2);
const j = async (u) => { const r = await fetch(u); if(!r.ok) throw new Error(u+' '+r.status); return r.json(); };
async function dl(url, dest) { await fs.mkdir(path.dirname(dest), {recursive:true}); try { await fs.access(dest); return; } catch {} for (let i=0;i<4;i++){ try { const r = await fetch(url); if(!r.ok) throw new Error(r.status); await fs.writeFile(dest, Buffer.from(await r.arrayBuffer())); return; } catch(e){ if(i==3) throw e; await new Promise(r=>setTimeout(r,1000)); } } }
const mf = JSON.parse(await fs.readFile('public/assets/ASSETS.json','utf8'));
for (const id of IDS) {
  try {
    const [files, info] = await Promise.all([j('https://api.polyhaven.com/files/'+id), j('https://api.polyhaven.com/info/'+id)]);
    const g = (files.gltf['1k']||files.gltf['2k']).gltf; const dir = path.join('_raw', id);
    await dl(g.url, path.join(dir, id+'.gltf')); for (const [rel, f] of Object.entries(g.include)) await dl(f.url, path.join(dir, rel));
    execFileSync('npx', ['gltf-transform','optimize', path.join(dir,id+'.gltf'), 'public/assets/models/'+id+'.glb', '--compress','meshopt','--texture-compress','webp','--texture-size','1024'], {stdio:'pipe'});
    if (!mf.models.find(m=>m.id===id)) mf.models.push({id, name:info.name, authors:Object.keys(info.authors), license:'CC0', url:'https://polyhaven.com/a/'+id, polycount:info.polycount, path:'assets/models/'+id+'.glb'});
    console.log('ok', id, (await fs.stat('public/assets/models/'+id+'.glb')).size);
  } catch(e) { console.log('HATA', id, String(e).slice(0,200)); }
}
mf.models.sort((a,b)=>a.id.localeCompare(b.id)); await fs.writeFile('public/assets/ASSETS.json', JSON.stringify(mf,null,2));
