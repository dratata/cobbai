import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { Point } from '@/lib/spineMath';
import type { Lang } from '@/lib/i18n';
import { emptyPointHistory, manualCobb, pixelSensitivity, pointHistoryReducer } from '@/lib/manualMeasurement';
import { getWorkbenchCopy } from '@/lib/workbenchCopy';
import { getProjectCopy } from '@/lib/projectCopy';
import { completeManualMeasurements,emptyManualWorkspace,MAX_MANUAL_MEASUREMENTS,type ManualWorkspace } from '@/lib/manualWorkspace';
import { createManualSnapshot } from '@/lib/manualSnapshot';
import { lineTilt,rotateLine } from '@/lib/plateEvidence';

interface Props {
  imageSrc:string; naturalW:number; naturalH:number; lang?:Lang;
  brightness?:number; contrast?:number;
  onCobbMeasured?:(angle:number|null, points:Point[]) => void;
  onClose?:() => void;
  initialPoints?:Point[];
  workspace?:ManualWorkspace;
  onWorkspaceChange?:(workspace:ManualWorkspace)=>void;
  inverted?:boolean;
  onInvert?:()=>void;
  onReport?:(snapshot:string)=>void;
  header?:React.ReactNode;
}
type View = { zoom:number; x:number; y:number };
type Gesture = { kind:'add'|'drag'|'pan'; start:Point; last:Point; index:number; moved:boolean; origin:Point };
const colors = ['#00e5ff','#00e5ff','#ff4fd8','#ff4fd8'];

function drawMarks(ctx:CanvasRenderingContext2D, points:Point[], transform:(point:Point)=>Point, selected:number) {
  ctx.save();
  [0,2].forEach(i => {
    if (points.length < i+2) return;
    const a=transform(points[i]), b=transform(points[i+1]);
    ctx.strokeStyle=colors[i]; ctx.lineWidth=2; ctx.beginPath();
    ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
  });
  points.forEach((point,i) => {
    const p=transform(point);
    ctx.fillStyle=colors[i]; ctx.strokeStyle=i===selected?'#fff':colors[i]; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(p.x,p.y,i===selected?9:6,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x,p.y,2,0,Math.PI*2); ctx.fill();
    ctx.font='bold 12px system-ui'; ctx.fillText(String(i+1),p.x+10,p.y-10);
  });
  ctx.restore();
}

