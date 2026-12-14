require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw){db[c.id]=c;}
const byName=n=>raw.find(c=>c.name===n && (n!=='Shuya Goenji'||c.cost==5)).id;
const deck={name:'Raimon',gk:byName('Mamoru Endo'),cards:{}};
deck.cards[deck.gk]=1;
for(const n of ['Shishido & Kurimatsu','Shuya Goenji','Ichirota Kazemaru','Heigoro Kabeyama','Ryugo Someoka','Asuka Domon','Ayumu Shorinji','Kusuke Matsuno','Shinichi Handa','Jin Kageno']) deck.cards[byName(n)]=3;
deck.cards[byName('Impacto Dragão')]=3;deck.cards[byName('Furacão de Fogo')]=3;deck.cards[byName('O Muro')]=2;deck.cards[byName('Mão Fantasma')]=2;
console.log(SO.validateDeck(deck,db));
for(const c of raw){ if(c.kind==='jogador'||c.kind==='goleiro') console.log(c.name, JSON.stringify(SO.parsePlayer(c))); if(c.kind==='tecnica') console.log(c.name, JSON.stringify(SO.parseTech(c)));}
let stats={w:[0,0,0],goals:0,ot:0}; const N=+process.argv[2]||200;
for(let g=0;g<N;g++){ const S=SO.newGame([deck,deck],db,{seed:g+1}); let steps=0; while(S.phase!=='over'&&steps<5000){ if(!SO.aiStep(S)) {console.log('stuck',S.phase);break;} steps++; }
 if(steps>=5000){console.log('loop',S.phase,S.log.slice(-5));break;}
 stats.w[S.winner<0?2:S.winner]++; stats.goals+=S.players[0].goals+S.players[1].goals; if(S.ot)stats.ot++;
 if(g===0) console.log(S.log.map(l=>l.msg).join('\n'));}
console.log(stats, 'gols/partida', stats.goals/N);
