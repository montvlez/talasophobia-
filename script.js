const cont = document.getElementById('escena');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x01121b, 0.019);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 500);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
cont.appendChild(renderer.domElement);

const time = { value: 0 };
const vert = `varying vec2 vUv; varying vec3 vP;
void main(){vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// ---------- Agua y rayos de luz ----------
scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { time }, vertexShader: vert,
  fragmentShader: `uniform float time; varying vec3 vP;
  void main(){
    vec3 d=normalize(vP); float a=atan(d.z,d.x);
    vec3 c=mix(vec3(.004,.04,.08),vec3(.02,.16,.23),smoothstep(-.8,.05,d.y));
    c=mix(c,vec3(.06,.48,.50),smoothstep(.05,.7,d.y));
    c=mix(c,vec3(.45,.92,.85),smoothstep(.7,1.,d.y));
    float r=sin(a*11.+time*.25)*sin(a*23.-time*.18)*sin(a*5.+time*.1);
    c+=vec3(.08,.3,.27)*max(r,0.)*smoothstep(-.1,.9,d.y);
    gl_FragColor=vec4(c*mix(.28,.62,smoothstep(-.2,1.,d.y)),1.);
  }`
})));

// ---------- El ojo ----------
const ojoU = { time, mirada: { value: new THREE.Vector2() }, abierto: { value: 1 } };
const ojo = new THREE.Mesh(new THREE.PlaneGeometry(105, 105), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: ojoU, vertexShader: vert,
  fragmentShader: `uniform float time, abierto; uniform vec2 mirada; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  void main(){
    vec2 p=(vUv-.5)*2.;
    float r=length(p*vec2(1.,.9)), g=n(p*7.), g2=n(p*28.);
    float borde=.86+.12*n(p*4.+time*.06);
    // piel
    float pliegue=sin(r*55.+g*6.);
    vec3 col=mix(vec3(.55,.17,.05),vec3(.09,.07,.07),smoothstep(-.4,.6,p.y));
    col*=.65+.22*pliegue+.4*g2;
    col+=vec3(.35,.16,.03)*pow(g2,5.);
    // globo
    float R=.55;
    float alto=sqrt(max(R*R-p.x*p.x,0.))*abierto;
    if(r<R && abs(p.y)<alto){
      vec2 q=p-mirada*.05; float d=length(q);
      vec2 dir=q/max(d,.001);
      float fibra=n(dir*38.+d*5.)*.7+n(dir*80.-d*11.)*.5;
      vec3 iris=mix(vec3(.55,.33,.07),vec3(.08,.45,.40),smoothstep(.17,.4,d+q.y*.25));
      iris*=.45+fibra*.9;
      iris=mix(iris,vec3(.02,.1,.11),smoothstep(.43,.54,d));
      float pup=length((p-mirada*.11)*vec2(1.12,.95));
      float lat=.19+.012*sin(time*1.3);
      col=mix(vec3(.005,.02,.03),iris,smoothstep(lat,lat+.025,pup));
      col+=vec3(.6,.95,.9)*smoothstep(.04,0.,length(p-vec2(.15,.19)));
      col*=1.-.7*smoothstep(alto-.14,alto,abs(p.y));
    } else if(r<R){
      float techo=sqrt(max(R*R-p.x*p.x,0.));
      float filo=smoothstep(.035,0.,abs(abs(p.y)-alto));
      col*=.5+.3*sin((abs(p.y)-alto)/max(techo,.01)*16.+g*3.);
      col+=vec3(.22,.09,.04)*filo*(1.-abierto);
    } else col*=.3+.7*smoothstep(R,R+.11,r);
    col*=.55*(1.-.5*smoothstep(.45,.95,r));
    col=mix(col,vec3(.004,.06,.085),.18+.65*smoothstep(.45,1.,r));
    gl_FragColor=vec4(col,smoothstep(borde,borde-.28,r));
  }`
}));
ojo.position.set(-14, 14, -110);
ojo.lookAt(0, 0, 0);
scene.add(ojo);

// ---------- Tentáculos ----------
scene.add(new THREE.HemisphereLight(0x3fb8b0, 0x000205, 0.55));
const piel = new THREE.MeshStandardMaterial({ color: 0x7a2c14, roughness: 0.65 });
const ventosa = new THREE.MeshStandardMaterial({ color: 0xb8674a, roughness: 0.5 });
const tentaculos = [];
function tentaculo(puntos, grosor) {
  const base = new THREE.Vector3(...puntos[0]);
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p).sub(base)));
  const grupo = new THREE.Group();
  grupo.position.copy(base);
  const SEG = 80, LADOS = 12;
  const geo = new THREE.TubeGeometry(curva, SEG, grosor, LADOS);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, c = curva.getPointAt(t), s = 1 - t * 0.93;
    for (let j = 0; j <= LADOS; j++) {
      const k = i * (LADOS + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(s).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
    if (i % 4 === 2 && t < 0.92) {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(grosor * s * 0.4, grosor * s * 0.14, 8, 16), ventosa);
      const haciaMi = base.clone().add(c).negate().normalize();
      aro.position.copy(c).addScaledVector(haciaMi, grosor * s);
      aro.lookAt(aro.position.clone().add(haciaMi).add(base));
      grupo.add(aro);
    }
  }
  geo.computeVertexNormals();
  grupo.add(new THREE.Mesh(geo, piel));
  scene.add(grupo);
  tentaculos.push(grupo);
}
tentaculo([[-24,-2,-42],[-34,8,-28],[-30,22,-18],[-22,20,-10]], 3);
tentaculo([[2,16,-48],[16,24,-40],[22,12,-36],[30,16,-28]], 2.4);
tentaculo([[-20,-14,-40],[-6,-26,-32],[12,-22,-34],[16,-10,-38]], 2.8);
tentaculo([[40,-40,-6],[30,-12,8],[36,4,2],[28,14,12]], 3);

// ---------- Cuatro estatuas esculpidas (se calculan una sola vez) ----------
const esculpir = `uniform float v; varying vec2 vUv;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
float el(vec3 p,vec3 r){float a=length(p/r); return a*(a-1.)/length(p/(r*r));}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float su(float a,float b,float k){float t=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,t)-k*t*(1.-t);}
float mapa(vec3 p){
  float giro=(v-1.5)*.22, c=cos(giro), s=sin(giro); p.xz=mat2(c,s,-s,c)*p.xz;
  vec3 m=vec3(abs(p.x),p.y,p.z);
  float d=el(p-vec3(0,.52,0),vec3(.43,.54,.44));              // cráneo
  d=su(d,el(p-vec3(0,.24,.1),vec3(.31,.34,.33)),.14);         // mandíbula
  d=su(d,el(m-vec3(.2,.38,.28),vec3(.13,.1,.12)),.1);         // pómulos
  d=su(d,cap(m,vec3(.04,.69,.4),vec3(.27,.68,.34),.045),.08); // cejas
  d=-su(-d,el(m-vec3(.17,.57,.44),vec3(.13,.085,.12)),.05);   // cuencas
  d=su(d,el(m-vec3(.17,.565,.33),vec3(.095,.062,.075)),.02);  // ojos
  d=su(d,cap(m,vec3(.17,.59,.39),vec3(.08,.575,.4),.018),.02);// párpados
  d=su(d,cap(p,vec3(0,.65,.4),vec3(0,.38,.51),.037),.07);     // nariz
  d=su(d,el(m-vec3(.04,.37,.47),vec3(.045,.035,.04)),.04);
  d=su(d,el(m-vec3(.05,.235,.4),vec3(.11,.032,.06)),.025);    // labios
  d=su(d,el(p-vec3(0,.17,.38),vec3(.11,.036,.06)),.025);
  d=su(d,cap(p,vec3(0,.25,-.05),vec3(0,-.35,-.08),.21),.1);   // cuello
  d=su(d,el(p-vec3(0,-.72,-.1),vec3(.98,.42,.46)),.22);       // hombros
  d=su(d,el(p-vec3(0,-1.15,-.06),vec3(.66,.65,.44)),.2);
  float tela=smoothstep(-.35,-.7,p.y);
  d-=tela*.035*sin((p.x*1.3+p.y)*22.+n(p*3.)*4.);             // pliegues
  float pelo=el(p-vec3(0,.64,-.1),vec3(.53,.52,.48));
  pelo=max(pelo,-el(p-vec3(0,.43,.34),vec3(.38,.44,.36)));
  pelo-=.055*sin(p.x*27.+n(p*6.)*5.)*sin(p.y*25.)*sin(p.z*23.)+.02;
  d=su(d,pelo,.04);
  if(v<.5||v>2.5) for(int i=0;i<13;i++){ float a=float(i)*.262;  // corona
    vec3 q=p-vec3(cos(a)*.47,.72+sin(a)*.38,.08);
    d=su(d,el(q,vec3(.07,.11,.045)),.02); }
  if(v>.5){ vec3 rot=vec3(v<1.5?-.27:v<2.5?.3:.22, v<2.5?.52:.78, .36); // roturas
    float hueco=length(p-rot)-(v<2.5?.2:.27)-.09*n(p*11.);
    d=max(d,-hueco);
    d=min(d,max(el(p-vec3(0,.5,0),vec3(.31,.42,.31)),-length(p-rot-vec3(0,0,-.06))+.08)); }
  return d+.012*n(p*18.)+.006*n(p*55.)-.01;                   // piedra erosionada
}
vec3 normal(vec3 p){vec2 e=vec2(.004,0); return normalize(vec3(mapa(p+e.xyy)-mapa(p-e.xyy),mapa(p+e.yxy)-mapa(p-e.yxy),mapa(p+e.yyx)-mapa(p-e.yyx)));}
void main(){
  vec2 uv=(vUv-.5)*vec2(2.25,3.); uv.y-=.1;
  vec3 ro=vec3(uv,3.); float t=0.; bool toca=false;
  for(int i=0;i<110;i++){float d=mapa(ro-vec3(0,0,t)); if(d<.002){toca=true;break;} t+=d*.7; if(t>5.)break;}
  if(!toca){gl_FragColor=vec4(0.);return;}
  vec3 p=ro-vec3(0,0,t), N=normal(p);
  float ao=0.; for(int i=1;i<=5;i++){float k=float(i)*.05; ao+=(k-mapa(p+N*k))/float(i);}
  ao=clamp(1.-ao*3.2,0.,1.);
  vec3 L=normalize(vec3(-.45,.8,.45));
  float sombra=1.; for(int i=1;i<14;i++){float k=float(i)*.055; sombra=min(sombra,clamp(mapa(p+L*k)/k*5.,0.,1.));}
  vec3 col=mix(vec3(.17,.31,.3),vec3(.36,.47,.42),n(p*4.));
  col=mix(col,vec3(.07,.15,.09),smoothstep(.5,.75,n(p*7.+3.)));   // algas
  col*=.75+.4*n(p*40.);
  col*=(.08+1.3*max(dot(N,L),0.)*sombra+.25*max(N.y,0.))*ao;
  col+=vec3(.02,.2,.22)*pow(1.-max(N.z,0.),3.)*ao;
  float base=smoothstep(-1.55,-.6,p.y);
  gl_FragColor=vec4(col*(.25+.75*base),base);
}`;
const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
[45, 135, 225, 315].forEach((grados, i) => {
  const destino = new THREE.WebGLRenderTarget(675, 900);
  const taller = new THREE.Scene();
  taller.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { v: { value: i } }, vertexShader: vert, fragmentShader: esculpir, blending: THREE.NoBlending })));
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(destino);
  renderer.render(taller, camQ);
  renderer.setRenderTarget(null);
  const busto = new THREE.Mesh(new THREE.PlaneGeometry(30, 40),
    new THREE.MeshBasicMaterial({ map: destino.texture, transparent: true, depthWrite: false }));
  const a = THREE.MathUtils.degToRad(grados);
  busto.position.set(Math.sin(a) * 46, -1, -Math.cos(a) * 46);
  busto.lookAt(0, -1, 0);
  scene.add(busto);
});

function lienzo(w, h, dibuja) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibuja(c.getContext('2d'));
  return new THREE.CanvasTexture(c);
}

// ---------- Buzo y pasarela, para dar escala ----------
const hierro = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 1 });
const pasarela = new THREE.Group();
function viga(w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hierro);
  m.position.set(x, y, z); pasarela.add(m);
}
viga(24, .3, .3, 0, 0, -1.5); viga(24, .3, .3, 0, 0, 1.5); viga(24, .15, .15, 0, 1.4, -1.5);
for (let i = -12; i <= 12; i += 1.5) { viga(.5, .2, 3.2, i, 0, 0); viga(.12, 1.4, .12, i, .7, -1.5); }
pasarela.position.set(7, -10, -27);
pasarela.rotation.z = 0.12;
scene.add(pasarela);
const buzo = new THREE.Sprite(new THREE.SpriteMaterial({ map: lienzo(128, 192, x => {
  x.fillStyle = '#02090d';
  x.fill(new Path2D('M64 20a17 17 0 1 0 .1 0ZM46 55H84L90 112H76L82 180H68L62 130L52 180H38L48 112ZM84 60H102V108H88ZM50 58L18 82L24 92L52 78Z'));
}) }));
buzo.scale.set(2.4, 3.6, 1);
buzo.position.set(5, -8.2, -27);
scene.add(buzo);
const brillo = lienzo(128, 128, x => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(.15, 'rgba(255,165,60,.7)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
});
const farol = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, blending: THREE.AdditiveBlending, depthWrite: false }));
farol.scale.set(8, 8, 1);
farol.position.set(4.2, -8, -27.4);
const luz = new THREE.PointLight(0xff8a30, 2.5, 34);
luz.position.copy(farol.position);
scene.add(farol, luz);

// ---------- Partículas y burbujas ----------
const N = 2500, p = new Float32Array(N * 3);
for (let i = 0; i < p.length; i++) p[i] = (Math.random() - 0.5) * 80;
const nieveGeo = new THREE.BufferGeometry();
nieveGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
scene.add(new THREE.Points(nieveGeo, new THREE.PointsMaterial({ color: 0x9ff5ea, size: 0.12, transparent: true, opacity: 0.6, depthWrite: false })));

// ---------- Controles 360 ----------
let yaw = 0, pitch = 0.08, vx = 0, vy = 0, drag = false, lx = 0, ly = 0;
cont.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; cont.setPointerCapture(e.pointerId); });
['pointerup', 'pointercancel'].forEach(t => cont.addEventListener(t, () => drag = false));
cont.addEventListener('pointermove', e => {
  document.body.style.setProperty('--x', e.clientX + 'px');
  document.body.style.setProperty('--y', e.clientY + 'px');
  if (!drag) return;
  vx = (e.clientX - lx) * 0.0032; vy = (e.clientY - ly) * 0.0032;
  yaw += vx; pitch += vy; lx = e.clientX; ly = e.clientY;
});
addEventListener('keydown', e => {
  const m = { ArrowLeft: [.03, 0], ArrowRight: [-.03, 0], ArrowUp: [0, .025], ArrowDown: [0, -.025] }[e.key];
  if (m) { vx = m[0]; vy = m[1]; e.preventDefault(); }
});
cont.addEventListener('wheel', e => {
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 40, 90);
  camera.updateProjectionMatrix();
}, { passive: true });
let auto = false;
const boton = document.getElementById('auto');
boton.onclick = () => { auto = !auto; boton.setAttribute('aria-pressed', auto); };
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Sonido abisal (sintetizado) ----------
let audio, maestro, eco, sonando = false;
function montarAudio() {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  maestro = audio.createGain(); maestro.gain.value = 0; maestro.connect(audio.destination);
  eco = audio.createDelay(2); eco.delayTime.value = 0.7;
  const resto = audio.createGain(); resto.gain.value = 0.5;
  const filtroEco = audio.createBiquadFilter(); filtroEco.frequency.value = 700;
  eco.connect(filtroEco).connect(resto).connect(eco); resto.connect(maestro);
  const grave = audio.createBiquadFilter(); grave.frequency.value = 140; grave.connect(maestro);
  [36.7, 37.4, 55.2].forEach(f => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = 0.16;
    o.connect(g).connect(grave); o.start();
  });
  const ruido = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
  const d = ruido.getChannelData(0);
  let ultimo = 0;
  for (let i = 0; i < d.length; i++) { ultimo = (ultimo + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = ultimo * 3; }
  const agua = audio.createBufferSource(), fa = audio.createBiquadFilter();
  agua.buffer = ruido; agua.loop = true; fa.frequency.value = 350;
  agua.connect(fa).connect(maestro); agua.start();
  gemido();
}
function gemido() { // lamento lejano cada pocos segundos
  if (sonando) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    const f = 70 + Math.random() * 130;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (Math.random() < .5 ? .5 : 1.6), t + 4);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 1.8);
    g.gain.exponentialRampToValueAtTime(0.001, t + 4.5);
    o.connect(g); g.connect(maestro); g.connect(eco);
    o.start(t); o.stop(t + 4.6);
  }
  setTimeout(gemido, 5000 + Math.random() * 7000);
}
function latido() { // golpe sordo cuando el ojo parpadea
  if (!sonando) return;
  [0, 0.32].forEach(r => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + r;
    o.frequency.setValueAtTime(75, t); o.frequency.exponentialRampToValueAtTime(30, t + .25);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + .3);
    o.connect(g).connect(maestro); o.start(t); o.stop(t + .32);
  });
}
const botonSonido = document.getElementById('sonido');
botonSonido.onclick = () => {
  if (!audio) montarAudio();
  sonando = !sonando;
  audio.resume();
  maestro.gain.setTargetAtTime(sonando ? 0.8 : 0, audio.currentTime, 0.6);
  botonSonido.setAttribute('aria-pressed', sonando);
  botonSonido.textContent = sonando ? 'Silenciar' : 'Activar sonido';
};

// ---------- Animación ----------
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
const reloj = new THREE.Clock();
const indicador = document.getElementById('profundidad');
let parpadeo = 5;
(function animar() {
  requestAnimationFrame(animar);
  const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
  time.value = calma ? 0 : t;
  if (!drag) { yaw += vx; pitch += vy; vx *= 0.93; vy *= 0.93; if (auto) yaw += dt * 0.12; }
  pitch = THREE.MathUtils.clamp(pitch, -1.3, 1.3);
  camera.rotation.set(pitch + (calma ? 0 : Math.sin(t * .5) * .012), yaw, 0);

  // el ojo te sigue y parpadea
  const giro = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  ojoU.mirada.value.lerp(new THREE.Vector2(THREE.MathUtils.clamp(-giro, -1, 1), THREE.MathUtils.clamp(pitch, -1, 1)), 0.03);
  parpadeo -= dt;
  ojoU.abierto.value = parpadeo < 0.7 ? THREE.MathUtils.smoothstep(Math.abs(parpadeo - 0.35), 0.05, 0.35) : 1;
  if (parpadeo < 0) { parpadeo = 3 + Math.random() * 5; }
  if (parpadeo > 0.35 && parpadeo - dt <= 0.35) latido();

  if (!calma) {
    tentaculos.forEach((g, i) => { g.rotation.z = Math.sin(t * .4 + i * 2) * .06; g.rotation.x = Math.cos(t * .3 + i) * .04; });
    for (let i = 1; i < p.length; i += 3) { p[i] -= dt * 0.5; if (p[i] < -40) p[i] = 40; }
    nieveGeo.attributes.position.needsUpdate = true;
    farol.material.opacity = 0.85 + Math.sin(t * 7) * 0.08;
  }
  indicador.textContent = 'Profundidad: ' + Math.round(200 - pitch * 90) + ' m';
  renderer.render(scene, camera);
})();
