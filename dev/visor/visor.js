// Visor 3D de LC Studio ARQ
// Carga modelo.glb (exportado desde Blender) y ofrece dos modos:
//   Girar:    el modelo gira y se mira desde afuera (un dedo gira, dos dedos acercan)
//   Recorrer: se camina adentro a la altura de los ojos (joystick en el teléfono, WASD en el computador)
// Para usar otro proyecto, reemplace modelo.glb y ajuste las VISTAS de abajo.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------- Ajustes del proyecto ----------
const MODELO = 'modelo.glb';
const OJOS = 1.6;          // altura de los ojos (m)
const PASO_MAX = 0.45;     // escalón más alto que se puede subir (m)
const VELOCIDAD = 1.6;     // caminando (m/s)
const VISTAS = {           // puntos del recorrido: posición de los pies y hacia dónde mira (grados)
  entrada:  { x: 0.8,  y: 0,    z: 14,   giro: 0,    titulo: 'Entrada' },
  sala:     { x: -1.2, y: 0.15, z: 1.2,  giro: 80,   titulo: 'Sala' },
  cocina:   { x: 1.4,  y: 0.15, z: -0.4, giro: -55,  titulo: 'Cocina' },
  segundo:  { x: 2.6,  y: 3.45, z: -3.2, giro: 150,  titulo: 'Segundo piso' },
  terraza:  { x: 4.9,  y: 3.45, z: -2.5, giro: 165,  titulo: 'Terraza' },
};

// ---------- Escena ----------
const $ = (id) => document.getElementById(id);
const lienzo = $('lienzo');
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const escena = new THREE.Scene();
escena.background = new THREE.Color(0xcfe0ea);
escena.fog = new THREE.Fog(0xcfe0ea, 45, 110);
const pmrem = new THREE.PMREMGenerator(renderer);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
escena.environmentIntensity = 0.55;

escena.add(new THREE.HemisphereLight(0xffffff, 0x9aa88a, 1.3));
const sol = new THREE.DirectionalLight(0xfff2dd, 2.6);
sol.position.set(14, 22, 12);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
sol.shadow.bias = -0.0004;
escena.add(sol);

const camara = new THREE.PerspectiveCamera(55, 1, 0.05, 300);
camara.rotation.order = 'YXZ';

const orbita = new OrbitControls(camara, lienzo);
orbita.enableDamping = true;
orbita.autoRotate = true;
orbita.autoRotateSpeed = 0.6;
orbita.maxPolarAngle = Math.PI * 0.49;   // no pasar bajo el terreno
orbita.minDistance = 4;
orbita.maxDistance = 45;
orbita.addEventListener('start', () => (orbita.autoRotate = false));

// ---------- Carga del modelo con progreso real ----------
const solidos = [];   // todo lo que choca o sirve de piso
new GLTFLoader().load(MODELO, (gltf) => {
  const modelo = gltf.scene;
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    const vidrio = o.material.transparent;
    o.castShadow = !vidrio;
    o.receiveShadow = true;
    if (vidrio) o.material.depthWrite = false;
    solidos.push(o);
  });
  // El logo del estudio va dentro de la escena, en la placa del muro de la entrada
  const placa = modelo.getObjectByName('Placa_logo');
  if (placa) new THREE.TextureLoader().load('logo.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    placa.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  });
  escena.add(modelo);

  // Encuadre inicial: mirar el conjunto desde una esquina
  orbita.target.set(0, 2.6, 0.5);
  camara.position.set(17, 9, 19);
  $('carga').style.display = 'none';
  window.LISTO = true;
}, (e) => {
  if (e.total) $('barra').style.width = (100 * e.loaded / e.total).toFixed(0) + '%';
  $('carga-txt').textContent = 'Cargando modelo… ' + (e.loaded / 1048576).toFixed(1) + ' MB';
}, (err) => {
  $('carga-txt').textContent = 'No se pudo cargar el modelo (' + err.message + ')';
});

// ---------- Modo recorrido ----------
const pies = new THREE.Vector3();
let giro = 0, inclinacion = 0, modo = 'girar';
const teclas = {};
const joy = { x: 0, y: 0 };
const rayo = new THREE.Raycaster();
const ABAJO = new THREE.Vector3(0, -1, 0);

function irA(nombre) {
  const v = VISTAS[nombre];
  pies.set(v.x, v.y, v.z);
  giro = THREE.MathUtils.degToRad(v.giro);
  inclinacion = -0.05;
  $('lugar').textContent = v.titulo;
}

function ponerModo(m) {
  modo = m;
  document.body.dataset.modo = m;
  orbita.enabled = m === 'girar';
  $('b-girar').setAttribute('aria-pressed', m === 'girar');
  $('b-recorrer').setAttribute('aria-pressed', m === 'recorrer');
  if (m === 'recorrer') irA('entrada');
  else { camara.position.set(17, 9, 19); orbita.target.set(0, 2.6, 0.5); camara.up.set(0, 1, 0); }
}

// ¿Choca un paso con algo? Se lanzan rayos a la altura de rodillas y pecho
function libre(desde, dir, dist) {
  for (const h of [PASO_MAX + 0.05, 1.2]) {
    rayo.set(new THREE.Vector3(desde.x, desde.y + h, desde.z), dir);
    rayo.far = dist + 0.3;
    if (rayo.intersectObjects(solidos, false).length) return false;
  }
  return true;
}

