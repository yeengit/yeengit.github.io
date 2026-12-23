const opening=(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const panel=document.querySelector('.stack'),eyes=document.querySelector('.eye');
  const gate=document.querySelector('#enter');
  const rgb=[0,0,0];
  let start=null;
  function cycle(now){
    const phase=Math.PI+now*2*Math.PI/30000;
    for(let i=0;i<3;i++)rgb[i]=Math.round(255*(.53+.47*Math.cos(phase-i*2*Math.PI/3)));
    document.body.style.setProperty('--accent',rgb.join(' '));
    if(!reduced)requestAnimationFrame(cycle);
  }
  cycle(0);
  function ease(t){
    const x=Math.max(0,Math.min(1,t));
    return x*x*(3-2*x);
  }
  function seconds(){
    return reduced?10:start===null?0:(performance.now()-start)/1000;
  }
  function begin(now=performance.now()){
    if(start!==null)return;
    start=now;
    gate.inert=true;
    panel.inert=false;
    document.body.classList.remove('locked');
    function frame(){
      const age=seconds();
      panel.style.opacity=ease(age/3.2);
      eyes.style.opacity=.94*ease(age/3.2);
      gate.style.opacity=1-ease(age/.75);
      if(age>=.75)gate.hidden=true;
      if(age<3.2)requestAnimationFrame(frame);
    }
    frame();
  }
  return {begin,seconds,ease,reduced,rgb,get started(){return start!==null}};
})();

// Rasterize a complete word once. A single textured triangle curves and
// scrolls the rows without measuring or drawing letters on every frame.
(()=>{
  const gate=document.querySelector('#enter'),canvas=document.querySelector('#entryInk');
  const tile=document.createElement('canvas');
  tile.width=512;tile.height=160;
  const pen=tile.getContext('2d');
  pen.font='900 148px "Segoe UI",sans-serif';
  pen.textBaseline='middle';
  pen.textAlign='center';
  pen.lineWidth=3.6;
  pen.strokeStyle='white';
  pen.fillStyle='rgba(255,255,255,.22)';
  pen.strokeText('YEEN',256,80,420);
  pen.fillText('YEEN',256,80,420);
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false});
  if(!gl){
    canvas.style.backgroundImage='url('+tile.toDataURL()+')';
    canvas.classList.add('flatInk');
    return;
  }
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    out vec2 uv;
    void main(){
      vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      uv=vec2(p.x,1.-p.y);
      gl_Position=vec4(p*2.-1.,0.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform vec2 bounds;
    uniform sampler2D ink;
    uniform vec3 hue;
    uniform float phase;
    in vec2 uv;
    out vec4 color;
    void main(){
      vec2 p=(uv-.5)*bounds;
      float radius=length(bounds)*.58;
      p*=inversesqrt(1.-dot(p,p)/(radius*radius));
      float size=clamp(min(bounds.x,bounds.y)*.085,36.,78.);
      vec2 q=mat2(.8660254,.5,-.5,.8660254)*p/(size*vec2(3.45,1.08));
      q.x+=phase;
      vec2 dx=dFdx(q),dy=dFdy(q);
      q.x+=.5*mod(floor(q.y),2.);
      float a=textureGrad(ink,q,dx,dy).a;
      color=vec4(hue*a,a);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const loc=name=>gl.getUniformLocation(program,name);
  const bounds=loc('bounds'),phase=loc('phase'),hue=loc('hue');
  function resize(){
    const w=gate.clientWidth,h=gate.clientHeight,d=Math.min(2,devicePixelRatio);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(bounds,w,h);
    if(opening.reduced)paint(0);
  }
  function paint(now){
    if(gate.hidden){
      window.removeEventListener('resize',resize);
      gl.deleteTexture(tex);gl.deleteProgram(program);
      return;
    }
    const [r,g,b]=opening.rgb;
    gl.uniform3f(hue,r/255,g/255,b/255);
    gl.uniform1f(phase,(now%10500)/10500);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(!opening.reduced)requestAnimationFrame(paint);
  }
  resize();
  window.addEventListener('resize',resize);
  if(!opening.reduced)requestAnimationFrame(paint);
})();


