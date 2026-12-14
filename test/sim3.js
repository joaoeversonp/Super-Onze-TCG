require('../src/engine.js'); const SO=globalThis.SO;
const raw=require('../data/cartas.json').cartas; const db={}; for(const c of raw){db[c.id]=c;}
const by=(n,cost)=>{const c=raw.find(c=>c.name===n && (cost==null||c.cost==cost)); if(!c) throw n; return c.id;};
const mk=(name,gk,pl,te)=>{const d={name,gk:by(gk),cards:{}};d.cards[d.gk]=1;for(const [n,c] of pl)d.cards[by(n,c)]=3;for(const [n,k] of te)d.cards[by(n)]=k;return d;};
const A=mk('Raimon','Mamoru Endo',[['Shishido & Kurimatsu'],['Ichirota Kazemaru'],['Heigoro Kabeyama'],['Ryugo Someoka'],['Asuka Domon'],['Ayumu Shorinji'],['Kusuke Matsuno'],['Shinichi Handa'],['Jin Kageno'],['Shuya Goenji',5]],[['Impacto Dragão',3],['Furacão de Fogo',3],['O Muro',2],['Mão Fantasma',2]]);
const B=mk('Imperial','Kojiro Genda',[['Shuichiro Domen'],['Yuto Kido',5],['Wataru Henmi'],['Kenya Narukami'],['Shuji Sakiyama'],['Jiro Sakuma',3],['Daiki Jimon'],['Kazumichi Banjo'],['Masaru Gojo'],['Densuke Ono']],[['Subjulgar',2],['Terremoto',2],['Bola Ilusão',2],['Deslize Mortal',1],['Zona Mortal',1],['Pinguim Imperial Nº 2',1],['Mega Barreira Luminosa',1]]);
const C=mk('Azul','Juzo Nata',[['Moe Manga'],['Konomu Geimu'],['Tatsuhito Akeido'],['Hideo Muteki'],['Itsuki Onra'],['Raito Noberu'],['Furan Ken'],['Wataru Sanzu'],['Kenichi Tsukimura'],['Tataru Yatsuhaka'],['Hiroyuki Yukoku']],[['Baque Ultrassônico',1],['Bola Falsa',1],['Chute Fantasmal',2],['Puxada Fantasma',1],['Abraço das Sombras',1],['Cadeado Fantasma',1]]);
for(const d of [A,B,C]) console.log(d.name,SO.validateDeck(d,db).errs);
console.log('BLUE_DECK',JSON.stringify(C));
const N=+process.argv[2]||100; const used={};
for(const [X,Y] of [[A,C],[B,C],[A,B]]){ let w=[0,0,0],goals=0;
for(let g=0;g<N;g++){ const S=SO.newGame(g%2?[X,Y]:[Y,X],db,{seed:g+7}); let s=0; while(S.phase!=='over'&&s<8000){ if(!SO.aiStep(S)){console.log('stuck',S.phase,S.pending);process.exit(1);} s++; }
 if(s>=8000){console.log('loop',S.phase,JSON.stringify(S.pending),S.log.slice(-12).map(l=>l.msg));process.exit(1);}
 const iy=g%2?1:0; w[S.winner<0?2:(S.winner===iy?1:0)]++; goals+=S.players[0].goals+S.players[1].goals;
 if(process.env.DUMP) console.log(S.log.map(l=>l.msg).join('\n'));
 for(const l of S.log){for(const k of ['[Entrada]','[Descarte]','pega','compra 2','vai para o banco','Chute extra','Febre','Dimensão Torcida','finalizada sem gol','custam +','impede','Técnicas nesta','habilidades com custo','bônus do turno','Defendendo sozinho','Contra Artilheiro','Reação','Chance de Ouro'])if(l.msg.includes(k))used[k]=(used[k]||0)+1;}}
console.log(X.name,'x',Y.name,'[X,Y,emp]',w,'gols',goals/N);}
console.log(used);
