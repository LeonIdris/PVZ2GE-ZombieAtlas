export function setup(ctx) {
  const engine = ctx.unsafe?.engine ?? ctx.engine
  const load = name => engine.getSystemModule('chunks:///_virtual/' + name + '.ts')
  let lastPlayer, lastProps, lastSize, hooked, busy=false, warned=false
  function check(force=false) {
   if (busy) return
   busy=true
   try {
    const pp=engine.getAllPlayerProperties?.() ?? load('PlayerProperties')?.AllPlayerProperties
    if (!pp) return
    if (hooked!==pp && ctx.unsafe?.hooks?.wrapMethod && typeof pp.getZombieKilledByID==='function') {
     hooked=pp
     try { ctx.unsafe.hooks.wrapMethod({target:pp,methodName:'getZombieKilledByID',handler({args,callNext}){
      check()
      return callNext(...args)
     }}) } catch(err) { ctx.log?.warn?.(String(err)) }
    }
    const p=pp.currentPlayer
    if (!p || !Array.isArray(pp.allPlayers) || !pp.allPlayers.includes(p) ||
        typeof pp.savePP!=='function') return
    const mod=load('Zombies')
    const rows=mod?.zombies?.zombieRes?.ZombieFeatures
    const ids=mod?.ZombieEnum
    const size=rows?.length || ids?.zombieAmount
    if (!Number.isSafeInteger(size) || size<=0) return
    if (!force && p===lastPlayer && p.zombieProps===lastProps && size===lastSize) return
    const keys=new Set()
    for(let i=0;i<size;i++){
     const key=rows?.[i]?.CODENAME ?? ids?.[i]
     if(typeof key==='string' && /^[a-zA-Z0-9_]+$/.test(key) && !(key in Object.prototype)) keys.add(key)
    }
    if(!keys.size) return
    const props=p.zombieProps ?? {}
    const prev=[]
    for(const k of keys){
     const r=props[k]
     if(r==null || r.progress<2 || r.progress==null) prev.push([k,r,r?.progress])
    }
    if(prev.length){
     const original=p.zombieProps
     try {
      p.zombieProps=props
      for(const [k,r] of prev) {
       if(r==null) props[k]={progress:2}
       else r.progress=2
      }
      pp.savePP()
     } catch(err) {
      for(const [k,r,v] of prev){
       if(r==null) delete props[k]
       else if(v===undefined) delete r.progress
       else r.progress=v
      }
      p.zombieProps=original
      throw err
     }
    }
    lastPlayer=p; lastProps=props; lastSize=size
    if(prev.length) ctx.ui?.toast?.('已补齐 '+prev.length+' 项僵尸记录')
   } catch(err) {
    if(!warned){warned=true;ctx.log?.warn?.('ZombieAtlas: '+String(err))}
   } finally {busy=false}
  }
  check()
  ctx.events?.on?.('scene:after-launch',()=>check(true))
  let frames=0
  ctx.clock.onTick(()=>{if(++frames%30===0) check(frames%600===0)})
 }
export default {setup}
