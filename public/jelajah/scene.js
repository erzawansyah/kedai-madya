/* eslint-disable */
/* 3D diorama of Kedai Madya, copied from build/scene.js. Loaded as an ES module by src/components/site/JelajahBoot.tsx
 * (import map: three -> jsDelivr three@0.160.0). Patched for client-side navigation: each load gets a token and the
 * render loop disposes the renderer once window.__madya.token changes. */
const M = window.__madya ||= {progress:0,pointer:{x:0,y:0},energy:0,sceneVisible:true};
/* Realistic reconstruction of Kedai Madya, laid out from the owner's floor plan:
   street -> parking + yard under a cream shade sail (0..-7.8) -> roofed teras (-7.8..-10.8)
   -> wide entrance with the hanging book shelf -> dining room (-10.8..-20.4)
   -> L-shaped kasir + open kitchen (back right, -20.4..-25.9) -> kamar mandi | lorong | mushola, kamar, gudang (-25.9..-31.5)
   side lane on the right, sawah behind. 1 unit = 1 metre. */
async function boot(){
  const token={};M.token=token; // Next.js port: JelajahBoot sets M.token=null on unmount to dispose this instance

  await new Promise(r=>{ if(document.readyState!=='loading') setTimeout(r,30); else addEventListener('DOMContentLoaded',()=>setTimeout(r,30)); });
  const root=document.documentElement;
  for(let i=0;i<200&&!root.classList.contains('live');i++){if(root.classList.contains('static'))return;await new Promise(r=>setTimeout(r,50))}
  if(!root.classList.contains('live')) return;
  const THREE = await import('three');
  const {Sky} = await import('three/addons/objects/Sky.js');
  const {RoundedBoxGeometry} = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const small = innerWidth<861 || (navigator.hardwareConcurrency||8)<=4;
  let EffectComposer,RenderPass,UnrealBloomPass,OutputPass,GTAOPass;
  if(!small){try{({EffectComposer}=await import('three/addons/postprocessing/EffectComposer.js'));({RenderPass}=await import('three/addons/postprocessing/RenderPass.js'));({UnrealBloomPass}=await import('three/addons/postprocessing/UnrealBloomPass.js'));({OutputPass}=await import('three/addons/postprocessing/OutputPass.js'));try{({GTAOPass}=await import('three/addons/postprocessing/GTAOPass.js'))}catch(e){GTAOPass=null}}catch(e){EffectComposer=null}}
  await (document.fonts ? document.fonts.ready : Promise.resolve());
  if(M.token!==token) return;

  const canvas=document.getElementById('gl');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, small?1.25:1.75));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.5;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(small?55:40,1,0.08,4000);
  const pmrem=new THREE.PMREMGenerator(renderer);
  const world=new THREE.Group();world.scale.x=-1;scene.add(world); // the owner's sketch is drawn from above with the street at the top: mirror so left/right match a visitor facing the kedai
  const maxAniso=renderer.capabilities.getMaxAnisotropy();

  /* ---------- helpers ---------- */
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const rr=(a,b)=>a+rnd()*(b-a);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const C=c=>new THREE.Color(c);
  const tex=(w,h,draw,rep,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,maxAniso);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);return t};
  const speckle=(g,w,h,n,cols,a=.08,s=2)=>{for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.globalAlpha=a*rnd()+.02;const r=rnd()*s+.5;g.fillRect(rnd()*w,rnd()*h,r,r)}g.globalAlpha=1};
  const std=(o)=>new THREE.MeshStandardMaterial(Object.assign({roughness:.8,metalness:0},o));
  const shade=(m)=>{m.castShadow=true;m.receiveShadow=true;return m};
  const put=(geo,mat,x,y,z,p)=>{const m=shade(new THREE.Mesh(geo,mat));m.position.set(x,y,z);(p||world).add(m);return m};
  const box=(w,h,d,mat,x,y,z,p,rad=0)=>put(rad?new RoundedBoxGeometry(w,h,d,2,rad):new THREE.BoxGeometry(w,h,d),mat,x,y,z,p);
  const cyl=(rt,rb,h,s,mat,x,y,z,p)=>put(new THREE.CylinderGeometry(rt,rb,h,s),mat,x,y,z,p);
  const group=(x=0,y=0,z=0,ry=0,p)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;(p||world).add(g);return g};
  const plane=(w,d,mat,x,y,z)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;world.add(m);return m};

  /* ---------- procedural textures (colours sampled from the photos) ---------- */
  const T={};
  const pave=(g,w,h,col)=>{const bw=64,bh=32;for(let y=0;y<h;y+=bh)for(let x=-(y/bh%2)*bw/2;x<w;x+=bw){col(g,x,y,bw,bh)}};
  T.paving=tex(512,512,(g,w,h)=>{g.fillStyle='#857868';g.fillRect(0,0,w,h);pave(g,w,h,(g,x,y,bw,bh)=>{const v=rr(-14,12);g.fillStyle=`rgb(${192+v},${176+v},${150+v})`;g.fillRect(x+2,y+2,bw-4,bh-4)});speckle(g,w,h,9000,['#000','#fff','#6b5d4e'],.12,2)},[5,5]);
  T.pavingB=tex(512,512,(g,w,h)=>{g.fillStyle='#333';g.fillRect(0,0,w,h);pave(g,w,h,(g,x,y,bw,bh)=>{g.fillStyle='#ddd';g.fillRect(x+3,y+3,bw-6,bh-6)});speckle(g,w,h,6000,['#000','#fff'],.2,2)},[5,5],false);
  T.asphalt=tex(512,512,(g,w,h)=>{g.fillStyle='#5a5c60';g.fillRect(0,0,w,h);speckle(g,w,h,30000,['#2c2d30','#8a8c90','#46474b'],.35,2.2)},[16,2]);
  T.tile=tex(512,512,(g,w,h)=>{g.fillStyle='#bdb8ae';g.fillRect(0,0,w,h);const s=128;for(let y=0;y<h;y+=s)for(let x=0;x<w;x+=s){const v=rr(-5,4);g.fillStyle=`rgb(${238+v},${235+v},${228+v})`;g.fillRect(x+1.5,y+1.5,s-3,s-3);g.globalAlpha=.05;for(let k=0;k<6;k++){g.fillStyle='#9a958c';g.beginPath();g.ellipse(x+rnd()*s,y+rnd()*s,rr(6,30),rr(2,6),rnd()*3,0,7);g.fill()}g.globalAlpha=1}},[5,8]);
  T.plaster=tex(512,512,(g,w,h)=>{g.fillStyle='#f2efe8';g.fillRect(0,0,w,h);speckle(g,w,h,14000,['#d9d4c9','#ffffff','#cfc9bd'],.16,3)},[3,1]);
  T.mint=tex(512,512,(g,w,h)=>{g.fillStyle='#b9dccb';g.fillRect(0,0,w,h);speckle(g,w,h,14000,['#9cc6b2','#d2eadf','#8fb8a5'],.2,3);const gr=g.createLinearGradient(0,h*.8,0,h);gr.addColorStop(0,'rgba(90,110,95,0)');gr.addColorStop(1,'rgba(90,110,95,.35)');g.fillStyle=gr;g.fillRect(0,0,w,h)},[3,1]);
  T.terracotta=tex(256,256,(g,w,h)=>{g.fillStyle='#d4733f';g.fillRect(0,0,w,h);speckle(g,w,h,6000,['#b65a2c','#e58a55'],.2,3)},[2,1]);
  T.wood=tex(512,128,(g,w,h)=>{g.fillStyle='#a8763f';g.fillRect(0,0,w,h);for(let i=0;i<60;i++){g.strokeStyle=`rgba(${rnd()<.5?60:200},${rnd()<.5?35:140},${rnd()<.5?15:80},${rr(.05,.18)})`;g.lineWidth=rr(.5,2.5);g.beginPath();const y=rnd()*h;g.moveTo(0,y);for(let x=0;x<=w;x+=32)g.lineTo(x,y+Math.sin(x*.02+i)*rr(1,4));g.stroke()}},[1,1]);
  T.stone=tex(512,256,(g,w,h)=>{g.fillStyle='#b9b4aa';g.fillRect(0,0,w,h);for(let i=0;i<80;i++){const cx=rnd()*w,cy=rnd()*h,r=rr(14,30);const v=rr(40,85);g.fillStyle=`rgb(${v},${v-2},${v+2})`;g.beginPath();for(let k=0;k<7;k++){const a=k/7*Math.PI*2,rad=r*rr(.7,1.15);g.lineTo(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad*.7)}g.closePath();g.fill()}speckle(g,w,h,5000,['#000','#888'],.25,2)},[3,1]);
  T.bamboo=tex(256,256,(g,w,h)=>{g.fillStyle='#e4efe2';g.fillRect(0,0,w,h);for(let x=18;x<w;x+=46){g.fillStyle='#6fa25f';g.fillRect(x,0,12,h);for(let y=rnd()*30;y<h;y+=58){g.fillStyle='#4e7d42';g.fillRect(x-1,y,14,3);g.strokeStyle='#5f9150';g.lineWidth=2;g.beginPath();g.moveTo(x+12,y);g.quadraticCurveTo(x+30,y-6,x+34,y+8);g.stroke()}}g.strokeStyle='#c9d6c6';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2)},[5,1]);
  T.dirt=tex(256,256,(g,w,h)=>{g.fillStyle='#a49379';g.fillRect(0,0,w,h);speckle(g,w,h,9000,['#7d6d55','#c4b498','#5d513f'],.3,3)},[40,1]);
  T.grass=tex(256,256,(g,w,h)=>{g.fillStyle='#6f8f42';g.fillRect(0,0,w,h);speckle(g,w,h,12000,['#4e6d2d','#93b25a','#3e5a22'],.35,3)},[60,60]);
  T.sawah=tex(512,512,(g,w,h)=>{g.fillStyle='#5f8a35';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=6){g.fillStyle=y%12?'#7aa544':'#4f7a2b';g.fillRect(0,y,w,3)}g.fillStyle='#8a7a5a';for(let x=0;x<w;x+=128)g.fillRect(x,0,5,h);speckle(g,w,h,6000,['#3b5a20','#a6c86a'],.3,2)},[10,6]);
  T.corr=tex(64,64,(g,w,h)=>{g.fillStyle='#7d858b';g.fillRect(0,0,w,h);speckle(g,w,h,800,['#5d646a','#a3abb0'],.3,2)},[1,1]);
  T.roofTile=tex(256,256,(g,w,h)=>{g.fillStyle='#3d3b3a';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=22){g.fillStyle='#2b2a29';g.fillRect(0,y,w,4)}speckle(g,w,h,5000,['#555','#222'],.3,2)},[4,3]);
  T.canvas=tex(256,256,(g,w,h)=>{g.fillStyle='#e8d9b5';g.fillRect(0,0,w,h);for(let i=0;i<w;i+=3){g.fillStyle='rgba(120,100,60,.05)';g.fillRect(i,0,1,h);g.fillRect(0,i,w,1)}},[3,3]);
  T.concrete=tex(256,256,(g,w,h)=>{g.fillStyle='#b3aea4';g.fillRect(0,0,w,h);speckle(g,w,h,9000,['#8f8a80','#d0ccc3'],.25,3)},[2,12]);

  const Mt={
    paving:std({map:T.paving,bumpMap:T.pavingB,bumpScale:1.2,roughness:.92}),
    asphalt:std({map:T.asphalt,roughness:.95}),
    tile:std({map:T.tile,roughness:.16}),
    plaster:std({map:T.plaster,roughness:.92}),
    mint:std({map:T.mint,roughness:.9}),
    terra:std({map:T.terracotta,roughness:.9}),
    wood:std({map:T.wood,roughness:.6}),
    woodDark:std({map:T.wood,color:'#8c6a4a',roughness:.65}),
    chairOrange:std({map:T.wood,color:'#e0896a',roughness:.55}),
    steelBlack:std({color:'#1d1f22',roughness:.45,metalness:.7}),
    steel:std({color:'#c9ccd0',roughness:.3,metalness:.9}),
    toska:std({color:'#2fa3b8',roughness:.38,metalness:.35}),
    stone:std({map:T.stone,roughness:.95}),
    bamboo:std({map:T.bamboo,roughness:.25}),
    dirt:std({map:T.dirt,roughness:1}),
    grass:std({map:T.grass,roughness:1}),
    sawah:std({map:T.sawah,roughness:.85}),
    water:std({color:'#5d7f7a',roughness:.06,metalness:.1}),
    corr:std({map:T.corr,roughness:.42,metalness:.75,side:THREE.DoubleSide}),
    roofTile:std({map:T.roofTile,roughness:.85}),
    canvas:std({map:T.canvas,roughness:.95,side:THREE.DoubleSide}),
    concrete:std({map:T.concrete,roughness:.95}),
    glass:std({color:'#dfeef0',roughness:.04,transparent:true,opacity:.2,depthWrite:false}),
    potWhite:std({color:'#f3f1ea',roughness:.5}),
    leaf:std({color:'#4f8a34',roughness:.65,side:THREE.DoubleSide}),
    leaf2:std({color:'#6aa645',roughness:.65,side:THREE.DoubleSide}),
    snake:std({color:'#3c6a33',roughness:.55,side:THREE.DoubleSide}),
    snakeY:std({color:'#8e9b3a',roughness:.55,side:THREE.DoubleSide}),
    banana:std({color:'#7fb04a',roughness:.7,side:THREE.DoubleSide}),
    bananaDry:std({color:'#a99859',roughness:.9,side:THREE.DoubleSide}),
    trunk:std({color:'#8d8a5a',roughness:.9}),
    white:std({color:'#f6f5f1',roughness:.4}),
    black:std({color:'#16171a',roughness:.5}),
    rubber:std({color:'#111',roughness:.9}),
    door:std({map:T.wood,color:'#6d4b2f',roughness:.6}),
    blueRack:std({color:'#2f5fa8',roughness:.55}),
    tubeWhite:std({color:'#ecebe4',roughness:.35,metalness:.4}),
    vinyl:std({color:'#27a6c4',roughness:.32}),
    greyBlue:std({map:T.plaster,color:'#a9b9c6',roughness:.9}),
    wallIn:std({map:T.plaster,color:'#bccad3',roughness:.9}),
    oak:std({map:T.wood,color:'#e8cfa6',roughness:.5}),
    frameGreen:std({color:'#2e3a30',roughness:.5,metalness:.5}),
    trackWhite:std({color:'#f1f1ee',roughness:.35,metalness:.2}),
    pinkWood:std({map:T.wood,color:'#f6cdc2',roughness:.6}),
    counter:std({color:'#efe9dc',roughness:.7})
  };

  /* ---------- sky, sun, environment ---------- */
  const sky=new Sky();sky.scale.setScalar(3000);scene.add(sky);
  const su=sky.material.uniforms;su.turbidity.value=7;su.rayleigh.value=1.4;su.mieCoefficient.value=.006;su.mieDirectionalG.value=.82;
  const envScene=new THREE.Scene();const sky2=new Sky();sky2.scale.setScalar(3000);envScene.add(sky2);const su2=sky2.material.uniforms;
  for(const k of ['turbidity','rayleigh','mieCoefficient','mieDirectionalG'])su2[k].value=su[k].value;
  let envRT=null,lastEnvH=-9;
  const sunDir=new THREE.Vector3();
  const sun=new THREE.DirectionalLight('#fff1dc',3);sun.castShadow=true;
  sun.shadow.mapSize.set(small?1024:2048,small?1024:2048);Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:160});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;
  scene.add(sun);scene.add(sun.target);sun.target.position.set(0,0,-14);
  const hemi=new THREE.HemisphereLight('#bcd6ff','#8a7a63',.25);scene.add(hemi);
  const moon=new THREE.DirectionalLight('#9fb3ff',0);moon.position.set(-30,50,20);scene.add(moon);
  scene.fog=new THREE.FogExp2('#c9d3d8',.0055);
  const starG=new THREE.BufferGeometry();const sp=[];for(let i=0;i<700;i++){const a=rnd()*Math.PI*2,e=rr(.08,1.4),r=2000;sp.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r)}
  starG.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  const stars=new THREE.Points(starG,new THREE.PointsMaterial({color:'#ffffff',size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars);

  /* ---------- ground: road, verge, lane, sawah, mountains ---------- */
  plane(600,600,Mt.grass,0,-.03,-80);
  plane(600,6,Mt.asphalt,0,0,8.3);
  const dashM=std({color:'#e9e6dc',roughness:.6});for(let x=-90;x<90;x+=6){const d=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.12),dashM);d.rotation.x=-Math.PI/2;d.position.set(x,.004,8.3);d.receiveShadow=true;world.add(d)}
  plane(600,.8,Mt.dirt,0,.002,4.9);
  plane(6.4,7.8,Mt.paving,0,.01,-3.9);plane(6.4,4.5,Mt.paving,0,.011,2.25);
  plane(6.4,3,Mt.paving,0,.012,-9.3);
  plane(2,33,Mt.concrete,4.4,.006,-16);
  plane(120,60,Mt.sawah,0,-.02,-63);plane(40,30,Mt.sawah,26,-.025,-22);
  for(let i=0;i<7;i++)plane(rr(2,6),rr(1,3),Mt.water,rr(-30,30),-.012,rr(-38,-80));
  for(let i=0;i<14;i++){const t=group(rr(-40,40),0,rr(-45,-90));cyl(.12,.16,rr(4,7),8,Mt.trunk,0,2.5,0,t);put(new THREE.IcosahedronGeometry(rr(1.6,2.6),1),Mt.leaf,0,rr(5,7),0,t)}
  const mtnM=std({color:'#5d7a76',roughness:1,flatShading:true});
  [[-260,-720,440,190],[80,-820,560,260],[420,-660,400,170],[-560,-460,320,130],[680,-320,280,100]].forEach(([x,z,r,h])=>{const g=new THREE.ConeGeometry(r,h,10,4);const p=g.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)>-h/2+1)p.setXYZ(i,p.getX(i)+rr(-20,20),p.getY(i)+rr(-12,6),p.getZ(i)+rr(-20,20))}g.computeVertexNormals();const m=new THREE.Mesh(g,mtnM);m.position.set(x,h/2-6,z);world.add(m)});

  function corrugated(w,d,amp=.018,waves=44){const g=new THREE.PlaneGeometry(w,d,waves*4,2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)/w*waves*Math.PI*2)*amp);g.computeVertexNormals();return g}
  /* ---------- organic geometry ---------- */
  function leafGeo(len,wid,droop,seg=10){const s=new THREE.Shape();s.moveTo(0,0);s.bezierCurveTo(len*.25,wid,len*.75,wid,len,0);s.bezierCurveTo(len*.75,-wid,len*.25,-wid,0,0);const g=new THREE.ShapeGeometry(s,seg);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setXYZ(i,x,-droop*(x/len)**2*len,y)}g.computeVertexNormals();return g}
  const gBanana=leafGeo(2.1,.36,.55,14),gSmall=leafGeo(.16,.05,.15,6),gSnake=(()=>{const g=leafGeo(.8,.045,-.02,6);g.rotateZ(Math.PI/2);return g})();
  function banana(x,z,s=1){const g=group(x,0,z,rnd()*6);cyl(.11*s,.15*s,2.4*s,10,Mt.trunk,0,1.2*s,0,g);for(let i=0;i<8;i++){const l=shade(new THREE.Mesh(gBanana,i<2?Mt.bananaDry:Mt.banana));l.scale.setScalar(s*rr(.8,1.1));l.position.y=2.35*s;l.rotation.set(0,i/8*Math.PI*2+rnd()*.3,rr(.2,.9)*(i<2?-1.4:1));g.add(l)}return g}
  function pottedPlant(p,x,y,z,s=1){const g=group(x,y,z,0,p);cyl(.075*s,.06*s,.12*s,12,Mt.potWhite,0,.06*s,0,g);for(let i=0;i<9;i++){const l=new THREE.Mesh(gSmall,rnd()<.5?Mt.leaf:Mt.leaf2);l.castShadow=true;l.scale.setScalar(s*rr(.9,1.6));l.position.y=.12*s;l.rotation.set(0,rnd()*6.3,-rr(.3,1.1));g.add(l)}return g}
  function bedSnake(x,z,s=1){const g=group(x,0,z,rnd()*6);for(let i=0;i<9;i++){const l=new THREE.Mesh(gSnake,i%3?Mt.snake:Mt.snakeY);l.castShadow=true;l.scale.set(1.3,s*rr(.7,1.15),1.3);l.position.set(rr(-.12,.12),0,rr(-.12,.12));l.rotation.set(rr(-.2,.2),rnd()*6.3,rr(-.18,.18));g.add(l)}return g}
  function snakePlant(x,z,s=1){const g=group(x,0,z);cyl(.2*s,.16*s,.34*s,14,std({color:'#d9d2c3',roughness:.8}),0,.17*s,0,g);for(let i=0;i<11;i++){const l=new THREE.Mesh(gSnake,Mt.snake);l.castShadow=true;l.scale.set(1,s*rr(.8,1.3),1);l.position.set(rr(-.1,.1)*s,.3*s,rr(-.1,.1)*s);l.rotation.set(rr(-.15,.15),rnd()*6.3,rr(-.12,.12));g.add(l)}return g}

  /* ---------- furniture ---------- */
  function chairWood(x,z,ry){const g=group(x,0,z,ry);box(.42,.035,.42,Mt.chairOrange,0,.46,0,g,.008);for(let i=0;i<3;i++)box(.42,.06,.02,Mt.chairOrange,0,.62+i*.1,-.2,g,.005);for(const [sx,sz] of [[-.19,-.19],[.19,-.19],[-.19,.19],[.19,.19]])box(.022,sz<0?.9:.45,.022,Mt.steelBlack,sx,sz<0?.45:.225,sz,g);return g}
  function tubeChair(x,z,ry){const g=group(x,0,z,ry);for(const sx of [-.28,.28]){const c=new THREE.CatmullRomCurve3([V(sx,.02,.3),V(sx,.02,-.25),V(sx,.08,-.32),V(sx,.42,-.3),V(sx,.64,-.36),V(sx,.62,-.05),V(sx,.6,.22),V(sx,.4,.28),V(sx,.05,.3)]);put(new THREE.TubeGeometry(c,48,.016,8,false),Mt.tubeWhite,0,0,0,g)}
    const seat=box(.56,.08,.48,Mt.vinyl,0,.42,0,g,.03);seat.rotation.x=-.08;const back=box(.56,.42,.07,Mt.vinyl,0,.65,-.31,g,.03);back.rotation.x=-.2;return g}
  function sofa(x,z,ry,wd=1.25){const g=group(x,0,z,ry);for(const sx of [-wd/2,wd/2]){const c=new THREE.CatmullRomCurve3([V(sx,.02,.34),V(sx,.02,-.28),V(sx,.1,-.36),V(sx,.48,-.34),V(sx,.72,-.4),V(sx,.66,-.05),V(sx,.62,.26),V(sx,.42,.32),V(sx,.05,.34)]);put(new THREE.TubeGeometry(c,48,.018,8,false),Mt.tubeWhite,0,0,0,g)}
    for(const zz of [.34,-.28]){const r=cyl(.018,.018,wd,8,Mt.tubeWhite,0,.02,zz,g);r.rotation.z=Math.PI/2}
    const seat=box(wd-.06,.1,.52,Mt.vinyl,0,.44,0,g,.04);seat.rotation.x=-.08;const back=box(wd-.06,.48,.08,Mt.vinyl,0,.7,-.33,g,.04);back.rotation.x=-.22;
    const armM=std({color:'#7a4b2a',roughness:.5});box(.06,.06,.5,armM,-wd/2+.02,.66,0,g,.02);box(.06,.06,.5,armM,wd/2-.02,.66,0,g,.02);return g}
  function oakChair(x,z,ry){const g=group(x,0,z,ry);box(.44,.05,.42,std({color:'#b9b6b0',roughness:.9}),0,.46,0,g,.02);for(const [sx,sz] of [[-.19,-.17],[.19,-.17],[-.19,.17],[.19,.17]]){const l=box(.03,.46,.03,Mt.oak,sx,.23,sz,g);l.rotation.z=sx*.08}const bk=put(new THREE.TorusGeometry(.22,.018,8,20,Math.PI),Mt.oak,0,.72,-.12,g);bk.rotation.x=-Math.PI/2+.25;for(const sx of [-.2,.2])box(.025,.3,.025,Mt.oak,sx,.62,-.15,g);return g}
  function roundTable(x,z,r=.36){const g=group(x,0,z);cyl(r,r,.035,32,Mt.wood,0,.72,0,g);cyl(r*.55,r*.55,.025,24,Mt.wood,0,.32,0,g);cyl(.025,.025,.7,10,Mt.steelBlack,0,.36,0,g);cyl(.24,.26,.025,24,Mt.steelBlack,0,.012,0,g);return g}
  function rectTable(x,z,w,d,ry=0){const g=group(x,0,z,ry);box(w,.04,d,Mt.wood,0,.74,0,g,.01);for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])box(.03,.72,.03,Mt.steelBlack,sx*(w/2-.06),.36,sz*(d/2-.06),g);box(w-.12,.03,.03,Mt.steelBlack,0,.2,d/2-.06,g);box(w-.12,.03,.03,Mt.steelBlack,0,.2,-d/2+.06,g);return g}
  function cup(x,y,z){const g=group(x,y,z,rnd()*6);cyl(.065,.06,.012,24,Mt.white,0,.006,0,g);cyl(.042,.034,.07,20,Mt.white,0,.045,0,g);cyl(.039,.039,.002,20,std({color:'#7a5232',roughness:.15}),0,.077,0,g);const h=put(new THREE.TorusGeometry(.02,.006,8,16,Math.PI*1.3),Mt.white,.045,.048,0,g);h.rotation.z=-Math.PI*.65;put(new THREE.PlaneGeometry(.028,.028),std({color:'#c8382f',roughness:.4}),0,.045,.0425,g);return g}
  function scooter(x,z,ry,col){const g=group(x,0,z,ry);const body=std({color:col,roughness:.28,metalness:.25}),dark=std({color:'#232427',roughness:.55});
    for(const zz of [-.6,.62]){const w=put(new THREE.TorusGeometry(.16,.05,12,28),Mt.rubber,0,.21,zz,g);w.rotation.y=Math.PI/2;const rim=cyl(.1,.1,.07,20,Mt.steel,0,.21,zz,g);rim.rotation.z=Math.PI/2}
    const rear=put(new THREE.CapsuleGeometry(.16,.5,6,14),body,0,.47,-.32,g);rear.rotation.x=Math.PI/2;rear.scale.set(1,1,.85);
    const seat=put(new THREE.CapsuleGeometry(.11,.48,4,12),dark,0,.66,-.3,g);seat.rotation.x=Math.PI/2;seat.scale.set(1.05,1,.45);
    box(.26,.06,.5,dark,0,.25,.12,g,.02);
    const apron=box(.3,.62,.1,body,0,.62,.46,g,.05);apron.rotation.x=-.18;
    const fork=box(.05,.42,.05,Mt.steel,0,.42,.6,g);fork.rotation.x=-.25;
    const head=box(.2,.12,.12,body,0,1.02,.52,g,.04);box(.58,.025,.025,Mt.steelBlack,0,1.06,.5,g);
    put(new THREE.SphereGeometry(.045,14,10),std({color:'#fffbe8',roughness:.1,emissive:'#fff2c8',emissiveIntensity:.2}),0,1.0,.59,g);
    const fender=put(new THREE.TorusGeometry(.19,.03,6,16,Math.PI*.8),body,0,.21,.62,g);fender.rotation.y=Math.PI/2;fender.rotation.z=Math.PI*.1;
    for(const sx of [-.31,.31]){const m=box(.05,.03,.08,Mt.steel,sx,1.12,.45,g);m.rotation.x=.4}
    return g}

  /* ---------- street: power poles, wires, banana trees across the road ---------- */
  const poleM=std({color:'#8a8c8f',roughness:.6,metalness:.3});
  for(const x of [-18,22]){cyl(.1,.13,8,10,poleM,x,4,5.05);box(1.4,.08,.08,poleM,x,7.4,5.05);box(1,.08,.08,poleM,x,6.8,5.05)}
  const wireM=new THREE.LineBasicMaterial({color:'#18191b'});
  function wire(a,b,sag){const pts=[];for(let i=0;i<=24;i++){const t=i/24;const p=new THREE.Vector3().lerpVectors(a,b,t);p.y-=Math.sin(t*Math.PI)*sag;pts.push(p)}world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),wireM))}
  for(const dy of [7.4,6.8])for(const dx of [-.6,-.2,.2,.6]){wire(V(-90,dy,5.05),V(-18+dx,dy,5.05),.9);wire(V(-18+dx,dy,5.05),V(22+dx,dy,5.05),1.5);wire(V(22+dx,dy,5.05),V(100,dy,5.05),1)}
  for(let i=0;i<24;i++)banana(-26+i*2.3+rr(-.6,.6),12.3+rr(0,4),rr(.85,1.25));
  for(let i=0;i<30;i++){const b=put(new THREE.IcosahedronGeometry(rr(.4,.9),1),rnd()<.5?Mt.leaf:Mt.leaf2,rr(-30,30),rr(.1,.4),rr(11.5,13.5));b.scale.y=.6}

  /* ---------- neighbours (Street View): stone fence with orange pillars, tiled houses, white building right ---------- */
  box(.25,1.1,12.1,Mt.stone,5.65,.55,-1.35);for(let z=4.5;z>=-7.6;z-=1.9)box(.32,1.25,.32,Mt.terra,5.65,.62,z,null,.02);
  function house(x,z,w,d,h,wallMat){const g=group(x,0,z);box(w,h,d,wallMat,0,h/2,0,g);const r1=box(w*.56,.06,d+.4,Mt.roofTile,-w*.25,h+w*.13,0,g);r1.rotation.z=.45;const r2=box(w*.56,.06,d+.4,Mt.roofTile,w*.25,h+w*.13,0,g);r2.rotation.z=-.45;
    const tri=new THREE.Shape();tri.moveTo(-w/2,0);tri.lineTo(w/2,0);tri.lineTo(0,w*.24);const gg=new THREE.ShapeGeometry(tri);for(const zz of [d/2+.001,-d/2-.001])put(gg,wallMat,0,h,zz,g);return g}
  house(9,-7,6,11,3.1,Mt.plaster);house(9,-20,6,12,3.1,std({map:T.plaster,color:'#e8e1d2'}));
  const rb=group(-6.6,0,-4.4);box(5.6,3.3,7,Mt.plaster,0,1.65,0,rb);box(1.6,2.3,.06,Mt.door,-1.4,1.15,3.52,rb);box(1.6,2.3,.06,Mt.door,.6,1.15,3.52,rb);box(6.2,.08,2.4,Mt.steelBlack,0,2.9,4.6,rb);for(const sx of [-2.9,2.9])box(.06,2.9,.06,Mt.steelBlack,sx,1.45,5.7,rb);
  for(let i=0;i<9;i++)box(.025,.9,.025,Mt.steelBlack,-2.8+i*.7,.45,5.9,rb);box(5.7,.04,.04,Mt.steelBlack,0,.9,5.9,rb);
  house(-7,-18,5.5,12,3.1,std({map:T.plaster,color:'#e6e0d4'}));

  /* ================= KEDAI MADYA ================= */
  const W=6.4,X0=-3.2,X1=3.2;
  // neon box on the pole at the street corner (right), with solar lamp
  cyl(.07,.085,4.4,12,poleM,3.0,2.2,4.85);
  const logoImg=document.querySelector('[data-asset=logo]');try{await logoImg.decode()}catch(e){}
  const signT=tex(512,512,(g,w,h)=>{g.fillStyle='#fbfaf6';g.fillRect(0,0,w,h);const iw=w*.74,ih=iw*logoImg.naturalHeight/(logoImg.naturalWidth||1);g.drawImage(logoImg,(w-iw)/2,(h-ih)/2,iw,ih)});signT.wrapS=signT.wrapT=THREE.ClampToEdgeWrapping;
  const signFace=std({map:signT,roughness:.35,emissive:'#ffffff',emissiveMap:signT,emissiveIntensity:0});
  const neon=group(2.62,3.45,4.88,-.25);const rim=cyl(.56,.56,.16,48,std({color:'#cfd2d4',roughness:.3,metalness:.8}),0,0,0,neon);rim.rotation.x=Math.PI/2;
  for(const zz of [.081,-.081]){const f=put(new THREE.CircleGeometry(.54,48),signFace,0,0,zz,neon);if(zz<0)f.rotation.y=Math.PI;f.scale.x=-1}
  box(.5,.04,.04,poleM,.22,.62,0,neon);
  const panel=box(.85,.04,.55,std({color:'#1e2a44',roughness:.25,metalness:.6}),3.0,4.62,4.85);panel.rotation.x=.35;
  const lampMat=std({color:'#d8d8d8',roughness:.4,metalness:.5,emissive:'#fff2d6',emissiveIntensity:0});box(.42,.06,.16,lampMat,2.6,4.25,4.85);
  const neonLight=new THREE.PointLight('#fff4e0',0,8,2);neonLight.position.set(2.62,3.45,5.5);world.add(neonLight);
  // left boundary wall of the yard: terracotta with bamboo tile wainscot (Street View)
  box(.15,2.4,3.0,Mt.terra,3.27,1.2,-1.6);const wt=box(.02,.9,3.0,Mt.bamboo,3.19,.45,-1.6);wt.castShadow=false;box(.03,.45,.6,Mt.door,3.19,1.65,-1.5);
  box(.15,2.6,8.9,Mt.greyBlue,-3.27,1.3,-6.4);
  // right boundary: mint low wall with black railing along the lane
  box(.15,2.6,7.6,Mt.mint,3.27,1.3,-6.9);
  // parking (front-left, hatched in the plan)
  [[-2.45,.7,'#e9e9e9'],[-2.45,1.55,'#2c2c2e'],[-2.45,2.4,'#b8262c'],[-2.45,3.25,'#e9e9e9'],[2.45,.9,'#2c2c2e'],[2.45,1.75,'#e9e9e9'],[2.45,2.6,'#3a5f8a']].forEach(([x,z,c],i)=>scooter(x,z,(x<0?1:-1)*Math.PI/2+rr(-.12,.12),c));
  // two long planter shelves (the two bars in the plan) with rows of white pots
  function planter(x,z,w){const g=group(x,0,z);box(w,.05,.36,Mt.woodDark,0,.4,0,g,.01);box(w,.05,.36,Mt.woodDark,0,.82,-.06,g,.01);box(w,.05,.3,Mt.woodDark,0,1.22,-.1,g,.01);for(const sx of [-w/2+.04,w/2-.04])box(.05,1.26,.42,Mt.woodDark,sx,.63,-.03,g);
    const n=Math.floor(w/.3);for(let i=0;i<n;i++){pottedPlant(g,-w/2+.18+i*.3,.425,0,1.05);pottedPlant(g,-w/2+.18+i*.3,.845,-.06,.95);if(i%2)pottedPlant(g,-w/2+.18+i*.3,1.245,-.1,.85)}return g}
  // the other bar in the plan: a row of potted aloe vera (lidah buaya) used as a divider
  const aloeM=std({color:'#6f9a63',roughness:.45}),aloeM2=std({color:'#86ad74',roughness:.45});
  function aloe(x,z,s=1){return bedSnake(x,z,s)}
  function aloeOld(x,z,s=1){const g=group(x,0,z,rnd()*6);cyl(.17*s,.13*s,.3*s,16,std({color:'#8a8580',roughness:.9}),0,.15*s,0,g);
    for(let i=0;i<13;i++){const l=put(new THREE.ConeGeometry(.045*s,rr(.38,.6)*s,5),i%2?aloeM:aloeM2,0,0,0,g);l.scale.z=.45;const a=i/13*Math.PI*2+rr(-.2,.2),tilt=rr(.25,.75);l.position.set(Math.cos(a)*.05*s,.3*s+.2*s,Math.sin(a)*.05*s);l.rotation.set(0,-a,0);l.rotateZ(-tilt);l.translateY(.05*s)}return g}
  const gravT=tex(256,256,(g,w,h)=>{g.fillStyle='#cfcac0';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=rr(170,245);g.fillStyle='rgb('+v+','+(v-4)+','+(v-10)+')';g.beginPath();g.ellipse(rnd()*w,rnd()*h,rr(2,6),rr(2,5),rnd()*3,0,7);g.fill()}},[2,3]);
  // ===== front yard + teras, measured from the owner's front sketch (1 px = 1.06 cm across) =====
  planter(1.80,-1.87,2.70);
  // plants hanging on the left wall and from the roof beam, next to the shelf (photos)
  for(let i=0;i<9;i++){const z=-2.6-i*.42,y=rr(1.2,2.4);const hp=group(3.08,y,z);cyl(.09,.07,.11,12,Mt.potWhite,0,0,0,hp);for(let k=0;k<16;k++){const l=new THREE.Mesh(gSmall,k%2?Mt.leaf:Mt.leaf2);l.castShadow=true;l.scale.setScalar(rr(1,1.9));l.position.set(rr(-.12,.05),-rr(0,.7),rr(-.1,.1));l.rotation.set(rr(-.4,.4),rnd()*6.3,Math.PI/2+rr(-.3,.3));hp.add(l)}}
  for(let i=0;i<5;i++)pottedPlant(null,3.0-rr(0,.2),0,-7.4-i*.45,rr(1.6,2.3));

  for(let x=0.66;x<3.08;x+=.38){aloe(x,-1.35,rr(.85,1.05));aloe(x+.19,-0.90,rr(.8,1))}
  for(let x=-3.03;x<-0.75;x+=.38){aloe(x,-2.21,rr(.85,1.1));aloe(x+.19,-1.73,rr(.85,1.05))}
  { const pc=new THREE.CatmullRomCurve3([V(0.44,0,-7.18),V(0.24,0,-6.29),V(0.41,0,-5.41),V(0.58,0,-4.52),V(0.49,0,-3.63),V(0.22,0,-2.74),V(-0.10,0,-2.01)]);const gravM=std({map:gravT,roughness:1});const stoneM=std({color:'#8f8d88',roughness:.9}),stoneM2=std({color:'#a6a39c',roughness:.9});
    for(let i=0;i<=60;i++){const t=i/60,q=pc.getPoint(t);const g=new THREE.Mesh(new THREE.CircleGeometry(.42,10),gravM);g.rotation.x=-Math.PI/2;g.position.set(q.x,.016,q.z);g.receiveShadow=true;world.add(g)}
    for(let i=0;i<14;i++){const q=pc.getPoint(i/13);const s=put(new THREE.CylinderGeometry(rr(.17,.24),rr(.18,.25),.05,9),i%2?stoneM:stoneM2,q.x+rr(-.08,.08),.03,q.z,null);s.scale.z=rr(.7,1);s.rotation.y=rnd()*3} }
  { const g=group(1.95,0,-4.99);box(.8,.04,.6,Mt.oak,0,.74,0,g,.01);for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]])box(.035,.72,.035,Mt.trackWhite,sx*.36,.36,sz*.26,g) }
  oakChair(1.96,-5.6,0);oakChair(1.3,-5.0,Math.PI/2);oakChair(1.94,-4.4,Math.PI);
  { const ot=roundTable(-1.28,-4.90,0.32); }
  tubeChair(-1.45,-6.45,0);tubeChair(-2.45,-5.45,Math.PI/2);tubeChair(-2.58,-4.48,Math.PI/2);
  sofa(-1.47,-3.44,Math.PI,1.72);
  chairWood(-2.81,-3.50,Math.PI/2);
  cup(-1.18,.737,-4.90);cup(-1.40,.737,-4.82);cup(1.95,.76,-4.98);
  plane(1.3,.9,std({map:gravT,roughness:1}),-1.78,.018,-2.49);snakePlant(-0.83,-2.61,.9);snakePlant(-2.74,-2.61,1.05);
  // cream shade sail from the neon pole across the yard
  const sA=V(2.95,3.55,4.85),sB=V(-3.3,3.05,4.1),sC=V(2.95,3.2,-2.0),sD=V(-3.2,3.25,-2.0);
  function sailGeo(a,b,c,n=10){const pos=[],idx=[],uv=[],base=[];for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v;const p=new THREE.Vector3().addScaledVector(a,w).addScaledVector(b,u).addScaledVector(c,v);const sag=w*u*v*6.5;p.y-=sag*.9;pos.push(p.x,p.y,p.z);base.push(p.y,w*u*v);uv.push(u,v)}
    const id=(i,j)=>{let k=0;for(let q=0;q<i;q++)k+=n-q+1;return k+j};for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){idx.push(id(i,j),id(i+1,j),id(i,j+1));if(j<n-i-1)idx.push(id(i+1,j),id(i+1,j+1),id(i,j+1))}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.userData.base=base;return g}
  const sails=[sailGeo(sA,sB,sC),sailGeo(sB,sD,sC)].map(g=>{const m=shade(new THREE.Mesh(g,Mt.canvas));world.add(m);return m});
  box(.06,sB.y,.06,Mt.steelBlack,sB.x,sB.y/2,sB.z);

  // teras (-7.8 .. -10.8): black steel frame, diagonal braces, corrugated roof
  const TZ0=-7.8,TZ1=-10.8;
  { const YZ0=-2.0,YZ1=-9.7,YH=3.45,cz=(YZ0+YZ1)/2,ln=YZ0-YZ1;
    const yr=shade(new THREE.Mesh(corrugated(6.7,ln+.3),Mt.corr));yr.rotation.x=-Math.PI/2+.03;yr.position.set(0,YH,cz);world.add(yr);
    for(const z of [YZ0,YZ1,cz])box(6.5,.09,.06,Mt.frameGreen,0,YH-.07,z);for(const x of [-3.18,3.18])box(.06,.09,ln,Mt.frameGreen,x,YH-.07,cz);
    for(const x of [-3.15,3.15])for(const z of [YZ0+.9,YZ1-.0+1.6]){const br=box(.05,.05,1.6,Mt.frameGreen,x,YH-.55,z);br.rotation.x=.7}
    for(const z of [YZ0+.9,cz]){box(2.0,.03,.05,Mt.trackWhite,.4,YH-.17,z);for(const dx of [-.3,.5]){const sp=cyl(.04,.05,.13,14,Mt.trackWhite,.4+dx,YH-.26,z);sp.rotation.x=.5}}
    // the building's own low corrugated eave, with a sky gap above it
    const ev=shade(new THREE.Mesh(corrugated(6.6,1.0),Mt.corr));ev.rotation.x=-Math.PI/2+.2;ev.position.set(0,2.72,-10.3);world.add(ev);
  }
  const banT=tex(1024,300,(g,w,h)=>{g.fillStyle='#f1b12e';g.fillRect(0,0,w,h);g.fillStyle='#161616';g.textAlign='center';g.font='900 190px Nunito, sans-serif';g.fillText('MADYA',w/2,196);g.font='800 34px Nunito, sans-serif';g.fillText('KEDAI KOPI & TEMPAT MADHANG SANTAI',w/2,262);speckle(g,w,h,3000,['#000','#fff'],.06,2)});banT.wrapS=banT.wrapT=THREE.ClampToEdgeWrapping;
  const banM=std({map:banT,roughness:.75,emissive:'#ffcf70',emissiveMap:banT,emissiveIntensity:0});
  put(new THREE.PlaneGeometry(2.3,.67),banM,-1.4,2.95,-1.98).scale.x=-1;box(.02,.3,.02,Mt.steelBlack,-2.4,3.2,-1.99);box(.02,.3,.02,Mt.steelBlack,-.4,3.2,-1.99);
  rectTable(-1.28,-9.02,1.95,1.07,Math.PI/2);
  chairWood(-0.02,-9.59,-Math.PI/2);chairWood(-0.24,-8.46,-Math.PI/2);chairWood(-2.32,-9.85,Math.PI/2);chairWood(-2.29,-8.74,Math.PI/2);
  cup(-1.28,.76,-9.34);cup(-1.18,.76,-8.64);
  const kbT=tex(256,320,(g,w,h)=>{g.fillStyle='#3f5b3a';g.fillRect(0,0,w,h);g.font='700 104px Kalam, cursive';g.fillStyle='#eef3e6';g.strokeStyle='#eef3e6';g.lineWidth=3;g.textAlign='center';g.fillText('SUDAH',w/2,130);g.fillText('BUKA',w/2,245);g.strokeRect(14,14,w-28,h-28);speckle(g,w,h,2000,['#fff','#000'],.1,2)});
  const kbg=group(.95,0,-1.05,Math.PI);const kb=put(new THREE.PlaneGeometry(.55,.7),std({map:kbT,roughness:.8}),0,.45,.02,kbg);kb.rotation.x=-.25;kb.scale.x=-1;const kbb=box(.6,.78,.03,Mt.steelBlack,0,.44,0,kbg);kbb.rotation.x=-.25;const kbl=box(.6,.78,.03,Mt.steelBlack,0,.44,-.2,kbg);kbl.rotation.x=.25;
  const bulbM=std({color:'#fff6e0',emissive:'#ffcf8a',emissiveIntensity:0,roughness:.3});
  for(const x of [-2,0,2]){cyl(.004,.004,.25,4,Mt.black,x,2.78,-9.3);put(new THREE.SphereGeometry(.05,16,12),bulbM,x,2.62,-9.3)}
  const terasLamp=new THREE.PointLight('#ffbf72',0,10,2);terasLamp.position.set(-.3,2.55,-9.3);world.add(terasLamp);

  // main building (-10.8 .. -25.9) + rear rooms to -31.5
  const Z0=-10.8,ZK=-20.3,Z1=-26.2,ZE=-31.7,RH=3.2;
  const len=Z0-ZE,mid=(Z0+ZE)/2;
  plane(W,Z0-Z1,Mt.tile,0,.015,(Z0+Z1)/2);
  box(.2,RH,len,Mt.wallIn,X0-.1,RH/2,mid);
  box(.2,RH,len,Mt.mint,X1+.1,RH/2,mid);
  const inR=put(new THREE.PlaneGeometry(len,RH),Mt.wallIn,X1-.001,RH/2,mid);inR.rotation.y=-Math.PI/2;inR.castShadow=false;
  const roofM=std({map:T.concrete,roughness:.95,transparent:true});const roof=box(W+.4,.22,len+.2,roofM,0,RH+.11,mid);
  const pvcT=tex(256,256,(g,w,h)=>{g.fillStyle='#f5f3ee';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=32){g.fillStyle='#dcd8cf';g.fillRect(x,0,2,h)}},[6,40]);const ceil=put(new THREE.PlaneGeometry(W,len),std({map:pvcT,roughness:.6,transparent:true}),0,RH-.005,mid);ceil.rotation.x=Math.PI/2;ceil.castShadow=false;
  box(W+.4,RH-2.3,.22,Mt.mint,0,(RH+2.3)/2,Z0);const fin=put(new THREE.PlaneGeometry(W,RH-2.3),Mt.wallIn,0,(RH+2.3)/2,Z0-.115);fin.rotation.y=Math.PI;fin.castShadow=false;box(W+.1,.07,.24,std({color:'#2f5fa8',roughness:.5}),0,2.27,Z0);
  { const x0=-3.2,x1=0,zf=Z0-.02,top=2.24,w=x1-x0,n=2,lw=w/n,trim=std({color:'#2f5fa8',roughness:.5}),red=std({color:'#a8383a',roughness:.5});
    const stickT=tex(256,512,(g,W2,H2)=>{g.fillStyle='#e8bfb4';g.fillRect(0,0,W2,H2);const cols=['#111','#f2f2f2','#c8382f','#2b3e7c','#e8b33a','#2fa3b8','#6a3d8f','#1f7d4e'];for(let i=0;i<70;i++){const w2=rr(18,60),h2=rr(12,40);g.fillStyle=cols[i%cols.length];g.fillRect(rr(14,W2-w2-14),rr(20,H2*.62),w2,h2);if(i%3==0){g.fillStyle=cols[(i+3)%cols.length];g.fillRect(rr(20,W2-40),rr(20,H2*.6),rr(10,30),4)}}g.fillStyle='#f4f4f0';g.fillRect(40,H2*.64,150,H2*.33);g.fillStyle='#111';for(let k=0;k<11;k++)g.fillRect(52,H2*.66+k*14,rr(60,120),8);g.strokeStyle='#8a2c2c';g.lineWidth=6;g.strokeRect(18,40,W2-36,H2*.55)});
    for(let i=0;i<n;i++){const lx=x0+lw*(i+.5),L=group(lx,0,zf);
      box(lw-.02,top,.05,Mt.pinkWood,0,top/2,0,L);
      const gl=put(new THREE.PlaneGeometry(lw-.16,.75),Mt.glass,0,1.55,.03,L);
      box(lw-.12,.03,.06,red,0,1.95,.0,L);box(lw-.16,.05,.06,trim,0,1.1,.0,L);box(lw-.16,.05,.06,trim,0,.62,.0,L);box(lw-.16,.05,.06,red,0,.25,.0,L);
      box(.02,.12,.03,Mt.steel,(i%2?-1:1)*(lw/2-.1),.95,.05,L);
      if(i===n-1){const st=put(new THREE.PlaneGeometry(lw-.08,top-.1),std({map:stickT,roughness:.7}),0,top/2,-.03,L);st.rotation.y=Math.PI;st.scale.x=-1}}
    const krei=cyl(.07,.07,W,12,std({color:'#b99a68',roughness:.9}),0,RH-.05,Z0+.95);krei.rotation.z=Math.PI/2;
    // the open half keeps a brown wooden door leaf swung inside against the wall
    // the other two leaves stand open, folded inside against the left wall (brown one outermost)
    { const fold=(x,mat,glass)=>{const ol=group(x,0,Z0-.85,Math.PI/2);box(1.58,top,.05,mat,0,top/2,0,ol);if(glass){put(new THREE.PlaneGeometry(1.4,.75),Mt.glass,0,1.55,.03,ol);box(1.4,.05,.06,trim,0,1.1,0,ol);box(1.4,.05,.06,trim,0,.62,0,ol)}};
      fold(X1-.06,Mt.pinkWood,true);fold(X1-.13,Mt.door,false); }
    const gt2=group(X0+.12,1.2,-12.2,Math.PI/2);const gb2=std({color:'#b5763e',roughness:.35});const a1=cyl(.2,.2,.09,32,gb2,0,-.2,0,gt2);a1.rotation.x=Math.PI/2;const a2=cyl(.15,.15,.09,32,gb2,0,.1,0,gt2);a2.rotation.x=Math.PI/2;box(.06,.55,.03,Mt.woodDark,0,.48,0,gt2);gt2.rotation.z=.12;
  }

  // hanging book shelf across the entrance ("rak buku gantung disini")
  const shelfY=2.66;box(W-.1,.035,.26,Mt.oak,0,shelfY,Z0-.25,null,.006);box(W-.1,.11,.02,Mt.oak,0,shelfY-.03,Z0-.38,null,.004);
  for(let x=-2.9;x<=2.95;x+=.66){box(.02,.32,.02,Mt.trackWhite,x,shelfY-.18,Z0-.13);const br=box(.02,.02,.3,Mt.trackWhite,x,shelfY-.1,Z0-.25);br.rotation.x=.55}
  const BOOKC=JSON.parse(document.getElementById('booksData').textContent).map(b=>b.c);
  const bookCols=[...BOOKC,'#c8382f','#2b3e7c','#f1b12e','#2fa3b8','#e8e2d0','#5c4033','#8a9a5b','#c45a2c','#f0ece2','#33415c','#7a2f2f','#d8cfb6'];
  const bk=[];let bx=-W/2+.12;while(bx<W/2-.12){const w=rr(.025,.06),h=rr(.17,.26),d=rr(.14,.2);bk.push([bx+w/2,h,w,d,rnd()<.05?rr(-.25,.25):0]);bx+=w+.002;if(rnd()<.04)bx+=.08}
  const books=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),std({roughness:.7}),bk.length);const dm=new THREE.Object3D();
  bk.forEach(([x,h,w,d,t],i)=>{dm.position.set(x,shelfY+.02+h/2,Z0-.25+rr(-.03,.03));dm.scale.set(w,h,d);dm.rotation.set(0,0,t);dm.updateMatrix();books.setMatrixAt(i,dm.matrix);books.setColorAt(i,C(bookCols[Math.floor(rnd()*bookCols.length)]).offsetHSL(0,rr(-.05,.05),rr(-.06,.06)))});
  books.castShadow=books.receiveShadow=true;world.add(books);
  { const st=group(1.15,0,Z0-.55,.3);for(const sx of [-.22,.22]){const f1=box(.03,1.3,.03,Mt.trackWhite,sx,.63,.12,st);f1.rotation.x=-.18;const f2=box(.03,1.25,.03,Mt.trackWhite,sx,.6,-.22,st);f2.rotation.x=.2}const arch=put(new THREE.TorusGeometry(.22,.018,8,20,Math.PI),Mt.black,0,1.25,.0,st);for(let i=0;i<3;i++)box(.42,.03,.22,Mt.black,0,.3+i*.32,.06-i*.05,st,.01) }
  // track lights
  const spotMs=[];for(const x of [-1.1,1.1]){box(.04,.03,Z0-Z1-.6,Mt.trackWhite,x,RH-.02,(Z0+Z1)/2);for(let z=Z0-1;z>Z1+.5;z-=1.7){const m=std({color:'#f3f3f0',roughness:.4,metalness:.5,emissive:'#ffd8a0',emissiveIntensity:0});spotMs.push(m);const s=cyl(.035,.045,.12,14,m,x,RH-.11,z);s.rotation.x=.4}}
  // two ceiling fans
  const fans=[];const bs=new THREE.Shape();bs.moveTo(0,-.05);bs.lineTo(.62,-.07);bs.quadraticCurveTo(.68,0,.62,.07);bs.lineTo(0,.05);
  const bladeGeo=new THREE.ExtrudeGeometry(bs,{depth:.008,bevelEnabled:false});bladeGeo.rotateX(Math.PI/2);
  // two wall fans ("kipasnya ada dua"), one on each side wall of the dining room
  const fanHeads=[];
  function wallFan(x,z,side){const base=group(x,2.4,z,side>0?-Math.PI/2:Math.PI/2);const fm=std({color:'#f0efea',roughness:.4}),cage=std({color:'#d9d9d6',roughness:.3,metalness:.6});
    box(.12,.18,.06,fm,0,0,.03,base,.02);box(.04,.04,.18,fm,0,-.02,.14,base);
    const head=group(0,-.02,.24,0,base);head.rotation.x=.35;
    const motor=cyl(.07,.08,.14,20,fm,0,0,-.02,head);motor.rotation.x=Math.PI/2;
    const ring=put(new THREE.TorusGeometry(.2,.006,6,40),cage,0,0,.09,head);const ring2=put(new THREE.TorusGeometry(.2,.006,6,40),cage,0,0,.15,head);
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const sp=box(.004,.004,.08,cage,Math.cos(a)*.2,Math.sin(a)*.2,.12,head)}
    const bl=group(0,0,.12,0,head);const bladeM=std({color:'#8fc4e6',roughness:.25,transparent:true,opacity:.8});
    for(let i=0;i<3;i++){const b=put(new THREE.CircleGeometry(.17,16,0,.9),bladeM,0,0,0,bl);b.rotation.z=i*Math.PI*2/3;b.material.side=THREE.DoubleSide}
    put(new THREE.CircleGeometry(.035,16),fm,0,0,.155,head);
    fans.push({rotation:{set y(v){bl.rotation.z=v}}});fanHeads.push(head)}
  wallFan(X0+.02,-14.6,-1);wallFan(X1-.02,-15.8,1);
  for(const pz of [-12.4,-15.2,-18.2]){box(.025,.62,.46,Mt.white,X0+.015,1.7,pz);box(.03,.48,.34,std({color:'#c9c4b8',roughness:.9}),X0+.02,1.7,pz)}
  // dining tables per the plan: long tables left, small tables right
  // dining tables, normal size, pushed against the walls: visitor's right (model -x) 1.2 x 0.7, visitor's left (model +x) smaller 0.7 x 0.7
  for(const z of [-13.0,-17.8]){rectTable(-2.83,z,1.2,.7,Math.PI/2);chairWood(-2.12,z-.32,-Math.PI/2);chairWood(-2.12,z+.32,-Math.PI/2);chairWood(-2.83,z+.95,Math.PI)}
  for(const z of [-12.9,-17.4]){rectTable(2.83,z,.7,.7);chairWood(2.12,z,Math.PI/2);chairWood(2.83,z+.72,Math.PI)}
  cup(-2.75,.76,-17.45);cup(-2.8,.76,-13.1);cup(2.85,.76,-12.85);
  const ob=group(-2.9,.76,-18.15,.3);const pg=std({color:'#f3eee0',roughness:.9});box(.17,.012,.24,pg,-.085,.006,0,ob).rotation.z=.06;box(.17,.012,.24,pg,.085,.006,0,ob).rotation.z=-.06;box(.36,.008,.25,std({color:'#b33a2f'}),0,-.002,0,ob);
  // kasir + open kitchen: L counter (front run across, side run back), prep table inside
  const KX=-1.37;
  box(X1-KX-.05,1.0,.55,Mt.counter,(KX+X1)/2,.5,ZK,null,.01);box(X1-KX+.05,.05,.65,Mt.wood,(KX+X1)/2,1.02,ZK,null,.01);
  box(.55,1.0,ZK-Z1-.6,Mt.counter,KX,.5,(ZK+Z1)/2-.3,null,.01);box(.65,.05,ZK-Z1-.5,Mt.wood,KX,1.02,(ZK+Z1)/2-.3,null,.01);
  const jarM=std({color:'#ffffff',roughness:.04,transparent:true,opacity:.26,depthWrite:false});const kerM=std({color:'#f0e2bf',roughness:.9});
  [['#d23a30',.0],['#d8dc2c',.33],['#2a7fd6',.66]].forEach(([lc,x])=>{cyl(.13,.13,.3,24,jarM,x,1.2,ZK,null);for(let i=0;i<7;i++)put(new THREE.IcosahedronGeometry(.05,0),kerM,x+rr(-.07,.07),1.1+rr(0,.12),ZK+rr(-.07,.07));cyl(.135,.135,.05,24,std({color:lc,roughness:.35}),x,1.37,ZK)});
  const menuT=new THREE.TextureLoader().load(document.getElementById('menuPhoto').src);menuT.colorSpace=THREE.SRGBColorSpace;
  const mc=put(new THREE.PlaneGeometry(.5,.3),std({map:menuT,roughness:.5}),1.0,1.2,ZK+.2);mc.rotation.x=-.3;mc.scale.x=-1;
  const opT=tex(256,320,(g,w,h)=>{g.fillStyle='#f6f3ea';g.fillRect(0,0,w,h);g.fillStyle='#1b1b1b';g.font='800 64px Nunito, sans-serif';g.fillText('Order',24,110);g.fillText('& Pay',24,180);g.fillText('here',24,250)});
  put(new THREE.PlaneGeometry(.2,.26),std({map:opT,roughness:.8}),1.55,1.18,ZK+.25).scale.x=-1;
  put(new THREE.SphereGeometry(.06,20,10,0,Math.PI*2,0,Math.PI/2),Mt.steel,.7,1.045,ZK+.1);
  { const ex=KX+.55,ec=group(ex,1.045,ZK);box(.8,.55,.5,Mt.glass,0,.29,0,ec);box(.84,.03,.52,Mt.wood,0,.015,0,ec);box(.84,.03,.52,Mt.wood,0,.57,0,ec);for(const sx of [-.41,.41])box(.03,.55,.03,Mt.wood,sx,.29,.24,ec);box(.78,.015,.46,Mt.glass,0,.3,0,ec);
    const ck=std({color:'#b9844a',roughness:.85}),ck2=std({color:'#6b3f22',roughness:.85});for(let i=0;i<14;i++){const c=cyl(.045,.045,.018,14,i%3?ck:ck2,rr(-.33,.33),i<7?.04:.32,rr(-.17,.17),ec)}
    for(const dx of [-.22,.22]){cyl(.07,.07,.16,18,Mt.glass,dx,.39,-.05,ec);cyl(.055,.055,.1,14,ck,dx,.37,-.05,ec)}
    const lbT=tex(256,64,(g,W2,H2)=>{g.fillStyle='#f5efe0';g.fillRect(0,0,W2,H2);g.fillStyle='#3b2a1e';g.font='800 40px Nunito, sans-serif';g.textAlign='center';g.fillText('SEKUKIS',W2/2,46)});
    const lb=put(new THREE.PlaneGeometry(.4,.1),std({map:lbT,roughness:.6}),0,.5,.26,ec);lb.scale.x=-1; }
  const bt=box(.02,1.3,Z0-Z1-9,Mt.bamboo,X1-.012,.65,(ZK+Z1)/2);bt.castShadow=false;const bt2=box(X1-KX,1.3,.02,Mt.bamboo,(KX+X1)/2,.65,Z1+.02);bt2.castShadow=false;
  box(.6,.85,1.6,std({color:'#cfd1d3',roughness:.35,metalness:.6}),X1-.35,.43,-22.6);box(.5,.08,.4,Mt.black,X1-.35,.9,-22.2,null);box(.5,.08,.4,Mt.black,X1-.35,.9,-23.0,null);
  for(let i=0;i<2;i++)box(.3,.03,1.6,Mt.wood,X1-.17,1.7+i*.42,-22.4);
  box(2.6,.88,1.2,std({color:'#d8dadc',roughness:.3,metalness:.7}),1.8,.44,-24.8,null,.03);
  const rack=group(-.3,0,Z1+.25);for(const sx of [-.42,.42])box(.04,1.7,.3,Mt.blueRack,sx,.85,0,rack);for(let i=0;i<4;i++)box(.88,.03,.3,Mt.blueRack,0,.25+i*.45,0,rack);
  for(let i=0;i<10;i++)cyl(.04,.04,rr(.12,.22),12,std({color:['#d9d2c0','#7a4b2a','#c43','#e8e1cf'][i%4],roughness:.5}),-.65+(i%5)*.17,.29+Math.floor(i/5)*.45+.08,Z1+.25);
  box(.03,.7,.55,Mt.terra,X1-.02,2.0,-21.6);box(.035,.6,.45,std({color:'#e9dcc0',roughness:.9}),X1-.03,2.0,-21.6);
  const kasirLamp=new THREE.PointLight('#ffc98a',0,9,2);kasirLamp.position.set(1,2.7,-22.5);world.add(kasirLamp);
  const roomLampA=new THREE.PointLight('#ffd4a0',0,11,2);roomLampA.position.set(0,2.8,-13);world.add(roomLampA);
  const roomLampB=new THREE.PointLight('#ffd4a0',0,11,2);roomLampB.position.set(0,2.8,-17.5);world.add(roomLampB);
  // soft contact darkening where walls meet the floor (cheap ambient occlusion)
  const aoT=tex(64,64,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(0,0,0,.42)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)},null,false);aoT.wrapS=aoT.wrapT=THREE.ClampToEdgeWrapping;
  const aoM=new THREE.MeshBasicMaterial({map:aoT,transparent:true,depthWrite:false,color:'#000',opacity:.9});
  function aoStrip(x,z,len,ry,onFloor){const m=new THREE.Mesh(new THREE.PlaneGeometry(len,.45),aoM);if(onFloor){m.rotation.set(-Math.PI/2,0,ry);m.position.set(x,.02,z)}else{m.rotation.set(0,ry,Math.PI);m.position.set(x,.225,z)}world.add(m)}
  const RLn=Z0-Z1;aoStrip(X0+.225,(Z0+Z1)/2,RLn,Math.PI/2,true);aoStrip(X1-.225,(Z0+Z1)/2,RLn,-Math.PI/2,true);aoStrip(0,Z1+.3,W,0,true);
  if(!small){const sp=new THREE.SpotLight('#fff3e0',0,16,1.1,.6,1.6);sp.position.set(0,3.05,-15.5);sp.target.position.set(0,0,-15.8);sp.castShadow=true;sp.shadow.mapSize.set(1024,1024);sp.shadow.bias=-.0005;world.add(sp);world.add(sp.target);window.__madyaSpot=sp}
  // rear: kamar mandi (left) | lorong | mushola, kamar karyawan, gudang (right)
  box(W,RH,.14,Mt.plaster,0,RH/2,Z1-.07);
  box(.9,2.05,.05,Mt.door,-1.9,1.03,Z1+.02);box(.9,2.05,.05,Mt.door,1.9,1.03,Z1+.02);
  for(const x of [-.84,.59])box(.12,RH,ZE-Z1>0?0:Z1-ZE,Mt.plaster,x,RH/2,(Z1+ZE)/2);
  for(const z of [-28.0,-29.9])box(X1-.59,RH,.1,Mt.plaster,(X1+.59)/2,RH/2,z);
  box(W+.2,RH,.2,Mt.mint,0,RH/2,ZE);
  box(.05,2.05,.85,Mt.door,X1+.22,1.03,-23.9);


  /* ---------- extra detail from the photos and videos ---------- */
  const textTex=(w,h,bg,lines)=>tex(w,h,(g,W2,H2)=>{g.fillStyle=bg;g.fillRect(0,0,W2,H2);lines.forEach(([t,font,col,x,y,al])=>{g.font=font;g.fillStyle=col;g.textAlign=al||'center';g.fillText(t,x,y)})});
  const label=(mesh)=>{mesh.scale.x*=-1;return mesh}; // un-mirror text inside the mirrored world
  // baseboards inside
  for(const x of [X0+.012,X1-.012])box(.02,.09,Z0-Z1,std({color:'#cfc9bd',roughness:.5}),x,.045,(Z0+Z1)/2);
  // green 3 kg LPG cylinders, rice cooker, kettle, sink, glasses, thermos, water dispenser
  const lpgM=std({color:'#3f9a3a',roughness:.38,metalness:.25});
  function lpg(x,z){const g=group(x,0,z);cyl(.12,.12,.3,24,lpgM,0,.2,0,g);put(new THREE.SphereGeometry(.12,24,10,0,Math.PI*2,0,Math.PI/2),lpgM,0,.35,0,g);cyl(.13,.13,.05,24,lpgM,0,.025,0,g);cyl(.035,.035,.07,12,Mt.steel,0,.49,0,g);const ring=put(new THREE.TorusGeometry(.07,.012,6,16),lpgM,0,.47,0,g);ring.rotation.x=Math.PI/2}
  lpg(-.2,-25.85);lpg(.12,-25.9);
  const rc=group(KX,1.045,-22.3);cyl(.13,.12,.18,28,std({color:'#f2f0ea',roughness:.35}),0,.09,0,rc);cyl(.135,.135,.05,28,std({color:'#e7e3da',roughness:.3}),0,.2,0,rc);box(.05,.02,.02,Mt.black,0,.22,.0,rc);box(.04,.03,.02,std({color:'#e33',emissive:'#f44',emissiveIntensity:.6}),.0,.1,.13,rc);
  const ket=group(X1-.35,.94,-22.2);cyl(.09,.11,.16,20,Mt.steel,0,.08,0,ket);const sp1=cyl(.012,.02,.12,8,Mt.steel,.1,.1,0,ket);sp1.rotation.z=-.9;const hd=put(new THREE.TorusGeometry(.06,.008,6,16,Math.PI),Mt.black,0,.18,0,ket);
  box(.5,.03,.38,std({color:'#b9bec3',roughness:.2,metalness:.9}),1.8,.89,-24.8);
  for(let i=0;i<6;i++)cyl(.03,.026,.1,14,Mt.glass,X1-.17,1.77,-21.9-i*.12);
  cyl(.045,.045,.28,16,std({color:'#c8382f',roughness:.4}),X1-.17,1.86,-22.9);
  { const wg=group(2.85,0,-19.2);
    box(.5,1.1,.9,Mt.woodDark,0,.55,.15,wg,.01);for(let i=0;i<3;i++)box(.48,.03,.88,Mt.oak,0,.25+i*.36,.15,wg);
    for(let i=0;i<8;i++)cyl(.035,.03,.1,14,Mt.glass,rr(-.15,.15),.67+.05,.15+rr(-.35,.35),wg);
    for(let i=0;i<2;i++)cyl(.13,.13,.42,24,std({color:'#7fb7e6',roughness:.05,transparent:true,opacity:.55}),0,.47,-.12+i*.35,wg);
    const dp=group(0,0,-.55,0,wg);box(.32,1.0,.32,std({color:'#f1f0ec',roughness:.4}),0,.5,0,dp,.02);cyl(.13,.13,.42,24,std({color:'#7fb7e6',roughness:.05,transparent:true,opacity:.55}),0,1.21,0,dp);box(.06,.05,.05,std({color:'#2a6fd6'}),-.06,.72,-.17,dp);box(.06,.05,.05,std({color:'#d23a30'}),.06,.72,-.17,dp);
    const awT=tex(256,128,(g,W2,H2)=>{g.fillStyle='#ffffff';g.fillRect(0,0,W2,H2);g.fillStyle='#2b6aa8';g.font='800 40px Nunito, sans-serif';g.textAlign='center';g.fillText('AIR MINUM',W2/2,56);g.fillText('GRATIS',W2/2,104)});
    const aw=put(new THREE.PlaneGeometry(.36,.18),std({map:awT,roughness:.7}),-.27,1.55,-.2,wg);aw.rotation.y=-Math.PI/2;aw.scale.x=-1; }
  // titipan petani: packed ginger and coffee hanging on a rail above the front counter
  box(2.6,.02,.02,Mt.steelBlack,(KX+X1)/2,2.15,ZK);
  const packCols=['#c9a06a','#7a4b2a','#e7d9b8','#b88a4a','#5c3a22','#d8c49a'];
  for(let i=0;i<8;i++){const x=KX+.25+i*.32;cyl(.003,.003,.12,4,Mt.black,x,2.08,ZK);const pk=box(.16,.24,.05,std({color:packCols[i%6],roughness:.55}),x,1.9,ZK,null,.015);pk.rotation.y=rr(-.2,.2);box(.17,.03,.055,Mt.black,x,2.03,ZK)}
  // coffee sack (green beans, from the MekarHub video) and the Sekukis cookie jar
  const sack=put(new THREE.SphereGeometry(.28,18,14),std({color:'#d9cba8',roughness:1}),2.85,.3,-21.0);sack.scale.set(1,1.25,.9);
  put(new THREE.CylinderGeometry(.17,.25,.12,18,1,true),std({color:'#d9cba8',roughness:1,side:THREE.DoubleSide}),2.85,.68,-21.0);

  // "Menyampul Buku Gratis" set on the long table: cutting mat, plastic roll, tent card
  box(.5,.004,.36,std({color:'#1f7d6e',roughness:.7}),-2.85,.762,-17.75);
  const roll=cyl(.035,.035,.42,18,std({color:'#e6eef0',roughness:.1,transparent:true,opacity:.7}),-3.0,.8,-17.5);roll.rotation.x=Math.PI/2;
  const tcT=textTex(512,200,'#ffffff',[['MENYAMPUL','800 70px Nunito, sans-serif','#111',256,86],['BUKU GRATIS','800 70px Nunito, sans-serif','#111',256,164]]);
  for(const s2 of [1,-1]){const c=put(new THREE.PlaneGeometry(.26,.1),std({map:tcT,roughness:.7}),-2.6,.81,-18.2+s2*.025);c.rotation.x=s2*.45;label(c);if(s2<0)c.rotation.y=Math.PI}
  // hanging pot plants from the teras beams and at the entrance
  function hanging(x,y,z){const g=group(x,y,z);cyl(.004,.004,.5,4,std({color:'#a8916b'}),0,-.25,0,g);cyl(.11,.08,.13,14,Mt.potWhite,0,-.56,0,g);for(let i=0;i<14;i++){const l=new THREE.Mesh(gSmall,i%2?Mt.leaf:Mt.leaf2);l.castShadow=true;l.scale.setScalar(rr(1,1.8));l.position.set(rr(-.08,.08),-.5-rr(0,.45),rr(-.08,.08));l.rotation.set(rr(-.4,.4),rnd()*6.3,Math.PI/2+rr(-.3,.3));g.add(l)}}
  hanging(-2.6,2.85,-8.4);hanging(-.6,2.85,-10.2);hanging(2.5,2.85,-8.6);hanging(-2.8,2.95,-11.1);
  // indoor plants near the entrance
  snakePlant(-2.85,-11.4,.8);snakePlant(2.85,-19.7,.7);
  // A-frame "menu hari ini" board at the front, facing the street (as in Street View)
  const af=group(.2,0,4.5,0);const bT=textTex(256,384,'#22262a',[['MENU','700 64px Kalam, cursive','#f3efe2',128,78],['HARI INI','700 48px Kalam, cursive','#f2b230',128,136],['tubruk 7K','700 38px Kalam, cursive','#f3efe2',128,210],['ginasthel jahe 8K','700 30px Kalam, cursive','#f3efe2',128,262],['es kopi susu 13K','700 30px Kalam, cursive','#f3efe2',128,310]]);
  const fb=put(new THREE.PlaneGeometry(.5,.75),std({map:bT,roughness:.9}),0,.42,.12,af);fb.rotation.x=-.28;label(fb);
  const bb=box(.52,.78,.025,Mt.woodDark,0,.42,.105,af);bb.rotation.x=-.28;const bb2=box(.52,.78,.025,Mt.woodDark,0,.42,-.12,af);bb2.rotation.x=.28;
  // rain gutter and downpipe at the front beam, trash bin by the teras
  const gut=cyl(.05,.05,W+.3,10,Mt.steel,0,RH-.02,Z0+.2);gut.rotation.z=Math.PI/2;cyl(.035,.035,RH,10,Mt.steel,X0+.05,RH/2,Z0+.2);
  const bin=group(2.85,0,-7.3);cyl(.2,.17,.6,20,std({color:'#3b6f4a',roughness:.5}),0,.3,0,bin);cyl(.21,.21,.05,20,std({color:'#2f5a3c'}),0,.62,0,bin);

  { const mt=group(2.75,0,-11.9);box(.5,.75,.9,Mt.woodDark,0,.375,0,mt,.01);for(let i=0;i<4;i++){const r=cyl(.05,.05,.55,16,std({color:'#dfe7ea',roughness:.15,metalness:.4}),rr(-.1,.1),.82+i*.03,rr(-.3,.3),mt);r.rotation.z=Math.PI/2;r.rotation.y=rr(-.3,.3)}
    for(let i=0;i<9;i++)box(.3,.012,.22,std({color:['#b33a2f','#e9e4d8','#2b3e7c','#111'][i%4],roughness:.7}),.05,.76+i*.013,-.2,mt);
    const sgT=tex(256,160,(g,W2,H2)=>{g.fillStyle='#ffffff';g.fillRect(0,0,W2,H2);g.fillStyle='#2b6aa8';g.font='800 46px Nunito, sans-serif';g.textAlign='center';g.fillText('BUKU',W2/2,70);g.fillText('GRATIS',W2/2,124)});
    const sg=put(new THREE.PlaneGeometry(.3,.19),std({map:sgT,roughness:.7}),0,.9,.28,mt);sg.rotation.y=-Math.PI/2;sg.scale.x=-1;
    box(.04,.03,1.0,Mt.oak,X1-2.75-.03,1.75,0,mt);box(.03,.42,.32,std({color:'#6b4a2a'}),X1-2.75-.03,1.95,-.3,mt);box(.035,.34,.26,std({color:'#3d6b3a'}),X1-2.75-.04,1.95,-.3,mt);
    const net=put(new THREE.SphereGeometry(.13,12,10),std({color:'#e3c63a',roughness:.9,transparent:true,opacity:.85}),-.15,1.42,.25,mt);net.scale.y=1.3 }
  // monstera in the corner by the pink doors (photo)
  { const g=group(-2.9,0,-10.3);cyl(.2,.17,.35,16,Mt.potWhite,0,.17,0,g);const mg=leafGeo(.42,.24,.25,10);for(let i=0;i<9;i++){const l=new THREE.Mesh(mg,Mt.leaf);l.castShadow=true;l.position.y=.35+rr(0,.5);l.rotation.set(0,rnd()*6.3,rr(.2,.9));l.scale.setScalar(rr(.9,1.3));g.add(l)} }

  /* ---------- detail modules (built in parallel, reviewed) ---------- */
  const frameHooks=[],timeHooks=[];
  const ctx={THREE,scene,world,renderer,camera,small,Mt,T,std,tex,speckle,put,box,cyl,group,plane,V,C,rr,rnd,shade,leafGeo,gSmall,gSnake,pottedPlant,snakePlant,bedSnake,chairWood,oakChair,tubeChair,sofa,rectTable,roundTable,cup,scooter,corrugated,X0:-3.2,X1:3.2,W:6.4,Z0:-10.85,ZK:-20.3,Z1:-26.2,ZE:-31.7,RH:3.2,KX:-1.37,onFrame:f=>frameHooks.push(f),onTime:f=>timeHooks.push(f)};
