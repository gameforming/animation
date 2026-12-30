/* FrameForge 2D — interactive browser-only animation editor */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('sceneCanvas'), ctx = canvas.getContext('2d'), wrap = $('canvasWrap');
  const preview = $('previewCanvas'), pctx = preview.getContext('2d');
  const W = 2600, H = 1500, OUT_W = 1280, OUT_H = 720;
  const S = {
    objects: [], assets: [], selected: null, tool: 'select', frame: 1, total: 120, fps: 24,
    camera: { x: 660, y: 390, zoom: 1, keys: [] }, zoom: 1, panX: 0, panY: 0,
    color: '#f4f6fb', brush: 12, drawing: null, drag: null, space: false,
    playing: false, playAt: 0, playFrame: 1, previewOpen: false
  };
  const id = () => 'layer_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const clone = x => JSON.parse(JSON.stringify(x));
  const picked = () => S.objects.find(o => o.id === S.selected) || null;
  const msg = t => { $('statusMessage').textContent = t; $('saveState').textContent = 'Unsaved changes'; };
  const toast = t => { msg(t); $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').classList.remove('show'), 1700); };
  function metrics() {
    const r = wrap.getBoundingClientRect();
    const scale = Math.min((r.width - 80) / W, (r.height - 80) / H) * S.zoom;
    return { scale, ox: (r.width - W * scale) / 2 + S.panX, oy: (r.height - H * scale) / 2 + S.panY };
  }
  function worldAt(sx, sy) { const m = metrics(); return { x: (sx - m.ox) / m.scale, y: (sy - m.oy) / m.scale }; }
  function setTool(tool) {
    S.tool = tool;
    document.querySelectorAll('.canvas-tool[data-tool],.tool-row[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
    canvas.style.cursor = tool === 'select' ? 'default' : tool === 'camera' ? 'move' : tool === 'pan' ? 'grab' : 'crosshair';
    const names = { select: 'Select and move', camera: 'Move camera frame', pan: 'Pan workspace', draw: 'Brush selected', erase: 'Eraser selected', rect: 'Draw rectangle', ellipse: 'Draw ellipse', line: 'Draw line' };
    toast(names[tool] || 'Ready');
  }
  function addTools() {
    const group = document.querySelector('.canvas-toolbar .tool-group');
    if (!group || $('drawTool')) return;
    const divider = document.createElement('div'); divider.className = 'toolbar-divider'; group.after(divider);
    const box = document.createElement('div'); box.className = 'tool-group';
    [['draw','✎','Brush (B)'],['erase','◩','Eraser (E)'],['rect','▭','Rectangle'],['ellipse','◯','Ellipse'],['line','／','Line']].forEach(t => {
      const b = document.createElement('button'); b.className = 'canvas-tool'; b.dataset.tool = t[0]; b.id = t[0] === 'draw' ? 'drawTool' : t[0] + 'Tool'; b.title = t[2]; b.textContent = t[1]; b.onclick = () => setTool(t[0]); box.appendChild(b);
    });
    divider.after(box);
    const controls = document.createElement('div'); controls.className = 'brush-controls';
    controls.innerHTML = '<input id="brushColor" type="color" value="#f4f6fb" title="Brush colour"><label>Size <input id="brushSize" type="range" min="1" max="100" value="12"><output id="brushSizeOut">12</output></label>';
    box.after(controls);
    $('brushColor').oninput = e => S.color = e.target.value;
    $('brushSize').oninput = e => { S.brush = Number(e.target.value); $('brushSizeOut').textContent = e.target.value; };
    const style = document.createElement('style');
    style.textContent = '.brush-controls{display:flex;align-items:center;gap:6px;margin-left:5px;color:#91a0b2;font-size:9px}.brush-controls input[type=color]{width:25px;height:24px;padding:1px;border:1px solid #465164;border-radius:5px;background:#202630}.brush-controls label{display:flex;align-items:center;gap:4px}.brush-controls input[type=range]{width:54px;accent-color:var(--accent)}.brush-controls output{color:var(--accent);min-width:15px}.extra-tools{display:flex;gap:2px}.canvas-wrap canvas{cursor:crosshair}';
    document.head.appendChild(style);
  }
  function resize() {
    const r = wrap.getBoundingClientRect(), d = Math.max(1, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * d)); canvas.height = Math.max(1, Math.round(r.height * d));
    ctx.setTransform(d, 0, 0, d, 0, 0); render();
  }
  function add(obj) {
    const o = Object.assign({ id: id(), name: 'Layer', type: 'rect', x: 900, y: 570, w: 240, h: 150, rotation: 0, opacity: 1, scale: 1, visible: true, color: '#79a7ff', keys: [] }, obj);
    S.objects.push(o); S.selected = o.id; dirty(); tracks(); inspector(); render(); toast(o.name + ' added'); return o;
  }
  function rect() { add({ name:'Rectangle', type:'rect', x:980, y:600, w:260, h:160, color:'#82aaff' }); }
  function textLayer() {
    const t = prompt('Text for this layer:', 'Your text'); if (t === null) return;
    add({ name:t.slice(0,24) || 'Text', type:'text', text:t, x:980, y:650, w:520, h:110, fontSize:72, color:'#f5f6fa' });
  }
  function importFiles(files) {
    Array.from(files).filter(f => f.type.startsWith('image/')).forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const asset = { id:id(), name:file.name, src:reader.result }; S.assets.push(asset);
        const im = new Image(); im.onload = () => {
          const scale = Math.min(520 / im.width, 520 / im.height, 1);
          add({ type:'image', name:file.name.replace(/\.[^.]+$/, ''), src:asset.src, image:im,
            x:W/2-im.width*scale/2, y:H/2-im.height*scale/2, w:im.width*scale, h:im.height*scale });
          assets();
        }; im.src = asset.src;
      }; reader.readAsDataURL(file);
    });
  }
  function assets() {
    const el = $('assetList'); el.innerHTML = '';
    if (!S.assets.length) { el.innerHTML = '<div class="empty-note">Your imported images will appear here.</div>'; return; }
    S.assets.forEach(a => {
      const b = document.createElement('button'); b.className = 'asset-item'; const im = document.createElement('img'); im.src = a.src; im.alt = a.name;
      const label = document.createElement('span'); label.textContent = a.name; b.append(im,label);
      b.onclick = () => { const image = new Image(); image.onload = () => add({ type:'image', name:a.name.replace(/\.[^.]+$/, ''), src:a.src, image, x:W/2-image.width/4, y:H/2-image.height/4, w:image.width/2, h:image.height/2 }); image.src = a.src; };
      el.appendChild(b);
    });
  }
  function propsAt(o, f) {
    const ks = (o.keys || []).slice().sort((a,b) => a.frame-b.frame);
    if (!ks.length) return { x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0,opacity:o.opacity??1,scale:o.scale||1 };
    let a = ks[0], b = ks[ks.length-1];
    for (const k of ks) { if (k.frame <= f) a=k; if (k.frame >= f) { b=k; break; } }
    if (a === b || a.frame === b.frame) return Object.assign({}, a.values);
    let t = (f-a.frame)/(b.frame-a.frame), ease = a.ease || 'ease';
    t = ease === 'linear' ? t : ease === 'ease-in' ? t*t : ease === 'ease-out' ? 1-(1-t)*(1-t) : t*t*(3-2*t);
    const v = {}; ['x','y','w','h','rotation','opacity','scale'].forEach(k => { const av=a.values[k]??o[k]??0, bv=b.values[k]??av; v[k]=av+(bv-av)*t; }); return v;
  }
  function camAt(f) {
    const ks = S.camera.keys.slice().sort((a,b) => a.frame-b.frame); if (!ks.length) return { x:S.camera.x,y:S.camera.y,zoom:S.camera.zoom };
    let a=ks[0], b=ks[ks.length-1]; for (const k of ks) { if(k.frame<=f)a=k; if(k.frame>=f){b=k;break;} }
    if(a===b || a.frame===b.frame) return Object.assign({},a.values);
    const t=(f-a.frame)/(b.frame-a.frame), e=t*t*(3-2*t);
    return {x:a.values.x+(b.values.x-a.values.x)*e,y:a.values.y+(b.values.y-a.values.y)*e,zoom:a.values.zoom+(b.values.zoom-a.values.zoom)*e};
  }
  function drawEffect(g,o,f,w,h) {
    if (f < (o.startFrame || 1)) return;
    const t=clamp((f-(o.startFrame||1))/(o.duration||48),0,1), n=o.effect==='smoke'?16:24, base=g.globalAlpha;
    for(let i=0;i<n;i++){
      const a=i*2.399, radius=(Math.min(w,h)*(.06+(i%6)*.035))*(.2+t)*(o.intensity||80)/80;
      g.globalAlpha=base*(1-t)*(o.effect==='smoke'?.4:.9);
      g.fillStyle=o.effect==='smoke'?'#9ca8b8':o.color; g.beginPath();
      g.arc(Math.cos(a)*radius*2,Math.sin(a)*radius*2+(o.effect==='smoke'?-t*h*.2:t*h*.1), (o.effect==='smoke'?10+i%6*3:4+i%4*2)*(1+t),0,Math.PI*2); g.fill();
    }
    if(o.effect==='explosion'||o.effect==='impact'){g.globalAlpha=base*(1-t)*.8;g.strokeStyle=o.color;g.lineWidth=10*(1-t)+1;g.beginPath();g.arc(0,0,Math.min(w,h)*(.1+t*.42),0,Math.PI*2);g.stroke();}
  }
  function drawObject(g,o,f,selected) {
    if(!o.visible)return; const v=propsAt(o,f), w=v.w*v.scale, h=v.h*v.scale;
    g.save(); g.translate(v.x+v.w/2,v.y+v.h/2); g.rotate((v.rotation||0)*Math.PI/180); g.globalAlpha=clamp(v.opacity??1,0,1);
    const x=-w/2,y=-h/2;
    if(o.type==='image'){
      if(!o.image && o.src){o.image=new Image();o.image.src=o.src;}
      if(o.image && o.image.complete && o.image.naturalWidth)g.drawImage(o.image,x,y,w,h);
    } else if(o.type==='path'){
      const pts=o.points||[]; if(pts.length){g.strokeStyle=o.color;g.lineWidth=o.brush||12;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(pts[0].x-(v.x+v.w/2),pts[0].y-(v.y+v.h/2));pts.slice(1).forEach(p=>g.lineTo(p.x-(v.x+v.w/2),p.y-(v.y+v.h/2)));g.stroke();}
    } else if(o.type==='text'){
      g.fillStyle=o.color;g.font='700 '+(o.fontSize||72)+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(o.text||'Text',0,0,w);
    } else if(o.type==='ellipse'){
      g.fillStyle=o.color;g.beginPath();g.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);g.fill();
    } else if(o.type==='line'){
      g.strokeStyle=o.color;g.lineWidth=o.lineWidth||8;g.lineCap='round';g.beginPath();g.moveTo(x,0);g.lineTo(-x,0);g.stroke();
    } else if(o.type==='effect') drawEffect(g,o,f,w,h);
    else { g.fillStyle=o.color;g.fillRect(x,y,w,h); }
    if(selected){g.globalAlpha=1;g.strokeStyle='#c9f58c';g.lineWidth=2;g.setLineDash([7,5]);g.strokeRect(x,y,w,h);}
    g.restore();
  }
  function renderScene(g,c,f,cameraOnly) {
    const isPreview=c===preview, width=isPreview?c.width:(c.clientWidth||c.width), height=isPreview?c.height:(c.clientHeight||c.height);
    g.clearRect(0,0,width,height); g.fillStyle='#111720';g.fillRect(0,0,width,height);
    if(cameraOnly){
      const cam=camAt(f),scale=Math.min(width/OUT_W,height/OUT_H)*cam.zoom;
      g.save();g.scale(scale,scale);g.save();g.translate(-cam.x,-cam.y);S.objects.forEach(o=>drawObject(g,o,f,false));g.restore();g.restore();return;
    }
    const m=metrics();g.save();g.translate(m.ox,m.oy);g.scale(m.scale,m.scale);
    g.fillStyle='#171e28';g.fillRect(0,0,W,H);g.strokeStyle='#263140';g.lineWidth=1/m.scale;
    for(let x=0;x<=W;x+=100){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();}
    for(let y=0;y<=H;y+=100){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
    g.strokeStyle='#566275';g.lineWidth=2/m.scale;g.strokeRect(0,0,W,H);
    S.objects.forEach(o=>drawObject(g,o,f,o.id===S.selected));
    const cam=camAt(f),cw=OUT_W/cam.zoom,ch=OUT_H/cam.zoom;
    g.fillStyle='#a9f05d12';g.fillRect(cam.x,cam.y,cw,ch);g.strokeStyle='#a9f05d';g.lineWidth=3/m.scale;g.setLineDash([14/m.scale,8/m.scale]);g.strokeRect(cam.x,cam.y,cw,ch);g.setLineDash([]);
    g.fillStyle='#c9ff8c';g.font=(20/m.scale)+'px system-ui';g.fillText('CAMERA · 1280 × 720',cam.x+8,cam.y-12/m.scale);g.restore();
    if(S.drawing && S.drawing.points.length){
      g.save();g.translate(m.ox,m.oy);g.scale(m.scale,m.scale);g.strokeStyle=S.drawing.color;g.lineWidth=S.drawing.brush;g.lineCap='round';g.lineJoin='round';g.beginPath();
      S.drawing.points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();g.restore();
    }
  }
  function render() {
    if(!canvas)return; renderScene(ctx,canvas,S.frame,false);
    $('canvasHint').classList.toggle('hidden',S.objects.length>0);
    if(S.previewOpen){renderScene(pctx,preview,S.frame,true);$('previewFrameLabel').textContent='Frame '+S.frame+' / '+S.total;}
    $('playheadLine').style.left=((S.frame-1)*8)+'px';
  }
  function hit(p) {
    for(let i=S.objects.length-1;i>=0;i--){const o=S.objects[i];if(!o.visible)continue;const v=propsAt(o,S.frame);
      if(p.x>=v.x && p.x<=v.x+v.w*v.scale && p.y>=v.y && p.y<=v.y+v.h*v.scale)return o;
    } return null;
  }
  function dirty(){ $('saveState').textContent='Unsaved changes'; }
  function inspector(){
    const o=picked();$('noSelection').hidden=!!o;$('propertiesContent').hidden=!o;$('cameraInspector').hidden=!!o;
    if(!o)return;const v=propsAt(o,S.frame);
    $('selectedName').textContent=o.name;$('selectedType').textContent=o.type.toUpperCase()+' LAYER';
    $('objectThumb').textContent=o.type==='text'?'T':o.type==='image'?'▧':o.type==='effect'?'✦':o.type==='path'?'✎':'▭';
    const vals={propX:Math.round(v.x),propY:Math.round(v.y),propW:Math.round(v.w),propH:Math.round(v.h),propRotation:Math.round(v.rotation||0),propOpacity:Math.round((v.opacity??1)*100),propScale:Math.round((v.scale||1)*100)};
    Object.keys(vals).forEach(k=>$(k).value=vals[k]);$('scaleOutput').textContent=vals.propScale+'%';
    $('effectProperties').hidden=o.type!=='effect';if(o.type==='effect'){$('propColor').value=o.color;$('propIntensity').value=o.intensity||80;$('intensityOutput').textContent=(o.intensity||80)+'%';$('propDuration').value=o.duration||48;}
    $('keyInfo').textContent=(o.keys||[]).some(k=>k.frame===S.frame)?'Keyframe at frame '+S.frame:'No keyframe at current frame';$('propertyFrameNumber').textContent=S.frame;
    $('toggleVisibilityBtn').textContent=o.visible?'◉ Hide layer':'◎ Show layer';
  }
  function tracks(){
    $('previewScrubber').max=String(S.total);$('previewScrubber').value=String(S.frame);
    const ruler=$('ruler'),labels=$('dynamicTrackLabels'),rows=$('dynamicTracks');ruler.innerHTML='';labels.innerHTML='';rows.innerHTML='';
    $('timelineContent').style.width=Math.max(840,S.total*8+20)+'px';
    for(let f=1;f<=S.total;f+=5){const x=(f-1)*8,t=document.createElement('i');t.className='ruler-tick '+((f-1)%10===0?'major':'');t.style.left=x+'px';ruler.appendChild(t);if((f-1)%10===0){const n=document.createElement('span');n.className='ruler-number';n.style.left=x+'px';n.textContent=f;ruler.appendChild(n);}}
    $('cameraKeys').innerHTML='';S.camera.keys.forEach(k=>$('cameraKeys').appendChild(marker(k,true)));
    S.objects.forEach(o=>{
      const label=document.createElement('div');label.className='track-label '+(o.id===S.selected?'selected':'');label.innerHTML='<span class="track-eye">◉</span><span class="track-color"></span><b></b><span class="track-lock"></span>';label.querySelector('b').textContent=o.name;label.onclick=()=>select(o.id);labels.appendChild(label);
      const lane=document.createElement('div');lane.className='track-lane';(o.keys||[]).forEach(k=>lane.appendChild(marker(k,false,o.id)));rows.appendChild(lane);
    });
    $('emptyTrackLabel').hidden=S.objects.length>0;timeLabel();
  }
  function marker(k,camera,oid){
    const b=document.createElement('button');b.className='key-marker '+(camera?'camera-key ':'')+(k.frame===S.frame?'selected':'');b.style.left=((k.frame-1)*8)+'px';b.title='Frame '+k.frame;b.onclick=e=>{e.stopPropagation();if(camera)S.selected=null;else S.selected=oid;setFrame(k.frame);};return b;
  }
  function select(id){S.selected=id;tracks();inspector();render();}
  function setFrame(n){S.frame=clamp(Math.round(n),1,S.total);tracks();inspector();render();}
  function timeLabel(){const s=(S.frame-1)/S.fps,m=String(Math.floor(s/60)).padStart(2,'0'),sec=String(Math.floor(s%60)).padStart(2,'0'),ff=String(Math.floor((s%1)*S.fps)).padStart(2,'0');$('currentTime').textContent=m+':'+sec+':'+ff;}
  function keyframe(camera){
    if(camera || !picked()){const v={x:S.camera.x,y:S.camera.y,zoom:S.camera.zoom};S.camera.keys=S.camera.keys.filter(k=>k.frame!==S.frame);S.camera.keys.push({frame:S.frame,values:v});}
    else {const o=picked(),v=propsAt(o,S.frame);Object.assign(o,v);o.keys=(o.keys||[]).filter(k=>k.frame!==S.frame);o.keys.push({frame:S.frame,values:Object.assign({},v),ease:'ease'});}
    dirty();tracks();inspector();toast('Keyframe added at frame '+S.frame);
  }
  function cameraZoom(v){S.camera.zoom=clamp(Number(v)/100,.35,2);$('cameraZoomOutput').textContent=Math.round(S.camera.zoom*100)+'%';if(S.camera.keys.length){S.camera.keys=S.camera.keys.filter(k=>k.frame!==S.frame);S.camera.keys.push({frame:S.frame,values:{x:S.camera.x,y:S.camera.y,zoom:S.camera.zoom}});}dirty();tracks();render();}
  function play(){
    S.playing=!S.playing;$('playBtn').textContent=S.playing?'Ⅱ':'▶';$('previewPlayBtn').textContent=S.playing?'Ⅱ':'▶';
    if(S.playing){S.playAt=performance.now();S.playFrame=S.frame;requestAnimationFrame(tick);}else toast('Playback paused');
  }
  function tick(now){
    if(!S.playing)return;const f=S.playFrame+Math.floor((now-S.playAt)*S.fps/1000);
    if(f>S.total){S.playing=false;$('playBtn').textContent='▶';$('previewPlayBtn').textContent='▶';setFrame(1);return;}
    if(f!==S.frame){S.frame=f;tracks();inspector();render();}requestAnimationFrame(tick);
  }
  function pointerDown(e){
    if(e.button!==0)return;const r=canvas.getBoundingClientRect(),p=worldAt(e.clientX-r.left,e.clientY-r.top);
    if(S.space||S.tool==='pan'){S.drag={kind:'pan',sx:e.clientX,sy:e.clientY,px:S.panX,py:S.panY};canvas.setPointerCapture(e.pointerId);return;}
    if(S.tool==='camera'){const cam=camAt(S.frame);S.camera.x=cam.x;S.camera.y=cam.y;S.camera.zoom=cam.zoom;S.drag={kind:'camera',sx:e.clientX,sy:e.clientY,x:cam.x,y:cam.y};canvas.setPointerCapture(e.pointerId);return;}
    if(S.tool==='erase'){const o=hit(p);if(o && o.type==='path'){S.objects=S.objects.filter(x=>x.id!==o.id);S.selected=null;tracks();inspector();dirty();render();}return;}
    if(S.tool==='draw'){S.drawing={kind:'path',points:[p],color:S.color,brush:S.brush};canvas.setPointerCapture(e.pointerId);render();return;}
    if(['rect','ellipse','line'].includes(S.tool)){S.drawing={kind:S.tool,points:[p,p],color:S.color,brush:S.brush};canvas.setPointerCapture(e.pointerId);return;}
    const o=hit(p);if(o){select(o.id);const v=propsAt(o,S.frame);S.drag={kind:'object',id:o.id,sx:p.x,sy:p.y,base:Object.assign({},v)};canvas.setPointerCapture(e.pointerId);}else select(null);
  }
  function pointerMove(e){
    const r=canvas.getBoundingClientRect(),p=worldAt(e.clientX-r.left,e.clientY-r.top);
    $('canvasCoordinates').textContent='X '+Math.round(p.x)+' · Y '+Math.round(p.y);
    if(S.drag?.kind==='pan'){S.panX=S.drag.px+e.clientX-S.drag.sx;S.panY=S.drag.py+e.clientY-S.drag.sy;render();return;}
    if(S.drag?.kind==='camera'){const m=metrics();S.camera.x=S.drag.x+(e.clientX-S.drag.sx)/m.scale;S.camera.y=S.drag.y+(e.clientY-S.drag.sy)/m.scale;if(S.camera.keys.length){S.camera.keys=S.camera.keys.filter(k=>k.frame!==S.frame);S.camera.keys.push({frame:S.frame,values:{x:S.camera.x,y:S.camera.y,zoom:S.camera.zoom}});}dirty();tracks();render();return;}
    if(S.drag?.kind==='object'){const o=S.objects.find(x=>x.id===S.drag.id);if(o){const v=Object.assign({},S.drag.base,{x:S.drag.base.x+p.x-S.drag.sx,y:S.drag.base.y+p.y-S.drag.sy});Object.assign(o,v);if(o.keys&&o.keys.length){o.keys=o.keys.filter(k=>k.frame!==S.frame);o.keys.push({frame:S.frame,values:v,ease:'ease'});}dirty();inspector();render();}return;}
    if(S.drawing){if(S.drawing.kind==='path')S.drawing.points.push(p);else S.drawing.points[1]=p;render();}
  }
  function pointerUp(){
    if(S.drawing){const d=S.drawing;S.drawing=null;
      if(d.kind==='path' && d.points.length>1){const xs=d.points.map(p=>p.x),ys=d.points.map(p=>p.y),minX=Math.min(...xs),minY=Math.min(...ys),maxX=Math.max(...xs),maxY=Math.max(...ys);
        add({type:'path',name:'Brush stroke',points:d.points,color:d.color,brush:d.brush,x:minX,y:minY,w:Math.max(1,maxX-minX),h:Math.max(1,maxY-minY)});
      }else if(d.kind!=='path'){const a=d.points[0],b=d.points[1];add({type:d.kind==='rect'?'rect':d.kind,name:d.kind[0].toUpperCase()+d.kind.slice(1),x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.max(2,Math.abs(b.x-a.x)),h:Math.max(2,Math.abs(b.y-a.y)),points:d.kind==='line'?[a,b]:undefined,color:d.color,lineWidth:d.brush});}
    } S.drag=null;render();
  }
  function addEffect(type){
    const colors={explosion:'#ff9d42',fire:'#ff6635',smoke:'#aeb8c7',sparks:'#ffd36b',energy:'#78d8ff',impact:'#d8f3ff'};
    add({type:'effect',name:type[0].toUpperCase()+type.slice(1),effect:type,x:1050,y:620,w:280,h:240,color:colors[type],duration:48,startFrame:S.frame,intensity:80});
  }
  function saveData(){const objects=S.objects.map(o=>{const x=Object.assign({},o);delete x.image;return x;});return {app:'FrameForge',version:1,projectName:$('projectName').value,total:S.total,fps:S.fps,frame:S.frame,camera:S.camera,objects,assets:S.assets};}
  function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);}
  function save(){const data=saveData(),json=JSON.stringify(data);download(($('projectName').value||'frameforge')+'.frameforge.json',new Blob([json],{type:'application/json'}));try{localStorage.setItem('frameforge-project',json);}catch(e){toast('Downloaded project; browser storage is full');return;}$('saveState').textContent='Saved locally';toast('Project saved');}
  function load(data){
    if(!data||data.app!=='FrameForge'){toast('Not a FrameForge project');return;}
    S.objects=(data.objects||[]).map(o=>{if(o.type==='image'&&o.src){o.image=new Image();o.image.src=o.src;}return o;});
    S.assets=data.assets||[];S.camera=data.camera||{x:660,y:390,zoom:1,keys:[]};S.total=data.total||120;S.fps=data.fps||24;S.frame=data.frame||1;
    $('projectName').value=data.projectName||'Untitled animation';$('fpsSelect').value=String(S.fps);S.selected=null;assets();tracks();inspector();render();$('saveState').textContent='Saved locally';toast('Project opened');
  }
  function exportPNG(){
    const c=document.createElement('canvas');c.width=OUT_W;c.height=OUT_H;const g=c.getContext('2d');renderScene(g,c,S.frame,true);
    c.toBlob(b=>{if(b)download('frame-'+S.frame+'.png',b);});
  }
  function events(){
    $('addImageBtn').onclick=()=>$('imageFileInput').click();$('uploadDrop').onclick=()=>$('imageFileInput').click();
    $('imageFileInput').onchange=e=>importFiles(e.target.files);
    $('uploadDrop').ondragover=e=>{e.preventDefault();$('uploadDrop').classList.add('dragover');};
    $('uploadDrop').ondragleave=()=>$('uploadDrop').classList.remove('dragover');
    $('uploadDrop').ondrop=e=>{e.preventDefault();$('uploadDrop').classList.remove('dragover');importFiles(e.dataTransfer.files);};
    wrap.ondragover=e=>e.preventDefault();wrap.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files?.length)importFiles(e.dataTransfer.files);};
    document.querySelectorAll('.panel-tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.panel-tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab-content').forEach(x=>x.classList.toggle('active',x.id===b.dataset.tab+'Tab'));});
    $('brushToolBtn').onclick=()=>setTool('draw');$('eraserToolBtn').onclick=()=>setTool('erase');
    $('addRectBtn').onclick=rect;$('addTextBtn').onclick=textLayer;$('addCameraBtn').onclick=()=>{S.camera.x=660;S.camera.y=390;S.selected=null;inspector();render();toast('Camera centered');};
    document.querySelectorAll('.effect-card').forEach(b=>b.onclick=()=>addEffect(b.dataset.effect));
    $('zoomInBtn').onclick=()=>{S.zoom=clamp(S.zoom*1.2,.2,5);$('zoomLabel').textContent=Math.round(S.zoom*100)+'%';render();};
    $('zoomOutBtn').onclick=()=>{S.zoom=clamp(S.zoom/1.2,.2,5);$('zoomLabel').textContent=Math.round(S.zoom*100)+'%';render();};
    $('fitViewBtn').onclick=()=>{S.zoom=1;S.panX=0;S.panY=0;$('zoomLabel').textContent='100%';render();};
    canvas.onpointerdown=pointerDown;canvas.onpointermove=pointerMove;canvas.onpointerup=pointerUp;canvas.onpointercancel=pointerUp;
    $('addKeyBtn').onclick=()=>keyframe(false);$('propertyAddKeyBtn').onclick=()=>keyframe(false);$('cameraKeyBtn').onclick=()=>keyframe(true);
    $('playBtn').onclick=play;$('goStartBtn').onclick=()=>setFrame(1);$('goEndBtn').onclick=()=>setFrame(S.total);
    $('addFramesBtn').onclick=()=>{S.total+=60;tracks();dirty();};
    $('duplicateKeyBtn').onclick=()=>{const o=picked(),k=o&&(o.keys||[]).find(x=>x.frame===S.frame);if(k){const n=clone(k);n.frame=Math.min(S.total,S.frame+1);o.keys.push(n);setFrame(n.frame);dirty();}};
    $('deleteKeyBtn').onclick=()=>{const o=picked();if(o)o.keys=(o.keys||[]).filter(k=>k.frame!==S.frame);else S.camera.keys=S.camera.keys.filter(k=>k.frame!==S.frame);tracks();inspector();dirty();render();};
    $('fpsSelect').onchange=e=>{S.fps=Number(e.target.value);timeLabel();dirty();};
    const fields={propX:'x',propY:'y',propW:'w',propH:'h',propRotation:'rotation',propOpacity:'opacity'};
    Object.keys(fields).forEach(k=>$(k).onchange=e=>{const o=picked();if(!o)return;const v=propsAt(o,S.frame),n=Number(e.target.value);v[fields[k]]=fields[k]==='opacity'?clamp(n/100,0,1):n;Object.assign(o,v);if(o.keys&&o.keys.length){o.keys=o.keys.filter(x=>x.frame!==S.frame);o.keys.push({frame:S.frame,values:Object.assign({},v),ease:'ease'});}dirty();tracks();render();});
    $('propScale').oninput=e=>{const o=picked();if(o){const v=propsAt(o,S.frame);v.scale=Number(e.target.value)/100;Object.assign(o,v);$('scaleOutput').textContent=e.target.value+'%';if(o.keys&&o.keys.length){o.keys=o.keys.filter(x=>x.frame!==S.frame);o.keys.push({frame:S.frame,values:Object.assign({},v),ease:'ease'});}dirty();tracks();render();}};
    $('propColor').oninput=e=>{const o=picked();if(o){o.color=e.target.value;dirty();render();}};
    $('propIntensity').oninput=e=>{const o=picked();if(o){o.intensity=Number(e.target.value);$('intensityOutput').textContent=e.target.value+'%';dirty();render();}};
    $('propDuration').onchange=e=>{const o=picked();if(o){o.duration=clamp(Number(e.target.value),1,600);dirty();render();}};
    $('cameraZoom').oninput=e=>cameraZoom(e.target.value);
    $('deleteObjectBtn').onclick=()=>{const o=picked();if(o){S.objects=S.objects.filter(x=>x.id!==o.id);S.selected=null;tracks();inspector();dirty();render();}};
    $('renameObjectBtn').onclick=()=>{const o=picked();if(o){const n=prompt('Layer name:',o.name);if(n?.trim()){o.name=n.trim();tracks();inspector();dirty();}}};
    $('resetPropsBtn').onclick=()=>{const o=picked();if(o){o.rotation=0;o.opacity=1;o.scale=1;inspector();render();dirty();}};
    $('toggleVisibilityBtn').onclick=()=>{const o=picked();if(o){o.visible=!o.visible;inspector();tracks();render();dirty();}};
    $('saveProjectBtn').onclick=save;$('exportProjectBtn').onclick=exportPNG;
    $('loadProjectBtn').onclick=()=>$('projectFileInput').click();
    $('projectFileInput').onchange=e=>{const file=e.target.files[0];if(file){const fr=new FileReader();fr.onload=()=>{try{load(JSON.parse(fr.result));}catch(err){toast('Could not open project file');}};fr.readAsText(file);}e.target.value='';};
    $('newProjectBtn').onclick=()=>{if(S.objects.length&&!confirm('Start a new project? Save first if needed.'))return;S.objects=[];S.assets=[];S.camera={x:660,y:390,zoom:1,keys:[]};S.frame=1;S.total=120;S.selected=null;$('projectName').value='Untitled animation';assets();tracks();inspector();render();dirty();};
    $('previewBtn').onclick=()=>{$('previewModal').hidden=false;S.previewOpen=true;preview.width=OUT_W;preview.height=OUT_H;render();};
    $('closePreviewBtn').onclick=()=>{$('previewModal').hidden=true;S.previewOpen=false;};
    $('previewModal').onclick=e=>{if(e.target===$('previewModal')){$('previewModal').hidden=true;S.previewOpen=false;}};
    $('previewPlayBtn').onclick=play;$('previewRestartBtn').onclick=()=>setFrame(1);
    $('previewScrubber').oninput=e=>setFrame(Number(e.target.value));
    $('timelineScroll').onclick=e=>{if(e.target.closest('.key-marker'))return;const r=$('timelineContent').getBoundingClientRect();setFrame(Math.round((e.clientX-r.left)/8)+1);};
    document.addEventListener('keydown',e=>{
      if(e.target.matches('input,textarea,select'))return;
      if(e.code==='Space'){e.preventDefault();if(!S.space)play();S.space=true;}
      if(e.key.toLowerCase()==='v')setTool('select');if(e.key.toLowerCase()==='c')setTool('camera');if(e.key.toLowerCase()==='b')setTool('draw');if(e.key.toLowerCase()==='e')setTool('erase');if(e.key.toLowerCase()==='k')keyframe(false);
      if(e.key==='Delete'||e.key==='Backspace')$('deleteObjectBtn').click();
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save();}
    });
    document.addEventListener('keyup',e=>{if(e.code==='Space')S.space=false;});
    window.addEventListener('resize',resize);
  }
  function init(){
    addTools();events();resize();tracks();inspector();assets();setTool('draw');
    const saved=localStorage.getItem('frameforge-project');if(saved){try{load(JSON.parse(saved));}catch(e){}}
    setInterval(()=>{try{localStorage.setItem('frameforge-project',JSON.stringify(saveData()));$('saveState').textContent='Autosaved';}catch(e){}},12000);
    $('cameraZoom').value=String(Math.round(S.camera.zoom*100));$('cameraZoomOutput').textContent=Math.round(S.camera.zoom*100)+'%';$('zoomLabel').textContent='100%';toast('Ready — select Brush and draw on the canvas');
  }
  init();
})();