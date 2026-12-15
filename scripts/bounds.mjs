import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'node:fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const out = {};
for (const id of fs.readdirSync('_raw')) {
  const f = '_raw/'+id+'/'+id+'.gltf'; if(!fs.existsSync(f)) continue;
  const doc = await io.read(f); const b = getBounds(doc.getRoot().getDefaultScene());
  out[id] = { min:b.min.map(v=>+v.toFixed(3)), max:b.max.map(v=>+v.toFixed(3)), size:b.max.map((v,i)=>+(v-b.min[i]).toFixed(3)) };
}
fs.writeFileSync('scripts/bounds.json', JSON.stringify(out,null,1));
for (const [k,v] of Object.entries(out)) console.log(k, v.size.join(' x '), 'min', v.min.join(','));