function mod_materials(ctx){
  /* Surface realism upgrade: procedural albedo + normal (height -> normal) + roughness maps,
     generated progressively in idle time and swapped into the existing ctx.Mt materials.
     No geometry is added. Planes for paving / tile / concrete / asphalt get their UVs rescaled
     (compensating the existing texture repeat) so block and tile sizes are physically correct. */
  try{
    const {THREE,Mt,tex,world,renderer}=ctx;
    if(!THREE||!Mt||!tex||!world) return;
    const Q=ctx.small?.5:1;
    const S=n=>Math.max(64,Math.round(n*Q));
    let maxAniso=8;try{maxAniso=renderer.capabilities.getMaxAnisotropy()||8}catch(e){}
    const R=s=>{let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
    const cl=v=>v<0?0:v>1?1:v;
    const ss=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t)};

    /* tileable fBm value noise, normalised to 0..1 */
    function* noise(w,h,cx,cy,oct,sd,gain){
      gain=gain||.5;const out=new Float32Array(w*h),rg=R(sd*7919+13);let amp=1;
      for(let o=0;o<oct;o++){
        const lx=Math.min(w,Math.max(1,cx<<o)),ly=Math.min(h,Math.max(1,cy<<o));
        const L=new Float32Array(lx*ly);for(let i=0;i<L.length;i++)L[i]=rg();
        const X0=new Int32Array(w),X1=new Int32Array(w),FX=new Float32Array(w);
        for(let x=0;x<w;x++){const g=x*lx/w,i=Math.floor(g),f=g-i;X0[x]=i%lx;X1[x]=(i+1)%lx;FX[x]=f*f*(3-2*f)}
        for(let y=0;y<h;y++){const g=y*ly/h,j=Math.floor(g);let f=g-j;f=f*f*(3-2*f);const r0=(j%ly)*lx,r1=((j+1)%ly)*lx,row=y*w;
          for(let x=0;x<w;x++){const x0=X0[x],x1=X1[x],fx=FX[x];const a=L[r0+x0],b=L[r0+x1],c=L[r1+x0],d=L[r1+x1];const tp=a+(b-a)*fx,bt=c+(d-c)*fx;out[row+x]+=amp*(tp+(bt-tp)*f)}if((y&127)===127)yield}
        amp*=gain;yield}
      let mn=1e9,mx=-1e9;for(let i=0;i<out.length;i++){const v=out[i];if(v<mn)mn=v;if(v>mx)mx=v}
      const k=1/((mx-mn)||1);for(let i=0;i<out.length;i++)out[i]=(out[i]-mn)*k;return out}

    /* tileable Worley (F1, F2, cell id) */
    function* worley(w,h,cx,cy,sd,jit){
      const rg=R(sd*31+7),n=cx*cy,PX=new Float32Array(n),PY=new Float32Array(n),cw=w/cx,ch=h/cy;
      for(let j=0;j<cy;j++)for(let i=0;i<cx;i++){const k=j*cx+i;PX[k]=(i+.5+(rg()-.5)*jit)*cw;PY[k]=(j+.5+(rg()-.5)*jit)*ch}
      const F1=new Float32Array(w*h),F2=new Float32Array(w*h),ID=new Int32Array(w*h);
      for(let y=0;y<h;y++){const gy=Math.floor(y/ch);for(let x=0;x<w;x++){const gx=Math.floor(x/cw);let d1=1e12,d2=1e12,id=0;
        for(let dj=-1;dj<=1;dj++){const uj=gy+dj,cj=((uj%cy)+cy)%cy,oy=Math.floor(uj/cy)*h;
          for(let di=-1;di<=1;di++){const ui=gx+di,ci=((ui%cx)+cx)%cx,ox=Math.floor(ui/cx)*w,k=cj*cx+ci;
            const dx=x-(PX[k]+ox),dy=y-(PY[k]+oy),d=dx*dx+dy*dy;if(d<d1){d2=d1;d1=d;id=k}else if(d<d2)d2=d}}
        const i=y*w+x;F1[i]=Math.sqrt(d1);F2[i]=Math.sqrt(d2);ID[i]=id}if((y&63)===63)yield}
      return {F1,F2,ID,n}}

    /* height field -> tangent-space normal map (OpenGL convention, wraps) */
    function* normals(H,w,h,s){
      const d=new Uint8ClampedArray(w*h*4);
      for(let y=0;y<h;y++){const yu=((y-1+h)%h)*w,yd=((y+1)%h)*w,yc=y*w;
        for(let x=0;x<w;x++){const xl=(x-1+w)%w,xr=(x+1)%w;const nx=-(H[yc+xr]-H[yc+xl])*s,ny=(H[yd+x]-H[yu+x])*s;const l=1/Math.sqrt(nx*nx+ny*ny+1),i=(yc+x)*4;
          d[i]=(nx*l*.5+.5)*255;d[i+1]=(ny*l*.5+.5)*255;d[i+2]=(l*.5+.5)*255;d[i+3]=255}if((y&127)===127)yield}
      return d}
    const mkTex=(w,h,data,srgb,an)=>{const t=tex(w,h,(g)=>{const id=g.createImageData(w,h);id.data.set(data);g.putImageData(id,0,0)},null,srgb);t.anisotropy=Math.min(an||8,maxAniso);return t};
    const repOf=m=>(m&&m.map&&m.map.repeat)?[m.map.repeat.x,m.map.repeat.y]:[1,1];
    function apply(m,o){
      if(!m) return;
      for(const t of [o.map,o.normal,o.rough]) if(t){t.repeat.set(o.rep[0],o.rep[1]);t.needsUpdate=true}
      if(o.map) m.map=o.map;
      if(o.normal){m.normalMap=o.normal;m.normalMapType=THREE.TangentSpaceNormalMap;m.normalScale=new THREE.Vector2(o.ns,o.ns)}
      if(o.rough){m.roughnessMap=o.rough;if(o.roughness!=null)m.roughness=o.roughness}
      if(o.metal&&o.rough){m.metalnessMap=o.rough;if(o.metalness!=null)m.metalness=o.metalness}
      m.bumpMap=null;m.needsUpdate=true}
    const cloneT=t=>{const c=t.clone();c.needsUpdate=true;return c};

    /* ---------- UV fitting (keeps the existing repeat, rescales the UVs instead) ---------- */
    const doneGeo=new WeakSet(),vP=new THREE.Vector3(),vN=new THREE.Vector3(),nm=new THREE.Matrix3();
    // geometry use counts: skip shared geometries and InstancedMesh (per-mesh world remap would be wrong for the other users)
    const geoUses=()=>{const u=new Map();try{world.traverse(o=>{if(o.isMesh&&o.geometry)u.set(o.geometry,(u.get(o.geometry)||0)+1)})}catch(e){}return u};
    const skipMesh=(o,U)=>o.isInstancedMesh||o.isSkinnedMesh||(U.get(o.geometry)||0)>1;
    // horizontal planes: world-projected UVs so blocks/tiles run continuously across separate planes
    function projectPlanes(mat,Su,Sv,ox,oz){
      const rep=repOf(mat),U=geoUses();world.updateMatrixWorld(true);
      world.traverse(o=>{try{
        if(!o.isMesh||o.material!==mat||skipMesh(o,U)) return;const g=o.geometry;
        if(!g||g.type!=='PlaneGeometry'||doneGeo.has(g)||!g.attributes.uv) return;
        nm.getNormalMatrix(o.matrixWorld);vN.set(0,0,1).applyMatrix3(nm).normalize();if(Math.abs(vN.y)<.9) return;
        const p=g.attributes.position,uv=g.attributes.uv;
        for(let i=0;i<p.count;i++){vP.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);uv.setXY(i,(vP.x-ox)/(Su*rep[0]),(oz-vP.z)/(Sv*rep[1]))}
        uv.needsUpdate=true;doneGeo.add(g)}catch(e){}})}
    // local rescale for a plane of given size (road: v spans the full road width once)
    function scalePlane(mat,Su,Sv,filt){
      const rep=repOf(mat),U=geoUses();
      world.traverse(o=>{try{
        if(!o.isMesh||o.material!==mat||skipMesh(o,U)) return;const g=o.geometry;
        if(!g||g.type!=='PlaneGeometry'||doneGeo.has(g)||!g.attributes.uv) return;const pr=g.parameters||{};if(filt&&!filt(pr)) return;
        const kx=pr.width/Su/rep[0],ky=pr.height/Sv/rep[1],uv=g.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*kx,uv.getY(i)*ky);uv.needsUpdate=true;doneGeo.add(g)}catch(e){}})}
    // vertical wall faces: v = world height / 3.2 m so floor dirt always sits at the real floor
    function wallUV(mats){
      const U=geoUses();world.updateMatrixWorld(true);
      world.traverse(o=>{try{
        if(!o.isMesh||mats.indexOf(o.material)<0||skipMesh(o,U)) return;const g=o.geometry;
        if(!g||doneGeo.has(g)||!g.attributes.uv||!g.attributes.normal) return;
        nm.getNormalMatrix(o.matrixWorld);const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
        for(let i=0;i<p.count;i++){vN.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();if(Math.abs(vN.y)>.5) continue;
          vP.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);const y=vP.y/3.2;uv.setY(i,Math.max(.0005,y<=1?y:2-y))}
        uv.needsUpdate=true;doneGeo.add(g)}catch(e){}})}

    /* ================= jobs (generators: yield between heavy passes) ================= */

    // PAVING: dark grey/brown 20x10 cm holland blocks, running bond, worn chamfers, sandy joints. 1 texture = 1.6 m
    function* jobPaving(){
      const m=Mt.paving;if(!m) return;
      const w=S(1024),h=w,N=w*h,bw=w/8,bh=h/16,jw=1.4*Q;
      const grain=yield* noise(w,h,w/2,h/2,1,21);yield;
      const mid=yield* noise(w,h,32,32,3,22);yield;
      const low=yield* noise(w,h,3,3,4,23);yield;
      const edn=yield* noise(w,h,64,64,2,24);yield;
      const rg=R(25),pal=[[92,88,84],[104,96,88],[86,80,74],[112,101,90],[78,76,75],[98,90,80]];
      const BC=[];for(let i=0;i<8*16;i++){const c=pal[Math.floor(rg()*pal.length)],k=rg()<.1?1.2:.9+rg()*.18;BC.push([c[0]*k,c[1]*k,c[2]*k])}
      const H=new Float32Array(N),A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4);
      for(let y=0;y<h;y++){const row=Math.floor(y/bh),ly=y%bh,off=(row%2)*bw/2;if((y&127)===127)yield;
        for(let x=0;x<w;x++){const i=y*w+x,xx=(x+off)%w,col=Math.floor(xx/bw),lx=xx%bw;
          let e=Math.min(lx,bw-1-lx,ly,bh-1-ly)-jw;e+=(edn[i]-.5)*4.5*Q;
          const gr=grain[i],md=mid[i],st=ss(.62,.88,low[i]);let r,g,b,hh,ro;
          if(e<0){const k=.75+.45*md;r=54*k;g=48*k;b=40*k;hh=.04+gr*.06;ro=.98}
          else{const c=ss(0,5*Q,e),bc=BC[(row*8+col)%BC.length],k=(.9+gr*.18)*(1-(1-c)*.28)*(1-st*.22);
            r=bc[0]*k;g=bc[1]*k;b=bc[2]*k;hh=.3+.6*c+gr*.09+(md-.5)*.06;ro=.93-c*.06+gr*.04}
          H[i]=hh;const j=i*4;A[j]=r;A[j+1]=g;A[j+2]=b;A[j+3]=255;RO[j+1]=ro*255;RO[j+3]=255}}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,2.6*Q+.4)),false);yield;
      const at=mkTex(w,h,A,true),rt=mkTex(w,h,RO,false);
      projectPlanes(m,1.6,1.6,-3.2,4.5);
      apply(m,{map:at,normal:nt,rough:rt,ns:1,roughness:1,rep:repOf(m)});
      try{m.color.set('#ffffff')}catch(e){}
    }

    // CORRUGATED ZINC: weathered galvanised, spangle, white rust, down-slope streaks, rusty screw drips.
    function* jobCorr(){
      const m=Mt.corr;if(!m) return;
      const w=S(1024),h=w,N=w*h;
      const wy=yield* worley(w,h,Math.round(w/9),Math.round(h/9),31,1);yield;
      const low=yield* noise(w,h,4,4,4,32);yield;
      const wr=yield* noise(w,h,10,10,4,33);yield;
      const stk=yield* noise(w,h,Math.round(w/6),3,2,34);yield;
      const dent=yield* noise(w,h,24,24,3,35);yield;
      const edn=yield* noise(w,h,40,40,2,36);yield;
      const rg=R(37),CR=new Float32Array(wy.n);for(let i=0;i<wy.n;i++)CR[i]=rg()-.5;
      const RU=new Float32Array(N);
      for(let k=0;k<4;k++){const sy=Math.floor(h*(k+.5)/4);
        for(let c=0;c<44;c+=2){if(rg()>.45) continue;const sx=Math.floor((c+.25)/44*w),r=2.6*Q+.6;
          for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const dd=Math.sqrt(dx*dx+dy*dy);if(dd>r) continue;const i=((sy+dy+h)%h)*w+(sx+dx+w)%w;RU[i]=Math.max(RU[i],1-dd/r*.5)}
          const L=(12+rg()*100)*Q,wd=(1.5+rg()*2)*Q;let jx=0;
          for(let yy=0;yy<L;yy++){jx+=(rg()-.5)*.25;const fall=(1-yy/L)*.75,yi=((sy+yy)%h)*w;
            for(let xx=-Math.ceil(wd);xx<=Math.ceil(wd);xx++){const f=1-Math.abs(xx)/(wd+.5);if(f<=0) continue;const i=yi+((sx+Math.round(jx)+xx)%w+w)%w;RU[i]=Math.max(RU[i],fall*f)}}}}
      yield;
      const A=new Uint8ClampedArray(N*4),RM=new Uint8ClampedArray(N*4),H=new Float32Array(N);
      for(let y=0;y<h;y++){const t=y/h,eg=ss(.035,0,t)+ss(.965,1,t);if((y&127)===127)yield;
        for(let x=0;x<w;x++){const i=y*w+x;
          const sp=CR[wy.ID[i]],lw=low[i],wrv=ss(.62,.8,wr[i])*.85,st=ss(.5,.85,stk[i])*(.45+.55*lw);
          const ru=cl(RU[i]+eg*ss(.45,.75,edn[i]));
          let k=(1+sp*.09)*(1+(lw-.5)*.14)*(1-st*.24);
          let r=168*k*(1-st*.03),g=172*k,b=175*k*(1-st*.05);
          r+=(206-r)*wrv*.7;g+=(206-g)*wrv*.7;b+=(199-b)*wrv*.7;
          r+=(122-r)*ru;g+=(72-g)*ru;b+=(42-b)*ru;
          const j=i*4;A[j]=r;A[j+1]=g;A[j+2]=b;A[j+3]=255;
          RM[j+1]=cl(.3+lw*.12+st*.2+wrv*.35+ru*.5)*255;RM[j+2]=cl(.86-wrv*.45-ru*.78-st*.12)*255;RM[j+3]=255;
          H[i]=ss(0,1.6,wy.F2[i]-wy.F1[i])*.12+dent[i]*.45+ru*.25+wrv*.08}}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,1.6)),false);yield;
      const at=mkTex(w,h,A,true),rt=mkTex(w,h,RM,false);
      apply(m,{map:at,normal:nt,rough:rt,metal:true,ns:.4,roughness:1,metalness:1,rep:repOf(m)});
    }

    // ASPHALT: 8 m along the road x full 6 m road width: aggregate, polished wheel tracks, oil line, crumbling edges, cracks
    function* jobAsphalt(){
      const m=Mt.asphalt;if(!m) return;
      const w=S(1024),h=S(512),N=w*h;
      const agg=yield* noise(w,h,w/2,h/2,1,41);yield;
      const ag2=yield* noise(w,h,160,80,2,42);yield;
      const low=yield* noise(w,h,6,4,4,43);yield;
      const blot=yield* noise(w,h,40,20,3,44);yield;
      const CK=new Float32Array(N),rg=R(45);
      for(let c=0;c<9;c++){let x=rg()*w,y=rg()*h,a=rg()*Math.PI*2;const n=(80+rg()*220)*Q;
        for(let s=0;s<n;s++){x+=Math.cos(a);y+=Math.sin(a)*.8;a+=(rg()-.5)*.6;if(y<1||y>h-2) break;
          const xi=((Math.round(x)%w)+w)%w,yi=Math.round(y);CK[yi*w+xi]=1;CK[yi*w+(xi+1)%w]=Math.max(CK[yi*w+(xi+1)%w],.45);CK[(yi+1)*w+xi]=Math.max(CK[(yi+1)*w+xi],.45)}}
      yield;
      const g=(m0,c,s)=>Math.exp(-((m0-c)/s)*((m0-c)/s));
      const A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4),H=new Float32Array(N);
      for(let y=0;y<h;y++){const mm=y/h*6;if((y&127)===127)yield;const trk=g(mm,.72,.28)+g(mm,2.28,.28)+g(mm,3.72,.28)+g(mm,5.28,.28),oilL=g(mm,1.5,.3)+g(mm,4.5,.3),edge=Math.max(ss(.4,0,mm),ss(5.6,6,mm));
        for(let x=0;x<w;x++){const i=y*w+x,a=agg[i],a2=ag2[i],lw=low[i],bl=blot[i],ck=CK[i];
          const crumb=ss(.45,.65,edge*(.55+.9*a2));let k=(.88+a2*.22)*(1+(lw-.5)*.16)*(1-trk*.1)*(1-oilL*ss(.45,.8,bl)*.28);
          let r=88*k,gg=90*k,b=95*k;
          if(a>.8){const f=(a-.8)*3;r+=(152-r)*f;gg+=(149-gg)*f;b+=(143-b)*f}else if(a<.18){const f=(.18-a)*3;r*=1-f*.45;gg*=1-f*.45;b*=1-f*.45}
          r+=(150-r)*crumb*.8;gg+=(142-gg)*crumb*.8;b+=(128-b)*crumb*.8;
          r*=1-ck*.55;gg*=1-ck*.55;b*=1-ck*.55;
          const j=i*4;A[j]=r;A[j+1]=gg;A[j+2]=b;A[j+3]=255;
          RO[j+1]=cl(.94-trk*.17-oilL*ss(.45,.8,bl)*.14+ck*.05+crumb*.04)*255;RO[j+3]=255;
          H[i]=a*.45+a2*.3-ck*.9-crumb*.25*(1-a2)}}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,1.8)),false,16);yield;
      const at=mkTex(w,h,A,true,16),rt=mkTex(w,h,RO,false,16);
      scalePlane(m,8,6,p=>p.height>4&&p.height<8&&p.width>50);
      apply(m,{map:at,normal:nt,rough:rt,ns:.8,roughness:1,rep:repOf(m)});
    }

    // WALLS: painted plaster, roller stipple + lap marks, mottling, dirt and splash near the floor (canvas = 3.2 m tall)
    function* jobWalls(){
      const mats=[Mt.plaster,Mt.wallIn,Mt.greyBlue,Mt.mint,Mt.terra].filter(Boolean);if(!mats.length) return;
      const w=S(1024),h=S(512),N=w*h;
      const n1=yield* noise(w,h,6,3,4,51);yield;
      const n2=yield* noise(w,h,Math.round(w/6),Math.round(h/6),2,52);yield;
      const n3=yield* noise(w,h,Math.round(w/3.4),Math.round(h/3.4),1,53);yield;
      const n4=yield* noise(w,h,20,10,3,54);yield;
      const n5=yield* noise(w,h,Math.round(w/4.6),Math.round(h/4.6),1,55);yield;
      const band=yield* noise(w,1,16,1,2,56);
      const H=new Float32Array(N),AL=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4);
      for(let y=0;y<h;y++){const t=(y+.5)/h,dz=ss(.88,1,t),ao=ss(.975,1,t)*.22;if((y&127)===127)yield;
        for(let x=0;x<w;x++){const i=y*w+x,st=ss(.55,.85,n3[i]),bd=band[x];
          H[i]=.4*n2[i]+.45*st+.15*n1[i]+.04*bd;
          const a=1+(n1[i]-.5)*.07+(bd-.5)*.035-st*.02;
          const d=cl(dz*(.3+.9*n4[i])+dz*ss(.72,.9,n5[i])*.55);
          const k=a*(1-ao);const j=i*4;
          AL[j]=242*k*(1-.18*d);AL[j+1]=239*k*(1-.23*d);AL[j+2]=232*k*(1-.31*d);AL[j+3]=255;
          RO[j+1]=cl(.9+(n2[i]-.5)*.06+d*.05-st*.05)*255;RO[j+3]=255}}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,3*Q+.5)),false);yield;
      const at=mkTex(w,h,AL,true),rt=mkTex(w,h,RO,false);
      const repMain=repOf(Mt.plaster||Mt.wallIn),repT=repOf(Mt.terra),repM=repOf(Mt.mint);
      wallUV(mats);
      for(const m of [Mt.plaster,Mt.wallIn,Mt.greyBlue]) apply(m,{map:at,normal:nt,rough:rt,ns:.45,roughness:1,rep:repMain});
      const same=(r)=>r[0]===repMain[0]&&r[1]===repMain[1];
      if(Mt.mint){if(same(repM))apply(Mt.mint,{map:at,normal:nt,rough:rt,ns:.45,roughness:1,rep:repM});else apply(Mt.mint,{map:cloneT(at),normal:cloneT(nt),rough:cloneT(rt),ns:.45,roughness:1,rep:repM});Mt.mint.color.set('#c3e6d5')}
      if(Mt.terra){if(same(repT))apply(Mt.terra,{map:at,normal:nt,rough:rt,ns:.5,roughness:1,rep:repT});else apply(Mt.terra,{map:cloneT(at),normal:cloneT(nt),rough:cloneT(rt),ns:.5,roughness:1,rep:repT});Mt.terra.color.set('#e07a44')}
    }

    // INTERIOR FLOOR: glossy off-white 60x60 cm ceramic, ~3 mm grout, bevelled edges, slight lippage, traffic smudges. 1 texture = 2.4 m (4x4 tiles)
    function* jobTile(){
      const m=Mt.tile;if(!m) return;
      const w=S(1024),h=w,N=w*h,ts=w/4,gw=Q>=1?1.25:.75;
      const cloud=yield* noise(w,h,8,8,5,61);yield;
      const vein=yield* noise(w,h,5,5,5,62);yield;
      const smud=yield* noise(w,h,6,6,4,63);yield;
      const mic=yield* noise(w,h,w/4,h/4,1,64);yield;
      const rg=R(65),TL=[];for(let i=0;i<16;i++)TL.push([(rg()-.5)*.03,(rg()-.5)*.6,(rg()-.5)*.6]);
      const H=new Float32Array(N),A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4);
      for(let y=0;y<h;y++){const ty=y%ts,ry=Math.floor(y/ts),ey=Math.min(ty,ts-1-ty);if((y&127)===127)yield;
        for(let x=0;x<w;x++){const i=y*w+x,tx=x%ts,rx=Math.floor(x/ts),e=Math.min(tx,ts-1-tx,ey)-gw;const j=i*4;
          if(e<0){const k=.86+cloud[i]*.12;A[j]=176*k;A[j+1]=170*k;A[j+2]=160*k;H[i]=.05+mic[i]*.05;RO[j+1]=.8*255}
          else{const tl=TL[ry*4+rx],v=Math.pow(1-Math.abs(vein[i]*2-1),9),k=(1+tl[0])*(1-(cloud[i]-.5)*.045);
            A[j]=(240*k-v*14);A[j+1]=(237*k-v*14);A[j+2]=(230*k-v*12);
            H[i]=.55+.45*ss(0,2.6*Q,e)+(tx/ts-.5)*tl[1]+(ty/ts-.5)*tl[2]+mic[i]*.012;
            RO[j+1]=cl(.055+smud[i]*smud[i]*.16+mic[i]*.02)*255}
          A[j+3]=255;RO[j+3]=255}}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,3)),false,16);yield;
      const at=mkTex(w,h,A,true,16),rt=mkTex(w,h,RO,false,16);
      projectPlanes(m,2.4,2.4,-3.2,-10.8);
      apply(m,{map:at,normal:nt,rough:rt,ns:.6,roughness:1,rep:repOf(m)});
    }

    // WOOD: grain rings, pores, colour variation (roughness map is relative: keeps each material's own roughness)
    function* jobWood(){
      const mats=[Mt.wood,Mt.oak,Mt.door,Mt.pinkWood].filter(Boolean);if(!mats.length) return;
      const w=S(1024),h=S(256),N=w*h;
      const dist=yield* noise(w,h,3,2,3,71);yield;
      const pore=yield* noise(w,h,64,Math.round(h/2),1,72);yield;
      const fine=yield* noise(w,h,Math.round(w/4),Math.round(h/4),2,73);yield;
      const H=new Float32Array(N),A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4),K=9;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,ds=dist[i];const rr2=y/h*K+(ds-.5)*2.2;const p=.5+.5*Math.sin(rr2*Math.PI*2),late=p*p*p*p*p*p;
        const pr=ss(.7,.9,pore[i]);const k=(1-late*.28)*(.93+fine[i]*.1)*(1+(ds-.5)*.12)*(1-pr*.28);const j=i*4;
        A[j]=168*k;A[j+1]=118*k;A[j+2]=63*k;A[j+3]=255;
        H[i]=late*.3-pr*.5+fine[i]*.1;RO[j+1]=cl(.88+pr*.12-late*.05)*255;RO[j+3]=255}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,1.5)),false),at=mkTex(w,h,A,true),rt=mkTex(w,h,RO,false);
      const ns={wood:.35,oak:.35,door:.45,pinkWood:.15};
      for(const key of ['wood','oak','door','pinkWood']){const m=Mt[key];if(!m) continue;const rep=repOf(m);
        const sh=rep[0]===1&&rep[1]===1;apply(m,{map:sh?at:cloneT(at),normal:sh?nt:cloneT(nt),rough:sh?rt:cloneT(rt),ns:ns[key],rep})}
    }

    // STONE: dark andesite rubble wall with recessed mortar (1 texture ~ 4 m x 1.1 m)
    function* jobStone(){
      const m=Mt.stone;if(!m) return;
      const w=S(1024),h=S(256),N=w*h;
      const wy=yield* worley(w,h,15,5,81,.85);yield;
      const grain=yield* noise(w,h,w/2,h/2,1,82);yield;
      const mid=yield* noise(w,h,24,6,3,83);yield;
      const rg=R(84),SC=[];for(let i=0;i<wy.n;i++){const v=55+rg()*42,b=rg()*8;SC.push([v+b,v+b*.4,v-2])}
      const H=new Float32Array(N),A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4);
      for(let i=0;i<N;i++){const e=wy.F2[i]-wy.F1[i],mw=4*Q+1,j=i*4,gr=grain[i],md=mid[i];
        if(e<mw){const k=.82+md*.3;A[j]=172*k;A[j+1]=167*k;A[j+2]=157*k;H[i]=.1+gr*.12;RO[j+1]=.97*255}
        else{const c=SC[wy.ID[i]],sh=ss(mw,mw+8*Q,e),k=(.86+gr*.24)*(.9+md*.15)*(.8+.2*sh);A[j]=c[0]*k;A[j+1]=c[1]*k;A[j+2]=c[2]*k;
          H[i]=.25+.55*sh+gr*.15+md*.2;RO[j+1]=cl(.86+gr*.08)*255}
        A[j+3]=255;RO[j+3]=255}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,2.4)),false),at=mkTex(w,h,A,true),rt=mkTex(w,h,RO,false);
      apply(m,{map:at,normal:nt,rough:rt,ns:1,roughness:1,rep:repOf(m)});
    }

    // CONCRETE side lane: broom finish across the lane, stains, aggregate (1 texture = 2 m)
    function* jobConcrete(){
      const m=Mt.concrete;if(!m) return;
      const w=S(512),h=w,N=w*h;
      const grain=yield* noise(w,h,w/2,h/2,1,91);yield;
      const mid=yield* noise(w,h,16,16,4,92);
      const low=yield* noise(w,h,3,3,4,93);
      const broom=yield* noise(w,h,4,Math.round(h/2.5),2,94);yield;
      const H=new Float32Array(N),A=new Uint8ClampedArray(N*4),RO=new Uint8ClampedArray(N*4);
      for(let i=0;i<N;i++){const gr=grain[i],md=mid[i],st=ss(.6,.86,low[i]),k=(.9+md*.15)*(1-st*.18)*(.97+gr*.06),j=i*4;
        A[j]=180*k;A[j+1]=175*k;A[j+2]=165*k;A[j+3]=255;RO[j+1]=cl(.9+gr*.06-st*.05)*255;RO[j+3]=255;H[i]=broom[i]*.4+gr*.3+md*.2}
      yield;
      const nt=mkTex(w,h,(yield* normals(H,w,h,2)),false),at=mkTex(w,h,A,true),rt=mkTex(w,h,RO,false);
      projectPlanes(m,2,2,0,0);
      apply(m,{map:at,normal:nt,rough:rt,ns:.6,roughness:1,rep:repOf(m)});
    }

    /* ---------- progressive scheduler: visible-first order, ~12 ms slices in idle time ---------- */
    const jobs=[jobPaving,jobCorr,jobAsphalt,jobWalls,jobTile,jobWood,jobStone,jobConcrete];
    let qi=0,cur=null;
    const idle=(typeof requestIdleCallback==='function')?(f=>requestIdleCallback(f,{timeout:900})):(f=>setTimeout(f,60));
    const now=()=>(typeof performance!=='undefined'?performance.now():Date.now());
    function pump(){
      const t0=now();
      while(now()-t0<12){
        if(!cur){if(qi>=jobs.length) return;try{cur=jobs[qi++]()}catch(e){cur=null;continue}}
        try{const r=cur.next();if(r.done)cur=null}catch(e){try{console.warn('[materials]',e)}catch(_){}cur=null}
      }
      idle(pump)}
    setTimeout(()=>idle(pump),350);
  }catch(e){try{console.warn('[materials] disabled:',e)}catch(_){}}
}

