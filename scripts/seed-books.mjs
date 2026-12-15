
import fs from 'node:fs';
const defs = {
 alice: 'CHAPTER I.\r\nDown the Rabbit-Hole', sherlock: 'To Sherlock Holmes she is always', gurur: 'It is a truth universally acknowledged', frankenstein: 'You will rejoice to hear', dracula: '3 May. Bistritz', dorian: 'The studio was filled with the rich odour', donusum: 'One morning, when Gregor Samsa', mobydick: 'Call me Ishmael', zamanmakinesi: 'The Time Traveller (for so it will be convenient'
};
for (const [slug, marker] of Object.entries(defs)) {
  const raw = fs.readFileSync('public/seed/'+slug+'.raw','utf8').replace(/\r/g,'');
  let i = raw.indexOf(marker.replace(/\r/g,'')); if (i<0) { console.log('marker yok', slug); i = raw.indexOf('*** START'); i = raw.indexOf('\n', i); }
  let t = raw.slice(i, i+42000); const cut = t.lastIndexOf('\n\n'); if (cut>20000) t = t.slice(0,cut);
  fs.writeFileSync('public/seed/'+slug+'.txt', t.trim()+'\n'); fs.unlinkSync('public/seed/'+slug+'.raw'); console.log(slug, t.length);
}
