// 64칸 도안과 별도로 그리는 장식. 저장하는 값은 부위별 상품 번호뿐이다.
;(()=>{
  const colors={k:'#532e53',g:'#64c96b',l:'#b8fa79',d:'#277762',w:'#fffbe1',p:'#ff6383',
    r:'#bd315e',a:'#ffb3b0',y:'#ffda4d',o:'#eb842e',v:'#8c65d9',b:'#9de7ff'}
  const pixels={
    sprout:[
      '...........kkkkk',
      '..........kllllk',
      'kkkkk....kllgggk',
      'klllgk..klgggdk.',
      'klggggkkggdddk..',
      '.kggddgkgdkkk...',
      '..kkkddgdkk.....',
      '.....kkgk.......',
      '......kgk.......',
      '......kdk.......',
      '.....kkkkk......'],
    ribbon:[
      '..kkkk.......kkkk..',
      '.kappkk.....kkppak.',
      'kawppppk...kppppwak',
      'kapppprkkkkkrppppak',
      'kppprrkaappkrrppppk',
      'kpppppkppprkppppppk',
      'krppprkprrrkrpppprk',
      '.krrrkppkkkppkrrrk.',
      '..kkkpppk.krppkkk..',
      '...kppprk.krpppk...',
      '..krrkkkk.kkkkrrk..',
      '..kk...........kk..'],
    crown:[
      '.........k.........',
      '........kwk........',
      '.......kyyyk.......',
      '.kk....koyok....kk.',
      'kwyk..kyyyyyk..kywk',
      'kyyykkyyyyyyykkyyyk',
      '.koyyyykpppkyyyyok.',
      '.kyyyyykpwrkyyyyyk.',
      '.koyyyyykrkyyyyyok.',
      '..koooooooooooook..',
      '..kwwyyyyyyyyyyyk..',
      '..kkkkkkkkkkkkkkk..'],
    star:['....k....','...kwk...','...kyk...','..kyyyk..','kwwyyyook','..kyyok..','...kok...','...kyk...','....k....'],
    heart:['.kkk.kkk.','kappkpppk','kwapppppk','kappppprk','.kpppprk.','..kpprk..','...krk...','....k....'],
    crescent:['...kkkkk..','..kyyyyk..','.kyywkk...','kyywkk....','kyywk.....','kyywk....k','koyywk..kw','.koyyykkyk','..koyyyyk.','...kkkkk..']
  }
  function stamp(ctx,key,x,y){
    const rows=pixels[key]
    const left=Math.round(x-rows[0].length/2),top=Math.round(y-rows.length/2)
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++){
        if(row[i]==='.')continue
        ctx.fillStyle=colors[row[i]]
        ctx.fillRect(left+i,top+j,1,1)
      }
    })
  }
  function gleam(ctx,x,y,c){
    ctx.fillStyle=colors[c]
    ctx.fillRect(x-2,y,5,1);ctx.fillRect(x,y-2,1,5)
    ctx.fillStyle=colors.w;ctx.fillRect(x,y,1,1)
  }
  function paint(ctx,outfit,body,eyes){
    if(!outfit)return
    const {head,aura}=outfit
    ctx.save()
    if(aura==='spark'){
      stamp(ctx,'star',8,24);stamp(ctx,'star',55,41)
      gleam(ctx,12,46,'o');gleam(ctx,53,15,'y');gleam(ctx,59,21,'w')
    }else if(aura==='hearts'){
      stamp(ctx,'heart',9,39);stamp(ctx,'heart',54,18)
      gleam(ctx,6,30,'p');gleam(ctx,59,29,'p');gleam(ctx,15,47,'a')
    }else if(aura==='moon'){
      stamp(ctx,'crescent',53,14)
      for(let i=0;i<24;i++){
        const t=i*Math.PI/23
        ctx.fillStyle=i%3?colors.v:colors.b
        ctx.fillRect(Math.round(31-29*Math.cos(t)),Math.round(38+14*Math.sin(t)+6*Math.cos(t)),2,2)
      }
      gleam(ctx,10,20,'v');gleam(ctx,14,46,'b');gleam(ctx,49,51,'w')
    }
    if(['sprout','ribbon','crown'].includes(head)){
      const x=eyes?.x??body?.x??32
      const anchor=Math.min((body?.top??13)+3,(eyes?.top??20)-2)
      stamp(ctx,head,Math.max(10,Math.min(54,x+(head==='ribbon'?8:0))),Math.max(6,anchor-6))
    }
    ctx.restore()
  }
  function icon(ctx,sku){
    ctx.clearRect(0,0,24,24)
    const motif={spark:'star',hearts:'heart',moon:'crescent'}[sku]
    if(motif){
      stamp(ctx,motif,12,12)
      gleam(ctx,5,5,'v');gleam(ctx,19,18,'o')
    }else if(Object.hasOwn(pixels,sku))stamp(ctx,sku,12,12)
  }
  globalThis.ChewWear={paint,icon}
})()