function mod_environment(ctx){
  try{
  const {THREE,scene,world,small,Mt,T,std,tex,speckle,shade,rr,rnd,V}=ctx;
  const PI=Math.PI,TAU=PI*2;
  const onFrame=typeof ctx.onFrame==='function'?ctx.onFrame:()=>{};
  const onTime=typeof ctx.onTime==='function'?ctx.onTime:()=>{};
  const safe=(n,f)=>{try{f()}catch(e){console.warn('[env] '+n,e)}};
  const CLAMP=THREE.ClampToEdgeWrapping;
  const clampT=(t)=>{t.wrapS=t.wrapT=CLAMP;return t};

  /* ---------- small helpers: matrices, merged static geometry, instancing ---------- */
  const _o=new THREE.Object3D();
  const M4=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>{_o.position.set(x,y,z);_o.rotation.set(rx,ry,rz);_o.scale.set(sx,sy,sz);_o.updateMatrix();return _o.matrix.clone()};
  const mul=(a,b)=>new THREE.Matrix4().multiplyMatrices(a,b);
  const UB=new THREE.BoxGeometry(1,1,1),UC=new THREE.CylinderGeometry(1,1,1,7,1,true);
  const _q=new THREE.Quaternion(),_up=new THREE.Vector3(0,1,0),_d=new THREE.Vector3(),_c=new THREE.Vector3(),_s=new THREE.Vector3();
  const rodM=(a,b,r)=>{_d.subVectors(b,a);const L=_d.length()||1e-4;_d.multiplyScalar(1/L);_q.setFromUnitVectors(_up,_d);return new THREE.Matrix4().compose(_c.addVectors(a,b).multiplyScalar(.5),_q,_s.set(r,L,r))};
  function Merger(){const bins=new Map();return{
    add(geo,mat,m){const g=geo.index?geo.toNonIndexed():geo.clone();if(m)g.applyMatrix4(m);let l=bins.get(mat);if(!l){l=[];bins.set(mat,l)}l.push(g)},
    box(mat,base,w,h,d,x,y,z,rx=0,ry=0,rz=0){this.add(UB,mat,mul(base,M4(x,y,z,rx,ry,rz,w,h,d)))},
    build(cast=true,recv=true,parent){const out=[];for(const [mat,list] of bins){let n=0;for(const g of list)n+=g.attributes.position.count;
      const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
      for(const g of list){const p=g.attributes.position,nn=g.attributes.normal,uv=g.attributes.uv;P.set(p.array,o*3);if(nn)N.set(nn.array,o*3);if(uv)U.set(uv.array,o*2);o+=p.count;g.dispose()}
      const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(N,3));bg.setAttribute('uv',new THREE.BufferAttribute(U,2));bg.computeBoundingSphere();
      const me=new THREE.Mesh(bg,mat);me.castShadow=cast;me.receiveShadow=recv;(parent||world).add(me);out.push(me)}bins.clear();return out}}}
  const WHITE=new THREE.Color(1,1,1);
  function inst(geo,mat,list,cast=true,recv=true){if(!list.length)return null;const im=new THREE.InstancedMesh(geo,mat,list.length);const col=list.some(e=>e.c);
    for(let i=0;i<list.length;i++){im.setMatrixAt(i,list[i].m);if(col)im.setColorAt(i,list[i].c||WHITE)}
    im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.castShadow=cast;im.receiveShadow=recv;if(im.computeBoundingSphere)im.computeBoundingSphere();world.add(im);return im}
  const timeFns=[],frameFns=[];
  const uTime={value:0};
  // gentle wind sway for grass / rice (bend by height) and leaves (flap by length); also keeps thin blades lit from both sides
  function windify(mat,kind,amp){const A=amp.toFixed(4),B=(amp*.6).toFixed(4);
    mat.onBeforeCompile=(sh)=>{sh.uniforms.uWindT=uTime;
      sh.vertexShader='uniform float uWindT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wph=instanceMatrix[3].x*.43+instanceMatrix[3].z*.31;\n#else\nfloat wph=0.0;\n#endif\nfloat wsw=sin(uWindT*1.6+wph)*.6+sin(uWindT*2.7+wph*1.7)*.4;\n'+
        (kind==='leaf'?'float ww=position.x*position.x;\ntransformed.y+=wsw*'+A+'*ww;\ntransformed.z+=wsw*'+B+'*ww;\n':'float ww=position.y*position.y;\ntransformed.x+=wsw*'+A+'*ww;\ntransformed.z+=wsw*'+B+'*ww;\n'));
      if(kind!=='leaf'&&THREE.ShaderChunk.normal_fragment_begin)sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    };mat.customProgramCacheKey=()=>'envwind_'+kind+A;return mat}

  /* ---------- placement bookkeeping: what already stands outside the lot ---------- */
  const exB=[],exT=[];
  world.children.forEach(o=>{if(!o.isGroup)return;const p=o.position;if(p.y!==0)return;
    if(p.z>12&&p.z<16.6&&o.children.length===9)exB.push([p.x,p.z]);           // existing smooth-leaf bananas across the road
    if(p.z<-44&&p.z>-91&&o.children.length===2)exT.push([p.x,p.z])});         // existing far trees in the sawah
  const obst=exB.map(([x,z])=>[x,z,.5]);
  const free=(x,z,r)=>obst.every(([ox,oz,orr])=>Math.hypot(x-ox,z-oz)>=r+orr);
  // footprints (x0,x1,z0,z1) incl. eaves/gutters: kedai lot, lane + stone fence, house 1, house 2, house 3, white building + its front canopy
  const FOOT=[[-3.45,3.45,-31.85,4.65],[3.4,5.85,-32.5,4.7],[5.86,12.14,-12.7,-1.3],[5.86,12.14,-26.2,-13.8],[-9.9,-4.1,-24.2,-11.8],[-9.7,-3.5,-7.9,1.6]];
  const clear=(x,z,r)=>FOOT.every(([a,b,c,d])=>Math.hypot(x-Math.max(a,Math.min(b,x)),z-Math.max(c,Math.min(d,z)))>=r);

  /* ---------- shared textures / materials ---------- */
  const frameBrown=std({map:T.wood,color:'#6e4b2d',roughness:.6});
  const frameWhite=std({color:'#ebe8df',roughness:.5});
  const sillM=std({color:'#d6d1c6',roughness:.9});
  const galv=std({color:'#a8aeb2',roughness:.38,metalness:.85});
  const galvDark=std({color:'#3a3d40',roughness:.5,metalness:.6});
  const gutM=std({color:'#c9ccc8',roughness:.45,metalness:.5,side:THREE.DoubleSide});
  const glassDraw=(cc)=>(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#a9bcc4');gr.addColorStop(.5,'#56656c');gr.addColorStop(1,'#262d31');g.fillStyle=gr;g.fillRect(0,0,w,h);
    if(cc){for(const side of [0,1]){const cw=w*rr(.22,.36),x0=side?w-cw:0;for(let i=0;i<cw;i+=2){const s=.5+.5*Math.sin(i*.7);g.fillStyle='rgba('+(cc[0]+s*28|0)+','+(cc[1]+s*24|0)+','+(cc[2]+s*18|0)+',.85)';g.fillRect(x0+i,0,2,h)}}}
    g.globalAlpha=.16;g.fillStyle='#fff';g.beginPath();g.moveTo(w*.18,0);g.lineTo(w*.42,0);g.lineTo(w*.12,h);g.lineTo(-w*.12,h);g.closePath();g.fill();g.globalAlpha=1};
  const glassT1=clampT(tex(128,128,glassDraw([196,170,128]))),glassT2=clampT(tex(128,128,glassDraw(null))),glassT3=clampT(tex(128,128,glassDraw([150,172,190])));
  const glassA=std({map:glassT1,roughness:.07,metalness:.15,emissive:'#ffc27a',emissiveMap:glassT1,emissiveIntensity:0});
  const glassC=std({map:glassT3,roughness:.07,metalness:.15,emissive:'#ffe6c2',emissiveMap:glassT3,emissiveIntensity:0});
  const glassB=std({map:glassT2,roughness:.06,metalness:.2});
  const doorT=clampT(tex(128,256,(g,w,h)=>{g.fillStyle='#7a5434';g.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){g.strokeStyle='rgba('+(rnd()<.5?50:150)+','+(rnd()<.5?30:100)+',20,'+rr(.05,.15).toFixed(3)+')';g.lineWidth=rr(.5,1.6);g.beginPath();const x=rnd()*w;g.moveTo(x,0);for(let y=0;y<=h;y+=16)g.lineTo(x+Math.sin(y*.05+i)*rr(.5,2),y);g.stroke()}
    const P=(x,y,pw,ph)=>{g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x,y,pw,ph);g.fillStyle='rgba(255,220,170,.10)';g.fillRect(x+3,y+3,pw-6,ph-6);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=2;g.strokeRect(x+6,y+6,pw-12,ph-12)};
    P(14,16,44,100);P(70,16,44,100);P(14,132,44,108);P(70,132,44,108);speckle(g,w,h,800,['#000','#c9a070'],.08,2)}));
  const doorM1=std({map:doorT,roughness:.55}),doorM2=std({map:doorT,color:'#a9bdb4',roughness:.5});
  const ventT=tex(128,32,(g,w,h)=>{g.fillStyle='#2b2620';g.fillRect(0,0,w,h);for(let x=-h;x<w;x+=9){g.strokeStyle='#cfc6b4';g.lineWidth=3;g.beginPath();g.moveTo(x,h);g.lineTo(x+h,0);g.stroke()}g.strokeStyle='#e8e2d6';g.lineWidth=3;g.strokeRect(1,1,w-2,h-2)});
  const ventM=std({map:ventT,roughness:.8});
  const ridgeT=tex(64,64,(g,w,h)=>{g.fillStyle='#46403c';g.fillRect(0,0,w,h);speckle(g,w,h,700,['#2a2725','#6b625b'],.3,2);g.fillStyle='rgba(20,18,16,.75)';g.fillRect(0,0,w,5);g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,6,w,4)},[1,34]);
  const ridgeM=std({map:ridgeT,roughness:.8,side:THREE.DoubleSide});
  const lisM=std({color:'#e4ddcf',roughness:.7});

  /* ================= 1. neighbour houses: windows, doors, gutters, ridge caps ================= */
  safe('houses',()=>{const mg=Merger();
    function windowAt(base,x,y,z,ry,w,h,o={}){const L=mul(base,M4(x,y,z,0,ry,0));const fm=o.frame||frameBrown,gm=o.glass||glassB,t=.065,dp=.1;
      mg.add(new THREE.PlaneGeometry(w-.06,h-.06),gm,mul(L,M4(0,0,.012)));
      mg.box(fm,L,t,h,dp,-w/2+t/2,0,.02);mg.box(fm,L,t,h,dp,w/2-t/2,0,.02);mg.box(fm,L,w,t,dp,0,h/2-t/2,.02);mg.box(fm,L,w,t,dp,0,-h/2+t/2,.02);
      const tr=h/2-Math.min(.34,h*.28);mg.box(fm,L,w-.1,.045,.06,0,tr,.03);mg.box(fm,L,.045,tr+h/2-.06,.06,0,(tr-h/2)/2,.03);mg.box(fm,L,.035,h/2-tr-.06,.05,0,(tr+h/2)/2,.03);
      mg.box(sillM,L,w+.16,.05,.15,0,-h/2-.035,.06);
      if(o.canopy)mg.box(sillM,L,w+.42,.06,.42,0,h/2+.3,.2,.12,0,0);
      if(o.grille){const n=Math.max(3,Math.round(w/.12));for(let i=1;i<n;i++)mg.box(galvDark,L,.014,h-.08,.014,-w/2+i*w/n,0,.078);mg.box(galvDark,L,w-.06,.02,.014,0,h*.18,.078);mg.box(galvDark,L,w-.06,.02,.014,0,-h*.18,.078)}}
    function doorAt(base,x,z,ry,mat){const L=mul(base,M4(x,0,z,0,ry,0));const dw=.88,dh=2.08;
      mg.add(UB,mat||doorM1,mul(L,M4(0,dh/2+.01,.025,0,0,0,dw,dh,.045)));
      mg.box(frameBrown,L,.08,dh+.08,.11,-dw/2-.04,(dh+.08)/2,.02);mg.box(frameBrown,L,.08,dh+.08,.11,dw/2+.04,(dh+.08)/2,.02);mg.box(frameBrown,L,dw+.16,.08,.11,0,dh+.05,.02);
      mg.add(UB,ventM,mul(L,M4(0,dh+.24,.014,0,0,0,dw,.26,.03)));mg.box(frameBrown,L,dw+.16,.06,.1,0,dh+.4,.02);
      mg.box(sillM,L,dw+.4,.13,.45,0,.065,.24);mg.box(galv,L,.03,.12,.03,dw/2-.09,1.0,.06);
      mg.box(sillM,L,dw+.6,.06,.5,0,dh+.62,.25,.1,0,0)}
    function roofKit(cx,cz,w,d,h){const base=M4(cx,0,cz);const ridgeY=h+w*.13+Math.sin(.45)*w*.28,eX=w*.25+Math.cos(.45)*w*.28,eY=h+w*.13-Math.sin(.45)*w*.28,L=d+.4;
      mg.add(new THREE.CylinderGeometry(.12,.12,L,10,1,true,PI/2,PI),ridgeM,mul(base,M4(0,ridgeY-.04,0,PI/2,0,0)));
      const cap=new THREE.CircleGeometry(.12,10,0,PI);mg.add(cap,ridgeM,mul(base,M4(0,ridgeY-.04,L/2)));mg.add(cap,ridgeM,mul(base,M4(0,ridgeY-.04,-L/2,0,PI,0)));
      for(const s of [-1,1])for(const e of [-1,1])mg.box(lisM,base,w*.56+.04,.2,.03,s*w*.25,h+w*.13-.09,e*(L/2+.016),0,0,-s*.45);
      for(const s of [-1,1]){const gx=s*(eX+.06),gy=eY-.07;
        mg.add(new THREE.CylinderGeometry(.065,.065,L,10,1,true,-PI/2,PI),gutM,mul(base,M4(gx,gy,0,PI/2,0,0)));
        const capG=new THREE.CircleGeometry(.065,8,PI,PI);mg.add(capG,gutM,mul(base,M4(gx,gy,L/2)));mg.add(capG,gutM,mul(base,M4(gx,gy,-L/2,0,PI,0)));
        const pz=d/2-.05;mg.add(new THREE.CylinderGeometry(.035,.035,gy-.12,8),gutM,mul(base,M4(gx,(gy-.12)/2+.1,pz)));
        mg.box(gutM,base,.08,.05,.18,gx,.1,pz+.06)}}
    const H1=M4(9,0,-7),H2=M4(9,0,-20),H3=M4(-7,0,-18),RB=M4(-6.6,0,-4.4);
    // house 1 (x 6..12, z -1.5..-12.5): lane side windows above the stone fence, side door past the fence, street gable
    windowAt(H1,-3,1.65,4.0,-PI/2,1.0,1.15,{glass:glassA,canopy:true});
    windowAt(H1,-3,1.65,1.5,-PI/2,1.0,1.15,{glass:glassB,canopy:true});
    doorAt(H1,-3,-2.2,-PI/2,doorM1);
    windowAt(H1,-3,1.65,-4.2,-PI/2,1.0,1.15,{glass:glassC,canopy:true});
    windowAt(H1,-1.5,1.6,5.5,0,1.1,1.2,{glass:glassA,canopy:true});
    doorAt(H1,1.3,5.5,0,doorM2);
    mg.add(UB,ventM,mul(H1,M4(0,3.55,5.52,0,0,0,.7,.22,.04)));
    // house 2 (x 6..12, z -14..-26): lane side
    windowAt(H2,-3,1.6,4.4,-PI/2,1.0,1.2,{glass:glassB,frame:frameWhite});
    doorAt(H2,-3,2.0,-PI/2,doorM2);
    windowAt(H2,-3,1.6,-0.6,-PI/2,1.0,1.2,{glass:glassA,frame:frameWhite});
    windowAt(H2,-3,1.6,-3.6,-PI/2,1.0,1.2,{glass:glassC,frame:frameWhite});
    // house 3 (x -9.75..-4.25, z -12..-24): front gable + west side
    doorAt(H3,.9,6,0,doorM1);
    windowAt(H3,-1.4,1.6,6,0,1.0,1.2,{glass:glassA,canopy:true});
    mg.add(UB,ventM,mul(H3,M4(0,3.5,6.02,0,0,0,.62,.2,.04)));
    for(const [lz,gm] of [[3.6,glassB],[.3,glassC],[-3.2,glassA]])windowAt(H3,-2.75,1.6,lz,-PI/2,1.0,1.2,{glass:gm,canopy:true});
    // white flat-roof building (x -9.4..-3.8, z -7.9..-0.9): grilled windows, coping, downpipe, water tank
    windowAt(RB,2.1,1.55,3.5,0,.9,1.2,{frame:frameWhite,glass:glassA,grille:true});
    windowAt(RB,-2.8,1.6,1.8,-PI/2,1.0,1.2,{frame:frameWhite,glass:glassC,grille:true});
    windowAt(RB,-2.8,1.6,-1.5,-PI/2,1.0,1.2,{frame:frameWhite,glass:glassB,grille:true});
    for(const s of [-1,1]){mg.box(sillM,RB,5.76,.1,.22,0,3.35,s*3.47);mg.box(sillM,RB,.22,.1,7,s*2.79,3.35,0)}
    mg.add(new THREE.CylinderGeometry(.035,.035,3.2,8),gutM,mul(RB,M4(-2.87,1.7,-3.4)));mg.box(gutM,RB,.12,.06,.06,-2.84,3.28,-3.4);
    { const tk=mul(RB,M4(-1.5,3.3,-2));for(const [a,b] of [[-.45,-.45],[.45,-.45],[-.45,.45],[.45,.45]])mg.box(galvDark,tk,.05,.5,.05,a,.25,b);
      mg.box(galvDark,tk,1.15,.05,1.15,0,.52,0);const tank=std({color:'#ddd8cb',roughness:.55});
      mg.add(new THREE.CylinderGeometry(.55,.55,1.05,22),tank,mul(tk,M4(0,1.07,0)));mg.add(new THREE.CylinderGeometry(.2,.22,.08,16),tank,mul(tk,M4(0,1.63,0)));
      mg.add(new THREE.CylinderGeometry(.025,.025,.5,6),galv,mul(tk,M4(.3,.27,.3))) }
    roofKit(9,-7,6,11,3.1);roofKit(9,-20,6,12,3.1);roofKit(-7,-18,5.5,12,3.1);
    mg.build(true,true);
    timeFns.push((h,n)=>{const v=Math.max(0,n-.22)*1.5;glassA.emissiveIntensity=v;glassC.emissiveIntensity=v*.8});
  });

  /* ================= 2. kerb, verge, weeds ================= */
  const weedPts=[];
  const addW=(x,z,s)=>weedPts.push([x,z,s]);
  safe('kerb',()=>{
    const kerbT=tex(256,64,(g,w,h)=>{g.fillStyle='#bdb7ab';g.fillRect(0,0,w,h);speckle(g,w,h,3000,['#8d877c','#d9d4ca','#6f6a60'],.25,2);const gr=g.createLinearGradient(0,h*.5,0,h);gr.addColorStop(0,'rgba(60,55,40,0)');gr.addColorStop(1,'rgba(58,62,36,.5)');g.fillStyle=gr;g.fillRect(0,0,w,h);g.fillStyle='rgba(40,38,34,.6)';g.fillRect(w-3,0,3,h)});
    const mk=(x0,x1,z,hh,dp)=>{const L=x1-x0;const t=kerbT.clone();t.needsUpdate=true;t.repeat.set(L,1);const m=new THREE.Mesh(new THREE.BoxGeometry(L,hh,dp),std({map:t,roughness:.92}));m.position.set((x0+x1)/2,hh/2-.005,z);shade(m);world.add(m)};
    mk(-150,-3.45,5.26,.15,.14);mk(5.45,150,5.26,.15,.14);mk(-3.45,5.45,5.26,.05,.16);   // lowered kerb at the parking + lane mouth
    mk(-150,150,11.37,.15,.14);
    const vergeT=tex(256,128,(g,w,h)=>{g.fillStyle='#6b8a3e';g.fillRect(0,0,w,h);speckle(g,w,h,9000,['#4d6b2b','#8fae58','#a49470','#3c5a22'],.35,3);const gr=g.createLinearGradient(0,0,0,h*.35);gr.addColorStop(0,'rgba(140,120,90,.75)');gr.addColorStop(1,'rgba(140,120,90,0)');g.fillStyle=gr;g.fillRect(0,0,w,h*.35)},[75,1]);
    const vm=new THREE.Mesh(new THREE.PlaneGeometry(300,1.6),std({map:vergeT,roughness:1}));vm.rotation.x=-PI/2;vm.position.set(0,.003,12.25);vm.receiveShadow=true;world.add(vm);
    const patchT=tex(256,64,(g,w,h)=>{for(let i=0;i<170;i++){const x=rnd()*w,y=rr(.2,.85)*h,r=rr(4,13);g.fillStyle=['#5f7f35','#6f8f3e','#7d8f45','#56722f'][i%4];g.globalAlpha=rr(.6,1);g.beginPath();g.ellipse(x,y,r*1.6,r,0,0,TAU);g.fill()}g.globalAlpha=1;g.globalCompositeOperation='source-atop';speckle(g,w,h,3000,['#3d5a22','#a0b468'],.3,2);g.globalCompositeOperation='source-over'});
    for(const [x0,x1] of [[-150,-3.6],[5.6,150]]){const L=x1-x0,t=patchT.clone();t.needsUpdate=true;t.repeat.set(L/4,1);const pm=new THREE.Mesh(new THREE.PlaneGeometry(L,.62),std({map:t,alphaTest:.5,roughness:1}));pm.rotation.x=-PI/2;pm.position.set((x0+x1)/2,.005,4.84);pm.receiveShadow=true;world.add(pm)}
  });

  /* ================= 3. street lamp + pole transformer ================= */
  safe('poles',()=>{const mg=Merger();
    const radialT=clampT(tex(128,128,(g,w,h)=>{const gr=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}));
    // galvanised street-lamp pole between the white building and the left power pole, arm over the road
    const LX=-12.5,LZ=4.78,I=new THREE.Matrix4();
    mg.add(new THREE.CylinderGeometry(.055,.085,5.6,12),galv,M4(LX,2.8,LZ));
    mg.add(new THREE.CylinderGeometry(.13,.15,.25,12),sillM,M4(LX,.12,LZ));
    const arm=new THREE.CatmullRomCurve3([V(LX,5.35,LZ),V(LX,5.6,LZ+.35),V(LX,5.72,LZ+1.0),V(LX,5.74,LZ+1.45)]);
    mg.add(new THREE.TubeGeometry(arm,12,.032,8,false),galv,I);
    mg.add(new THREE.BoxGeometry(.24,.09,.58),galvDark,M4(LX,5.72,LZ+1.62));
    const lensM=std({color:'#f4efe2',roughness:.2,emissive:'#ffe1b0',emissiveIntensity:0});
    const lens=new THREE.Mesh(new THREE.PlaneGeometry(.18,.42),lensM);lens.rotation.x=PI/2;lens.position.set(LX,5.672,LZ+1.64);world.add(lens);
    const poolM=new THREE.MeshBasicMaterial({map:radialT,color:'#ffc98a',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(8,6.5),poolM);pool.rotation.x=-PI/2;pool.position.set(LX,.014,LZ+2.2);pool.visible=false;world.add(pool);
    const haloM=new THREE.SpriteMaterial({map:radialT,color:'#ffd9a0',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    const halo=new THREE.Sprite(haloM);halo.scale.set(1.5,1.5,1);halo.position.set(LX,5.6,LZ+1.64);halo.visible=false;world.add(halo);
    timeFns.push((h,n)=>{const v=THREE.MathUtils.smoothstep(n,.25,.75);lensM.emissiveIntensity=v*4;poolM.opacity=v*.5;haloM.opacity=v*.75;pool.visible=halo.visible=v>.01});
    // pole-mounted distribution transformer on the left power pole (x -18), hung on the lot side of the pole
    const PX=-18,TZ=4.62,TY=5.4,grey=std({color:'#8e9396',roughness:.45,metalness:.55}),insM=std({color:'#6b5a4c',roughness:.35}),black=std({color:'#151617',roughness:.6});
    mg.add(new THREE.CylinderGeometry(.3,.3,.8,20),grey,M4(PX,TY,TZ));mg.add(new THREE.CylinderGeometry(.32,.32,.05,20),grey,M4(PX,TY+.42,TZ));
    for(let k=0;k<14;k++){const a=k/14*TAU;if(Math.sin(a)>.45)continue;mg.add(UB,grey,M4(PX+Math.cos(a)*.34,TY-.02,TZ+Math.sin(a)*.34,0,PI/2-a,0,.015,.6,.1))}
    for(const y of [TY-.3,TY+.3])mg.add(UB,galvDark,M4(PX,y,4.96,0,0,0,.08,.07,.14));
    for(const dx of [-.15,0,.15]){mg.add(new THREE.CylinderGeometry(.028,.034,.1,10),insM,M4(PX+dx,TY+.5,TZ-.05));for(let k=0;k<3;k++)mg.add(new THREE.CylinderGeometry(.05,.05,.018,12),insM,M4(PX+dx,TY+.56+k*.035,TZ-.05))}
    mg.add(UB,galvDark,M4(PX,6.35,4.92,0,0,0,1.0,.06,.06));
    for(const dx of [-.35,0,.35]){mg.add(UC,insM,mul(M4(PX+dx,6.45,4.86,.25,0,0),M4(0,0,0,0,0,0,.025,.22,.025)));
      mg.add(UC,black,rodM(V(PX+dx*1.7,6.8,5.05),V(PX+dx,6.56,4.87),.007));mg.add(UC,black,rodM(V(PX+dx,6.34,4.84),V(PX+dx*.43,TY+.64,TZ-.05),.007))}
    // low-voltage panel box on the pole with conduit up to the tank
    mg.add(UB,grey,M4(PX,1.9,4.8,0,0,0,.6,.85,.25));mg.add(UB,grey,M4(PX,2.36,4.8,.12,0,0,.66,.03,.3));mg.add(UB,galvDark,M4(PX,1.9,4.674,0,0,0,.008,.78,.004));
    mg.add(new THREE.CylinderGeometry(.03,.03,2.65,8),galvDark,M4(PX+.2,3.66,4.78));
    mg.add(UC,black,rodM(V(PX+.2,4.98,4.78),V(PX+.12,TY-.38,TZ+.05),.018));
    mg.build(true,true);
  });

  /* ================= 4. bananas (torn leaves) ================= */
  function bladeGeo(L,Wd,droop,fold,sx,sz){const g=new THREE.PlaneGeometry(1,1,sx,sz);const p=g.attributes.position;
    for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)*2;const X=u*L;p.setXYZ(i,X,-droop*u*u*L-Math.abs(v)*Wd*fold*Math.min(1,u*3),v*Wd/2)}g.computeVertexNormals();return g}
  function leafTex(kind){return clampT(tex(512,128,(g,w,h)=>{const cy=h/2,u0=.13;
    const hw=(u)=>{if(u<u0)return 0;const a=Math.min(1,(u-u0)/.09);const b=u>.84?Math.sqrt(Math.max(0,(1-u)/.16)):1;return h*.46*Math.sin(a*PI/2)*b};
    const base=kind===2?['#8d7a45','#a8925a']:kind===1?['#4f8a2c','#6aa23c']:['#4b8a2a','#62a03a'];
    g.beginPath();g.moveTo(u0*w,cy);for(let x=u0*w;x<=w;x+=4)g.lineTo(x,cy-hw(x/w));for(let x=w;x>=u0*w;x-=4)g.lineTo(x,cy+hw(x/w));g.closePath();
    const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,base[0]);gr.addColorStop(.5,base[1]);gr.addColorStop(1,base[0]);g.fillStyle=gr;g.fill();
    g.save();g.clip();g.globalAlpha=kind===2?.12:.1;g.strokeStyle=kind===2?'#5d4a25':'#d7f0a0';g.lineWidth=1;
    for(let x=u0*w;x<w;x+=3.2){g.beginPath();g.moveTo(x,cy);g.lineTo(x+7,0);g.moveTo(x,cy);g.lineTo(x+7,h);g.stroke()}g.globalAlpha=1;
    speckle(g,w,h,kind===2?2500:1200,kind===2?['#5c4a28','#b9a26a']:['#3d6e22','#86b851','#9c9a4a'],.18,3);
    if(kind>0){g.lineWidth=kind===2?14:7;g.strokeStyle=kind===2?'#6b5530':'#9a8a48';g.globalAlpha=.75;for(const sg of [-1,1]){g.beginPath();for(let x=u0*w;x<=w;x+=4)g.lineTo(x,cy+sg*hw(x/w));g.stroke()}g.globalAlpha=1}
    g.restore();g.lineCap='round';g.strokeStyle=kind===2?'#a48d5a':'#c3cf86';g.lineWidth=6;g.beginPath();g.moveTo(0,cy);g.lineTo(w*.6,cy);g.stroke();g.lineWidth=3;g.beginPath();g.moveTo(w*.6,cy);g.lineTo(w-2,cy);g.stroke();
    g.globalCompositeOperation='destination-out';const nT=kind===0?3:kind===1?18:26;
    for(let k=0;k<nT;k++){const u=rr(.24,.97),x=u*w,sd=rnd()<.5?-1:1,H=hw(u);if(H<8)continue;const dep=Math.min(H-5,H*rr(.35,1.05)),wd=rr(1.5,4.5);
      g.beginPath();g.moveTo(x-wd,cy+sd*(H+3));g.lineTo(x+wd,cy+sd*(H+3));g.lineTo(x-dep*.12+.6,cy+sd*(H-dep));g.lineTo(x-dep*.12-.6,cy+sd*(H-dep));g.closePath();g.fill()}
    g.globalCompositeOperation='source-over'}))}
  const palmSpots=[[-31,17.6,11],[-15.5,19.8,12.5],[7.5,18.4,10.2],[21,20.6,12],[36,17.6,9.5]].slice(0,small?3:5)
    .map(([x,z,h])=>{for(let k=0;k<8;k++){if(free(x,z,.6))break;z+=.7}return [x,z,h]});
  const clumps=[];
  safe('bananas',()=>{
    const lGeo=bladeGeo(2.2,.62,.42,.14,8,2);
    const mk=(k)=>windify(std({map:leafTex(k),alphaTest:.5,side:THREE.DoubleSide,roughness:.62}),'leaf',.012);
    const mGood=mk(0),mTorn=mk(1),mDry=std({map:leafTex(2),alphaTest:.5,side:THREE.DoubleSide,roughness:.9});
    const stemT=tex(64,256,(g,w,h)=>{g.fillStyle='#8f9a55';g.fillRect(0,0,w,h);for(let i=0;i<40;i++){g.fillStyle=['#6f7a3c','#a7ad6a','#7a6440','#5d6a33'][i%4];g.globalAlpha=rr(.2,.5);g.fillRect(rnd()*w,0,rr(1,4),h)}g.globalAlpha=1;for(let i=0;i<10;i++){g.fillStyle='rgba(110,85,50,'+rr(.3,.7).toFixed(2)+')';g.fillRect(rnd()*w,h*rr(.55,.95),rr(8,26),rr(20,60))}speckle(g,w,h,900,['#3e4a22','#b8b27a'],.2,2)});
    const stemM=std({map:stemT,roughness:.75});
    const stemG=new THREE.CylinderGeometry(.085,.13,1,8,1,true),rollG=new THREE.ConeGeometry(.045,1,6,1,true),bunchG=new THREE.IcosahedronGeometry(1,1),heartG=new THREE.ConeGeometry(.08,.3,8);
    const L={g:[],t:[],d:[],s:[],r:[],b:[],h:[],k:[]};
    function plant(x,z,s){const h=rr(1.9,2.9)*s,sw=s*rr(.85,1.1);L.s.push({m:M4(x,h/2,z,0,rnd()*TAU,0,sw,h,sw)});
      const n=s<.7?4+(rnd()*2|0):7+(rnd()*3|0),a0=rnd()*TAU;
      for(let i=0;i<n;i++){const az=a0+i/n*TAU+rr(-.3,.3),sc=s*rr(.75,1.08),old=i<2&&s>=.7;
        const pitch=old?-rr(.15,.55):rr(.25,.85);(old||rnd()<.55?L.t:L.g).push({m:M4(x,h-.05,z,0,az,pitch,sc,sc,rr(.85,1.1))})}
      if(s>=.7){const nd=1+(rnd()*2|0);for(let i=0;i<nd;i++){const az=rnd()*TAU;L.d.push({m:M4(x+Math.cos(az)*.1*s,h*rr(.78,.92),z-Math.sin(az)*.1*s,0,az,-rr(1.25,1.45),s*rr(.7,.9),s*.8,s*rr(.6,.8))})}}
      L.r.push({m:M4(x,h+.32*s,z,rr(-.12,.12),0,rr(-.12,.12),s,.75*s,s)});
      if(s>.95&&rnd()<.22){const az=rnd()*TAU,ox=Math.cos(az)*.32,oz=-Math.sin(az)*.32;
        L.b.push({m:M4(x+ox,h-.62,z+oz,rr(-.1,.1),rnd()*3,.1,.17,.32,.17)});L.h.push({m:M4(x+ox*1.15,h-1.08,z+oz*1.15,PI,0,0)});
        L.k.push({m:rodM(V(x,h-.1,z),V(x+ox,h-.35,z+oz),.022)})}}
    // leaf reach ~2.35*s horizontally: keep every plant's leaves clear of walls and roofs
    function clump(x,z,s){plant(x,z,s);const k=1+(rnd()*3|0);
      for(let i=0;i<k;i++){const a=rnd()*TAU,d=rr(.45,.85),ss=s*rr(.4,.75),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(clear(px,pz,2.35*ss))plant(px,pz,ss)}clumps.push([x,z])}
    function scatter(n,x0,x1,z0,z1,r){let tries=0,k=0;while(k<n&&tries<n*60){tries++;const x=rr(x0,x1),z=rr(z0,z1),s=rr(.92,1.2);if(!free(x,z,r)||!clear(x,z,2.35*s))continue;obst.push([x,z,r]);clump(x,z,s);k++}}
    // coconut palm spots are reserved first so the bananas keep clear of their trunks
    palmSpots.forEach(([x,z])=>obst.push([x,z,.6]));
    scatter(small?12:26,-50,50,12.6,23,.9);      // across the road, between and behind the existing ones
    scatter(small?5:10,-15.5,-11.2,-27,.5,.9);   // grove west of the white building / house 3
    scatter(small?2:4,-9.3,-4.5,-31.9,-25,.9);   // behind house 3, beside the kedai's back rooms
    scatter(small?2:3,6.9,11.6,-31.9,-27.1,.9);  // behind house 2
    scatter(small?1:3,13.2,16,-6,-.5,.9);        // past house 1 towards the right-hand sawah
    inst(lGeo,mGood,L.g);inst(lGeo,mTorn,L.t);inst(lGeo,mDry,L.d);inst(stemG,stemM,L.s);
    inst(rollG,std({color:'#9cc35a',roughness:.6}),L.r);inst(bunchG,std({color:'#6e8f3a',roughness:.55,flatShading:true}),L.b);inst(heartG,std({color:'#6b2a3a',roughness:.45}),L.h);inst(UC,stemM,L.k);
  });

  /* ================= 5. coconut palms across the road ================= */
  safe('palms',()=>{const mg=Merger();
    const ringT=tex(256,64,(g,w,h)=>{g.fillStyle='#8e8577';g.fillRect(0,0,w,h);speckle(g,w,h,2500,['#6d665b','#aaa294','#5a544b'],.3,2);for(let x=0;x<w;x+=8){g.fillStyle='rgba(50,44,36,'+rr(.35,.6).toFixed(2)+')';g.fillRect(x,0,rr(1.5,3),h)}},[3,1]);
    const trunkM=std({map:ringT,roughness:.9}),crownM=std({color:'#7d8455',roughness:.8});
    function frondTex(dry){return clampT(tex(512,128,(g,w,h)=>{const cy=h/2;g.lineCap='round';const cols=dry?['#8a7444','#a08a55','#76603a']:['#4c7a2a','#5a8a32','#6a983a','#7d9e40'];
      for(let x=26;x<w-6;x+=5.2){const u=x/w;const Lf=h*.47*Math.pow(Math.sin(Math.min(1,u*1.15)*PI*.92),.7)*(u>.9?(1-u)/.1*.7+.3:1);if(rnd()<.06)continue;
        for(const sd of [-1,1]){g.strokeStyle=cols[(rnd()*cols.length)|0];g.lineWidth=rr(2.4,3.6);g.beginPath();g.moveTo(x,cy+sd*2);g.quadraticCurveTo(x+Lf*.25,cy+sd*Lf*.6,x+Lf*.55,cy+sd*Lf*rr(.9,1));g.stroke()}}
      g.strokeStyle=dry?'#9b8650':'#b7aa62';g.lineWidth=5;g.beginPath();g.moveTo(0,cy);g.lineTo(w*.5,cy);g.stroke();g.lineWidth=2.5;g.beginPath();g.moveTo(w*.5,cy);g.lineTo(w-3,cy);g.stroke()}))}
    const fGeo=(()=>{const g=new THREE.PlaneGeometry(1,1,12,2),p=g.attributes.position,Lf=4.5,Wd=1.9;for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)*2;p.setXYZ(i,u*Lf,-.32*u*u*Lf-Math.abs(v)*Wd*.3*Math.min(1,u*4),v*Wd/2)}g.computeVertexNormals();return g})();
    const fM=windify(std({map:frondTex(false),alphaTest:.45,side:THREE.DoubleSide,roughness:.6}),'leaf',.006),fD=std({map:frondTex(true),alphaTest:.45,side:THREE.DoubleSide,roughness:.9});
    const F=[],FD=[],NU=[];
    palmSpots.forEach(([x,z,hgt])=>{const la=rnd()*TAU,lean=rr(.6,2.2),dx=Math.cos(la),dz=Math.sin(la);
      const pts=[];for(let k=0;k<=4;k++){const t=k/4;pts.push(V(x+dx*lean*Math.pow(t,1.6),hgt*t,z+dz*lean*Math.pow(t,1.6)))}
      const cv=new THREE.CatmullRomCurve3(pts),tg=new THREE.TubeGeometry(cv,20,.15,8,false),p=tg.attributes.position,uv=tg.attributes.uv,cp=new THREE.Vector3();
      for(let i=0;i<p.count;i++){const u=uv.getX(i);cv.getPointAt(u,cp);const tp=1.25-.45*u;p.setXYZ(i,cp.x+(p.getX(i)-cp.x)*tp,cp.y+(p.getY(i)-cp.y)*tp,cp.z+(p.getZ(i)-cp.z)*tp)}tg.computeVertexNormals();
      mg.add(tg,trunkM,null);mg.add(new THREE.CylinderGeometry(.19,.32,.5,10),trunkM,M4(x,.22,z));
      const top=cv.getPoint(1);mg.add(new THREE.CylinderGeometry(.13,.16,.55,10),crownM,M4(top.x,top.y-.1,top.z));
      const nf=small?12:16,a0=rnd()*TAU;
      for(let i=0;i<nf;i++){const az=a0+i/nf*TAU*2.618+rr(-.15,.15);const pitch=i<3?rr(.7,1.1):i<11?rr(-.05,.45):rr(-.7,-.3);const sc=rr(.85,1.08)*(i<3?.75:1);F.push({m:M4(top.x,top.y+.15,top.z,rr(-.08,.08),az,pitch,sc,sc,sc)})}
      for(let i=0;i<2;i++)FD.push({m:M4(top.x,top.y-.15,top.z,0,rnd()*TAU,-rr(1.1,1.35),.85,.85,.8)});
      for(let k=0;k<7;k++){const a=k/7*TAU+rr(-.3,.3);NU.push({m:M4(top.x+Math.cos(a)*.24,top.y-.28-rr(0,.18),top.z+Math.sin(a)*.24,0,0,0,1,1.12,1),c:new THREE.Color(rnd()<.7?'#6f7f2e':'#8a6a2c')})}});
    mg.build(true,true);inst(fGeo,fM,F);inst(fGeo,fD,FD);inst(new THREE.SphereGeometry(.12,10,8),std({roughness:.5}),NU);
  });

  /* ================= 6. weeds (one instanced mesh) ================= */
  safe('weeds',()=>{
    const nearPole=(x,z)=>[[-18,5.05],[22,5.05],[-12.5,4.78]].some(([px,pz])=>Math.hypot(x-px,z-pz)<.35);
    for(let i=0;i<(small?260:560);i++){const x=rnd()<.5?rr(-45,-3.7):rr(5.95,45),z=rr(4.55,5.12);if(!nearPole(x,z))addW(x,z,rr(.6,1.25))}
    for(let i=0;i<(small?420:900);i++)addW(rr(-60,60),rr(11.5,12.9)+(rnd()<.3?rr(0,3):0),rr(.7,1.5));
    for(let i=0;i<(small?80:200);i++){const z=rr(-31.5,-7.6);if(Math.abs(z+9.2)<.65||Math.abs(z+18)<.65)continue;addW(rr(5.45,5.8),z,rr(.5,1.1))}
    for(let i=0;i<(small?30:70);i++)addW(rr(6.2,11.8),rr(-12.65,-13.85),rr(.6,1.2));
    for(let i=0;i<(small?30:70);i++)addW(rr(-10.3,-10.0),rr(-12.2,-23.8),rr(.6,1.2));
    for(let i=0;i<(small?20:45);i++)addW(rr(-9.95,-9.65),rr(-1.1,-7.8),rr(.5,1));
    for(let i=0;i<(small?20:45);i++){const x=rr(6.1,11.9);if(Math.abs(x-10.3)<.7)continue;addW(x,rr(-1.42,-1.15),rr(.5,1))}
    for(let i=0;i<(small?100:240);i++){const x=rr(-20,20);if(x>3.3&&x<5.5)continue;addW(x,rr(-32.0,-33.0),rr(.6,1.3))}
    clumps.forEach(([x,z])=>{for(let k=0;k<4;k++){const a=rnd()*TAU,d=rr(.2,.9);addW(x+Math.cos(a)*d,z+Math.sin(a)*d,rr(.8,1.5))}});
    const P=[],Cc=[],N=[];
    for(let b=0;b<4;b++){const a=b/4*TAU+rr(-.4,.4),hg=rr(.22,.42),bw=rr(.012,.02),ln=rr(.15,.45),dx=Math.cos(a),dz=Math.sin(a),px=-dz,pz=dx,ox=rr(-.03,.03),oz=rr(-.03,.03);
      const mx=ox+dx*ln*hg*.35,mz=oz+dz*ln*hg*.35,tx=ox+dx*ln*hg,tz=oz+dz*ln*hg,my=hg*.55,ty=hg*(1-.15*ln);
      const b1=[ox+px*bw,0,oz+pz*bw],b2=[ox-px*bw,0,oz-pz*bw],m1=[mx+px*bw*.7,my,mz+pz*bw*.7],m2=[mx-px*bw*.7,my,mz-pz*bw*.7],t=[tx,ty,tz];
      P.push(...b1,...b2,...m1,...b2,...m2,...m1,...m1,...m2,...t);Cc.push(.35,.35,.35,.35,.35,.35,.7,.7,.7,.35,.35,.35,.7,.7,.7,.7,.7,.7,.7,.7,.7,.7,.7,.7,1,1,1)}
    for(let i=0;i<P.length/3;i++)N.push(0,1,0);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));
    const cols=['#5d7f33','#6f8f3c','#7f9a45','#8d9a4e','#9a9452','#4f6e2c','#b0a466'].map(c=>new THREE.Color(c));
    const list=weedPts.slice(0,small?1100:2200).map(([x,z,s])=>({m:M4(x,0,z,0,rnd()*TAU,0,s,s*rr(.8,1.3),s),c:cols[(rnd()*cols.length)|0].clone().offsetHSL(0,rr(-.05,.05),rr(-.05,.05))}));
    inst(g,windify(std({vertexColors:true,side:THREE.DoubleSide,roughness:.85}),'grass',.09),list,false,true);
  });

  /* ================= 7. sawah: plots, pematang, rice tufts, gubuk ================= */
  safe('sawah',()=>{const mg=Merger();
    const mudT=tex(128,128,(g,w,h)=>{g.fillStyle='#55603a';g.fillRect(0,0,w,h);speckle(g,w,h,3000,['#3f4a2a','#6e7a48','#7f8a6a'],.3,3)},[4,3]);
    const waterM=std({color:'#7c9895',roughness:.05,metalness:0}),mudM=std({map:mudT,roughness:.85}),dykeM=std({map:T.grass,color:'#a7b884',roughness:1});
    const R=[],MAXR=small?2400:6000,rc=[new THREE.Color('#86b843'),new THREE.Color('#5f9636'),new THREE.Color('#9aa246')];
    function plot(x0,x1,zN,zF,stage,rowS,colS){mg.add(new THREE.PlaneGeometry(x1-x0+.3,zN-zF+.3),stage===0?waterM:mudM,M4((x0+x1)/2,stage===0?.006:.005,(zN+zF)/2,-PI/2,0,0));
      for(let z=zF+rowS*.5;z<zN;z+=rowS)for(let x=x0+colS*.5;x<x1;x+=colS){if(R.length>=MAXR)return;const s=stage===0?rr(.42,.58):stage===1?rr(.85,1.1):rr(.95,1.2);
        R.push({m:M4(x+rr(-.04,.04),0,z+rr(-.03,.03),0,rnd()*TAU,0,s,s*rr(.9,1.1),s),c:rc[stage].clone().offsetHSL(rr(-.015,.015),rr(-.05,.05),rr(-.05,.04))})}}
    const k=small?1.6:1,stage=()=>{const r=rnd();return r<.35?0:r<.8?1:2};
    const XS=[-24,-16,-8,0,8,16,24],ZS=[-33.3,-39.15,-45];
    for(let j=0;j<2;j++)for(let i=0;i<6;i++)plot(XS[i]+.25,XS[i+1]-.25,ZS[j]-.25,ZS[j+1]+.25,stage(),.36*k,.3*k);
    plot(12.85,20.55,-10.05,-19.75,1,.5*k,.42*k);plot(12.85,20.55,-20.25,-29.95,stage(),.5*k,.42*k);
    for(const z of ZS)mg.box(dykeM,new THREE.Matrix4(),48.4,.2,.4,0,.07,z);
    for(const x of XS)mg.box(dykeM,new THREE.Matrix4(),.4,.2,11.7,x,.07,(ZS[0]+ZS[2])/2);
    for(const z of [-9.8,-20,-30.2])mg.box(dykeM,new THREE.Matrix4(),8.6,.2,.4,16.7,.07,z);
    for(const x of [12.6,20.8])mg.box(dykeM,new THREE.Matrix4(),.4,.2,20.4,x,.07,-20);
    // rice tuft: 6 thin single-triangle blades, darker at the base
    const P=[],Cc=[],N=[];
    for(let b=0;b<6;b++){const a=b/6*TAU+rr(-.3,.3),hg=rr(.45,.75),bw=.013,ln=rr(.2,.45),dx=Math.cos(a),dz=Math.sin(a);
      P.push(-dz*bw,0,dx*bw,dz*bw,0,-dx*bw,dx*ln*hg,hg,dz*ln*hg);Cc.push(.4,.4,.4,.4,.4,.4,1,1,1);N.push(0,1,0,0,1,0,0,1,0)}
    const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));rg.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));rg.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));
    inst(rg,windify(std({vertexColors:true,side:THREE.DoubleSide,roughness:.8}),'grass',.05),R,false,true);
    // gubuk: bamboo hut on stilts far out in the field, placed clear of the existing trees
    const cand=[[-15,-53],[13,-55],[-22,-49.5],[5,-60],[-6,-57],[24,-52]];let spot=cand[0];
    for(const c of cand){if(exT.every(([tx,tz])=>Math.hypot(tx-c[0],tz-c[1])>4.5)){spot=c;break}}
    const thatchT=tex(256,256,(g,w,h)=>{g.fillStyle='#8a7550';g.fillRect(0,0,w,h);for(let i=0;i<1400;i++){const x=rnd()*w,y=rnd()*h;g.strokeStyle='rgba('+(rr(120,200)|0)+','+(rr(100,170)|0)+','+(rr(60,110)|0)+','+rr(.3,.7).toFixed(2)+')';g.lineWidth=rr(.6,1.6);g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(-3,3),y+rr(10,26));g.stroke()}for(let y=0;y<h;y+=32){g.fillStyle='rgba(40,30,15,.35)';g.fillRect(0,y,w,3)}},[3,2]);
    const slatT=tex(128,128,(g,w,h)=>{for(let x=0;x<w;x+=8){const v=rr(-15,15);g.fillStyle='rgb('+(190+v|0)+','+(165+v|0)+','+(110+v|0)+')';g.fillRect(x,0,7,h);g.fillStyle='rgba(60,40,20,.5)';g.fillRect(x+7,0,1,h)}speckle(g,w,h,600,['#6b5532','#e0c890'],.15,2)},[2,2]);
    const bambooM=std({color:'#b49a62',roughness:.7}),slatM=std({map:slatT,roughness:.8}),thatchM=std({map:thatchT,roughness:1,side:THREE.DoubleSide});
    const G=M4(spot[0],0,spot[1],0,rr(0,TAU),0);
    for(const [a,b] of [[-1,-.8],[1,-.8],[-1,.8],[1,.8]])mg.add(new THREE.CylinderGeometry(.05,.055,2.35,8),bambooM,mul(G,M4(a,1.17,b)));
    mg.add(UB,slatM,mul(G,M4(0,.66,0,0,0,0,2.2,.06,1.8)));for(const b of [-.8,.8])mg.add(UB,bambooM,mul(G,M4(0,.6,b,0,0,0,2.3,.08,.08)));
    mg.add(UB,bambooM,mul(G,M4(0,1.0,-.8,0,0,0,2.1,.05,.05)));
    mg.add(new THREE.ConeGeometry(1.9,1.15,4,1,true),thatchM,mul(G,M4(0,2.88,0,0,PI/4,0)));
    mg.add(UB,bambooM,mul(G,M4(1.25,.33,.0,0,0,.35,.05,.75,.05)));
    mg.build(true,true);
  });

  /* ================= 8. layered hills with haze (fog does the aerial perspective) ================= */
  safe('hills',()=>{
    function ring(o){const {r0,depth,amp,base,arcs,c1,c2,seg,peaks=[]}=o,rows=6,cx=0,cz=-20;const P=[],Cc=[],I=[];let vo=0;
      const ph=[0,1,2,3].map(()=>rr(0,TAU)),fr=[2+(rnd()*2|0),5+(rnd()*3|0),11+(rnd()*5|0),23+(rnd()*7|0)],am=[.45,.3,.17,.08];
      const H=(a)=>{let n=0;for(let k=0;k<4;k++)n+=am[k]*(.5+.5*Math.sin(a*fr[k]+ph[k]));let h=base+amp*Math.pow(n,1.4);for(const [pa,pw,pk] of peaks){const d=Math.atan2(Math.sin(a-pa),Math.cos(a-pa));h+=pk*Math.exp(-(d*d)/(pw*pw))}return h};
      const ca=new THREE.Color(c1),cb=new THREE.Color(c2),cc=new THREE.Color();
      for(const [a0,a1,tap] of arcs){const n=Math.max(8,Math.round(seg*(a1-a0)/TAU));
        for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;let tp=1;if(tap){let e=Math.min(i,n-i)/n/.12;e=Math.min(1,e);tp=e*e*(3-2*e)}const hh=H(a)*tp;
          for(let k=0;k<=rows;k++){const t=k/rows,r=r0+t*depth,prof=t<.8?Math.pow(Math.sin(t/.8*PI/2),1.25):1-(t-.8)/.2*.18;
            P.push(cx+Math.cos(a)*r,-3+(hh+3)*prof*(1+.06*Math.sin(a*41+t*7)),cz+Math.sin(a)*r);
            const nz=.5+.5*Math.sin(a*29+k*1.7)*Math.sin(a*13.3-k);cc.copy(ca).lerp(cb,Math.min(1,nz*.8+t*.2));Cc.push(cc.r,cc.g,cc.b)}}
        for(let i=0;i<n;i++)for(let k=0;k<rows;k++){const a=vo+i*(rows+1)+k,b=a+rows+1;I.push(a,b,a+1,b,b+1,a+1)}
        vo+=(n+1)*(rows+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setIndex(I);g.computeVertexNormals();
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:THREE.DoubleSide}));world.add(m);return m}
    const sg=small?150:260;
    ring({r0:105,depth:35,base:3,amp:17,seg:sg,arcs:[[PI+.32,TAU-.32,true]],c1:'#2f4a2a',c2:'#5d7a43'});
    ring({r0:112,depth:30,base:2,amp:12,seg:sg,arcs:[[.4,PI-.4,true]],c1:'#34502e',c2:'#617d47'});
    ring({r0:155,depth:45,base:6,amp:28,seg:sg,arcs:[[PI+.18,TAU-.18,true],[.22,PI-.22,true]],c1:'#3e5844',c2:'#6a8064'});
    ring({r0:215,depth:60,base:10,amp:40,seg:sg,arcs:[[0,TAU,false]],c1:'#56706e',c2:'#7d908c'});
    ring({r0:300,depth:90,base:18,amp:48,seg:sg,arcs:[[0,TAU,false]],c1:'#6c8290',c2:'#8ea0aa',peaks:[[PI*1.5,.2,38],[PI*1.22,.14,22]]});
  });

  /* ================= 9. soft clouds ================= */
  safe('clouds',()=>{
    const cloudTex=()=>clampT(tex(256,128,(g,w,h)=>{for(let i=0;i<38;i++){const u=rr(.15,.85),x=u*w,y=rr(.42,.68)*h,r=rr(14,40)*(1-Math.abs(u-.5)*.9);const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.6,'rgba(250,250,252,.25)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
      g.globalCompositeOperation='source-atop';const sh=g.createLinearGradient(0,h*.35,0,h*.85);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(1,'rgba(150,160,175,.55)');g.fillStyle=sh;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over'}));
    const texs=[cloudTex(),cloudTex(),cloudTex()],mats=[],cg=new THREE.Group();scene.add(cg);
    const n=small?7:12;
    for(let i=0;i<n;i++){const m=new THREE.SpriteMaterial({map:texs[i%3],transparent:true,opacity:.85,depthWrite:false,fog:false,side:THREE.DoubleSide});m.userData.base=rr(.7,.95);mats.push(m);
      const s=new THREE.Sprite(m);const a=rnd()<.7?rr(PI*.15,PI*.85):rr(PI*1.15,PI*1.85),r=rr(600,1100),wd=rr(250,480);s.position.set(Math.cos(a)*r,rr(150,330),-Math.sin(a)*r-20);s.scale.set(wd,wd*rr(.36,.5),1);cg.add(s)}
    const peach=new THREE.Color('#ffc7a0'),navy=new THREE.Color('#2b3148'),tc=new THREE.Color();
    timeFns.push((hr,nt)=>{const sunset=Math.max(0,1-Math.abs(hr-17.9)/1.3)*.85+Math.max(0,1-Math.abs(hr-7.6)/1.0)*.5;tc.setRGB(1,1,1).lerp(peach,Math.min(1,sunset)).lerp(navy,nt*.85);
      for(const m of mats){m.color.copy(tc);m.opacity=m.userData.base*(1-nt*.6)}});
    frameFns.push((dt)=>{cg.rotation.y+=dt*.0025});
  });

  /* ---------- hooks ---------- */
  onTime((h,n)=>{for(let i=0;i<timeFns.length;i++){try{timeFns[i](h,n)}catch(e){}}});
  onFrame((dt,t)=>{uTime.value=t||0;try{for(let i=0;i<frameFns.length;i++)frameFns[i](dt,t)}catch(e){}});
  }catch(e){console.warn('[env] module failed',e)}
}

function mod_yard(ctx){
  /* Fine detail for parking strip, yard and teras (z +5.3 .. -10.8): kerbs, selokan with grating,
     helmets on mirrors, instanced gravel, succulents/cacti in the shelf pots, soil + dry leaves in the
     sansevieria beds, driftwood planter, ashtrays, glass jar, cable runs, wall socket, krei texture. */
  if(!ctx||!ctx.THREE||!ctx.world)return;
  const {THREE,world,std,tex,speckle,put,box,cyl,group,V}=ctx;
  const small=!!ctx.small;
  let sd=424243;const R=()=>(sd=sd*16807%2147483647)/2147483647;const RR=(a,b)=>a+R()*(b-a);
  const safe=(n,f)=>{try{f()}catch(e){try{console.warn('mod_yard/'+n,e)}catch(_){}}};
  const D=new THREE.Object3D();const col=new THREE.Color();
  const SRGB=THREE.SRGBColorSpace;
  const IM=(geo,mat,n,cast)=>{const m=new THREE.InstancedMesh(geo,mat,n);m.castShadow=!!cast;m.receiveShadow=true;return m};
  const fin=(m)=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.computeBoundingSphere)m.computeBoundingSphere();world.add(m);return m};
  const noCast=(m)=>{if(m)m.castShadow=false;return m};
  const spk=(g,w,h,n,cols,a,s)=>{try{speckle(g,w,h,n,cols,a,s)}catch(e){}};
  const frameFns=[];
  // shared collections, turned into InstancedMeshes at the end
  const rosettes=[],cacti=[],soils=[];

  /* ---------- shared concrete ---------- */
  let conM=null,conDarkM=null;
  safe('concrete',()=>{
    const cT=tex(256,256,(g,w,h)=>{g.fillStyle='#b4b0a6';g.fillRect(0,0,w,h);spk(g,w,h,7000,['#8e8a80','#d3cfc6','#77736a'],.28,2.4);
      for(let i=0;i<16;i++){g.globalAlpha=.07;g.fillStyle='#4a4536';g.beginPath();g.ellipse(R()*w,R()*h,RR(10,50),RR(4,18),R()*3,0,7);g.fill()}g.globalAlpha=1;
      const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(40,36,25,0)');gr.addColorStop(.75,'rgba(40,36,25,.04)');gr.addColorStop(1,'rgba(40,36,25,.3)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
    const cB=tex(256,256,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);spk(g,w,h,9000,['#000','#fff','#555'],.4,2)},null,false);
    conM=std({map:cT,bumpMap:cB,bumpScale:.8,roughness:.94});
    conDarkM=std({map:cT,bumpMap:cB,bumpScale:.8,color:'#9c978c',roughness:.95});
  });
  if(!conM)conM=std({color:'#b4b0a6',roughness:.94});
  if(!conDarkM)conDarkM=conM;

  /* ---------- 1. kerbs: side kerbs (12 cm) along both lot edges, flush strip at the street edge ---------- */
  safe('kerbs',()=>{
    const proto=box(.49,.12,.12,conM,0,-30,0,null,.014);const kg=proto.geometry;if(proto.parent)proto.parent.remove(proto);
    const segs=[];
    const run=(ax,az,bx,bz,h,wd)=>{const L=Math.hypot(bx-ax,bz-az);const n=Math.max(1,Math.round(L/.5)),sl=L/n;const ry=Math.abs(bx-ax)>Math.abs(bz-az)?0:Math.PI/2;
      for(let k=0;k<n;k++){const t=(k+.5)/n;segs.push([ax+(bx-ax)*t,h,az+(bz-az)*t,ry,(sl-.012)/.49,h/.12,wd/.12])}};
    // side kerbs sit at x=+-3.30 (inner face 3.25) so the scooters' rear wheels (reach ~3.23 at kerb height) clear them
    run(3.30,4.56,3.30,-0.1,.10,.10);            // lot edge at +x, ends at the terracotta wall
    run(-3.30,4.56,-3.30,4.24,.10,.10);          // lot edge at -x, gap for the sail post at z 4.1
    run(-3.30,3.96,-3.30,-1.95,.10,.10);         // ... ends at the grey-blue wall
    run(-3.25,4.5,3.25,4.5,.045,.12);            // mountable flush strip where bikes enter
    const m=IM(kg,conM,segs.length,true);
    segs.forEach(([x,h,z,ry,sx,sy,sz],i)=>{D.position.set(x,h/2+.002,z);D.rotation.set(0,ry+RR(-.004,.004),0);D.scale.set(sx,sy,sz);D.updateMatrix();m.setMatrixAt(i,D.matrix);
      col.setRGB(RR(.9,1.04),RR(.9,1.03),RR(.88,1),SRGB);m.setColorAt(i,col)});
    fin(m);
    box(.18,.09,.18,conM,-3.3,.045,4.1,null,.01);   // concrete footing around the shade-sail post
  });

  /* ---------- 2. selokan: raised concrete U-channel with water, grating over the bike entrance ---------- */
  safe('drain',()=>{
    const top=.11,L=6.5,zc=5.13;
    box(L,top,.05,conM,0,top/2,5.005);box(L,top,.05,conM,0,top/2,5.255);
    for(const sx of [-1,1])box(.05,top,.2,conM,sx*3.225,top/2,zc);
    const mudT=tex(256,64,(g,w,h)=>{g.fillStyle='#3d3528';g.fillRect(0,0,w,h);spk(g,w,h,2500,['#211c14','#5d5240','#4a4a30'],.5,2.5)},[10,1]);
    const fl=put(new THREE.PlaneGeometry(L-.1,.2),std({map:mudT,roughness:1}),0,.012,zc);fl.rotation.x=-Math.PI/2;noCast(fl);
    const stT=tex(64,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#a29d92');gr.addColorStop(.45,'#77735f');gr.addColorStop(.72,'#4d5a3a');gr.addColorStop(.85,'#3a4a2e');gr.addColorStop(1,'#2a2a20');g.fillStyle=gr;g.fillRect(0,0,w,h);spk(g,w,h,900,['#000','#c9c4b8'],.25,2)},[14,1]);
    const stM=std({map:stT,roughness:.95});
    const wa=put(new THREE.PlaneGeometry(L-.1,top-.014),stM,0,(top+.012)/2,5.0325);noCast(wa);
    const wb=put(new THREE.PlaneGeometry(L-.1,top-.014),stM,0,(top+.012)/2,5.2275);wb.rotation.y=Math.PI;noCast(wb);
    const rip=tex(128,64,(g,w,h)=>{g.fillStyle='#46523f';g.fillRect(0,0,w,h);for(let i=0;i<40;i++){g.strokeStyle=`rgba(${R()<.5?150:20},${R()<.5?160:30},${R()<.5?140:25},${RR(.08,.22)})`;g.lineWidth=RR(.6,1.6);g.beginPath();const y=R()*h;g.moveTo(0,y);for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x*.09+i)*2);g.stroke()}},[12,1]);
    const waterM=std({map:rip,color:'#8e9a86',roughness:.07,metalness:.15,transparent:true,opacity:.86});
    const w=put(new THREE.PlaneGeometry(L-.1,.17),waterM,0,.03,zc);w.rotation.x=-Math.PI/2;noCast(w);
    frameFns.push((dt)=>{rip.offset.x=(rip.offset.x+dt*.025)%1});
    // galvanised bar grating (alpha-tested so it casts a slotted shadow)
    const gL=3.5,gw=.24;
    const gT=tex(256,64,(g,W2,H2)=>{g.fillStyle='#8c9196';g.fillRect(0,0,W2,H2);spk(g,W2,H2,1400,['#6c5236','#a7acb0','#5d6166'],.35,2.5)},[7,1]);
    const gA=tex(256,64,(g,W2,H2)=>{g.fillStyle='#000';g.fillRect(0,0,W2,H2);g.fillStyle='#fff';for(let x=3;x<W2;x+=18)g.fillRect(x,0,6,H2);g.fillRect(0,0,W2,5);g.fillRect(0,H2-5,W2,5);g.fillRect(0,H2/2-2,W2,4)},[7,1],false);
    const gM=std({map:gT,alphaMap:gA,alphaTest:.5,metalness:.55,roughness:.5,side:THREE.DoubleSide});
    const gp=put(new THREE.PlaneGeometry(gL,gw),gM,0,top+.007,zc);gp.rotation.x=-Math.PI/2;
    const angM=std({color:'#6f7378',roughness:.5,metalness:.6});
    box(gL,.012,.02,angM,0,top+.006,5.02);box(gL,.012,.02,angM,0,top+.006,5.24);
    for(let k=0;k<=7;k++)noCast(box(.022,.013,gw,angM,-gL/2+k*.5,top+.0065,zc));
  });

  /* ---------- 3. helmets hanging from the mirrors of the end scooters ---------- */
  safe('helmets',()=>{
    const find=(x,z)=>world.children.find(c=>c&&c.isGroup&&Math.abs(c.position.x-x)<.02&&Math.abs(c.position.z-z)<.02&&Math.abs(c.position.y)<.001);
    const shellG=new THREE.SphereGeometry(.122,22,14,0,Math.PI*2,0,Math.PI*.6);
    const linerG=new THREE.SphereGeometry(.113,16,10,0,Math.PI*2,0,Math.PI*.6);
    const rimR=.122*Math.sin(Math.PI*.6),rimY=.122*Math.cos(Math.PI*.6);
    const rimG=new THREE.TorusGeometry(rimR,.0065,6,32);rimG.rotateX(Math.PI/2);rimG.translate(0,rimY,0);
    const visG=new THREE.SphereGeometry(.13,16,6,Math.PI/2-.95,1.9,Math.PI*.3,Math.PI*.33);
    const linerM=std({color:'#2a2a2c',roughness:.95,side:THREE.BackSide});
    const rimM=std({color:'#1a1a1a',roughness:.7});
    const visM=std({color:'#3a3f44',roughness:.05,metalness:.1,transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false});
    const strapM=std({color:'#202022',roughness:.85});
    const shellMat=(c,rough)=>{try{return new THREE.MeshPhysicalMaterial({color:c,roughness:rough,clearcoat:1,clearcoatRoughness:.08})}catch(e){return std({color:c,roughness:rough})}};
    const list=[[-2.45,.7,1,'#18191c',.35],[-2.45,3.25,-1,'#ecebe6',.3],[2.45,.9,-1,'#5b2328',.32],[2.45,2.6,1,'#3d4045',.55]];
    for(const [x,z,side,c,rough] of list){
      const sc=find(x,z);if(!sc)continue;
      const H=new THREE.Group();H.position.set(side*.38,.9,.44);H.rotation.set(RR(.15,.35),RR(-.3,.3),Math.PI-side*.38);sc.add(H);
      const sh=new THREE.Mesh(shellG,shellMat(c,rough));sh.castShadow=sh.receiveShadow=true;H.add(sh);
      const ln=new THREE.Mesh(linerG,linerM);ln.receiveShadow=true;H.add(ln);
      const rm=new THREE.Mesh(rimG,rimM);rm.castShadow=true;H.add(rm);
      const vs=new THREE.Mesh(visG,visM);H.add(vs);
      H.updateMatrix();
      const M=new THREE.Vector3(side*.31,1.1,.45);
      for(const s of [-1,1]){const A=new THREE.Vector3(s*rimR,rimY,0).applyMatrix4(H.matrix);const mid=A.clone().lerp(M,.5);mid.y-=.02;
        const t=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A,mid,M]),12,.0045,4,false),strapM);t.castShadow=true;sc.add(t)}
    }
  });

  /* ---------- 4. gravel stones on the existing path + the small gravel patch (instanced) ---------- */
  safe('gravel',()=>{
    const pc=new THREE.CatmullRomCurve3([V(0.44,0,-7.18),V(0.24,0,-6.29),V(0.41,0,-5.41),V(0.58,0,-4.52),V(0.49,0,-3.63),V(0.22,0,-2.74),V(-0.10,0,-2.01)]);
    const pts=pc.getPoints(60);
    const inBed=(x,z)=>(x>.45&&x<3.2&&z>-1.6&&z<-0.62)||(x>-3.2&&x<-0.37&&z>-2.37&&z<-1.48);
    const P=[];const N=small?1100:2400,NP=small?160:360;
    let guard=0;
    while(P.length<N&&guard++<N*3){const c=pts[Math.floor(R()*pts.length)%pts.length],a=R()*Math.PI*2,r=R()<.06?RR(.4,.47):.4*Math.sqrt(R());const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(inBed(x,z))continue;P.push([x,z,.016])}
    for(let i=0;i<NP;i++){const x=RR(-2.41,-1.15),z=RR(-2.92,-2.42);P.push([x,z,.019])}
    const mk=()=>{const g=new THREE.IcosahedronGeometry(1,0);const p=g.attributes.position,key={};for(let i=0;i<p.count;i++){const k=p.getX(i).toFixed(3)+','+p.getY(i).toFixed(3)+','+p.getZ(i).toFixed(3);if(!(k in key))key[k]=RR(.78,1.2);const f=key[k];p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f)}g.computeVertexNormals();return g};
    const geos=[mk(),mk()];const mat=std({roughness:.82});
    const half=Math.ceil(P.length/2);
    geos.forEach((g,gi)=>{const sub=P.slice(gi*half,(gi+1)*half);if(!sub.length)return;const m=IM(g,mat,sub.length,false);
      sub.forEach(([x,z,y0],i)=>{const s=R()<.1?RR(.024,.032):RR(.009,.022);D.position.set(x,y0+s*.28,z);D.rotation.set(RR(-.25,.25),R()*6.3,RR(-.25,.25));D.scale.set(s*RR(1,1.45),s*RR(.5,.75),s*RR(.8,1.2));D.updateMatrix();m.setMatrixAt(i,D.matrix);
        const v=R()<.14?RR(.36,.5):RR(.62,.93);const warm=RR(.9,1);col.setRGB(v,v*(.95+.04*warm),v*(.86+.08*warm),SRGB);m.setColorAt(i,col)});
      fin(m)});
  });

  /* ---------- 5. succulents + cacti in the white pots of the plant shelf ---------- */
  safe('potscan',()=>{
    const planter=world.children.find(c=>c&&c.isGroup&&Math.abs(c.position.x-1.80)<.02&&Math.abs(c.position.z+1.87)<.02);
    if(!planter)return;
    const pots=[];
    planter.children.forEach(pg=>{if(!pg||!pg.isGroup)return;const pm=pg.children.find(m=>m.isMesh&&m.geometry&&m.geometry.type==='CylinderGeometry');if(!pm||!pm.geometry.parameters)return;
      const s=(pm.geometry.parameters.radiusTop||.075)/.075;pots.push({g:pg,x:planter.position.x+pg.position.x,y:planter.position.y+pg.position.y,z:planter.position.z+pg.position.z,s})});
    pots.forEach((p,k)=>{const t=k%5;if(t===2)return;  // every fifth pot keeps its green leafy plant
      p.g.children.forEach(m=>{if(m&&m.isMesh&&(m.geometry===ctx.gSmall||(m.geometry&&m.geometry.type==='ShapeGeometry')))m.visible=false});
      soils.push([p.x,p.y+.1215*p.s,p.z,.07*p.s]);
      if(t===4){const n=1+Math.floor(R()*3);for(let i=0;i<n;i++){const a=R()*6.3,r=i?RR(.025,.04)*p.s:RR(0,.012)*p.s;cacti.push([p.x+Math.cos(a)*r,p.y+.118*p.s,p.z+Math.sin(a)*r,(i?RR(.016,.02):RR(.024,.03))*p.s,(i?RR(.05,.075):RR(.085,.13))*p.s,RR(-.12,.12)])}}
      else rosettes.push([p.x,p.y+.1225*p.s,p.z,p.s*RR(.9,1.08),k%3])});
  });

  /* ---------- 6. driftwood log with a coir cushion on the oak table ---------- */
  safe('driftwood',()=>{
    const gx=2.18,gy=.76,gz=-5.0,ry=.12;const g=group(gx,gy,gz,ry);
    const crv=new THREE.CatmullRomCurve3([V(.004,.03,-.17),V(-.01,.04,-.09),V(.006,.045,0),V(-.006,.04,.09),V(.008,.03,.17)]);
    const seg=48,rad=8;const tg=new THREE.TubeGeometry(crv,seg,.036,rad,false);const p=tg.attributes.position;const c=new THREE.Vector3();
    for(let i=0;i<=seg;i++){const t=i/seg;crv.getPointAt(t,c);const f=Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,t*1.04-.02)))),.45)*(1+.16*Math.sin(t*23)+.07*Math.sin(t*61));
      for(let j=0;j<=rad;j++){const k=i*(rad+1)+j;if(k>=p.count)continue;let x=c.x+(p.getX(k)-c.x)*f,y=c.y+(p.getY(k)-c.y)*f*.9,z=c.z+(p.getZ(k)-c.z)*f;if(y<.002)y=.002;p.setXYZ(k,x,y,z)}}
    tg.computeVertexNormals();
    const dwT=tex(256,64,(G,w,h)=>{G.fillStyle='#a69d8f';G.fillRect(0,0,w,h);for(let i=0;i<70;i++){G.strokeStyle=`rgba(${R()<.5?70:225},${R()<.5?62:215},${R()<.5?52:200},${RR(.08,.3)})`;G.lineWidth=RR(.5,2);G.beginPath();const y=R()*h;G.moveTo(0,y);for(let x=0;x<=w;x+=16)G.lineTo(x,y+Math.sin(x*.05+i)*RR(.5,2.5));G.stroke()}
      for(let i=0;i<4;i++){G.fillStyle='rgba(60,50,40,.55)';G.beginPath();G.ellipse(R()*w,R()*h,RR(4,9),RR(2,4),0,0,7);G.fill()}},[2,1]);
    const dwB=tex(256,64,(G,w,h)=>{G.fillStyle='#808080';G.fillRect(0,0,w,h);for(let i=0;i<60;i++){G.fillStyle=R()<.5?'#5a5a5a':'#a8a8a8';G.fillRect(0,R()*h,w,RR(1,3))}},[2,1],false);
    put(tg,std({map:dwT,bumpMap:dwB,bumpScale:2,roughness:.9}),0,0,0,g);
    const coT=tex(128,128,(G,w,h)=>{G.fillStyle='#6e4a2a';G.fillRect(0,0,w,h);for(let i=0;i<700;i++){G.strokeStyle=['#8f6237','#a7773f','#4f331c','#b58a52'][i%4];G.globalAlpha=RR(.4,.9);G.lineWidth=RR(.5,1.3);const x=R()*w,y=R()*h,a=R()*6.3,l=RR(4,14);G.beginPath();G.moveTo(x,y);G.quadraticCurveTo(x+Math.cos(a+1)*l*.5,y+Math.sin(a+1)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l);G.stroke()}G.globalAlpha=1});
    const coir=put(new THREE.SphereGeometry(.055,16,10),std({map:coT,bumpMap:coT,bumpScale:1.5,roughness:1}),0,.086,0,g);coir.scale.set(1,.42,1.25);
    const mossM=std({color:'#5d7a32',roughness:1});
    for(let i=0;i<6;i++){const a=i/6*6.3+RR(-.3,.3);const ms=put(new THREE.IcosahedronGeometry(RR(.009,.014),0),mossM,Math.cos(a)*.05,.074,Math.sin(a)*.065,g);ms.scale.y=.6;ms.castShadow=false}
    // rosettes in world-model coordinates (group has only a y rotation)
    const toW=(lx,ly,lz)=>[gx+lx*Math.cos(ry)+lz*Math.sin(ry),gy+ly,gz-lx*Math.sin(ry)+lz*Math.cos(ry)];
    const a=toW(0,.104,0),b=toW(.03,.1,.055);rosettes.push([a[0],a[1],a[2],.95,0]);rosettes.push([b[0],b[1],b[2],.55,1]);
  });

  /* ---------- build the succulent, cactus and pot-soil instances ---------- */
  safe('succulentInst',()=>{
    if(!rosettes.length)return;
    const sg=new THREE.SphereGeometry(.5,6,5);sg.translate(0,0,.5);const p=sg.attributes.position,cols=[];const cb=new THREE.Color(),ct=new THREE.Color();cb.setRGB(.88,.93,.86,SRGB);ct.setRGB(.93,.52,.64,SRGB);
    for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const t=Math.min(1,Math.max(0,z));x*=.8*(1-.55*t);y*=.34*(1-.3*t);y+=.1*t*t;p.setXYZ(i,x,y,z);const k=Math.pow(t,2.2);cols.push(cb.r+(ct.r-cb.r)*k,cb.g+(ct.g-cb.g)*k,cb.b+(ct.b-cb.b)*k)}
    sg.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));sg.computeVertexNormals();
    const rings=[[7,.058,.22],[6,.047,.55],[4,.034,.95],[3,.022,1.3]];const per=rings.reduce((s,r)=>s+r[0],0);
    const m=IM(sg,std({vertexColors:true,roughness:.5}),rosettes.length*per,true);let n=0;
    const tints=[[1,1,1],[.84,.97,.88],[1,.9,.95]];
    rosettes.forEach(([x,y,z,s,v])=>{const a0=R()*6.3;const tn=tints[v%3];rings.forEach(([cnt,len,el],ri)=>{for(let i=0;i<cnt;i++){const a=a0+i/cnt*Math.PI*2+ri*.45;const r0=.004*(3-ri)*s;
      D.position.set(x+Math.cos(a)*r0,y+ri*.004*s,z-Math.sin(a)*r0);D.rotation.set(-el+RR(-.08,.08),a+Math.PI/2,0,'YXZ');D.scale.setScalar(len*s*RR(.9,1.1));D.updateMatrix();m.setMatrixAt(n,D.matrix);
      col.setRGB(tn[0]*RR(.95,1),tn[1]*RR(.95,1),tn[2]*RR(.95,1));m.setColorAt(n,col);n++}})});
    m.count=n;fin(m);
  });
  safe('cactusInst',()=>{
    if(!cacti.length)return;
    const cg=new THREE.CylinderGeometry(1,1,1,16,6);cg.translate(0,.5,0);const p=cg.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const a=Math.atan2(z,x);const rf=1-.15*Math.abs(Math.sin(a*4));const dm=y>.72?Math.sqrt(Math.max(0,1-((y-.72)/.28)**2)):1;p.setXYZ(i,x*rf*dm,y,z*rf*dm)}
    cg.computeVertexNormals();
    const cT=tex(128,128,(g,w,h)=>{g.fillStyle='#4d7a3c';g.fillRect(0,0,w,h);for(let k=0;k<8;k++){const x=k*16;g.fillStyle='rgba(30,60,25,.35)';g.fillRect(x+7,0,3,h);for(let y=4;y<h;y+=10){g.fillStyle='#f1efe4';g.beginPath();g.arc(x+1,y,1.6,0,7);g.fill();g.fillRect(x-3,y-.4,8,.8)}}});
    const m=IM(cg,std({map:cT,roughness:.6}),cacti.length,true);
    cacti.forEach(([x,y,z,r,h,t],i)=>{D.position.set(x,y,z);D.rotation.set(t,R()*6.3,t*.6);D.scale.set(r,h,r);D.updateMatrix();m.setMatrixAt(i,D.matrix)});fin(m);
  });
  safe('soilInst',()=>{
    if(!soils.length)return;
    const g=new THREE.CircleGeometry(1,14);g.rotateX(-Math.PI/2);
    const sT=tex(64,64,(G,w,h)=>{G.fillStyle='#3e3024';G.fillRect(0,0,w,h);spk(G,w,h,700,['#1f1811','#6b5844','#d8d2c4'],.5,2)});
    const m=IM(g,std({map:sT,roughness:1}),soils.length,false);
    soils.forEach(([x,y,z,r],i)=>{D.position.set(x,y,z);D.rotation.set(0,R()*6.3,0);D.scale.set(r,1,r);D.updateMatrix();m.setMatrixAt(i,D.matrix)});fin(m);
  });

  /* ---------- 7. sansevieria beds: concrete edging, mounded soil, dry leaves ---------- */
  const beds=[[.53,3.17,-1.53,-0.69],[-3.18,-0.43,-2.31,-1.55]]; // soil rectangles inside the edging
  const soilH=(b,x,z)=>{const [x0,x1,z0,z1]=b;const e=Math.max(0,Math.min(1,(x-x0)/.08,(x1-x)/.08,(z-z0)/.08,(z1-z)/.08));return .012+e*(.02+.008*Math.sin(x*7.1+z*3.3)+.006*Math.sin(x*2.3-z*9.7))};
  safe('beds',()=>{
    const sT=tex(256,256,(g,w,h)=>{g.fillStyle='#4a3a2b';g.fillRect(0,0,w,h);spk(g,w,h,9000,['#2e241a','#6b5844','#5a4a3a','#7d6a52'],.45,2.6);for(let i=0;i<180;i++){const v=Math.floor(RR(95,155));g.fillStyle=`rgba(${v},${v-8},${v-22},.55)`;g.beginPath();g.arc(R()*w,R()*h,RR(.8,2.4),0,7);g.fill()}});
    const sB=tex(256,256,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);spk(g,w,h,8000,['#000','#fff'],.5,3)},null,false);
    const soilM=std({map:sT,bumpMap:sB,bumpScale:1.6,roughness:1});
    beds.forEach(b=>{const [x0,x1,z0,z1]=b,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
      const g=new THREE.PlaneGeometry(w,d,Math.ceil(w*10),Math.ceil(d*10));g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){const x=p.getX(i)+cx,z=p.getZ(i)+cz;p.setY(i,soilH(b,x,z));uv.setXY(i,x/.9,z/.9)}
      g.computeVertexNormals();noCast(put(g,soilM,cx,0,cz))});
    const eh=.075,et=.05;
    // bed A (+x side, ends at the terracotta wall)
    box(3.17-.48,eh,et,conDarkM,(.48+3.17)/2,eh/2,-0.665,null,.008);
    box(3.17-.48,eh,et,conDarkM,(.48+3.17)/2,eh/2,-1.555,null,.008);
    box(et,eh,.84,conDarkM,.505,eh/2,-1.11,null,.008);
    // bed B (-x side, next to the gravel path)
    box(2.75,eh,et,conDarkM,(-3.18-0.43)/2+.0,eh/2,-1.525,null,.008);
    box(2.75,eh,et,conDarkM,(-3.18-0.43)/2+.0,eh/2,-2.335,null,.008);
    box(et,eh,.76,conDarkM,-0.405,eh/2,-1.93,null,.008);
  });

  safe('leaves',()=>{
    let lg=null;try{lg=ctx.leafGeo(.065,.024,-.35,4)}catch(e){lg=null}
    if(!lg){lg=new THREE.PlaneGeometry(.065,.03);lg.rotateX(-Math.PI/2)}
    const L=[];
    const add=(n,fx,fz,fy)=>{for(let i=0;i<n;i++){const x=fx(),z=fz();L.push([x,fy(x,z),z])}};
    add(58,()=>RR(.56,3.12),()=>RR(-1.5,-0.72),(x,z)=>soilH(beds[0],x,z)+.004);
    add(58,()=>RR(-3.14,-0.47),()=>RR(-2.28,-1.58),(x,z)=>soilH(beds[1],x,z)+.004);
    add(22,()=>RR(-3.1,3.1),()=>RR(5.06,5.2),()=>.033);                 // in the selokan
    add(16,()=>RR(.55,3.0),()=>RR(-0.6,-0.35),()=>.018);                // paving in front of bed A
    add(12,()=>RR(.6,3.0),()=>RR(-2.06,-1.72),()=>.018);                // under the plant shelf
    add(10,()=>RR(-3.0,-0.6),()=>RR(-1.45,-1.2),()=>.018);              // paving in front of bed B
    const m=IM(lg,std({roughness:.9,side:THREE.DoubleSide}),L.length,true);
    const pal=['#8a5a2b','#a8743a','#6e4a2a','#b88d4a','#c9a35a','#7b5a3a','#93683a'];
    L.forEach(([x,y,z],i)=>{D.position.set(x,y,z);D.rotation.set(RR(-.3,.3),R()*6.3,RR(-.3,.3));D.scale.setScalar(RR(.6,1.3));D.updateMatrix();m.setMatrixAt(i,D.matrix);col.set(pal[i%pal.length]).offsetHSL(0,RR(-.05,.05),RR(-.05,.04));m.setColorAt(i,col)});
    fin(m);
  });

  /* ---------- 8. ashtrays and a glass jar on the tables ---------- */
  safe('tableware',()=>{
    const glassM=std({color:'#e3eeeb',roughness:.06,metalness:0,transparent:true,opacity:.42});
    const prof=[[0,0],[.05,0],[.056,.006],[.058,.026],[.052,.028],[.046,.013],[0,.013]].map(([r,y])=>new THREE.Vector2(r,y));
    const atG=new THREE.LatheGeometry(prof,28);
    const ashT=tex(64,64,(g,w,h)=>{g.fillStyle='#8f8b86';g.fillRect(0,0,w,h);spk(g,w,h,900,['#555','#ccc','#333'],.5,2)});
    const ashM=std({map:ashT,roughness:1});
    const filM=std({color:'#d9a35a',roughness:.8}),papM=std({color:'#efeae0',roughness:.8}),tipM=std({color:'#5d5853',roughness:1});
    const ashtray=(x,y,z,butt)=>{const a=group(x,y,z,R()*6.3);const gm=put(atG,glassM,0,0,0,a);gm.castShadow=false;
      const ad=put(new THREE.CircleGeometry(.038,18),ashM,0,.0138,0,a);ad.rotation.x=-Math.PI/2;ad.castShadow=false;
      if(butt){const b=group(.022,.022,.004,0,a);b.rotation.z=-.32;
        const f=cyl(.0042,.0042,.022,10,filM,-.011,0,0,b);f.rotation.z=Math.PI/2;const pp=cyl(.0042,.0042,.014,10,papM,.007,0,0,b);pp.rotation.z=Math.PI/2;const tp=cyl(.0042,.0038,.004,10,tipM,.016,0,0,b);tp.rotation.z=Math.PI/2}};
    ashtray(-1.34,.7375,-5.08,true);     // round table in the yard
    ashtray(-1.02,.76,-9.66,false);      // long table on the teras
    // glass jar with a screw lid
    const j=group(-1.42,.76,-9.0,0);
    const body=cyl(.05,.05,.125,28,glassM,0,.0625,0,j);body.castShadow=false;
    const fillT=tex(64,64,(g,w,h)=>{g.fillStyle='#efe9da';g.fillRect(0,0,w,h);spk(g,w,h,800,['#fff','#d8cfbb'],.5,2)});
    cyl(.046,.046,.06,20,std({map:fillT,roughness:.9}),0,.032,0,j);
    cyl(.053,.053,.022,28,std({color:'#c9ccd0',roughness:.3,metalness:.85}),0,.136,0,j);
  });

  /* ---------- 9. cable runs on the steel roof frame, festoon cable, T-box, conduit + wall socket ---------- */
  safe('cables',()=>{
    const cabM=std({color:'#141414',roughness:.45});
    const pvcM=std({color:'#ecebe6',roughness:.45});
    const tube=(pts,r,segs,mat)=>{const c=new THREE.CatmullRomCurve3(pts,false,'centripetal');const m=put(new THREE.TubeGeometry(c,segs,r,5,false),mat||cabM,0,0,0);m.castShadow=true;return m};
    const cx=-3.185,cy=3.329;     // under the bottom face of the side beam (beam bottom y=3.335)
    // building fascia -> under the back beam -> along the side beam -> along the middle cross beam -> fluorescent bar
    tube([V(-2.95,3.0,-10.68),V(-3.07,3.15,-10.3),V(-3.16,3.27,-9.95),V(cx,cy,-9.62),V(cx,cy,-7.6),V(cx,cy,-6.1),V(cx+.03,cy,-5.88),V(-3.0,cy,-5.85),V(-1.5,cy,-5.85),V(-0.66,cy,-5.85),V(-0.6,3.31,-5.85),V(-0.575,3.297,-5.85)],.0042,160);
    // festoon cable carrying the three teras bulbs
    // ends hang from eye hooks under the side beams (walls stop at y 2.6, so nothing to fix to at y 3.0)
    tube([V(-3.16,3.305,-9.3),V(-2.6,3.04,-9.3),V(-2.0,2.906,-9.3),V(-1.0,2.876,-9.3),V(0,2.906,-9.3),V(1.0,2.876,-9.3),V(2.0,2.906,-9.3),V(2.6,3.04,-9.3),V(3.16,3.305,-9.3)],.004,140);
    for(const sx of [-1,1]){const hk=put(new THREE.TorusGeometry(.012,.0025,6,12),Mt('steel'),sx*3.165,3.322,-9.3);hk.rotation.y=Math.PI/2;noCast(hk)}
    // T-box under the beam, PVC conduit down the grey-blue wall to a surface socket
    const zS=-7.25;
    const tb=cyl(.028,.028,.03,18,pvcM,-3.18,3.3,zS);tb.rotation.z=Math.PI/2;
    noCast(cyl(.011,.011,3.272-1.31,10,pvcM,-3.184,(3.272+1.31)/2,zS));
    // clips (instanced): along the beams and the conduit
    const clips=[];
    for(let z=-9.5;z<-6.0;z+=.4)clips.push([cx,cy-.002,z,.016,.012,.008]);
    for(let x=-2.9;x<-0.7;x+=.4)clips.push([x,cy-.002,-5.85,.008,.012,.016]);
    for(let y=1.45;y<3.2;y+=.45)clips.push([-3.184,y,zS,.026,.008,.03]);
    const cm=IM(new THREE.BoxGeometry(1,1,1),pvcM,clips.length,false);
    clips.forEach(([x,y,z,sx,sy,sz],i)=>{D.position.set(x,y,z);D.rotation.set(0,0,0);D.scale.set(sx,sy,sz);D.updateMatrix();cm.setMatrixAt(i,D.matrix)});fin(cm);
    // double socket (two round earthed outlets, stacked), faces into the yard (+x)
    const sx0=-3.195,sy0=1.25;
    const plateM=std({color:'#f2f1ec',roughness:.35});
    box(.035,.13,.078,plateM,sx0+.0175,sy0,zS,null,.006);
    const recM=std({color:'#d9d8d2',roughness:.5}),holeM=std({color:'#0d0d0d',roughness:.8}),earthM=Mt('steel');
    for(const dy of [-.031,.031]){
      const rc=put(new THREE.CircleGeometry(.021,24),recM,sx0+.0362,sy0+dy,zS);rc.rotation.y=Math.PI/2;noCast(rc);
      for(const dz of [-.0095,.0095]){const h=put(new THREE.CircleGeometry(.0036,10),holeM,sx0+.0370,sy0+dy,zS+dz);h.rotation.y=Math.PI/2;noCast(h)}
      for(const dd of [-.019,.019])noCast(box(.003,.005,.004,earthM,sx0+.0375,sy0+dy+dd,zS));
    }
  });
  function Mt(k){return (ctx.Mt&&ctx.Mt[k])||std({color:'#c9ccd0',roughness:.3,metalness:.9})}

  /* ---------- 10. rolled bamboo blind (krei): slatted texture with binding cords ---------- */
  safe('krei',()=>{
    const k=world.children.find(m=>m&&m.isMesh&&m.geometry&&m.geometry.type==='CylinderGeometry'&&m.geometry.parameters&&Math.abs((m.geometry.parameters.height||0)-6.4)<.01&&Math.abs((m.geometry.parameters.radiusTop||0)-.07)<.002);
    if(!k)return;
    const kt=tex(256,256,(g,w,h)=>{g.fillStyle='#b99a68';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=14){const v=RR(-18,14);g.fillStyle=`rgb(${190+v},${158+v},${108+v})`;g.fillRect(x+1,0,11,h);g.fillStyle='rgba(70,48,20,.25)';g.fillRect(x+12,0,2,h);for(let y=R()*60;y<h;y+=RR(50,90)){g.fillStyle='rgba(90,64,30,.45)';g.fillRect(x+1,y,11,2)}}
      g.fillStyle='#5a3c22';g.fillRect(0,h*.48,w,7);g.fillStyle='rgba(255,240,210,.2)';g.fillRect(0,h*.48+1,w,2)},[2,6]);
    const kb=tex(256,256,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=14){g.fillStyle='#b0b0b0';g.fillRect(x+2,0,9,h);g.fillStyle='#303030';g.fillRect(x+12,0,2,h)}g.fillStyle='#d0d0d0';g.fillRect(0,h*.48,w,7)},[2,6],false);
    k.material=std({map:kt,bumpMap:kb,bumpScale:1.2,roughness:.82});
  });

  /* ---------- animation hook ---------- */
  safe('hooks',()=>{if(frameFns.length&&typeof ctx.onFrame==='function')ctx.onFrame((dt,t)=>{for(let i=0;i<frameFns.length;i++){try{frameFns[i](dt||0,t||0)}catch(e){}}})});
}

