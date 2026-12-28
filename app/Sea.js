import {useEffect,useRef} from 'react'
export default function Sea({still}){
 const ref=useRef(null)
 useEffect(()=>{
  if(still||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const canvas=ref.current,g=canvas.getContext('webgl',{alpha:true,antialias:false})
  if(!g)return
  const program=g.createProgram()
  function shader(type,source){
    const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);g.attachShader(program,s);g.deleteShader(s)
  }
  shader(g.VERTEX_SHADER,'attribute vec2 vertex;varying vec2 uv;void main(){uv=vertex*.5+.5;gl_Position=vec4(vertex,0.,1.);}')
  shader(g.FRAGMENT_SHADER,`precision highp float;
  varying vec2 uv; uniform vec2 scale;uniform float t; uniform sampler2D photo; uniform vec4 drops[5];
  void main(){
   vec2 p=(uv-.5)*scale+.5;
   float d=max(0.,.42-p.y);
   vec2 flow=vec2(sin(p.y*170.+t*1.5+p.x*20.)+cos(p.x*82.+t*.69),sin(p.x*56.+p.y*66.+t)+sin(p.y*210.-t*.8));
   vec2 shift=flow*.004*d;
   float light=0.;
   for(int i=0;i<5;i++){
    vec2 a=(p-drops[i].xy)*vec2(1.5,2.);
    float r=length(a);float age=t-drops[i].z;
    float wave=sin(145.*(r-age*.16))*exp(-22.*abs(r-age*.16)-age*1.3)*drops[i].w;
    shift+=a/(r+.001)*wave*.011; light+=.052*wave;
   }
   gl_FragColor=vec4(texture2D(photo,p+shift).rgb+light,1.);
  }`)
  g.linkProgram(program)
  if(!g.getProgramParameter(program,g.LINK_STATUS))return
  g.useProgram(program)
  const buffer=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buffer)
  g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW)
  const pos=g.getAttribLocation(program,'vertex');g.enableVertexAttribArray(pos);g.vertexAttribPointer(pos,2,g.FLOAT,false,0,0)
  const loc=x=>g.getUniformLocation(program,x),scale=loc('scale'),t=loc('t'),points=loc('drops[0]')
  const tex=g.createTexture(),image=new Image(),drops=new Float32Array(20)
  let raf,slot=0,last=0,sx=1,sy=1
  const resize=()=>{const ratio=Math.min(devicePixelRatio,1.3,1700/innerWidth);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;g.viewport(0,0,canvas.width,canvas.height);sx=Math.min(1,innerWidth/innerHeight/1.5);sy=Math.min(1,1.5*innerHeight/innerWidth);g.uniform2f(scale,sx,sy)}
  const touch=e=>{if(e.target.closest('button,a'))return;drops.set([.5+(e.clientX/innerWidth-.5)*sx,.5+(.5-e.clientY/innerHeight)*sy,performance.now()/1000,1],slot*4);slot=(slot+1)%5}
  const tick=ms=>{raf=requestAnimationFrame(tick);if(ms-last<40||document.hidden)return;last=ms;g.uniform1f(t,ms/1000);g.uniform4fv(points,drops);g.drawArrays(g.TRIANGLES,0,3)}
  image.onload=()=>{g.bindTexture(g.TEXTURE_2D,tex);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true)
   for(const x of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,x,g.CLAMP_TO_EDGE)
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,image)
   resize();window.addEventListener('resize',resize);window.addEventListener('pointerdown',touch);raf=requestAnimationFrame(tick)}
  image.src='/water.png'
  return ()=>{image.onload=null;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);window.removeEventListener('pointerdown',touch);g.deleteTexture(tex);g.deleteBuffer(buffer);g.deleteProgram(program);g.clear(g.COLOR_BUFFER_BIT)}
 },[still])
 return <canvas aria-hidden="true" ref={ref} className="sea"/>
}
