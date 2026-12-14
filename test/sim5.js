require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw)db[c.id]=c;
const by=(n,cost)=>{const c=raw.find(c=>c.name===n&&(cost==null||c.cost==cost));if(!c)throw n;return c.id};
const mk=(gk,pl,te)=>{const d={gk:by(gk),cards:{}};d.cards[d.gk]=1;for(const [n,c] of pl)d.cards[by(n,c)]=3;for(const [n,k] of te)d.cards[by(n)]=k;return d;};
const V=mk('Hyogo Inokuchi',[['Kame Leon'],['Chita Suizenji'],['Shoma Hebimaru'],['Seiji Owashi'],['Noboru Saruta'],['Ryota Tori'],['Ko Shishio']],[['Ataque do Condor',3],['Super Tatu',3],['Acelerador Turbo',3],['Tomada Rápida',3],['Chute Tarzan',3],['Deslize Veloz',3],['Giro Atômico',1]]);
const R=mk('Mamoru Endo',[['Shishido & Kurimatsu'],['Ichirota Kazemaru'],['Heigoro Kabeyama'],['Ryugo Someoka'],['Asuka Domon'],['Ayumu Shorinji'],['Kusuke Matsuno'],['Shinichi Handa'],['Jin Kageno'],['Shuya Goenji',5]],[['Impacto Dragão',2],['O Muro',2],['Mão Fantasma',2],['Recrutamento',2],['Avanço Escaldante',2]]);
console.log(SO.validateDeck(V,db).errs,SO.validateDeck(R,db).errs);
console.log('SELVAGEM',JSON.stringify(V));
const N=+process.argv[2]||60,cnt={};let w=[0,0,0];
for(let g=0;g<N;g++){const S=SO.newGame(g%2?[R,V]:[V,R],db,{seed:g+11});let s=0;while(S.phase!=='over'&&s<9000){if(!SO.aiStep(S)){console.log('stuck',S.phase,JSON.stringify(S.pending));process.exit(1)}s++}
 if(s>=9000){console.log('loop',S.phase,JSON.stringify(S.pending),S.log.slice(-10).map(l=>l.msg));process.exit(1)}
 const iv=g%2?1:0;w[S.winner<0?2:(S.winner===iv?1:0)]++;
 if(process.env.DUMP)console.log(S.log.map(l=>l.msg).join('\n'));
 for(const l of S.log)for(const k of ['Ataque do Condor','Super Tatu','Acelerador Turbo','Tomada Rápida','Chute Tarzan','Deslize Veloz','entra no ataque','entra no bloqueio','o goleiro entra na defesa','Garra Selvagem','vai do banco para a linha','Hebimaru','Seiji Owashi'])if(l.msg.includes(k))cnt[k]=(cnt[k]||0)+1}
console.log('[Raimon,Selvagem,emp]',w,cnt);
