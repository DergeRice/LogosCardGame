import {useEffect, useRef} from 'react';
import type {Application, Particle} from 'pixi.js';
import {isMobileGraphics, pixiResolution, watchContextLoss} from './pixiRuntime.js';
import {useReducedMotion} from './ScorePresentation.js';

export function BattleEffects({go, beat}: {go: number; beat: string | null}) {
  const host = useRef<HTMLSpanElement>(null);
  const latest = useRef({go, beat});
  const refresh = useRef<(() => void) | null>(null);
  const reduced = useReducedMotion();
  latest.current = {go, beat};

  useEffect(() => { refresh.current?.(); }, [go, beat]);

  useEffect(() => {
    const node = host.current;
    if (!node || reduced) return;
    let app: Application | undefined;
    let closed = false;
    let observer: ResizeObserver | undefined;
    let unsubscribe = () => {};
    let unwatch = () => {};
    let frame = 0;

    async function initialize() {
      if (!node) return;
      const {Application, Particle, ParticleContainer, Texture} = await import('pixi.js');
      if (closed) return;
      const instance = new Application();
      await instance.init({
        width: Math.max(1, node.clientWidth), height: Math.max(1, node.clientHeight),
        autoStart: false, backgroundAlpha: 0, resolution: pixiResolution(),
        autoDensity: true, antialias: false, preference: 'webgl', powerPreference: 'low-power'
      });
      if (closed) { instance.destroy(true, {children: true}); return; }
      app = instance;
      const mobile = isMobileGraphics();
      const pool = new ParticleContainer({dynamicProperties: {position: true, color: true, vertex: true, rotation: true}});
      function particles(count: number, tint: number): Particle[] {
        return Array.from({length: count}, (_, i) => {
          const particle = new Particle({texture: Texture.WHITE, tint: i % 3 ? tint : 0xfff5c8, alpha: 0});
          pool.addParticle(particle);
          return particle;
        });
      }
      const embers = particles(mobile ? 12 : 22, 0xffa133);
      const sparks = particles(mobile ? 12 : 18, 0xffd353);
      instance.stage.addChild(pool);
      instance.ticker.maxFPS = mobile ? 24 : 30;
      const battle = node.closest('.battle');
      let field: DOMRect | undefined;
      let score: DOMRect | undefined;
      let area = node.getBoundingClientRect();
      let previousBeat: string | null = null;
      let elapsed = 650;
      let time = 0;
      function measure() {
        if (!node) return;
        area = node.getBoundingClientRect();
        field = battle?.querySelector('.sentence-area')?.getBoundingClientRect();
        score = battle?.querySelector('.score-calculation')?.getBoundingClientRect();
        const width = Math.max(1, node.clientWidth), height = Math.max(1, node.clientHeight);
        if (instance.screen.width !== width || instance.screen.height !== height) instance.renderer.resize(width, height);
      }
      function update() {
        measure();
        if (latest.current.beat !== previousBeat) {
          previousBeat = latest.current.beat;
          elapsed = previousBeat ? 0 : 650;
        }
        if (!document.hidden && node?.dataset.pixi === 'ready') instance.ticker.start();
        else instance.ticker.stop();
      }
      instance.ticker.add(({deltaMS}) => {
        const delta = Math.min(deltaMS, 75);
        time += delta / 1000;
        elapsed += delta;
        const fever = latest.current.go >= 2;
        embers.forEach((p, i) => {
          if (!fever || !field) { p.alpha = 0; return; }
          const phase = (time * .57 + i * .233) % 1;
          p.x = field.left - area.left + (i * .618 % 1) * field.width;
          p.y = field.bottom - area.top - phase * field.height;
          p.scaleX = 1.4 + phase; p.scaleY = 2 + phase * 2;
          p.rotation = .78;
          p.alpha = Math.sin(phase * Math.PI) * .67;
        });
        const age = Math.min(1, elapsed / 650);
        sparks.forEach((p, i) => {
          if (age === 1 || !score) { p.alpha = 0; return; }
          const angle = i * Math.PI * 2 / sparks.length;
          const distance = (20 + i % 4 * 9) * age;
          p.x = score.left - area.left + score.width / 2 + Math.cos(angle) * distance;
          p.y = score.top - area.top + score.height / 2 + Math.sin(angle) * distance;
          p.alpha = 1 - age;
          p.scaleX = p.scaleY = 2 + i % 3;
          p.rotation = angle + age * 2;
        });
        if (!fever && age === 1) instance.ticker.stop();
      });
      node.append(instance.canvas);
      node.dataset.pixi = 'ready';
      unwatch = watchContextLoss(instance.canvas, () => { instance.ticker.stop(); node.dataset.pixi = 'lost'; });
      observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(update);
      });
      observer.observe(node);
      document.addEventListener('visibilitychange', update);
      unsubscribe = () => document.removeEventListener('visibilitychange', update);
      refresh.current = update;
      update();
    }
    void initialize().catch(() => { if (!closed) node.dataset.pixi = 'lost'; });
    return () => {
      closed = true;
      refresh.current = null;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      unsubscribe();
      unwatch();
      app?.destroy(true, {children: true});
      delete node.dataset.pixi;
    };
  }, [reduced]);

  return <span className="battle-effects" ref={host} aria-hidden="true"/>;
}
