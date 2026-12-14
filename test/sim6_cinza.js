require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw)db[c.id]=c;
const by=(n,cost)=>{const c=raw.find(c=>c.name===n&&(cost==null||c.cost==cost));if(!c)throw n;return c.id};
const mk=(gk,pl,te)=>{const d={gk:by(gk),cards:{}};d.cards[d.gk]=1;for(const [n,c] of pl)d.cards[by(n,c)]=3;for(const [n,k] of te)d.cards[by(n)]=k;return d;};
const C=mk('Takeshi Sugimori',[['Seri Yamagishi'],['Arata Shimozuru'],['Kei Fujimaru'],['Kyo Murobushi'],['Shuichiro Domen'],['Kenya Narukami'],['Densuke Ono']],[['Campo de Força',3],['Escâner Defensivo',3],['Subjulgar',3],['Terremoto',3],['Deslize Mortal',3],['Zona Mortal',3],['Punho Foguete',1]]);
const I=mk('Kojiro Genda',[['Shuichiro Domen'],['Yuto Kido',5],['Wataru Henmi'],['Kenya Narukami'],['Jiro Sakuma',3],['Daiki Jimon'],['Densuke Ono']],[['Subjulgar',3],['Terremoto',3],['Bola Ilusão',3],['Deslize Mortal',2],['Zona Mortal',2],['Pinguim Imperial Nº 2',2],['Mega Barreira Luminosa',2],['Impulso Duplo',2]]);
console.log('cinza',SO.validateDeck(C,db).errs,'imperial',SO.validateDeck(I,db).errs);
const N=+process.argv[2]||60,cnt={};let w=[0,0,0];
for(let g=0;g<N;g++){const S=SO.newGame(g%2?[I,C]:[C,I],db,{seed:g+3});let s=0;while(S.phase!=='over'&&s<9000){if(!SO.aiStep(S)){console.log('stuck',S.phase,JSON.stringify(S.pending));process.exit(1)}s++}
 if(s>=9000){console.log('loop',S.phase,S.log.slice(-10).map(l=>l.msg));process.exit(1)}
 const ic=g%2?1:0;w[S.winner<0?2:(S.winner===ic?1:0)]++;
 for(const l of S.log)for(const k of ['Chute Psíquico','Campo de Força','Escâner Defensivo','Punho Foguete','Kei Fujimaru (+','Kyo Murobushi (+','ao acaso'])if(l.msg.includes(k))cnt[k]=(cnt[k]||0)+1;
 if(g===0&&process.env.DUMP)console.log(S.log.map(l=>l.msg).filter(m=>/Psíquico|Campo de Força|Escâner|Punho|Fujimaru|Murobushi|acaso/.test(m)).join('\n'));}
console.log('[Imperial,Cinza,emp]',w,cnt);
