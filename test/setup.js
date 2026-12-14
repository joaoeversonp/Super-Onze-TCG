require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw){db[c.id]=c;}
const byName=n=>raw.find(c=>c.name===n && (n!=='Shuya Goenji'||c.cost==5)).id;
const deck={name:'Raimon',gk:byName('Mamoru Endo'),cards:{}};
deck.cards[deck.gk]=1;
for(const n of ['Shishido & Kurimatsu','Shuya Goenji','Ichirota Kazemaru','Heigoro Kabeyama','Ryugo Someoka','Asuka Domon','Ayumu Shorinji','Kusuke Matsuno','Shinichi Handa','Jin Kageno']) deck.cards[byName(n)]=3;
deck.cards[byName('Impacto Dragão')]=3;deck.cards[byName('Furacão de Fogo')]=3;deck.cards[byName('O Muro')]=2;deck.cards[byName('Mão Fantasma')]=2;
console.log(SO.validateDeck(deck,db));
for(const c of raw){ if(c.kind==='jogador'||c.kind==='goleiro') console.log(c.name, JSON.stringify(SO.parsePlayer(c))); if(c.kind==='tecnica') console.log(c.name, JSON.stringify(SO.parseTech(c)));}
module.exports={SO,db,deck};
