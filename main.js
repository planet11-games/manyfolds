import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import shader from './field.glsl'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
$('logo').innerHTML=Array.from({length:10},(_,i)=>'<ellipse rx="10" ry="20" transform="rotate('+18*i+')"/>').join('')
if(!canvas.getContext('webgl2')){$('status').textContent='WebGL 2 required. Check hardware acceleration.';throw Error('WebGL2 required')}
const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
renderer.debug.onShaderError=(gl,p,v,f)=>{console.error(gl.getShaderInfoLog(f));$('status').textContent='Shader error'}
const cam=new T.PerspectiveCamera(),controls=new OrbitControls(cam,canvas)
controls.minDistance=.03;controls.maxDistance=15
const u={},set=(key,value)=>(u[key]??={}).value=value
// Bake a periodic 3D material, with a broad softbox and a warm edge light.
const data=new Uint8Array(256**3*4)
const stops=[[13,23,45],[21,90,109],[64,192,182],[231,239,206],[252,161,91],[147,59,49],[13,23,45]]
const lut=Array.from({length:1024},(_,i)=>{
 const t=i*6/1024,j=Math.floor(t)
 return stops[j].map((v,k)=>v+(stops[j+1][k]-v)*(t-j))
})
for(let y=0;y<256;y++)for(let x=0;x<256;x++){
 const a=x/128-1,b=y/128-1,r=Math.hypot(a,b)
 const shine=155*Math.exp(-9*((a+.35)**2+(b-.55)**2))+90*Math.pow(Math.min(1,r),9)
 const offset=Math.floor(1024*(.24*a+.18*b+.14*r+.11*Math.sin(4*a+2*b)))
 for(let z=0;z<256;z++){
  const c=lut[(offset+4*z)&1023],i=4*(x+256*(y+256*z))
  for(let k=0;k<3;k++)data[i+k]=Math.min(255,c[k]+shine)
  data[i+3]=255
 }
}
const tex=new T.Data3DTexture(data,256,256,256)
tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapR=T.RepeatWrapping;tex.needsUpdate=true
set('volume',tex);set('viewWorld',cam.matrixWorld)
const size=new T.Vector2(),jitter=new T.Vector2()
set('size',size);set('jitter',jitter)
const scene=new T.Scene(),camera=new T.Camera()
const material=fragmentShader=>new T.ShaderMaterial({uniforms:u,glslVersion:T.GLSL3,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader})
const trace=material(shader),display=material('uniform sampler2D previous;uniform vec2 screen;out vec4 pixel;void main(){pixel=texture(previous,gl_FragCoord.xy/screen);}')
const quad=new T.Mesh(new T.PlaneGeometry(2,2),trace)
quad.frustumCulled=false;scene.add(quad)
const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
let front=target(),back=target(),n=0,last=0,frame,scale=.5
function invalidate(){
 draw.stamp=-1;last=performance.now(); n=0
 if(!frame)frame=requestAnimationFrame(draw)
}
function halton(i,b){let s=0,h=1;while(i){h/=b;s+=h*(i%b);i=Math.floor(i/b)}return s}
function draw(now){
 frame=null
 const draft=now-last<230
 if(draft&&last===draw.stamp){frame=requestAnimationFrame(draw);return}
 draw.stamp=last
 const w=canvas.clientWidth,h=canvas.clientHeight
 const ratio=Math.min(devicePixelRatio,Math.sqrt(8300000/(w*h)))
 const W=Math.max(1,Math.floor(w*ratio)),H=Math.max(1,Math.floor(h*ratio))
 if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false)
 set('screen',new T.Vector2(W,H))
 const s=draft?Math.min(scale,Math.sqrt(380000/(W*H))):1
 size.set(Math.max(1,Math.floor(W*s)),Math.max(1,Math.floor(H*s)))
 for(const rt of [front,back])rt.setSize(size.x,size.y)
 cam.updateMatrixWorld()
 set('draft',draft);set('count',n);set('previous',front.texture)
 jitter.set(n?halton(n,2)-.5:0,n?halton(n,3)-.5:0)
 quad.material=trace;renderer.setRenderTarget(back);renderer.render(scene,camera)
 ;[front,back]=[back,front]
 set('previous',front.texture);quad.material=display;renderer.setRenderTarget(null);renderer.render(scene,camera)
 $('res').textContent=size.x+' × '+size.y
 if(!draft)n++
 $('status').textContent=draft?'Interactive':(n<+$('spp').value?'Refining':'Resolved')+' · '+n+' spp'
 if(draft||n<+$('spp').value)frame=requestAnimationFrame(draw)
}
function slider(group,key,title,min,max,value,step=.01){
 const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
 label.htmlFor=key;label.append(title,out)
 Object.assign(input,{id:key,type:'range',min,max,step,value})
 input.oninput=()=>{set(key,+input.value);out.value=(+input.value).toFixed(step===1?0:2);input.style.setProperty('--fill',100*(input.value-min)/(max-min)+'%');invalidate()}
 $(group).append(label,input);input.oninput()
}
function geometry(){
 const i=$('shape').selectedIndex;set('kind',i);$('geometry').replaceChildren()
 slider('geometry','power',...([['Power',2,14,8],['Scale',-3,-1.5,-2],['Julia real',-1,.5,-.4],['Expansion',1.55,2.55,1.85]][i]))
 slider('geometry','twist',i===2?'Slice':'Twist',-1.6,1.6,i===3?.21:0)
 slider('geometry','iterations','Iterations',3,18,11,1)
}
function home(){controls.target.set(0,0,0);cam.position.set(1.35,.83,3.52);controls.update();invalidate()}
const buttons=['Lagoon','Orchid','Ember','Silver'].map((name,i)=>{
 const b=document.createElement('button');b.title=name;b.setAttribute('aria-label',name)
 b.style.background=['linear-gradient(120deg,#105570,#5ce0c9,#ffe5af,#ec7938)','linear-gradient(120deg,#513683,#f58caf,#aff)','linear-gradient(120deg,#611c28,#ff6939,#ffe59a)','linear-gradient(120deg,#343840,#fff)'][i]
 b.onclick=()=>{buttons.forEach(el=>el.classList.toggle('active',el===b));set('palette',i);invalidate()}
 document.querySelector('nav').append(b);return b
})
function reset(){
 $('shape').selectedIndex=0;$('spp').value='16';geometry();home();buttons[0].click()
 $('colour').replaceChildren();$('fog').replaceChildren()
 slider('colour','phase','Volume offset',0,1,.04)
 slider('colour','blend','Orbit influence',0,1,.57)
 slider('fog','density','Density',0,2,.09)
 slider('fog','frequency','Gradient frequency',.1,10,3)
}
$('save').onclick=()=>{const a=document.createElement('a');a.download='manyfolds.png';a.href=canvas.toDataURL();a.click()}
$('hide').onclick=()=>{$('hide').textContent=document.body.classList.toggle('clean')?'Show controls':'Hide controls'}
$('shape').onchange=()=>{geometry();home()}
$('spp').onchange=invalidate;$('reset').onclick=reset;$('home').onclick=home
controls.addEventListener('change',invalidate)
new ResizeObserver(invalidate).observe(canvas)
reset()