interface ViewerState {
  expanded:boolean; setExpanded:(value:boolean)=>void;
  layer:string; setLayer:(value:string)=>void;
  magnifier:boolean; setMagnifier:(value:boolean)=>void;
}
function SingleCobbTool({imageSrc,naturalW,naturalH,lang='tr',brightness=0,contrast=100,onCobbMeasured,onClose,initialPoints=[],workspace=emptyManualWorkspace(),inverted=false,onInvert,onReport,header,expanded,setExpanded,layer,setLayer,magnifier,setMagnifier}:Props&ViewerState) {
  const text=getWorkbenchCopy(lang);
  const extra=getProjectCopy(lang);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const rootRef=useRef<HTMLDivElement>(null);
  const wheelRef=useRef<(event:WheelEvent)=>void>(()=>{});
  const imageRef=useRef<HTMLImageElement|null>(null);
  const callbackRef=useRef(onCobbMeasured);
  const [history,dispatch]=useReducer(pointHistoryReducer,{...emptyPointHistory,present:initialPoints});
  const [draft,setDraft]=useState<Point[]|null>(null);
  const draftRef=useRef<Point[]|null>(null);
  const points=draft??history.present;
  const [selected,setSelected]=useState(-1);
  const [panMode,setPanMode]=useState(false);
  const [adjustLines,setAdjustLines]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const hidden=layer==='hidden';
  const layerText=lang==='tr'?['Çizimler','Etkin ölçüm','Tüm ölçümler','Çizimleri gizle','Görüntüleme modu. Düzenlemek için çizimleri gösterin.']:
    lang==='ar'?['الرسومات','القياس النشط','كل القياسات','إخفاء الرسومات','للتعديل أظهر الرسومات']:
    ['Drawings','Active measurement','All measurements','Hide drawings','Show drawings to edit the image.'];
  const [cursor,setCursor]=useState<Point|null>(null);
  const [error,setError]=useState('');
  const [view,setViewState]=useState<View>({zoom:1,x:0,y:0});
  const viewRef=useRef(view);
  const autoFit=useRef(true);
  const sizeRef=useRef({width:1,height:1});
  const gestureRef=useRef<Gesture|null>(null);
  const pointersRef=useRef(new Map<number,Point>());
  const pinchRef=useRef<{distance:number;mid:Point}|null>(null);
  const pinchedRef=useRef(false);
  const angle=manualCobb(points);
  const sensitivity=pixelSensitivity(points);
  const setView=useCallback((next:View) => {autoFit.current=false;viewRef.current=next;setViewState(next);},[]);
  const fit=useCallback(() => {
    const {width,height}=sizeRef.current;
    setView({zoom:Math.min(width/naturalW,height/naturalH)*0.88,x:0,y:0});
    autoFit.current=true;
  },[naturalW,naturalH,setView]);
  const focusPoint=(p:Point)=>{
    const zoom=Math.max(4,viewRef.current.zoom);
    setCursor(null);
    setView({zoom,x:(naturalW/2-p.x)*zoom,y:(naturalH/2-p.y)*zoom});
    canvasRef.current?.focus({preventScroll:true});
  };
  const toImage=(p:Point):Point => {
    const v=viewRef.current, s=sizeRef.current;
    return {x:(p.x-(s.width-naturalW*v.zoom)/2-v.x)/v.zoom,y:(p.y-(s.height-naturalH*v.zoom)/2-v.y)/v.zoom};
  };
  const toScreen=(p:Point):Point => {
    const v=viewRef.current,s=sizeRef.current;
    return {x:p.x*v.zoom+(s.width-naturalW*v.zoom)/2+v.x,y:p.y*v.zoom+(s.height-naturalH*v.zoom)/2+v.y};
  };
  const clamp=(p:Point):Point => ({x:Math.max(0,Math.min(naturalW,p.x)),y:Math.max(0,Math.min(naturalH,p.y))});
  const localPoint=(e:{clientX:number;clientY:number}):Point => {
    const rect=canvasRef.current!.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  const zoomAt=(factor:number,center:Point) => {
    const target=toImage(center), v=viewRef.current,s=sizeRef.current;
    const zoom=Math.max(0.05,Math.min(20,v.zoom*factor));
    setView({zoom,x:center.x-(s.width-naturalW*zoom)/2-target.x*zoom,y:center.y-(s.height-naturalH*zoom)/2-target.y*zoom});
  };
  useEffect(()=>{wheelRef.current=event=>{event.preventDefault();zoomAt(event.deltaY>0?0.9:1.1,localPoint(event));};});
  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const wheel=(event:WheelEvent)=>wheelRef.current(event);
    canvas.addEventListener('wheel',wheel,{passive:false});
    return ()=>canvas.removeEventListener('wheel',wheel);
  },[]);

  useEffect(() => {callbackRef.current=onCobbMeasured;},[onCobbMeasured]);
  useEffect(() => {callbackRef.current?.(manualCobb(history.present),history.present);},[history.present]);
  useEffect(() => {
    let active=true;
    const img=new Image();
    img.onload=() => {if(active){imageRef.current=img;setLoaded(true);}};
    img.onerror=() => {if(active)setError(text.exportError);};
    img.src=imageSrc;
    return () => {active=false;};
  },[imageSrc,text.exportError]);
  useEffect(() => {
    const canvas=canvasRef.current;if(!canvas)return;
    const observer=new ResizeObserver(() => {
      const rect=canvas.getBoundingClientRect();
      sizeRef.current={width:rect.width,height:rect.height};
      canvas.width=Math.round(rect.width*devicePixelRatio); canvas.height=Math.round(rect.height*devicePixelRatio);
      if(autoFit.current)fit();
      else setViewState({...viewRef.current});
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  },[fit]);
  useEffect(() => {
    const canvas=canvasRef.current, image=imageRef.current;
    if(!canvas||!image||!loaded)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const {width,height}=sizeRef.current;
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.filter=`brightness(${100+brightness}%) contrast(${contrast}%)${inverted?' invert(1)':''}`;
    ctx.drawImage(image,(width-naturalW*view.zoom)/2+view.x,(height-naturalH*view.zoom)/2+view.y,naturalW*view.zoom,naturalH*view.zoom);
    ctx.filter='none';
    const renderLayer=(transform:(point:Point)=>Point)=>{
      if(hidden)return;
      if(layer==='all'){
        ctx.save();
        ctx.strokeStyle='#ffc857';ctx.fillStyle='#ffc857';ctx.lineWidth=2;ctx.font='bold 13px system-ui';
        ctx.setLineDash([6,4]);
        for(const m of completeManualMeasurements(workspace)){
          if(m.id===workspace.activeId)continue;
          const marks=m.points.map(transform);
          for(const i of [0,2]){
            ctx.beginPath();ctx.moveTo(marks[i].x,marks[i].y);ctx.lineTo(marks[i+1].x,marks[i+1].y);ctx.stroke();
          }
          ctx.fillText(m.label+' · '+m.angle+'°',marks[0].x,marks[0].y-6,width*.6);
        }
        ctx.restore();
      }
      drawMarks(ctx,points,transform,selected);
    };
    renderLayer(toScreen);
    const focal=cursor??points[selected];
    if(magnifier&&focal){
      const side=Math.min(150,width*.4,height*.6);
      const left=toScreen(focal).x>width/2?8:width-side-8,top=8;
      const zoom=view.zoom*2;
      ctx.save();ctx.beginPath();ctx.rect(left,top,side,side);ctx.clip();ctx.fillStyle='#000';ctx.fillRect(left,top,side,side);
      ctx.filter=`brightness(${100+brightness}%) contrast(${contrast}%)${inverted?' invert(1)':''}`;
      ctx.drawImage(image,left+side/2-focal.x*zoom,top+side/2-focal.y*zoom,naturalW*zoom,naturalH*zoom);ctx.filter='none';
      renderLayer(p=>({x:left+side/2+(p.x-focal.x)*zoom,y:top+side/2+(p.y-focal.y)*zoom}));
      ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left+side/2-8,top+side/2);ctx.lineTo(left+side/2+8,top+side/2);ctx.moveTo(left+side/2,top+side/2-8);ctx.lineTo(left+side/2,top+side/2+8);ctx.stroke();ctx.restore();
      ctx.strokeStyle='#51e9a1';ctx.strokeRect(left,top,side,side);ctx.fillStyle='#51e9a1';ctx.font='12px system-ui';ctx.fillText('2×',left+6,top+16);
    }
  },[points,selected,view,loaded,naturalW,naturalH,brightness,contrast,inverted,magnifier,cursor,layer,workspace]);
  useEffect(() => {
    if(!expanded)return;
    const previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    rootRef.current?.focus();
    const background:{element:HTMLElement;inert:boolean}[]=[];
    let branch:HTMLElement|null=rootRef.current;
    while(branch?.parentElement){
      for(const sibling of branch.parentElement.children){
        if(sibling!==branch&&sibling instanceof HTMLElement){background.push({element:sibling,inert:sibling.inert});sibling.inert=true;}
      }
      branch=branch.parentElement;if(branch===document.body)break;
    }
    const previous=document.body.style.overflow; document.body.style.overflow='hidden';
    const trap=(event:KeyboardEvent)=>{
      if(event.defaultPrevented)return;
      if(event.key==='Escape'){event.preventDefault();setExpanded(false);return;}
      if(event.key!=='Tab')return;
      const root=rootRef.current;if(!root)return;
      const focusable=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,[tabindex="0"]')]
        .filter(el=>el.getClientRects().length>0&&(el.tagName==='SUMMARY'||!el.closest('details:not([open])')));
      const first=focusable[0],last=focusable[focusable.length-1];
      if(!first){event.preventDefault();root.focus();return;}
      const index=focusable.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      if(index<0){(event.shiftKey?last:first).focus();return;}
      focusable[(index+(event.shiftKey?-1:1)+focusable.length)%focusable.length].focus();
    };
    document.addEventListener('keydown',trap);
    return () => {document.body.style.overflow=previous;document.removeEventListener('keydown',trap);background.forEach(({element,inert})=>{element.inert=inert;});if(previousFocus?.isConnected)previousFocus.focus();};
  },[expanded]);

  const reset=() => {dispatch({type:'commit',points:[]});setSelected(-1);};
  const handleKey=(e:React.KeyboardEvent<HTMLDivElement>) => {
    if(e.key==='Escape'&&expanded){e.preventDefault();setExpanded(false);return;}
    if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select'))return;
    if(hidden)return;
    if(e.key==='Escape'){e.preventDefault();setSelected(-1);return;}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z') {e.preventDefault();dispatch({type:e.shiftKey?'redo':'undo'});return;}
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.toLowerCase()==='r'){reset();return;}
    if(selected<0||!points[selected])return;
    const delta:Record<string,Point>={ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1}};
    const d=delta[e.key];if(!d)return;
    e.preventDefault();const step=e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
    setCursor(null);
    dispatch({type:'commit',points:points.map((p,i)=>i===selected?clamp({x:p.x+d.x*step,y:p.y+d.y*step}):p)});
  };
  const handleDown=(e:React.PointerEvent<HTMLCanvasElement>) => {
    if(!loaded)return;
    e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);
    const p=localPoint(e);pointersRef.current.set(e.pointerId,p);
    setCursor(clamp(toImage(p)));
    if(pointersRef.current.size===2){
      const [a,b]=[...pointersRef.current.values()];
      pinchRef.current={distance:Math.hypot(a.x-b.x,a.y-b.y),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
      pinchedRef.current=true;gestureRef.current=null;setDraft(null);draftRef.current=null;return;
    }
    if(pinchedRef.current)return;
    let index=-1,nearest=16;
    points.forEach((point,i)=>{
      const s=toScreen(point),distance=Math.hypot(s.x-p.x,s.y-p.y);
      if(distance<nearest){nearest=distance;index=i;}
    });
    if(index>=0&&!hidden&&!panMode)setSelected(index);
    gestureRef.current={kind:e.button===2||panMode||hidden?'pan':index>=0?'drag':'add',start:p,last:p,index,moved:false,origin:toImage(p)};
  };
  const handleMove=(e:React.PointerEvent<HTMLCanvasElement>) => {
    if(magnifier)setCursor(clamp(toImage(localPoint(e))));
    if(!pointersRef.current.has(e.pointerId))return;
    const p=localPoint(e);pointersRef.current.set(e.pointerId,p);
    if(pointersRef.current.size===2&&pinchRef.current){
      const [a,b]=[...pointersRef.current.values()],distance=Math.hypot(a.x-b.x,a.y-b.y),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      if(pinchRef.current.distance>0)zoomAt(distance/pinchRef.current.distance,pinchRef.current.mid);
      const v=viewRef.current;setView({...v,x:v.x+mid.x-pinchRef.current.mid.x,y:v.y+mid.y-pinchRef.current.mid.y});
      pinchRef.current={distance,mid};return;
    }
    const gesture=gestureRef.current;if(!gesture||pinchedRef.current)return;
    gesture.moved ||= Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>5;
    if(gesture.kind==='pan'){
      const v=viewRef.current;setView({...v,x:v.x+p.x-gesture.last.x,y:v.y+p.y-gesture.last.y});
    }else if(gesture.kind==='drag'){
      const target=toImage(p);
      draftRef.current=history.present.map((point,i)=>i===gesture.index?clamp({
        x:point.x+(target.x-gesture.origin.x),y:point.y+(target.y-gesture.origin.y),
      }):point);
      setCursor(draftRef.current[gesture.index]);
      setDraft(draftRef.current);
    }
    gesture.last=p;
  };
  const finish=(e:React.PointerEvent<HTMLCanvasElement>,cancelled=false) => {
    const gesture=gestureRef.current;
    pointersRef.current.delete(e.pointerId);
    if(!cancelled&&!pinchedRef.current&&gesture){
      if(gesture.kind==='drag'&&draftRef.current)dispatch({type:'commit',points:draftRef.current});
      if(gesture.kind==='add'&&!gesture.moved&&history.present.length<4){
        const p=toImage(localPoint(e));
        if(p.x>=0&&p.x<=naturalW&&p.y>=0&&p.y<=naturalH){dispatch({type:'commit',points:[...history.present,p]});setSelected(history.present.length);}
      }
    }
    gestureRef.current=null;setDraft(null);draftRef.current=null;
    if(!pointersRef.current.size){pinchedRef.current=false;pinchRef.current=null;}
  };
  const exportPng=() => {
    if(!imageRef.current)return;
    try{
      const snapshot=createManualSnapshot(imageRef.current,naturalW,naturalH,workspace,brightness,contrast,inverted);
      const link=document.createElement('a');link.download='cobbai-manual.png';link.href=snapshot;link.click();setError('');
    }catch{setError(text.exportError);}
  };

  return <div ref={rootRef} tabIndex={-1} role={expanded?'dialog':undefined} aria-modal={expanded?true:undefined}
    aria-label={expanded?'Manual Cobb':undefined} className={`manual-workbench${expanded?' is-expanded':''}`} onKeyDown={handleKey}>
    <div className="manual-toolbar" role="toolbar" aria-label={lang==='tr'?'Manuel ölçüm araçları':'Manual measurement tools'}>
      <strong>Cobb <span aria-live="polite">{angle===null?'—':`${angle}°`}</span></strong>
      <button onClick={()=>dispatch({type:'undo'})} disabled={hidden||!history.past.length}>{text.undo}</button>
      <button onClick={()=>dispatch({type:'redo'})} disabled={hidden||!history.future.length}>{text.redo}</button>
      <button onClick={reset} disabled={hidden||!points.length}>{text.reset}</button>
      <button onClick={fit}>{text.fit}</button>
      <button aria-label={text.zoomOut} onClick={()=>zoomAt(0.8,{x:sizeRef.current.width/2,y:sizeRef.current.height/2})}>−</button>
      <button aria-label={text.zoomIn} onClick={()=>zoomAt(1.25,{x:sizeRef.current.width/2,y:sizeRef.current.height/2})}>+</button>
      <button aria-pressed={panMode||hidden} onClick={()=>{if(hidden){setLayer('active');setPanMode(false);}else setPanMode(!panMode);}}>{panMode||hidden?text.draw:text.pan}</button>
      <button onClick={exportPng} disabled={!completeManualMeasurements(workspace).length}>{text.export}</button>
      {onReport&&<button onClick={()=>{if(!imageRef.current)return;try{const snapshot=createManualSnapshot(imageRef.current,naturalW,naturalH,workspace,brightness,contrast,inverted);setExpanded(false);onReport(snapshot);}catch{setError(text.exportError);}}} disabled={!completeManualMeasurements(workspace).length}>{extra.report}</button>}
      <button aria-pressed={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?text.collapse:text.expand}</button>
      {onClose&&<button onClick={onClose} aria-label={text.close}>✕</button>}
    </div>
    {header}
    <div className="manual-view-options">
      <select aria-label={layerText[0]} value={layer} onChange={e=>setLayer(e.target.value)}>
        <option value="active">{layerText[1]}</option>
        <option value="all">{layerText[2]}</option>
        <option value="hidden">{layerText[3]}</option>
      </select>
      <button aria-pressed={magnifier} onClick={()=>setMagnifier(!magnifier)}>{extra.magnifier} 2×</button>
      {!hidden&&<button disabled={!points[selected]} onClick={()=>focusPoint(points[selected])}>
        {lang==='tr'?'Noktaya odaklan':lang==='ar'?'ركّز على النقطة':'Focus point'}
      </button>}
      {onInvert&&<button aria-pressed={inverted} onClick={onInvert}>{extra.invert}</button>}
      {!hidden&&angle!==null&&<button aria-expanded={adjustLines} onClick={()=>setAdjustLines(v=>!v)}>{text.adjust}</button>}
    </div>
    {adjustLines&&!hidden&&angle!==null&&<div className="manual-rotation">
      {[0,2].map(i=>{
        const label=i===0?text.upper:text.lower;
        return <div key={i} role="group" aria-label={label}>
          <span>{label} <bdi dir="ltr">{lineTilt(points[i],points[i+1]).toFixed(1)}°</bdi></span>
          <div dir="ltr">{[-1,-.1,.1,1].map(step=>{
            const line=rotateLine(points[i],points[i+1],step,naturalW,naturalH);
            const updated=points.slice();
            if(line)updated.splice(i,2,...line);
            const value=(step>0?'+':'')+step+'°';
            return <button key={step} disabled={!line||!!draft||manualCobb(updated)===null}
              aria-label={label+' '+value} onClick={()=>{
                setSelected(i);setCursor(null);dispatch({type:'commit',points:updated});
              }}>{value}</button>;
          })}</div>
        </div>;
      })}
      <p>{text.rotation}</p>
    </div>}
    <p className="manual-help">{hidden?layerText[4]:text.hint}</p>
    <div className="manual-point-tabs" style={hidden?{display:'none'}:undefined}>
      {text.points.map((label,i)=><button key={label} disabled={!points[i]} aria-pressed={selected===i} onClick={()=>{
        setSelected(i);setCursor(null);
        if(!autoFit.current&&viewRef.current.zoom>=4)focusPoint(points[i]);
      }}>{i+1}. {label}{points[i]?' ✓':''}</button>)}
    </div>
    <div className="manual-canvas-wrap">
      <canvas ref={canvasRef} tabIndex={0} aria-label={lang==='tr'?'Manuel Cobb ölçüm alanı':'Manual Cobb measurement canvas'}
        style={{cursor:panMode||hidden?'grab':'crosshair'}} onPointerDown={handleDown} onPointerMove={handleMove}
        onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onContextMenu={e=>e.preventDefault()} />
      {!loaded&&<span className="manual-loading">{text.loading}</span>}
    </div>
    {points.length===4&&angle===null&&<p className="manual-help" role="alert">{points[0].y+points[1].y>=points[2].y+points[3].y?
      (lang==='tr'?'İlk iki noktayı üst, son ikisini alt son plağa yerleştirin.':lang==='ar'?'ضع النقطتين الأوليين أعلى النقطتين الأخيرتين.':'Place the upper line above the lower line.'):text.invalid}</p>}
    {sensitivity!==null&&!hidden&&<p className="manual-help" style={{color:'#ffcf78'}}>
      {lang==='tr'?'Bir uç 1 piksel kayarsa açı en fazla yaklaşık':lang==='ar'?'تغير الزاوية التقريبي عند تحريك نقطة بمقدار بكسل واحد':'Moving one endpoint by 1 pixel can change the angle by up to about'} {sensitivity}°
      {lang==='tr'?' değişebilir. Bu değer klinik hata payını göstermez.':lang==='ar'?' · ليس هامش خطأ سريرياً.':'. This is not a clinical error estimate.'}
    </p>}
    {error&&<p role="alert">{error}</p>}
    <details hidden={hidden} className="manual-coordinates"><summary>{text.coordinates}</summary>
      {points.map((point,i)=><div key={i}><span>{text.points[i]}</span>{(['x','y'] as const).map(axis=><label key={axis}>{axis.toUpperCase()} %
        <input key={`${i}-${axis}-${point[axis]}`} aria-label={`${text.points[i]} ${axis.toUpperCase()} %`} type="number" min={0} max={100} step={0.1}
          defaultValue={Number((point[axis]/(axis==='x'?naturalW:naturalH)*100).toFixed(4))}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}
          onBlur={e=>{const v=Number(e.target.value);
            const original=Number((point[axis]/(axis==='x'?naturalW:naturalH)*100).toFixed(4));
            if(e.target.value===''||!Number.isFinite(v)||v<0||v>100||v===original){e.target.value=String(original);return;}
            dispatch({type:'commit',points:points.map((p,j)=>i===j?clamp({...p,[axis]:v/100*(axis==='x'?naturalW:naturalH)}):p)});}} /></label>)}</div>)}
    </details>
  </div>;
}