function mod_interior(ctx){
  if(!ctx||!ctx.THREE||!ctx.world)return;
  const THREE=ctx.THREE,world=ctx.world;
  const std=ctx.std||(o=>new THREE.MeshStandardMaterial(Object.assign({roughness:.8,metalness:0},o)));
  const tex=ctx.tex,put=ctx.put,box=ctx.box,cyl=ctx.cyl,group=ctx.group;
  if(!tex||!put||!box||!cyl||!group)return;
  const rnd=ctx.rnd||Math.random,rr=ctx.rr||((a,b)=>a+rnd()*(b-a));
  const C=ctx.C||(c=>new THREE.Color(c)),V=ctx.V||((x,y,z)=>new THREE.Vector3(x,y,z));
  const speckle=ctx.speckle||(()=>{});
  const Mt=ctx.Mt||{};
  const sec=(n,f)=>{try{f()}catch(e){try{console.warn('[mod_interior] '+n+' skipped:',e)}catch(_){}}};
  const PI=Math.PI;
  // measured from scene.js (Z0=-10.8 there; the hanging book shelf is built from that value)
  const XL=-3.2,XR=3.2,ZF=-10.8,SHY=2.66,CT=1.045;
  const clampT=t=>{t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t};
  const oakM=Mt.oak||std({color:'#e8cfa6',roughness:.5});
  const blackSteel=Mt.steelBlack||std({color:'#1d1f22',roughness:.45,metalness:.7});
  const leafA=Mt.leaf||std({color:'#4f8a34',roughness:.65,side:THREE.DoubleSide}),leafB=Mt.leaf2||leafA;
  const potWhite=Mt.potWhite||std({color:'#f3f1ea',roughness:.5});
  const glassM=std({color:'#eef6f5',roughness:.05,metalness:0,transparent:true,opacity:.24,depthWrite:false});
  const ceramic=std({color:'#ffffff',roughness:.22});
  const woodTex=(ctx.T&&ctx.T.wood)||null;
  const lathe=(pts,seg=24)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);
  const O=new THREE.Object3D(),PM=new THREE.Matrix4(),CM=new THREE.Matrix4();
  // instanced helper. item: {p:[x,y,z] parent position, ry parent yaw, l:[x,y,z] local offset, r:[x,y,z] local euler, s scale, c colour}
  function inst(geo,mat,items,cast=true){
    if(!items||!items.length)return null;
    const m=new THREE.InstancedMesh(geo,mat,items.length);const anyC=items.some(it=>it.c);
    items.forEach((it,i)=>{PM.makeRotationY(it.ry||0);PM.setPosition(it.p[0],it.p[1],it.p[2]);
      const l=it.l||[0,0,0],r=it.r||[0,0,0];O.position.set(l[0],l[1],l[2]);O.rotation.set(r[0],r[1],r[2]);
      const s=it.s==null?1:it.s;if(typeof s==='number')O.scale.setScalar(s);else O.scale.set(s[0],s[1],s[2]);O.updateMatrix();
      CM.multiplyMatrices(PM,O.matrix);m.setMatrixAt(i,CM);if(anyC)m.setColorAt(i,C(it.c||'#ffffff'))});
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.castShadow=cast;m.receiveShadow=true;world.add(m);return m}
  const rrect=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath()};

  /* ---------- shared small textures ---------- */
  let beansM=null,greenBeansM=null,sugarM=null,steelS=null;
  sec('textures',()=>{
    const beanT=(base,hi,lo)=>tex(128,128,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<120;i++){const x=rnd()*w,y=rnd()*h,a=rnd()*PI;g.fillStyle=rnd()<.5?hi:lo;g.beginPath();g.ellipse(x,y,7,4.6,a,0,7);g.fill();g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=1.2;g.beginPath();g.moveTo(x-Math.cos(a)*5,y-Math.sin(a)*5);g.lineTo(x+Math.cos(a)*5,y+Math.sin(a)*5);g.stroke()}},[2,1]);
    beansM=std({map:beanT('#2a170d','#5a321b','#3b2112'),roughness:.45});
    greenBeansM=std({map:beanT('#7d7f5c','#a3a479','#8c8e66'),roughness:.8});
    sugarM=std({map:tex(128,128,(g,w,h)=>{g.fillStyle='#f4f2ec';g.fillRect(0,0,w,h);speckle(g,w,h,2500,['#d8d4ca','#ffffff','#c9c4b8'],.35,2)},[2,1]),roughness:.7});
    const brushT=tex(256,256,(g,w,h)=>{g.fillStyle='#b4b8bc';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=rr(150,220)|0;g.fillStyle=`rgba(${v},${v+2},${v+4},${rr(.15,.5)})`;g.fillRect(rnd()*w,rnd()*h,rr(20,120),1)}},[1,1]);
    steelS=std({map:brushT,color:'#e6e9ec',roughness:.3,metalness:.88});
  });
  if(!beansM)beansM=std({color:'#3b2112',roughness:.5});
  if(!greenBeansM)greenBeansM=std({color:'#8c8e66',roughness:.8});
  if(!sugarM)sugarM=std({color:'#f4f2ec',roughness:.7});
  if(!steelS)steelS=std({color:'#c9cdd1',roughness:.3,metalness:.88});

  function jar(x,y,z,r,h,fillMat,frac,lidMat){const g=group(x,y,z);
    const gl=put(new THREE.CylinderGeometry(r,r,h,24),glassM,0,h/2,0,g);gl.castShadow=false;
    if(fillMat){const fh=h*frac;put(new THREE.CylinderGeometry(r*.9,r*.9,fh,20),fillMat,0,fh/2+.004,0,g)}
    put(new THREE.CylinderGeometry(r*1.02,r*1.02,h*.13,24),lidMat,0,h+h*.065,0,g);return g}

  /* ---------- 1. hanging book shelf: stickers on the front lip, horizontal stacks and leaning books ---------- */
  sec('books',()=>{
    let bm=null;const m4=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3(),eu=new THREE.Euler();
    world.traverse(o=>{if(bm||!o.isInstancedMesh||o.count<40)return;const g=o.geometry;if(!g||g.type!=='BoxGeometry')return;o.getMatrixAt(0,m4);m4.decompose(p,q,s);if(p.y>SHY&&p.y<SHY+.35&&Math.abs(p.z-(ZF-.25))<.12)bm=o});
    if(!bm)return;
    const items=[];let zs=0;
    for(let i=0;i<bm.count;i++){bm.getMatrixAt(i,m4);m4.decompose(p,q,s);if(s.x<1e-4)continue;eu.setFromQuaternion(q);const hw=(s.x*Math.abs(Math.cos(eu.z))+s.y*Math.abs(Math.sin(eu.z)))/2;items.push({i,x:p.x,hw});zs+=p.z}
    if(!items.length)return;
    const shelfZ=zs/items.length,ys=SHY+.0175;
    const cols=['#c8382f','#2b3e7c','#f1b12e','#2fa3b8','#e8e2d0','#5c4033','#8a9a5b','#c45a2c','#f0ece2','#33415c','#7a2f2f','#d8cfb6','#1f1f1f','#6a3d8f'];
    const zero=new THREE.Matrix4().makeScale(0,0,0);const nb=[];
    const slot=(xc,w)=>{const a=xc-w/2,b=xc+w/2;let L=a,R=b,lo=-9,hi=9;
      items.forEach(it=>{if(it.hidden)return;if(it.x+it.hw>a&&it.x-it.hw<b){it.hidden=true;bm.setMatrixAt(it.i,zero)}});
      items.forEach(it=>{if(it.hidden)return;if(it.x<xc)lo=Math.max(lo,it.x+it.hw);else hi=Math.min(hi,it.x-it.hw)});
      if(lo>-9)L=lo;if(hi<9)R=hi;return [L,R]};
    const stack=(L,maxLen,n)=>{let y=ys,right=L;for(let k=0;k<n;k++){const len=Math.min(maxLen,rr(.18,.25)),th=rr(.022,.042),dep=rr(.14,.19);const x=L+.014+len/2+rr(-.003,.003);
      nb.push({p:[x,y+th/2,shelfZ+rr(-.015,.015)],r:[0,rr(-.03,.03),0],s:[len,th,dep],c:cols[(rnd()*cols.length)|0]});y+=th;right=Math.max(right,x+len/2+.006)}return right};
    const lean=(L,R)=>{const gap=R-L-.004;let th=rr(.026,.04),h=rr(.19,.25);if(gap<th+.01)return;
      let phi=.12;for(let k=0;k<40;k++){const span=th*Math.cos(phi)+h*Math.sin(phi);if(span>=gap)break;phi+=.012}phi=Math.min(phi,.55);
      let right=R-.002;for(let n=0;n<2;n++){const cx=right-th/2*Math.cos(phi)-h/2*Math.sin(phi);const left=cx-th/2*Math.cos(phi)-h/2*Math.sin(phi);if(left<L)break;
        nb.push({p:[cx,ys+th/2*Math.sin(phi)+h/2*Math.cos(phi),shelfZ+rr(-.012,.012)],r:[0,0,-phi],s:[th,h,rr(.14,.18)],c:cols[(rnd()*cols.length)|0]});
        right-=th/Math.cos(phi)+.001;th=rr(.024,.036);if(right-th-h*Math.sin(phi)<L+.01)break}};
    {const [L,R]=slot(-2.25,.32);const r=stack(L,Math.min(.22,R-L-.08),5);lean(r+.004,R)}
    {const [L,R]=slot(.55,.13);lean(L,R)}
    {const [L,R]=slot(2.05,.27);stack(L,R-L-.035,4)}
    bm.instanceMatrix.needsUpdate=true;
    inst(new THREE.BoxGeometry(1,1,1),std({roughness:.68}),nb);
  });
  sec('stickers',()=>{
    const stT=clampT(tex(512,256,(g)=>{
      const S=128;
      const shapes=[
        g=>rrect(g,14,38,100,52,26),
        g=>{g.beginPath();g.arc(64,64,46,0,PI*2)},
        g=>{g.beginPath();for(let k=0;k<16;k++){const a=k/16*PI*2-PI/2,r=k%2?28:50;g.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r)}g.closePath()},
        g=>rrect(g,22,22,84,84,14),
        g=>{g.beginPath();for(let k=0;k<=40;k++){const a=k/40*PI*2,r=40+Math.sin(a*5)*6;g.lineTo(64+Math.cos(a)*r,64+Math.sin(a)*r*.82)}g.closePath()},
        g=>{g.beginPath();g.moveTo(64,16);g.lineTo(114,104);g.lineTo(14,104);g.closePath()},
        g=>rrect(g,20,30,88,68,6),
        g=>{g.beginPath();for(let k=0;k<6;k++){const a=k/6*PI*2;g.lineTo(64+Math.cos(a)*48,64+Math.sin(a)*48)}g.closePath()}];
      const fills=[
        g=>{g.fillStyle='#2fa3b8';g.fillRect(0,0,S,S);g.fillStyle='#f1c232';for(let x=-60;x<S;x+=22){g.beginPath();g.moveTo(x,128);g.lineTo(x+10,128);g.lineTo(x+70,0);g.lineTo(x+60,0);g.fill()}},
        g=>{g.fillStyle='#e8642c';g.fillRect(0,0,S,S);g.strokeStyle='#22305e';g.lineWidth=9;g.beginPath();g.arc(64,64,28,0,PI*2);g.stroke();g.fillStyle='#22305e';g.beginPath();g.arc(64,64,9,0,PI*2);g.fill()},
        g=>{g.fillStyle='#f6c945';g.fillRect(0,0,S,S);g.fillStyle='#e0577a';g.beginPath();g.arc(64,64,17,0,PI*2);g.fill()},
        g=>{g.fillStyle='#f3ecdc';g.fillRect(0,0,S,S);g.fillStyle='#c8382f';g.beginPath();g.moveTo(0,0);g.lineTo(S,0);g.lineTo(0,S);g.fill();g.fillStyle='#1d1d1b';g.beginPath();g.arc(88,88,12,0,PI*2);g.fill()},
        g=>{g.fillStyle='#6a3d8f';g.fillRect(0,0,S,S);g.fillStyle='#f2e6ff';for(let y=34;y<100;y+=14)for(let x=30;x<100;x+=14){g.beginPath();g.arc(x+(y%28?7:0),y,3,0,PI*2);g.fill()}},
        g=>{g.fillStyle='#1f7d4e';g.fillRect(0,0,S,S);g.fillStyle='#bfe3a5';for(let y=40;y<110;y+=14)g.fillRect(0,y,S,6)},
        g=>{for(let y=0;y<S;y+=12)for(let x=0;x<S;x+=12){g.fillStyle=((x+y)/12)%2?'#111':'#f4f4f0';g.fillRect(x,y,12,12)}},
        g=>{const gr=g.createLinearGradient(0,0,S,S);gr.addColorStop(0,'#2b6aa8');gr.addColorStop(1,'#7fd0e6');g.fillStyle=gr;g.fillRect(0,0,S,S);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(30,58,68,10)}];
      for(let k=0;k<8;k++){g.save();g.translate((k%4)*S,Math.floor(k/4)*S);
        shapes[k](g);g.lineJoin='round';g.lineWidth=11;g.strokeStyle='#fbfbf8';g.stroke();g.fillStyle='#fbfbf8';g.fill();
        g.save();shapes[k](g);g.clip();fills[k](g);g.restore();
        g.globalAlpha=.10;g.fillStyle='#fff';g.fillRect(0,0,S,S*.35);g.globalAlpha=1;g.restore()}
    }));
    const lipZ=ZF-.38-.0125,pos=[],uv=[],nor=[],idx=[];let v=0;const n=13;
    for(let i=0;i<n;i++){const k=(i*3+((rnd()*2)|0))%8;const x=-2.95+i*(5.9/(n-1))+rr(-.14,.14),y=SHY-.03+rr(-.01,.01),sz=rr(.05,.07),rot=rr(-.35,.35);
      const u0=(k%4)/4,v0=1-(Math.floor(k/4)+1)/2,c=Math.cos(rot),s=Math.sin(rot),hs=sz/2,zz=lipZ-i*.0002;
      [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]].forEach(([a,b,uu,vv])=>{const lx=a*hs,ly=b*hs;pos.push(x+lx*c-ly*s,y+lx*s+ly*c,zz);uv.push(u0+uu*.25,v0+vv*.5);nor.push(0,0,-1)});
      idx.push(v,v+2,v+1,v,v+3,v+2);v+=4}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
    const m=new THREE.Mesh(g,std({map:stT,alphaTest:.5,roughness:.32,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;world.add(m);
  });

  /* ---------- 2. framed abstract prints on the grey-blue walls ---------- */
  let artT=null;
  sec('art',()=>{
    artT=clampT(tex(1024,680,(g,w,h)=>{
      const CW=256,CH=340;
      const D=[
        (g,w,h)=>{g.fillStyle='#efe6d2';g.fillRect(0,0,w,h);g.fillStyle='#c8553d';g.beginPath();g.arc(w*.4,h*.36,w*.3,0,PI*2);g.fill();g.fillStyle='#2d4059';g.beginPath();g.arc(w*.7,h*.82,w*.26,PI,0);g.fill();g.fillStyle='#e0a458';g.fillRect(w*.12,h*.62,w*.5,h*.06);g.fillStyle='#1d1d1b';g.beginPath();g.arc(w*.78,h*.2,w*.06,0,PI*2);g.fill()},
        (g,w,h)=>{g.fillStyle='#ece4d0';g.fillRect(0,0,w,h);g.fillStyle='#e3a857';g.beginPath();g.arc(w*.64,h*.26,w*.15,0,PI*2);g.fill();['#9fb59a','#6f8f72','#4d6b57','#2f4a3f'].forEach((c,k)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,h);const y0=h*(.42+k*.13);for(let x=0;x<=w;x+=6)g.lineTo(x,y0+Math.sin(x*.025+k*1.7)*h*.05+Math.sin(x*.07+k)*h*.012);g.lineTo(w,h);g.closePath();g.fill()})},
        (g,w,h)=>{g.fillStyle='#d9c7a7';g.fillRect(0,0,w,h);g.shadowColor='rgba(0,0,0,.25)';g.shadowBlur=18;g.fillStyle='#b5523b';g.fillRect(w*.1,h*.08,w*.8,h*.46);g.fillStyle='#4c5c68';g.fillRect(w*.1,h*.6,w*.8,h*.32);g.shadowBlur=0},
        (g,w,h)=>{g.fillStyle='#f0eadc';g.fillRect(0,0,w,h);g.strokeStyle='#5d6b4a';g.lineWidth=3;g.beginPath();g.moveTo(w*.5,h*.95);g.quadraticCurveTo(w*.42,h*.5,w*.55,h*.08);g.stroke();for(let k=0;k<9;k++){const t=k/9,x=w*(.5-.04*Math.sin(t*3)),y=h*(.88-t*.76),sd=k%2?1:-1;g.fillStyle=['#7d9a6a','#a3b48a','#56704a'][k%3];g.save();g.translate(x,y);g.rotate(sd*(.9-t*.4));g.beginPath();g.ellipse(sd*w*.12,0,w*.13,w*.05,0,0,PI*2);g.fill();g.restore()}},
        (g,w,h)=>{g.fillStyle='#efe8da';g.fillRect(0,0,w,h);g.fillStyle='#2f5fa8';for(let y=8;y<h;y+=12)for(let x=8;x<w;x+=12){const d=Math.hypot(x-w*.5,y-h*.45)/(w*.55);const r=Math.max(0,5.4*(1-d));if(r>.4){g.beginPath();g.arc(x,y,r,0,PI*2);g.fill()}}},
        (g,w,h)=>{g.fillStyle='#f4efe6';g.fillRect(0,0,w,h);['#c8553d','#e3b36b','#8fa58a','#d98b5f','#3f5a6b'].forEach((c,k)=>{g.strokeStyle=c;g.lineWidth=w*.07;g.beginPath();g.arc(w*.5,h*.72,w*(.42-k*.08),PI,0);g.stroke()})},
        (g,w,h)=>{g.fillStyle='#ebe3d3';g.fillRect(0,0,w,h);const cs=['#c8382f','#2b3e7c','#e8b33a','#2fa3b8','#1d1d1b','#d8cfb6'],c=w/4;for(let y=0;y<h;y+=c)for(let x=0;x<w;x+=c){g.fillStyle=cs[(rnd()*cs.length)|0];g.beginPath();const o=(rnd()*4)|0;const P=[[x,y],[x+c,y],[x+c,y+c],[x,y+c]];g.moveTo(...P[o]);g.lineTo(...P[(o+1)%4]);g.lineTo(...P[(o+2)%4]);g.closePath();g.fill()}},
        (g,w,h)=>{g.fillStyle='#f2ece0';g.fillRect(0,0,w,h);['#e07a5f','#3d8c8a','#1d1d1b','#f2cc8f'].forEach((c,k)=>{g.fillStyle=c;g.beginPath();const cx=w*(.3+rnd()*.4),cy=h*(.2+k*.2),r=w*rr(.12,.2);for(let a=0;a<=PI*2+.01;a+=PI/6){const rad=r*rr(.7,1.15);g.lineTo(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad)}g.closePath();g.fill()})}];
      for(let k=0;k<8;k++){const x0=(k%4)*CW,y0=Math.floor(k/4)*CH;g.save();g.translate(x0,y0);g.fillStyle='#f7f4ec';g.fillRect(0,0,CW,CH);
        const m=22;g.save();g.beginPath();g.rect(m,m,CW-2*m,CH-2*m);g.clip();g.translate(m,m);D[k](g,CW-2*m,CH-2*m);g.restore();g.restore()}
      speckle(g,w,h,16000,['#000','#fff','#8a7a63'],.06,1.6)}));
  });
  sec('posters',()=>{
    if(!artT)return;
    const artM=std({map:artT,roughness:.5});
    const frames={black:std({color:'#1b1b1c',roughness:.55}),oak:std({map:woodTex,color:'#d9b98a',roughness:.55}),white:std({color:'#f1efe9',roughness:.5})};
    const cellGeo=(w,h,k)=>{const g=new THREE.PlaneGeometry(w,h);const u=g.attributes.uv,col=k%4,row=Math.floor(k/4);for(let i=0;i<u.count;i++)u.setXY(i,(col+u.getX(i))/4,1-(row+1)/2+u.getY(i)/2);u.needsUpdate=true;return g};
    const AR=256/340;
    const P=[[-1,-13.62,1.6,.40,0,'black'],[-1,-16.9,1.62,.52,1,'oak'],[-1,-19.35,1.55,.40,5,'white'],
             [1,-13.35,1.6,.50,2,'oak'],[1,-14.12,1.47,.36,4,'black'],[1,-17.0,1.66,.60,3,'black'],[1,-17.72,1.46,.34,6,'oak']];
    P.forEach(([side,z,y,h,k,f])=>{const w=h*AR,wall=side<0?XL:XR,dir=side<0?1:-1;
      box(.022,h+.036,w+.036,frames[f],wall+dir*.011,y,z);
      const a=put(cellGeo(w,h,k),artM,wall+dir*.0225,y,z);a.rotation.y=dir*PI/2;a.castShadow=false});
    // small print leaning on the top wall shelf by the entrance
    const lg=group(XL+.05,1.911,-11.35,PI/2),inner=group(0,0,0,0,lg);inner.rotation.x=-.17;
    box(.17,.22,.015,frames.oak,0,.11,0,inner);const a=put(cellGeo(.13,.18,7),artM,0,.11,.0085,inner);a.castShadow=false;
  });

  /* ---------- 3. wall shelf with small plants and jars by the entrance (left wall) ---------- */
  sec('wallShelf',()=>{
    const zc=-11.6;
    for(const y of [1.5,1.9]){box(.18,.022,.7,oakM,XL+.09,y,zc,null,.004);
      for(const zz of [zc+.25,zc-.25]){box(.012,.13,.022,blackSteel,XL+.006,y-.075,zz);box(.15,.012,.022,blackSteel,XL+.085,y-.017,zz)}}
    const lo=1.511,hi=1.911;
    jar(XL+.1,lo,-11.36,.04,.11,beansM,.78,std({color:'#b08a5a',map:woodTex,roughness:.6}));
    if(ctx.pottedPlant)ctx.pottedPlant(null,XL+.1,lo,-11.6,.75);
    jar(XL+.1,lo,-11.83,.035,.09,greenBeansM,.7,std({color:'#c9ccd0',roughness:.3,metalness:.85}));
    if(ctx.pottedPlant)ctx.pottedPlant(null,XL+.1,hi,-11.6,.68);
    const tp=group(XL+.1,hi,-11.85);cyl(.055,.045,.08,14,potWhite,0,.04,0,tp);
    const gS=ctx.gSmall||(ctx.leafGeo?ctx.leafGeo(.16,.05,.15,6):null);
    if(gS)for(let i=0;i<15;i++){const l=new THREE.Mesh(gS,i%2?leafA:leafB);l.castShadow=true;l.scale.setScalar(rr(.9,1.5));const ly=.08-rr(0,.3);l.position.set(ly<.01?rr(.09,.12):rr(.03,.1),ly,rr(-.07,.07));l.rotation.set(rr(-.4,.4),rnd()*6.3,PI/2+rr(-.3,.3));tp.add(l)}
  });

  /* ---------- 4. surface-mounted PVC conduit, junction boxes and power sockets ---------- */
  sec('conduit',()=>{
    const R=.0095,YC=3.177,XW=3.1885,ZC=-10.95;
    const pvc=std({color:'#eeece6',roughness:.45});const up=new THREE.Vector3(0,1,0);
    const clips=[],elb=[],jbox=[];
    const pipe=(a,b)=>{const d=new THREE.Vector3().subVectors(b,a);const L=d.length();if(L<.02)return;
      const m=put(new THREE.CylinderGeometry(R,R,L,8,1,true),pvc,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);d.normalize();m.quaternion.setFromUnitVectors(up,d);
      const e=new THREE.Euler().setFromQuaternion(m.quaternion);for(let t=.3;t<L-.15;t+=.55){const c=a.clone().addScaledVector(d,t);clips.push({p:[c.x,c.y,c.z],r:[e.x,e.y,e.z]})}
      elb.push({p:[a.x,a.y,a.z]},{p:[b.x,b.y,b.z]})};
    pipe(V(-XW,YC,ZC),V(XW,YC,ZC));
    pipe(V(-XW,YC,ZC),V(-XW,YC,-16.4));
    pipe(V(XW,YC,ZC),V(XW,YC,-21.0));
    const drops=[[-1,-14.6,2.49,false],[-1,-16.4,1.31,true],[1,-15.8,2.49,false],[1,-18.35,1.31,true],[1,-21.0,1.51,true]];
    drops.forEach(([s,z,yb])=>{pipe(V(s*XW,YC,z),V(s*XW,yb,z));jbox.push({p:[s*(XR-.014),YC-.022,z],r:[0,0,PI/2]})});
    jbox.push({p:[-(XR-.014),YC-.022,ZC],r:[0,0,PI/2]},{p:[XR-.014,YC-.022,ZC],r:[0,0,PI/2]});
    inst(new THREE.CylinderGeometry(R*1.3,R*1.3,.02,10),pvc,clips,false);
    inst(new THREE.SphereGeometry(R*1.05,10,8),pvc,elb,false);
    inst(new THREE.CylinderGeometry(.034,.034,.026,20),pvc,jbox,false);
    const plateM=std({color:'#f4f3ef',roughness:.35}),faceM=std({color:'#dedcd5',roughness:.4}),holeM=std({color:'#141414',roughness:.8});
    drops.forEach(([s,z,yb,sock])=>{if(!sock)return;const g=group(s<0?XL:XR,yb-.06,z,s<0?PI/2:-PI/2);
      box(.075,.118,.034,plateM,0,0,.017,g,.006);
      for(const dy of [.028,-.028]){const f=cyl(.021,.021,.004,20,faceM,0,dy,.035,g);f.rotation.x=PI/2;f.castShadow=false;
        for(const dx of [-.0095,.0095]){const hl=cyl(.0034,.0034,.002,8,holeM,dx,dy,.0375,g);hl.rotation.x=PI/2;hl.castShadow=false}}});
  });

  /* ---------- 5. kasir counter: gooseneck kettle, hand grinder, enamel cups, jars, tissue box, QRIS stand, saucers ---------- */
  sec('kasir',()=>{
    const ZB=-20.43,ZC2=-20.1;
    // gooseneck kettle (matte black), spout pointing towards the grinder
    const kBody=std({color:'#232325',roughness:.42,metalness:.55});
    const kg=group(2.3,CT,ZB,PI);
    put(lathe([[0,0],[.06,0],[.067,.008],[.07,.05],[.067,.1],[.055,.125],[.034,.138],[0,.14]],28),kBody,0,0,0,kg);
    cyl(.012,.016,.02,12,std({color:'#8a5a34',map:woodTex,roughness:.6}),0,.15,0,kg);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.055,.025,0),V(.1,.05,0),V(.125,.13,0),V(.15,.19,0),V(.185,.205,0)]),24,.0055,8,false),kBody,0,0,0,kg);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.05,.125,0),V(-.105,.13,0),V(-.12,.08,0),V(-.065,.035,0)]),16,.009,8,false),kBody,0,0,0,kg);
    // manual burr grinder
    const gwood=std({color:'#7a4b2a',map:woodTex,roughness:.55}),gdark=std({color:'#2a2a2c',roughness:.5,metalness:.4});
    const gg=group(1.92,CT,ZB,.5);
    cyl(.029,.029,.1,24,steelS,0,.05,0,gg);cyl(.031,.031,.012,24,gdark,0,.106,0,gg);cyl(.029,.029,.07,24,steelS,0,.147,0,gg);
    cyl(.02,.025,.012,16,steelS,0,.188,0,gg);cyl(.004,.004,.03,8,steelS,0,.205,0,gg);box(.11,.008,.016,steelS,.05,.218,0,gg);cyl(.009,.011,.032,12,gwood,.1,.238,0,gg);
    // saucer stack
    const plateGeo=lathe([[0,0],[.065,0],[.07,.004],[.095,.008],[.11,.017],[.113,.02],[.108,.02],[.093,.011],[.068,.009],[0,.009]],24);
    const sauc=[];for(let j=0;j<7;j++)sauc.push({p:[1.0,CT+j*.012,ZB],ry:rr(0,6),s:.64});
    inst(plateGeo,ceramic,sauc);
    // stacked enamel cups (white enamel, blue rim), two towers
    const cupGeo=lathe([[0,0],[.036,0],[.038,.003],[.044,.075],[.046,.079],[.043,.079],[.041,.007],[0,.007]],24);
    const rimGeo=new THREE.TorusGeometry(.045,.0028,6,28);rimGeo.rotateX(PI/2);
    const hGeo=new THREE.TorusGeometry(.021,.004,6,12,PI);hGeo.rotateZ(-PI/2);
    const enamel=std({color:'#f3f2ee',roughness:.18}),enBlue=std({color:'#1f3f8a',roughness:.25});
    const cb=[],rb=[],hb=[];[[1.2,0],[1.36,.7]].forEach(([x,ry])=>{for(let j=0;j<4;j++){const y=CT+j*.024;cb.push({p:[x,y,ZB],ry});rb.push({p:[x,y,ZB],ry,l:[0,.078,0]});hb.push({p:[x,y,ZB],ry,l:[.044,.042,0]})}});
    inst(cupGeo,enamel,cb);inst(rimGeo,enBlue,rb,false);inst(hGeo,enamel,hb);
    // sugar and coffee jars
    jar(2.72,CT,ZB,.055,.14,sugarM,.72,std({color:'#b08a5a',map:woodTex,roughness:.6}));
    jar(2.92,CT,ZB,.055,.14,beansM,.8,std({color:'#c9ccd0',roughness:.3,metalness:.85}));
    // wooden tissue box
    box(.22,.085,.12,std({color:'#9a6b42',map:woodTex,roughness:.6}),2.72,CT+.0425,ZC2,null,.008);
    box(.12,.003,.022,std({color:'#1a1a1a',roughness:.8}),2.72,CT+.086,ZC2);
    const ts=put(new THREE.IcosahedronGeometry(.03,1),std({color:'#fbfbf9',roughness:.95}),2.72,CT+.1,ZC2);ts.scale.set(1.5,1,.6);ts.rotation.y=.3;
    // QRIS stand: clear acrylic with a plain white card, facing the customers
    const acr=std({color:'#ffffff',roughness:.05,transparent:true,opacity:.3,depthWrite:false});
    const qg=group(1.9,CT,ZC2-.01,0);box(.11,.008,.07,acr,0,.004,0,qg);
    const qs=group(0,.008,-.02,0,qg);qs.rotation.x=-.15;box(.11,.16,.004,acr,0,.08,0,qs);
    const card=put(new THREE.PlaneGeometry(.092,.135),std({color:'#fbfbf8',roughness:.5}),0,.085,.0025,qs);card.castShadow=false;
  });

  /* ---------- 6. kitchen: stainless sink with tap, hanging utensils, bowls and plates ---------- */
  sec('sink',()=>{
    // hide the flat placeholder slab that scene.js drew on the prep table
    world.traverse(o=>{const pr=o.isMesh&&o.geometry&&o.geometry.parameters;if(pr&&Math.abs((pr.width||0)-.5)<1e-3&&Math.abs((pr.height||0)-.03)<1e-3&&Math.abs((pr.depth||0)-.38)<1e-3&&Math.abs(o.position.x-1.8)<.02&&Math.abs(o.position.z+24.8)<.02)o.visible=false});
    const W1=.5,D1=.38,H1=.15,t=.008,sg=group(1.8,.88,-24.8);
    box(W1,t,D1,steelS,0,t/2,0,sg);
    box(W1,H1,t,steelS,0,H1/2,D1/2-t/2,sg);box(W1,H1,t,steelS,0,H1/2,-D1/2+t/2,sg);
    box(t,H1,D1-2*t,steelS,W1/2-t/2,H1/2,0,sg);box(t,H1,D1-2*t,steelS,-W1/2+t/2,H1/2,0,sg);
    for(const sz of [1,-1])box(W1+.016,.012,.02,steelS,0,H1,sz*D1/2,sg,.004);
    for(const sx of [1,-1])box(.02,.012,D1+.016,steelS,sx*W1/2,H1,0,sg,.004);
    const dr=put(new THREE.CircleGeometry(.028,20),std({color:'#3a3c3f',roughness:.4,metalness:.8}),0,t+.001,0,sg);dr.rotation.x=-PI/2;dr.castShadow=false;
    box(.07,.03,.045,std({color:'#e8c33a',roughness:.95}),W1/2+.07,.015,-.08,sg,.006);box(.07,.008,.045,std({color:'#2f7d3a',roughness:.9}),W1/2+.07,.034,-.08,sg,.003);
    // gooseneck tap behind the basin
    const tg=group(1.8,.88,-25.08);
    cyl(.022,.025,.02,20,steelS,0,.01,0,tg);cyl(.012,.012,.22,16,steelS,0,.13,0,tg);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0,.235,0),V(0,.31,.03),V(0,.325,.12),V(0,.28,.2),V(0,.225,.215)]),24,.0105,10,false),steelS,0,0,0,tg);
    cyl(.012,.012,.02,14,steelS,0,.218,.215,tg);
    const lv=box(.012,.012,.08,steelS,.018,.19,-.03,tg,.004);lv.rotation.x=.35;
  });
  sec('utensils',()=>{
    const X=3.12,Y=1.6,z0=-24.45,z1=-25.75;
    const rail=cyl(.007,.007,z0-z1,12,steelS,X,Y,(z0+z1)/2);rail.rotation.x=PI/2;
    for(const z of [z0+.03,z1-.03]){const so=cyl(.006,.006,.08,8,steelS,X+.04,Y,z);so.rotation.z=PI/2;cyl(.016,.016,.006,12,steelS,XR-.003,Y,z).rotation.z=PI/2}
    const handleM=std({color:'#1c1c1c',roughness:.6}),woodH=std({color:'#8a5a34',map:woodTex,roughness:.6});
    const zs=[-24.6,-24.79,-24.97,-25.14,-25.32,-25.5,-25.66];const hooks=[];
    zs.forEach(z=>hooks.push({p:[X,Y-.012,z],r:[0,PI/2,0]}));
    inst(new THREE.TorusGeometry(.011,.0018,5,14),steelS,hooks,false);
    const top=Y-.024;
    // ladle
    cyl(.005,.005,.28,8,steelS,X,top-.14,zs[0]);{const b=put(new THREE.SphereGeometry(.045,16,8,0,PI*2,PI/2,PI/2),steelS,X-.005,top-.3,zs[0]);b.rotation.z=PI/2;b.material=steelS}
    // turner
    cyl(.007,.007,.17,8,handleM,X,top-.085,zs[1]);box(.004,.1,.08,steelS,X,top-.22,zs[1],null,.0015);
    // whisk
    cyl(.008,.008,.12,10,woodH,X,top-.06,zs[2]);{const wg=new THREE.TorusGeometry(.028,.0014,4,24);for(let k=0;k<4;k++){const w=put(wg,steelS,X,top-.19,zs[2]);w.scale.set(1,2.3,1);w.rotation.y=k*PI/4;w.castShadow=false}}
    // slotted spoon
    cyl(.005,.005,.24,8,steelS,X,top-.12,zs[3]);{const sp=put(new THREE.SphereGeometry(.035,14,8),steelS,X-.004,top-.27,zs[3]);sp.scale.set(.25,1.25,1)}
    // wire strainer
    {const gridT=tex(64,64,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);g.fillStyle='#fff';for(let i=0;i<w;i+=8){g.fillRect(i,0,2,h);g.fillRect(0,i,w,2)}},[6,3],false);
      const meshM=std({color:'#d0d3d6',roughness:.35,metalness:.85,alphaMap:gridT,alphaTest:.5,side:THREE.DoubleSide});
      cyl(.006,.006,.16,8,woodH,X,top-.08,zs[4]);const ring=put(new THREE.TorusGeometry(.06,.003,6,28),steelS,X,top-.22,zs[4]);ring.rotation.y=PI/2;
      const bw=put(new THREE.SphereGeometry(.058,16,8,0,PI*2,PI/2,PI/2),meshM,X-.002,top-.22,zs[4]);bw.rotation.z=PI/2;bw.castShadow=false}
    // tongs
    for(const s of [1,-1]){const a=box(.004,.24,.014,steelS,X,top-.12,zs[5]+s*.012,null,.002);a.rotation.x=s*.06}
    // small spatula with wooden handle
    cyl(.007,.007,.15,8,woodH,X,top-.075,zs[6]);box(.004,.09,.06,steelS,X,top-.195,zs[6],null,.0015);
  });
  sec('dishes',()=>{
    const plateGeo=lathe([[0,0],[.065,0],[.07,.004],[.095,.008],[.11,.017],[.113,.02],[.108,.02],[.093,.011],[.068,.009],[0,.009]],24);
    const bowlGeo=lathe([[0,0],[.035,0],[.037,.004],[.06,.02],[.074,.048],[.076,.052],[.071,.05],[.056,.022],[0,.008]],24);
    const pl=[],bw=[],cream=['#ffffff','#f6f3ea','#fbfaf6'];
    const pStack=(x,y,z,n,s)=>{for(let j=0;j<n;j++)pl.push({p:[x,y+j*.0125*s,z],ry:rr(0,6),s,c:cream[j%3]})};
    const bStack=(x,y,z,n,s,c)=>{for(let j=0;j<n;j++)bw.push({p:[x,y+j*.022*s,z],ry:rr(0,6),s,c:c||cream[j%3]})};
    // upper wooden shelf above the stove (top y 2.135)
    pStack(3.03,2.136,-22.15,8,1);bStack(3.03,2.136,-22.5,4,1);bStack(3.03,2.136,-22.78,3,1,'#dfe8e0');pStack(3.03,2.136,-23.02,5,.75);
    // blue rack by the back wall (free shelves, tops y 1.165 and 1.615)
    pStack(-.55,1.166,-25.95,7,1);bStack(-.27,1.166,-25.95,4,1);bStack(-.04,1.166,-25.95,3,.9,'#e9e4d6');
    bStack(-.53,1.616,-25.95,3,1.28);pStack(-.18,1.616,-25.95,6,.75);
    inst(plateGeo,ceramic,pl);inst(bowlGeo,ceramic,bw);
  });

  /* ---------- 7. anti-fatigue rubber mat on the floor behind the counter ---------- */
  sec('mat',()=>{
    const draw=(dark,hole)=>(g,w,h)=>{g.fillStyle=dark;g.fillRect(0,0,w,h);const nx=24,ny=8,cw=w/nx,ch=h/ny;g.fillStyle=hole;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){rrect(g,i*cw+cw*.2+(j%2?cw*.5:0)-(j%2&&i===nx-1?cw:0),j*ch+ch*.2,cw*.6,ch*.6,cw*.18);g.fill()}g.strokeStyle=hole;g.lineWidth=6;g.strokeRect(3,3,w-6,h-6)};
    const mT=tex(512,192,(g,w,h)=>{draw('#1d1d1e','#0a0a0a')(g,w,h);speckle(g,w,h,3000,['#333','#000'],.25,2)},[1,1]);
    const bT=tex(512,192,draw('#ffffff','#202020'),[1,1],false);
    clampT(mT);clampT(bT);
    box(1.8,.014,.6,std({map:mT,bumpMap:bT,bumpScale:2,roughness:.92}),1.2,.022,-20.98,null,.006);
  });
}

