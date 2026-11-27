'use strict';
const {ORIGIN}=require('./security.cjs');
const {prefs}=require('./store.cjs');
const CHANNELS=Object.freeze({load:'mr:preferences:load',save:'mr:preferences:save'});
function authorized(event,win){
  try{return !!win&&!win.isDestroyed()&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame&&event.senderFrame.url===ORIGIN;}catch{return false;}
}
function createHandlers(store,getWindow){
  function guard(event,fn){
    if(!authorized(event,getWindow()))return {ok:false,error:'Origem não autorizada.'};
    try{return {ok:true,value:fn()};}catch{return {ok:false,error:'Não foi possível acessar as preferências.'};}
  }
  return {
    load:(event,...args)=>guard(event,()=>{if(args.length!==1)throw Error('Argumentos inválidos.');return store.initPreferences(prefs(args[0]));}),
    save:(event,...args)=>guard(event,()=>{if(args.length!==1)throw Error('Argumentos inválidos.');return store.savePreferences(prefs(args[0]));})
  };
}
module.exports={CHANNELS,authorized,createHandlers};