export default function AdvancedManualTool(props:Props){
  const text=getProjectCopy(props.lang??'tr');
  const [expanded,setExpanded]=useState(false);
  const [magnifier,setMagnifier]=useState(false);
  const [layer,setLayer]=useState('active');
  const [fallback,setFallback]=useState(emptyManualWorkspace);
  const workspace=props.workspace??fallback;
  const active=workspace.measurements.find(m=>m.id===workspace.activeId)!;
  const update=(next:ManualWorkspace)=>{if(props.onWorkspaceChange)props.onWorkspaceChange(next);else setFallback(next);};
  const header=<div className="manual-measurements">
    <label>{text.active}<select aria-label={text.active} value={workspace.activeId} onChange={e=>update({...workspace,activeId:e.target.value})}>
      {workspace.measurements.map(measurement=><option key={measurement.id} value={measurement.id}>{measurement.label}{manualCobb(measurement.points)===null?'':` · ${manualCobb(measurement.points)}°`}</option>)}
    </select></label>
    <label>{text.label}<input key={`${active.id}-${active.label}`} defaultValue={active.label} maxLength={80} onBlur={e=>{
      const label=e.target.value.trim();
      if(!label||workspace.measurements.some(m=>m.id!==active.id&&m.label===label)){e.target.value=active.label;return;}
      if(label!==active.label)update({...workspace,measurements:workspace.measurements.map(m=>m.id===active.id?{...m,label}:m)});
    }} /></label>
    <button disabled={layer==='hidden'||workspace.measurements.length>=MAX_MANUAL_MEASUREMENTS} title={text.limit} onClick={()=>{
      let n=1;while(workspace.measurements.some(m=>m.label===`Cobb ${n}`))n++;
      const measurement={id:crypto.randomUUID(),label:`Cobb ${n}`,points:[]};
      update({activeId:measurement.id,measurements:[...workspace.measurements,measurement]});
    }}>{text.add}</button>
    <button disabled={layer==='hidden'||workspace.measurements.length===1} onClick={()=>{
      if(active.points.length&&!window.confirm(text.removeConfirm))return;
      const measurements=workspace.measurements.filter(m=>m.id!==active.id);update({activeId:measurements[0].id,measurements});
    }}>{text.remove}</button>
  </div>;
  return <SingleCobbTool {...props} key={active.id} expanded={expanded} setExpanded={setExpanded} header={header} workspace={workspace} initialPoints={active.points}
    layer={layer} setLayer={setLayer} magnifier={magnifier} setMagnifier={setMagnifier}
    onCobbMeasured={(angle,points)=>{
      if(JSON.stringify(active.points)!==JSON.stringify(points))update({...workspace,measurements:workspace.measurements.map(m=>m.id===active.id?{...m,points}:m)});
      props.onCobbMeasured?.(angle,points);
    }} />;
}
