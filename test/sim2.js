require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw){db[c.id]=c;}
const by=(n,cost)=>raw.find(c=>c.name===n && (cost==null||c.cost==cost)).id;
const A={name:'Raimon',gk:by('Mamoru Endo'),cards:{}};A.cards[A.gk]=1;
for(const n of ['Shishido & Kurimatsu','Ichirota Kazemaru','Heigoro Kabeyama','Ryugo Someoka','Asuka Domon','Ayumu Shorinji','Kusuke Matsuno','Shinichi Handa','Jin Kageno']) A.cards[by(n)]=3; A.cards[by('Shuya Goenji',5)]=3;
A.cards[by('Impacto Dragão')]=3;A.cards[by('Furacão de Fogo')]=3;A.cards[by('O Muro')]=2;A.cards[by('Mão Fantasma')]=2;
const B={name:'Imperial',gk:by('Kojiro Genda'),cards:{}};B.cards[B.gk]=1;
for(const [n,c] of [['Shuichiro Domen'],['Yuto Kido',5],['Wataru Henmi'],['Kenya Narukami'],['Shuji Sakiyama'],['Jiro Sakuma',3],['Daiki Jimon'],['Kazumichi Banjo'],['Masaru Gojo'],['Densuke Ono']]) B.cards[by(n,c)]=3;
for(const [n,k] of [['Subjulgar',2],['Terremoto',2],['Bola Ilusão',2],['Deslize Mortal',1],['Zona Mortal',1],['Pinguim Imperial Nº 2',1],['Mega Barreira Luminosa',1]]) B.cards[by(n)]=k;
console.log(SO.validateDeck(A,db),SO.validateDeck(B,db));
console.log('IMPERIAL_DECK',JSON.stringify(B));
let st={w:[0,0,0],goals:0},used={}; const N=+process.argv[2]||200;
for(let g=0;g<N;g++){ const S=SO.newGame(g%2?[A,B]:[B,A],db,{seed:g+1}); let s=0; while(S.phase!=='over'&&s<6000){ if(!SO.aiStep(S)){console.log('stuck',S.phase,S.pending);break;} s++; }
 if(s>=6000){console.log('loop',S.phase,S.log.slice(-8).map(l=>l.msg));break;}
 const imp=g%2?1:0; st.w[S.winner<0?2:(S.winner===imp?1:0)]++; st.goals+=S.players[0].goals+S.players[1].goals;
 for(const l of S.log){const m=l.msg.match(/(esgot|descart|n[aã]o pode|Pinguim|Zona Mortal|Impulso|Mega Barreira|Gojo|Domen)/i); if(m){used[m[1]]=(used[m[1]]||0)+1;}}
 if(process.env.DUMP) console.log(S.log.map(l=>l.msg).join("\n")); else if(g===0) console.log(S.log.map(l=>l.msg).join("\n").slice(0,3000));}
console.log('[Raimon,Imperial,empate]',st, 'gols/partida', st.goals/N, used);
