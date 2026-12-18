// 작은 창과 플러그인이 똑같은 도안만 받아들인다. 도안에는 코드, 주소, 경로가 없다.
(() => {
  const layers = ['tail','feet','ears','body','eyes','charm','spark'];
  function parse(art) {
    if (!/^[가-힣]{2,10}$/u.test(art?.title) || typeof art.title !== 'string' ||
        !Array.isArray(art.colors) || art.colors.length < 6 || art.colors.length > 24 ||
        !art.colors.every(c=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c))) throw Error('색상 오류');
    const result = {title:art.title, colors:art.colors};
    let count = 0;
    for (const key of layers) {
      if (!Array.isArray(art[key]) || (!art[key].length && ['eyes','body'].includes(key))) throw Error('부위 누락');
      result[key] = art[key].map(row=>{
        if (++count>240 || typeof row!=='string' || !/^[roROpP](?: [0-9]{1,2}){5,41}$/.test(row)) throw Error('도형 오류');
        const [color,...xy]=row.slice(2).split(' ').map(Number);
        const kind=row[0].toLowerCase();
        if (color>=art.colors.length || xy.some(n=>n>64) || xy.length%2 ||
            (kind==='p' ? xy.length<6 : xy.length!==4 || !xy[2] || !xy[3])) throw Error('좌표 오류');
        return row;
      });
    }
    return result;
  }
  function raster(rows, colors) {
    if(!rows.length)return null;
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=64;
    const ctx=sheet.getContext('2d');
    let left=64,top=64,right=0,bottom=0;
    function paint(kind,[x,y,a,b,...rest]) {
      ctx.beginPath();
      if(kind==='o')ctx.ellipse(x,y,a,b,0,0,(2*Math.PI));
      if(kind==='r')ctx.rect(x,y,a,b);
      if(kind==='p'){
        ctx.moveTo(x,y);ctx.lineTo(a,b);
        for(let i=0;i<rest.length;i+=2)ctx.lineTo(rest[i],rest[i+1]);
        ctx.closePath();
      }
      // 경계 픽셀의 중심이 도형 안에 있을 때만 칠해 도트의 선을 또렷하게 유지한다.
      const mirror=ctx.getTransform().a<0;
      for(let y=0;y<64;y++)for(let x=0;x<64;x++){
        const px=mirror?63-x:x;
        if(!ctx.isPointInPath(px+.5,y+.5))continue;
        ctx.fillRect(x,y,1,1);
        left=Math.min(left,px);right=Math.max(right,px+1);
        top=Math.min(top,y);bottom=Math.max(bottom,y+1);
      }
    }
    for(const row of rows){
      const [color,...points]=row.slice(2).split(' ').map(Number);
      ctx.fillStyle=colors[color];
      const kind=row[0].toLowerCase();
      paint(kind,points);
      if(kind!==row[0]){
        ctx.save();ctx.translate(64,0);ctx.scale(-1,1);
        paint(kind,points);ctx.restore();
      }
    }
    if(bottom<=top)return null;
    return {sheet,top,height:bottom-top,x:(left+right)/2,y:(top+bottom)/2};
  }

  globalThis.ChewRender = {raster,layers,parse};
})();