function caminar(dt) {
  let ax = joy.x + ((teclas.KeyD || teclas.ArrowRight) ? 1 : 0) - ((teclas.KeyA || teclas.ArrowLeft) ? 1 : 0);
  let az = joy.y + ((teclas.KeyS || teclas.ArrowDown) ? 1 : 0) - ((teclas.KeyW || teclas.ArrowUp) ? 1 : 0);
  const largo = Math.hypot(ax, az);
  if (largo > 1) { ax /= largo; az /= largo; }
  const v = VELOCIDAD * (teclas.ShiftLeft || teclas.ShiftRight ? 2 : 1) * dt;
  const s = Math.sin(giro), c = Math.cos(giro);
  const mov = new THREE.Vector3(ax * c + az * s, 0, -ax * s + az * c).multiplyScalar(v);
  // mover por ejes separados para deslizar a lo largo de los muros
  for (const eje of ['x', 'z']) {
    const d = mov[eje];
    if (Math.abs(d) < 1e-5) continue;
    const dir = new THREE.Vector3(eje === 'x' ? Math.sign(d) : 0, 0, eje === 'z' ? Math.sign(d) : 0);
    if (libre(pies, dir, Math.abs(d))) pies[eje] += d;
  }
  // piso: rayo hacia abajo (sube escaleras y rampas solo)
  rayo.set(new THREE.Vector3(pies.x, pies.y + PASO_MAX + 0.1, pies.z), ABAJO);
  rayo.far = 20;
  const golpe = rayo.intersectObjects(solidos, false)[0];
  const piso = golpe ? golpe.point.y : 0;
  pies.y = piso < pies.y ? Math.max(piso, pies.y - 6 * dt) : piso;

  camara.position.set(pies.x, pies.y + OJOS, pies.z);
  camara.rotation.set(inclinacion, giro, 0);
}

// Mirar alrededor arrastrando (ratón o dedo fuera del joystick)
let arrastre = null;
lienzo.addEventListener('pointerdown', (e) => {
  if (modo !== 'recorrer') return;
  arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY };
  lienzo.setPointerCapture(e.pointerId);
});
lienzo.addEventListener('pointermove', (e) => {
  if (!arrastre || e.pointerId !== arrastre.id) return;
  const k = e.pointerType === 'touch' ? 0.006 : 0.004;
  giro -= (e.clientX - arrastre.x) * k;
  inclinacion = THREE.MathUtils.clamp(inclinacion - (e.clientY - arrastre.y) * k, -1.2, 1.2);
  arrastre.x = e.clientX; arrastre.y = e.clientY;
});
const soltar = (e) => { if (arrastre && e.pointerId === arrastre.id) arrastre = null; };
lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointercancel', soltar);

// Joystick táctil
const palanca = $('joy'), bola = $('joy-bola');
let joyId = null;
function moverJoy(e) {
  const r = palanca.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2, d = Math.hypot(dx, dy);
  if (d > max) { dx *= max / d; dy *= max / d; }
  joy.x = dx / max; joy.y = dy / max;
  bola.style.transform = `translate(${dx}px, ${dy}px)`;
}
palanca.addEventListener('pointerdown', (e) => { joyId = e.pointerId; palanca.setPointerCapture(joyId); moverJoy(e); });
palanca.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moverJoy(e); });
const soltarJoy = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; bola.style.transform = ''; };
palanca.addEventListener('pointerup', soltarJoy);
palanca.addEventListener('pointercancel', soltarJoy);

addEventListener('keydown', (e) => { teclas[e.code] = true; if (e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => { teclas[e.code] = false; });
addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; });

// ---------- Botones ----------
$('b-girar').onclick = () => ponerModo('girar');
$('b-recorrer').onclick = () => ponerModo('recorrer');
$('vistas').innerHTML = Object.entries(VISTAS)
  .map(([k, v]) => `<button type="button" data-v="${k}">${v.titulo}</button>`).join('');
$('vistas').onclick = (e) => { const k = e.target.dataset.v; if (k) { if (modo !== 'recorrer') ponerModo('recorrer'); irA(k); } };
$('b-pantalla').onclick = async () => {
  try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); }
  catch { $('b-pantalla').hidden = true; }
};

// ---------- Ciclo de dibujo ----------
const reloj = new THREE.Timer();
let anchoAntes = 0, altoAntes = 0;
function ajustar() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (w !== anchoAntes || h !== altoAntes) {
    anchoAntes = w; altoAntes = h;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.fov = w < h ? 72 : 55;   // en el teléfono vertical se abre un poco el ángulo
    camara.updateProjectionMatrix();
  }
}
renderer.setAnimationLoop(() => {
  ajustar();
  reloj.update(); const dt = Math.min(reloj.getDelta(), 0.05);
  if (modo === 'recorrer') caminar(dt); else orbita.update(dt);
  renderer.render(escena, camara);
});

// Para pruebas automáticas: ?modo=recorrer&vista=sala
const q = new URLSearchParams(location.search);
ponerModo(q.get('modo') === 'recorrer' ? 'recorrer' : 'girar');
if (q.get('vista') && VISTAS[q.get('vista')]) irA(q.get('vista'));

// Acceso para pruebas desde la consola del navegador
window.VISOR = { pies, fijarGiro: (g) => (giro = THREE.MathUtils.degToRad(g)) };
