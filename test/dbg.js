const {SO,db,deck}=require('./setup.js');
const S=SO.newGame([deck,deck],db,{seed:1}); let last='';
while(S.phase!=='over'){ const k=`${S.half}/${S.turn} ${S.phase} a${S.active}`; if(k!==last){console.log(k);last=k;} SO.aiStep(S);}
