import {useEffect, useRef, useState} from 'react';
import type * as Three from 'three';
import {flightGateCenterY} from '../shared/flightVisual.js';
import {FlightScene} from './FlightScene.js';

type Props = React.ComponentProps<typeof FlightScene>;


export function FlightThreeScene(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  current.current = props;
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let disposed = false;
    let cleanup = () => {};
    const fail = () => { if (!disposed) setFallback(true); };
    void import('three').then(T => {
      if (!disposed) cleanup = renderFlight(T, node, current, fail);
    }).catch(fail);
    return () => { disposed = true; cleanup(); };
  }, []);

  if (fallback) return <FlightScene {...props}/>;
  return <div ref={host} className="flight-scene flight-three" data-renderer="three"
    data-gate-id={props.challenge.id} data-word={props.word} data-stage-word={props.challenge.stage}>
    <div className="flight-three-answers"><b>{props.challenge.left}</b><b>{props.challenge.right}</b></div>
    <strong className="flight-three-word">{props.word}의 {props.challenge.stage === 'past' ? '과거형' : '과거분사'}</strong>
  </div>;
}

function renderFlight(T: typeof Three, node: HTMLDivElement, current: {current: Props}, fail: () => void) {
  const renderer = new T.WebGLRenderer({alpha: false, antialias: false, powerPreference: 'low-power'});
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, navigator.maxTouchPoints ? 1 : 1.5));
  const scene = new T.Scene();
  scene.background = new T.Color(0x77caff);
  scene.fog = new T.Fog(0xbeeaff, 11, 32);
  const camera = new T.PerspectiveCamera(50, 1, .1, 60);
  const geometries = new Set<Three.BufferGeometry>();
  const materials = new Map<number, Three.MeshLambertMaterial>();
  function mesh(parent: Three.Object3D, geometry: Three.BufferGeometry, color: number, x: number, y: number, z: number) {
    geometries.add(geometry);
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({color}));
    const item = new T.Mesh(geometry, materials.get(color));
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  const cube = new T.BoxGeometry();
  const box = (parent: Three.Object3D, color: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const item = mesh(parent,cube,color,x,y,z);
    item.scale.set(w,h,d);
    return item;
  };
  scene.add(new T.HemisphereLight(0xffffff,0xb8e7ff,2.1));
  const sun = new T.DirectionalLight(0xfff4d2,2.2);
  sun.position.set(-4,8,3);
  scene.add(sun);
  const plane = new T.Group();
  scene.add(plane);
  const nose = mesh(plane,new T.CylinderGeometry(.14,.29,1.3,12),0xfdfcff,0,0,0);
  nose.rotation.x = -Math.PI/2;
  box(plane,0xffce39,0,0,.05,2.4,.09,.44);
  box(plane,0xe43b25,0,0,.69,1,.08,.24);
  box(plane,0x115491,0,.18,.65,.09,.44,.23);
  const cockpit = mesh(plane,new T.SphereGeometry(.24,12,8),0x145098,0,.14,-.12);
  cockpit.scale.set(.8,.8,1.25);
  for (const side of [-1,1]) {
    box(plane,0xdf3827,side*1.12,0,.05,.14,.11,.45);
    box(plane,0x187eb2,side*.65,0,.07,.14,.1,.45);
  }
  const prop = box(plane,0x284265,0,0,-.78,1.15,.08,.07);
  const gate = new T.Group();
  scene.add(gate);
  for (const side of [-1,1]) {
    box(gate,0xffb52c,side*.5,0,0,.93,.86,.12);
    box(gate,0x185586,side*.5,0,.07,.86,.72,.05);
    for (const x of [-.45,.45]) box(gate,0xffda60,side*.5+x,0,.1,.04,1,.1);
  }
  const clouds = new T.Group();
  scene.add(clouds);
  const puff = new T.DodecahedronGeometry(1);
  for (let i=0;i<18;i++) {
    const cloud = mesh(clouds,puff,0xffffff,0,0,0);
    cloud.scale.set(2.1,.85,1);
  }
  const answers = node.querySelector<HTMLElement>('.flight-three-answers')!;
  const word = node.querySelector<HTMLElement>('.flight-three-word')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = new T.Vector3();
  let width=1, height=1, frame=0, last=0, travel=0, bank=0, previousX=current.current.planeX;

  const resize = () => {
    width = Math.max(1,node.clientWidth);
    height = Math.max(1,node.clientHeight);
    camera.aspect = width/height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(node);
  resize();
  node.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',fail);
  const draw = (time: number) => {
    frame = requestAnimationFrame(draw);
    const delta = Math.min(80,time-last);
    if (delta < 1000/60-1) return;
    last = time;
    const info = current.current;
    const now = Date.now();
    const scale = 2*Math.tan(camera.fov*Math.PI/360);
    const planeSize = Math.min(108,Math.max(58,Math.min(width*.27,height*.25)));
    const gateHeight = Math.max(42,Math.min(65,height*.12));
    const unit = scale*5/height;
    const x = (info.planeX-.5)*width;
    const crash = info.crashStartedAt ? Math.min(1,(now-info.crashStartedAt)/1600) : 0;
    bank = reduced ? 0 : bank*.87 + (previousX-info.planeX)*2;
    previousX = info.planeX;
    plane.scale.setScalar(planeSize*unit/2.4);
    plane.position.set(x*unit,-.33*height*unit-crash*2,-5);
    plane.rotation.set(.38,0,Math.max(-.55,Math.min(.55,bank))+crash*10);
    prop.rotation.z = reduced ? 0 : time*.025;
    if (!reduced) travel += delta*info.speed*.003;
    clouds.children.forEach((cloud,i)=>{
      const depth = 20+(i*1.77-travel%28+28)%28;
      const edge = i%2 ? 1 : -1;
      cloud.position.set(edge*depth*scale*camera.aspect*(.48+(i%3)*.08),depth*scale*(.45-(i*.17+travel*.013)%1),-depth);
    });

    const y = flightGateCenterY(now,info.startsAt,info.challenge.deadline,height,gateHeight,planeSize);
    const progress = Math.max(0, Math.min(1,(now-info.startsAt)/(info.challenge.deadline-info.startsAt)));
    const depth = 5+12*(1-progress);
    const size = .53+.47*progress;
    const pixel = scale*depth/height;
    gate.position.set(0,(height/2-y)*pixel,-depth);
    gate.scale.set(width*pixel*size,gateHeight*pixel*size,gateHeight*pixel);
    gate.visible = !crash;
    answers.hidden = Boolean(crash);
    answers.style.height = gateHeight*size+'px';
    answers.style.transform = 'translateY('+(y-gateHeight*size/2)+'px)';
    answers.style.setProperty('--gate-scale',String(size));
    word.hidden = !info.showWord;
    word.style.top = Math.max(6,Math.min(y+gateHeight*.62,height*.83-planeSize*.75-26))+'px';
    renderer.render(scene,camera);
  };
  const visibility = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(draw);
  };
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',visibility);
    observer.disconnect();
    renderer.domElement.removeEventListener('webglcontextlost',fail);
    renderer.domElement.remove();
    geometries.forEach(g=>g.dispose());
    materials.forEach(m=>m.dispose());
    renderer.dispose();
  };
}
