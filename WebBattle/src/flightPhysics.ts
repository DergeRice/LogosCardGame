import type Phaser from 'phaser';
import type {FlightSteeringLane} from '../shared/flightGame.js';
import {flightGateCenterY} from '../shared/flightVisual.js';

export type FlightPhysics = {
  step: (target: number, now: number, startsAt: number, deadline: number) => number;
  contact: () => FlightSteeringLane;
  destroy: () => void;
};

export async function createFlightPhysics(field: HTMLElement): Promise<FlightPhysics> {
  const {default: P} = await import('phaser');
  return new Promise((resolve, reject) => {
    const game = new P.Game({
      type: P.HEADLESS,
      width: 1, height: 1,
      audio: {noAudio: true},
      banner: false,
      physics: {default: 'arcade', arcade: {customUpdate: true, gravity: {x: 0, y: 0}}},
      scene: {
        create(this: Phaser.Scene) {
          try {
            const {world, add} = this.physics;
            const plane = add.body(0, 0, 1, 1);
            const gates = [add.body(0, 0, 1, 1), add.body(0, 0, 1, 1)];
            for (const gate of gates) gate.moves = false;
            let x = .5;
            let previous = 0;
            let width = 0;
            let height = 0;
            let size = 0;
            let gateHeight = 0;

            function layout() {
              const w = field.clientWidth, h = field.clientHeight;
              if (!w || !h || (w === width && h === height)) return;
              width = w;
              height = h;
              size = Math.min(90, Math.max(44, Math.min(w*.22, h*.15)));
              gateHeight = Math.max(37, Math.min(65, h*.09));
              plane.setSize(size*.54, size*.7);
              plane.reset(x*w-plane.width/2, h*.83-size/2-1);
              gates.forEach((gate, i) => {
                gate.setSize(w*.49, gateHeight);
                gate.reset(w*(i ? .75 : .25)-gate.width/2, 0);
              });
            }

            function step(target: number, now: number, startsAt: number, deadline: number) {
              layout();
              if (!width) return x;
              let remaining = Math.min(.1, Math.max(0, (now-previous)/1000));
              previous = now;
              while (remaining > 0) {
                const dt = Math.min(remaining, 1/120);
                const distance = (target-x)*width;
                plane.setAccelerationX(distance*190-plane.velocity.x*24);
                plane.setMaxVelocity(width*2.7, 0);
                world.step(dt);
                x = plane.center.x/width;
                remaining -= dt;
              }
              const y = flightGateCenterY(now, startsAt, deadline, height, gateHeight, size);
              for (const gate of gates) gate.reset(gate.x, y-gateHeight/2);
              return x;
            }

            function contact(): FlightSteeringLane {
              const left = world.overlap(plane, gates[0]);
              const right = world.overlap(plane, gates[1]);
              if (left && right) {
                // The wings can straddle the seam. The nose decides the lane.
                return plane.center.x < width/2 ? 'left' : 'right';
              }
              return left ? 'left' : right ? 'right' : 'center';
            }
            resolve({step, contact, destroy: () => game.destroy(true)});
          } catch (error) {
            game.destroy(true);
            reject(error);
          }
        }
      }
    });
  });
}
