// KILNMOOR — angled 3D top-down camera rig. One job: the view. ~50 degree
// three-quarter pitch (v3: cinematic, was ~62 degree steep top-down), smooth
// follow with velocity + cursor look-ahead, automatic zoom-out at dusk/night
// so danger enters the frame early, and micro screen-shake.

import { darknessAt } from './palette.js';
import { CONFIG } from './config.js';

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const target = new THREE.Vector3(0, 0, 4);
  const desired = new THREE.Vector3();
  let shakeT = 0;

  function update(dt, state, input) {
    const p = state.player.pos;
    const dark = darknessAt(state.dayTime);
    // Look-ahead: velocity pulls the view, the cursor pulls it a little more.
    const aim = worldFromScreen(input.mouse.x, input.mouse.y);
    let lx = 0, lz = 0;
    if (aim) {
      lx = (aim.x - p.x) * 0.22;
      lz = (aim.z - p.z) * 0.22;
    }
    target.x += ((p.x + state.player.vel.x * 0.32 + lx) - target.x) * Math.min(1, dt * 4.5);
    target.z += ((p.z + state.player.vel.z * 0.32 + lz) - target.z) * Math.min(1, dt * 4.5);
    target.y = state.world.heightAt(target.x, target.z);

    // ~49-50 degree pitch (height/back = 1.0/0.84, same slant distance as
    // the old 62 degree rig so framing scale is unchanged); distance grows
    // at dusk/night (zoom-out for warning).
    const dist = CONFIG.cameraDist * (1 + dark * 0.22);
    const height = dist * 1.0;
    const back = dist * 0.84;
    desired.set(target.x, target.y + height, target.z + back);
    camera.position.lerp(desired, Math.min(1, dt * 3.2));

    // Screen shake decays.
    if (state.shake > 0) {
      shakeT += dt * 40;
      const s = state.shake;
      camera.position.x += Math.sin(shakeT * 1.3) * s * 0.35;
      camera.position.y += Math.cos(shakeT * 1.7) * s * 0.25;
      state.shake = Math.max(0, state.shake - dt * 1.4);
    }
    camera.lookAt(target.x, target.y + 0.4, target.z);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  /** World point on the ground plane under a screen pixel (for mouse-aim). */
  function worldFromScreen(sx, sy) {
    const ndc = new THREE.Vector2((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return { x: hit.x, z: hit.z };
  }

  function snapToPlayer(state) {
    const p = state.player.pos;
    target.set(p.x, p.z ? state.world.heightAt(p.x, p.z) : 0, p.z);
    const dark = darknessAt(state.dayTime);
    // v2: staged shots used to sit at 21 (actors tiny in frame); snap to the
    // same framing the live game uses so a shot is what the player sees.
    // v3: same ~50 degree pitch as the live rig.
    const dist = CONFIG.cameraDist * (1 + dark * 0.22);
    camera.position.set(p.x, target.y + dist * 1.0, p.z + dist * 0.84);
    camera.lookAt(p.x, target.y + 0.4, p.z);
  }

  return { camera, update, worldFromScreen, snapToPlayer };
}