function mod_lighting(ctx){
  const {THREE,scene,world,camera,small,RH}=ctx;
  if(!THREE||!scene||!world)return;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  const H=(typeof RH==='number')?RH:3.2;
  // deterministic local random so the module does not disturb the scene's seeded rnd()
  let sd=7919;const rn=()=>(sd=sd*16807%2147483647)/2147483647;
  const st={hour:7.8,night:0,day:1,sunF:0};
  const tick=[];   // per-frame updaters
  const timed=[];  // (hour,night) updaters

  const canvasTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t};
  const add=(o,p)=>{(p||world).add(o);return o};

  /* ---------- shared soft textures ---------- */
  let haloT=null,dotT=null,steamT=null;
  try{
    haloT=canvasTex(128,128,(g,w,h)=>{const r=w/2,gr=g.createRadialGradient(r,r,0,r,r,r);
      gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.08,'rgba(255,255,255,.75)');gr.addColorStop(.22,'rgba(255,255,255,.32)');
      gr.addColorStop(.45,'rgba(255,255,255,.10)');gr.addColorStop(.75,'rgba(255,255,255,.025)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
    dotT=canvasTex(32,32,(g,w,h)=>{const r=w/2,gr=g.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.35,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
    steamT=canvasTex(128,256,(g,w,h)=>{g.clearRect(0,0,w,h);
      // a wavy column of soft blobs, densest at the bottom, fading and widening upwards
      for(let i=0;i<46;i++){const f=i/46,y=h*(.92-f*.84),x=w/2+Math.sin(f*7.5+.6)*w*.13*f+(rn()-.5)*w*.08,r=w*(.10+f*.22)*(.7+rn()*.5);
        const gr=g.createRadialGradient(x,y,0,x,y,r);const a=(.16*(1-f*.7))*(.6+rn()*.6);gr.addColorStop(0,`rgba(255,255,255,${a.toFixed(3)})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)}
      const fade=g.createLinearGradient(0,0,0,h);fade.addColorStop(0,'rgba(0,0,0,1)');fade.addColorStop(.25,'rgba(0,0,0,.4)');fade.addColorStop(.85,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)');
      g.globalCompositeOperation='destination-out';g.fillStyle=fade;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over'});
  }catch(e){console.warn('mod_lighting textures',e)}

  /* ---------- (1) warm interior fill under the track lights + one shadowed kasir spot ---------- */
  const fills=[];
  try{
    // track heads sit at x=+-1.1, y=RH-.11, z=-11.8,-13.5 ... -25.4; fills hang ~0.65 m below them, between heads (keeps the PVC ceiling free of hot spots)
    const fp=small?[[-1.1,-14.35],[1.1,-19.45]]:[[-1.1,-12.65],[1.1,-16.05],[-1.1,-19.45],[1.1,-22.85]];
    fp.forEach(([x,z])=>{const l=new THREE.PointLight('#ffcf98',0,small?7:5.5,2);l.position.set(x,H-.75,z);l.castShadow=false;add(l);fills.push(l)});
    timed.push((h,n)=>{const k=small?1.6:1;fills.forEach(l=>l.intensity=(.25+3.2*n)*k)});
  }catch(e){console.warn('mod_lighting fills',e)}
  try{
    if(!small){
      // the only new shadow caster: a narrow warm spot over the front run of the kasir counter (ZK=-20.3)
      const ks=new THREE.SpotLight('#ffd2a0',0,7,.62,.85,1.8);ks.position.set(.35,H-.1,-19.55);ks.target.position.set(.15,.95,-20.45);
      ks.castShadow=true;ks.shadow.mapSize.set(512,512);ks.shadow.bias=-.0006;ks.shadow.normalBias=.02;ks.shadow.camera.near=.3;ks.shadow.camera.far=7;
      add(ks);add(ks.target);
      timed.push((h,n)=>{ks.intensity=2.5+9*n});
    }
  }catch(e){console.warn('mod_lighting kasir spot',e)}

  /* ---------- (2) cheap daylight bounce: paving bounce in the yard, doorway spill, warm ground hemi ---------- */
  try{
    // both sit just under the floor plane: up-facing paving gets nothing (no hot spot), while table undersides,
    // chair seats, the roof soffit and the ceiling receive the upward bounce. No shadows, so the slab does not block them.
    const yb=new THREE.PointLight('#f0d9bb',0,7.5,2);yb.position.set(0,-.25,-5.6);add(yb);
    let db=null;if(!small){db=new THREE.PointLight('#eadcc6',0,6,2);db.position.set(1.4,-.2,-11.9);add(db)}
    const bh=new THREE.HemisphereLight('#fff1e0','#a88f72',0);bh.position.set(0,1,0);scene.add(bh);
    timed.push((h,n)=>{const s=st.sunF;yb.intensity=2.8*s;if(db)db.intensity=1.8*s;bh.intensity=.03+.11*st.day})
  }catch(e){console.warn('mod_lighting bounce',e)}

  /* ---------- (3) dust motes in the yard and the doorway, lit where the sun actually reaches ---------- */
  try{
    const N=small?220:380,NY=small?200:340;
    const base=new Float32Array(N*3),pos=new Float32Array(N*3),col=new Float32Array(N*3),ph=new Float32Array(N*4);
    for(let i=0;i<N;i++){let x,y,z;
      if(i<NY){x=-3.0+rn()*6.0;y=.25+rn()*3.0;z=-1.2-rn()*9.4}   // yard + teras under the roofs
      else{x=.15+rn()*2.9;y=.3+rn()*1.9;z=-10.95-rn()*1.4}     // just inside the open half of the doorway
      base[i*3]=x;base[i*3+1]=y;base[i*3+2]=z;pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;
      ph[i*4]=rn()*6.283;ph[i*4+1]=.15+rn()*.35;ph[i*4+2]=.04+rn()*.08;ph[i*4+3]=rn();col[i*3]=col[i*3+1]=col[i*3+2]=.2}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.8,-6.5),9);
    const m=new THREE.PointsMaterial({size:small?.026:.02,map:dotT,color:'#fff0d4',vertexColors:true,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
    const pts=new THREE.Points(g,m);pts.frustumCulled=true;pts.renderOrder=2;pts.userData.noAO=true;add(pts);
    // sun direction in world-local coordinates (world is mirrored on x)
    let sunL=null;scene.traverse(o=>{if(!sunL&&o.isDirectionalLight&&o.castShadow)sunL=o});
    const d=new THREE.Vector3(),dn=new THREE.Vector3(),ld=new THREE.Vector3(0,-1,0);let chk=1;
    const lit=(x,y,z)=>{ // 1 = direct sun, .35 = through the canvas sail, 0 = shaded
      if(d.y<.03)return 0;
      if(z<-10.8){ // inside: only through the open right half of the doorway (x 0..3.2, below the 2.24 m door head)
        if(d.z<=1e-4)return 0;const td=(-10.85-z)/d.z,px=x+d.x*td,py=y+d.y*td;if(!(px>0&&px<3.2&&py<2.24))return 0}
      {const te=(2.72-y)/d.y;if(te>0){const ex=x+d.x*te,ez=z+d.z*te;if(ez<=-9.8&&ez>=-10.85&&Math.abs(ex)<3.3)return 0}} // building eave
      if(Math.abs(d.x)>1e-4){const tw=(Math.sign(d.x)*3.27-x)/d.x;if(tw>0){const wy=y+d.y*tw,wz=z+d.z*tw;if(wy<2.6&&wz<0&&wz>-10.9)return 0}}
      if(d.z<0&&z>-10.8){const tf=(-10.85-z)/d.z;if(tf>0&&y+d.y*tf<3.2&&Math.abs(x+d.x*tf)<3.3)return 0}
      const tr=(3.45-y)/d.y,qx=x+d.x*tr,qz=z+d.z*tr;if(Math.abs(qx)>3.4)return 1;
      if(qz<=-2&&qz>=-9.9)return 0;if(qz>-2&&qz<4.9)return .35;return 1};
    const relight=(force)=>{
      if(!sunL)return;dn.copy(sunL.position);if(sunL.target)dn.sub(sunL.target.position);if(dn.lengthSq()<1e-6)return;dn.normalize();dn.x=-dn.x;
      if(!force&&dn.dot(ld)>.99995)return;ld.copy(dn);d.copy(dn);
      for(let i=0;i<N;i++){const L=lit(base[i*3],base[i*3+1],base[i*3+2]);const v=.16+L*1.15*(.6+ph[i*4+3]*.6);col[i*3]=col[i*3+1]=col[i*3+2]=v}
      g.attributes.color.needsUpdate=true};
    timed.push((h,n)=>{m.opacity=.55*sstep(.0,.6,st.day)*(.35+.65*st.sunF);pts.visible=m.opacity>.01;if(pts.visible)relight(false)});
    tick.push((dt,t)=>{if(!pts.visible)return;chk-=dt;if(chk<=0){chk=.3;relight(false)}
      for(let i=0;i<N;i++){const a=ph[i*4],sp=ph[i*4+1],amp=ph[i*4+2],k=i*3;
        let y=base[k+1]+((t*.018*sp+ph[i*4+3])%1)*.5-.25;   // slow drift up/down band
        pos[k]=base[k]+Math.sin(t*sp+a)*amp*2.2;pos[k+1]=y+Math.sin(t*sp*1.3+a*2.1)*amp;pos[k+2]=base[k+2]+Math.cos(t*sp*.8+a)*amp*2.2}
      g.attributes.position.needsUpdate=true});
  }catch(e){console.warn('mod_lighting motes',e)}

  /* ---------- (4) steam wisps over the coffee cups ---------- */
  try{
    // cup(x,y,z) calls in scene.js; coffee surface at y+.078
    const cups=[[-1.18,.737,-4.90],[-1.40,.737,-4.82],[1.95,.76,-4.98],[-1.28,.76,-9.34],[-1.18,.76,-8.64],[-2.75,.76,-17.45],[-2.8,.76,-13.1],[2.85,.76,-12.85]];
    const per=small?2:3,wisps=[];
    cups.forEach(([x,y,z],ci)=>{for(let j=0;j<per;j++){
      const mm=new THREE.SpriteMaterial({map:steamT,color:'#ffffff',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
      const s=new THREE.Sprite(mm);s.center.set(.5,.08);s.renderOrder=3;s.userData.noAO=true;s.position.set(x,y+.085,z);add(s);
      wisps.push({s,mm,x,y:y+.085,z,life:(j/per+ci*.37)%1,rate:.22+rn()*.12,sw:rn()*6.283,rot:(rn()-.5)*.6})}});
    let gain=.13;
    timed.push((h,n)=>{gain=.10+.08*n});
    tick.push((dt,t)=>{for(const w of wisps){w.life=(w.life+dt*w.rate)%1;const L=w.life;
      const a=Math.sin(Math.PI*L);w.mm.opacity=gain*a*a;
      w.s.position.set(w.x+Math.sin(t*.9+w.sw)*.012*L,w.y+L*.05,w.z+Math.cos(t*.7+w.sw)*.01*L);
      w.s.scale.set(.05+L*.07,.12+L*.12,1);w.mm.rotation=w.rot*L+Math.sin(t*.6+w.sw)*.12}});
  }catch(e){console.warn('mod_lighting steam',e)}

  /* ---------- (5) night halos: track lights, teras bulbs, neon box, solar lamp ---------- */
  try{
    const halos=[];
    const mk=(col,size,pull)=>{const mm=new THREE.SpriteMaterial({map:haloT,color:col,transparent:true,opacity:0,depthWrite:false,depthTest:true,blending:THREE.AdditiveBlending,fog:false});return {mm,size,pull}};
    const trackK=mk('#ffcf94',.34,.12),terasK=mk('#ffc77e',.55,.18),neonK=mk('#fff2dc',1.75,.65),lampK=mk('#fff4e2',.7,.2);
    const place=(k,x,y,z)=>{const s=new THREE.Sprite(k.mm);s.scale.set(k.size,k.size,1);s.position.set(x,y,z);s.visible=false;s.renderOrder=4;s.userData.noAO=true;add(s);halos.push({s,ax:x,ay:y,az:z,pull:k.pull})};
    for(const x of [-1.1,1.1])for(let z=-11.8;z>-25.7;z-=1.7)place(trackK,x,H-.19,z);   // under each track head (RH-.11), kept below the ceiling
    for(const x of [-2,0,2])place(terasK,x,2.62,-9.3);
    place(neonK,2.62,3.45,4.88);place(lampK,2.6,4.22,4.85);
    let on=false;
    timed.push((h,n)=>{trackK.mm.opacity=.5*n;terasK.mm.opacity=.6*n;neonK.mm.opacity=.42*n;lampK.mm.opacity=.5*n;const v=n>.02;if(v!==on){on=v;halos.forEach(o=>o.s.visible=v)}});
    // pull each halo a little toward the camera so it never slices through its own fixture
    const cl=new THREE.Vector3(),dv=new THREE.Vector3();
    tick.push(()=>{if(!on||!camera)return;cl.copy(camera.position);world.worldToLocal(cl);
      for(const o of halos){dv.set(cl.x-o.ax,cl.y-o.ay,cl.z-o.az);const len=dv.length();if(len<1e-3)continue;const p=Math.min(o.pull,len*.3);o.s.position.set(o.ax+dv.x/len*p,o.ay+dv.y/len*p,o.az+dv.z/len*p)}});
  }catch(e){console.warn('mod_lighting halos',e)}

  /* ---------- wiring ---------- */
  const apply=(hour,night)=>{
    const h=Number.isFinite(hour)?hour:st.hour,n=clamp(Number.isFinite(night)?night:st.night,0,1);
    st.hour=h;st.night=n;st.day=1-n;st.sunF=sstep(7.6,9.2,h)*(1-sstep(16.9,18.3,h));
    for(const f of timed){try{f(h,n)}catch(e){}}};
  try{apply(7.8,0)}catch(e){}
  try{if(typeof ctx.onTime==='function')ctx.onTime((h,n)=>apply(h,n))}catch(e){console.warn('mod_lighting onTime',e)}
  try{if(typeof ctx.onFrame==='function')ctx.onFrame((dt,t)=>{for(const f of tick){try{f(dt||0,t||0)}catch(e){}}})}catch(e){console.warn('mod_lighting onFrame',e)}
}

  try{mod_materials(ctx)}catch(e){console.warn('modul materials gagal:',e)}
  try{mod_environment(ctx)}catch(e){console.warn('modul environment gagal:',e)}
  try{mod_yard(ctx)}catch(e){console.warn('modul yard gagal:',e)}
  try{mod_interior(ctx)}catch(e){console.warn('modul interior gagal:',e)}
  try{mod_lighting(ctx)}catch(e){console.warn('modul lighting gagal:',e)}
  /* ---------- time of day ---------- */
  const KEYS=[
    {h:7.6,el:6, az:95, tb:7,ry:1.6,exp:.5, sun:3.2,hemi:.35,fog:'#e7d7bf',night:0},
    {h:9.5,el:28,az:80, tb:6,ry:1.3,exp:.48,sun:4.2,hemi:.4, fog:'#d9e1e4',night:0},
    {h:12.5,el:72,az:20,tb:5,ry:1.1,exp:.45,sun:4.8,hemi:.45,fog:'#d7e3ea',night:0},
    {h:15.5,el:38,az:-60,tb:6,ry:1.3,exp:.48,sun:4.2,hemi:.4,fog:'#e1dfd6',night:0},
    {h:17.6,el:4,az:-82,tb:9,ry:2.2,exp:.55,sun:2.4,hemi:.3, fog:'#e3b996',night:.3},
    {h:18.7,el:-5,az:-90,tb:10,ry:2.6,exp:.85,sun:.2,hemi:.12,fog:'#4b4c63',night:.85},
    {h:22.3,el:-18,az:-110,tb:10,ry:2.6,exp:1.1,sun:0,hemi:.06,fog:'#0e1322',night:1}];
  const ca=new THREE.Color(),cb=new THREE.Color();let curNight=0;
  const hasEI=('environmentIntensity' in scene);
  function setTime(hr){
    let i=0;while(i<KEYS.length-2&&hr>KEYS[i+1].h)i++;
    const a=KEYS[i],b=KEYS[i+1],t=THREE.MathUtils.clamp((hr-a.h)/(b.h-a.h),0,1),s=t*t*(3-2*t),L=(k)=>a[k]+(b[k]-a[k])*s;
    const el=THREE.MathUtils.degToRad(L('el')),az=THREE.MathUtils.degToRad(L('az'));
    sunDir.setFromSphericalCoords(1,Math.PI/2-el,az);
    su.sunPosition.value.copy(sunDir);su.turbidity.value=L('tb');su.rayleigh.value=L('ry');
    sun.position.copy(sunDir).multiplyScalar(70).add(sun.target.position);
    sun.intensity=L('sun')*Math.max(0,Math.min(1,sunDir.y*6));
    sun.color.setHSL(.09,.6,THREE.MathUtils.lerp(.62,.95,Math.min(1,Math.max(0,sunDir.y*2.2))));
    hemi.intensity=L('hemi');renderer.toneMappingExposure=L('exp');
    scene.fog.color.copy(ca.set(a.fog).lerp(cb.set(b.fog),s));
    const n=L('night');curNight=n;
    stars.material.opacity=Math.max(0,n-.55)*2;
    signFace.emissiveIntensity=n*.75;neonLight.intensity=n*4;lampMat.emissiveIntensity=n*3;
    banM.emissiveIntensity=n*.25;bulbM.emissiveIntensity=n*2.5;terasLamp.intensity=n*10;
    spotMs.forEach(m=>m.emissiveIntensity=n*5);roomLampA.intensity=roomLampB.intensity=1+n*16;if(window.__madyaSpot)window.__madyaSpot.intensity=18+n*30;kasirLamp.intensity=1.5+n*12;
    for(const f of timeHooks){try{f(hr,n)}catch(e){}}
    hemi.color.set(n>.5?'#41507f':'#bcd6ff');moon.intensity=n*.9;hemi.intensity+=n*.12;
    if(Math.abs(hr-lastEnvH)>.6){lastEnvH=hr;su2.sunPosition.value.copy(sunDir);su2.turbidity.value=su.turbidity.value;su2.rayleigh.value=su.rayleigh.value;const rt=pmrem.fromScene(envScene,0,.1,3000);if(envRT)envRT.dispose();envRT=rt;scene.environment=rt.texture;
      const ei=Math.max(.12,1-n*.88);if(hasEI)scene.environmentIntensity=ei;else for(const k in Mt)Mt[k].envMapIntensity=ei}
  }

  /* ---------- camera path ---------- */
  const CAM=[
    {p:0,  pos:V(-11,8.5,15.5),tg:V(7.5,0,-7.5)},
    {p:.15,pos:V(.25,1.6,-2.5), tg:V(.1,1.15,-10.5)},
    {p:.31,pos:V(.6,1.45,-15.2),tg:V(-.2,2.3,-10.9)},
    {p:.49,pos:V(-2.2,1.65,-15.2),tg:V(1.2,1.0,-21.4)},
    {p:.66,pos:V(1.9,1.25,-14.3),tg:V(-1.5,.8,-16.8)},
    {p:.74,pos:V(.4,1.7,-11.8),tg:V(.4,1.5,-6)},
    {p:.78,pos:V(.4,1.8,-9.2),  tg:V(.2,1.4,-3)},
    {p:.86,pos:V(.9,2.1,12.5), tg:V(-.3,1.4,-8)},
    {p:1,  pos:V(-16,28,10),    tg:V(4.5,0,-14)}];
  if(small){CAM[0].pos.set(-14,15,21.5);CAM[0].tg.set(.6,0,-10);CAM[1].pos.set(.4,1.7,-1.6);CAM[8].pos.set(.8,2.3,14.5);CAM[9].pos.set(-12,36,12)}
  CAM.forEach(c=>{c.pos.x*=-1;c.tg.x*=-1});
  const camPos=CAM[0].pos.clone(),camTg=CAM[0].tg.clone(),wantP=new THREE.Vector3(),wantT=new THREE.Vector3();
  function camAt(p){let i=0;while(i<CAM.length-2&&p>CAM[i+1].p)i++;const a=CAM[i],b=CAM[i+1];let t=THREE.MathUtils.clamp((p-a.p)/(b.p-a.p),0,1);t=t*t*(3-2*t);wantP.lerpVectors(a.pos,b.pos,t);wantT.lerpVectors(a.tg,b.tg,t)}

  /* ---------- hand-written labels anchored to the model ---------- */
  const LBL=[['neon',V(2.62,4.15,4.88),[1,6]],['parkir',V(-2.45,1.5,2.0),[1,6]],['terpal',V(0,3.25,-4.2),[1,6]],['teras',V(1.4,3.2,-9.3),[5,6]],['rak',V(-.4,2.95,-11.15),[2,6]],['kasir',V(1.2,1.7,-21.6),[3,6]],['mandi',V(-2.3,3.5,-28.6),[6]],['mushola',V(1.6,3.5,-28.6),[6]],['jalan',V(4.4,.4,-18),[6]],['sawah',V(-1,.4,-38),[6]]];
  LBL.forEach(l=>l[1].x*=-1);
  const labs=LBL.map(([k])=>document.querySelector(`[data-lab="${k}"]`));
  const tmp=new THREE.Vector3();
  function stageOf(p){const br=[0,.07,.22,.40,.58,.76,.92];let s=0;br.forEach((b,k)=>{if(p>=b)s=k});return s}
  function labels(p){const st=stageOf(p),w=canvas.clientWidth,h=canvas.clientHeight;
    LBL.forEach(([k,v,stages],i)=>{const el=labs[i];if(!el)return;tmp.copy(v).project(camera);const vis=stages.includes(st)&&tmp.z<1&&Math.abs(tmp.x)<.94&&Math.abs(tmp.y)<.9;
      el.classList.toggle('on',vis);if(vis)el.style.transform=`translate(${((tmp.x*.5+.5)*w).toFixed(1)}px,${((-tmp.y*.5+.5)*h).toFixed(1)}px)`})}

  /* ---------- render ---------- */
  let composer=null,bloom=null;
  if(EffectComposer){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));if(GTAOPass){try{const ao=new GTAOPass(scene,camera,canvas.clientWidth||1280,canvas.clientHeight||720);ao.output=GTAOPass.OUTPUT.Default;ao.blendIntensity=.75;ao.updateGtaoMaterial({radius:.3,distanceExponent:1.5,thickness:1.2,scale:1,samples:12,distanceFallOff:1,screenSpaceRadius:false});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:16});composer.addPass(ao);window.__madyaAO=ao}catch(e){console.warn('GTAO gagal',e)}}bloom=new UnrealBloomPass(new THREE.Vector2(256,256),0,.55,.85);composer.addPass(bloom);composer.addPass(new OutputPass())}
  function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);composer&&composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  const clock=new THREE.Clock();let spin=0,px=0,py=0,tt=0;const right=new THREE.Vector3(),fwd=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function frame(){
    if(M.token!==token){ro.disconnect();try{composer&&composer.dispose&&composer.dispose()}catch(e){}renderer.dispose();try{renderer.forceContextLoss()}catch(e){}return}
    requestAnimationFrame(frame);
    const dt=Math.min(clock.getDelta(),.05);tt+=dt;
    if(!M.sceneVisible||document.hidden)return;
    const p=M.progress||0;
    setTime(7.8+14.4*p);camAt(p);
    const k=1-Math.pow(.002,dt);camPos.lerp(wantP,k);camTg.lerp(wantT,k);
    px+=((M.pointer.x||0)-px)*Math.min(1,dt*2.5);py+=((M.pointer.y||0)-py)*Math.min(1,dt*2.5);
    fwd.subVectors(camTg,camPos).normalize();right.crossVectors(fwd,up).normalize();
    const amp=camPos.y>6?.7:.16;camera.position.copy(camPos).addScaledVector(right,px*amp).addScaledVector(up,-py*amp*.5);camera.lookAt(camTg);
    M.energy=(M.energy||0)*Math.pow(.3,dt);spin+=dt*(3.4+M.energy*14);fans.forEach((f,i)=>f.rotation.y=spin*(i?1.07:1));fanHeads.forEach((h,i)=>h.rotation.y=Math.sin(tt*.5+i*1.7)*.6);
    sails.forEach((m,si)=>{const pa=m.geometry.attributes.position,b=m.geometry.userData.base;for(let i=0;i<pa.count;i++)pa.setY(i,b[i*2]+Math.sin(tt*1.6+pa.getX(i)*.9+pa.getZ(i)*.6+si)*b[i*2+1]*.5);pa.needsUpdate=true});
    for(const f of frameHooks){try{f(dt,tt)}catch(e){}}
    if(bloom)bloom.strength=curNight*.55;
    if(window.__madyaAO)window.__madyaAO.enabled=camPos.y<6;
    const cut=THREE.MathUtils.smoothstep(p,.93,.99);roofM.opacity=1-cut;ceil.material.opacity=1-cut;roof.visible=ceil.visible=cut<.985;roof.castShadow=cut<.5;
    labels(p);
    composer?composer.render():renderer.render(scene,camera);
  }
  setTime(7.8);camAt(0);camera.position.copy(camPos);camera.lookAt(camTg);
  composer?composer.render():renderer.render(scene,camera);
  canvas.classList.add('on');M.glReady=true;
  frame();
}
boot().catch(e=>{console.warn('Adegan 3D tidak jalan, memakai foto:',e);});
