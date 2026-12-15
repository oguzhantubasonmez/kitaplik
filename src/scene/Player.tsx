import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { world } from './layout';
import { useUi } from '../store/ui';

const EYE = 1.62; const R = 0.3;
const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable); };

export function Player() {
  const { camera, gl } = useThree();
  const st = useRef({ x: 0, z: 0, y: EYE, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, vx: 0, vz: 0, keys: new Set<string>(), drag: false, lx: 0, ly: 0, seat: null as null | { x: number; y: number; z: number; yaw: number }, tp: 0, frame: 0, acc: 0, fcount: 0 });
  useEffect(() => {
    const s = st.current; camera.rotation.order = 'YXZ';
    const kd = (e: KeyboardEvent) => { if (typing(e.target)) return; s.keys.add(e.code); };
    const ku = (e: KeyboardEvent) => s.keys.delete(e.code);
    const blur = () => s.keys.clear();
    const el = gl.domElement;
    const pd = (e: PointerEvent) => { if (e.button !== 0 && e.pointerType === 'mouse') return; s.drag = true; s.lx = e.clientX; s.ly = e.clientY; };
    const pm = (e: PointerEvent) => {
      if (!s.drag) return; if (useUi.getState().readerBookId) return;
      const sens = useUi.getState().sensitivity * (e.pointerType === 'touch' ? 0.0065 : 0.0042);
      s.yawT -= (e.clientX - s.lx) * sens; s.pitchT -= (e.clientY - s.ly) * sens; s.pitchT = THREE.MathUtils.clamp(s.pitchT, -1.25, 1.1); s.lx = e.clientX; s.ly = e.clientY;
    };
    const pu = () => { s.drag = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); };
  }, [camera, gl]);

  useFrame(({ clock }, delta) => {
    const s = st.current; const ui = useUi.getState(); const dt = Math.min(delta, 0.05);
    // ışınlanma / oda geçişi / oturma isteği
    if (ui.teleport && ui.teleport.token !== s.tp) { s.tp = ui.teleport.token; s.x = ui.teleport.x; s.z = ui.teleport.z; s.yawT = ui.teleport.yaw; s.pitchT = ui.teleport.pitch ?? 0; s.pitch = s.pitchT; s.vx = s.vz = 0; if (ui.teleport.instant) s.yaw = s.yawT; s.seat = null; }
    const seated = ui.seatedId ? world.seats.find((q) => q.id === ui.seatedId) : null;
    const blocked = !!ui.readerBookId;
    if (seated && !s.seat) { s.seat = { x: seated.x, y: seated.y, z: seated.z, yaw: seated.yaw }; s.yawT = seated.yaw; s.pitchT = -0.12; }
    if (!seated && s.seat) s.seat = null;
    if (!blocked && (s.keys.has('ArrowLeft') || s.keys.has('KeyQ'))) s.yawT += 1.6 * dt;
    if (!blocked && (s.keys.has('ArrowRight') || s.keys.has('KeyE') && false)) s.yawT -= 1.6 * dt;
    const k = 1 - Math.exp(-16 * dt); s.yaw += (s.yawT - s.yaw) * k; s.pitch += (s.pitchT - s.pitch) * k;
    if (s.seat) {
      const kk = 1 - Math.exp(-3.2 * dt); s.x += (s.seat.x - s.x) * kk; s.z += (s.seat.z - s.z) * kk; s.y += (s.seat.y - s.y) * kk;
    } else {
      s.y += (EYE - s.y) * (1 - Math.exp(-4 * dt));
      let ix = 0, iz = 0;
      if (!blocked) {
        const K = s.keys; ix = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0); iz = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
        ix += ui.joy.x; iz += ui.joy.y;
      }
      const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
      const sp = (s.keys.has('ShiftLeft') || s.keys.has('ShiftRight') ? 3.5 : 1.9);
      const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
      const tx = (fx * iz + rx * ix) * sp, tz = (fz * iz + rz * ix) * sp; const a = 1 - Math.exp(-9 * dt);
      s.vx += (tx - s.vx) * a; s.vz += (tz - s.vz) * a;
      const move = (dx: number, dz: number) => {
        const nx = s.x + dx, nz = s.z + dz; if (Math.abs(nx) > world.hw - R || Math.abs(nz) > world.hd - R) return false;
        for (const c of world.colliders) { const px = Math.max(c.minX, Math.min(nx, c.maxX)), pz = Math.max(c.minZ, Math.min(nz, c.maxZ)); if ((nx - px) ** 2 + (nz - pz) ** 2 < R * R) return false; }
        return true;
      };
      if (move(s.vx * dt, 0)) s.x += s.vx * dt; else s.vx = 0;
      if (move(0, s.vz * dt)) s.z += s.vz * dt; else s.vz = 0;
    }
    const t = clock.elapsedTime; const spd = Math.hypot(s.vx, s.vz);
    world.player.x = s.x; world.player.z = s.z; world.player.yaw = s.yaw;
    camera.position.set(s.x, s.y + Math.sin(t * 7.2) * 0.006 * Math.min(1, spd / 1.5) + Math.sin(t * 0.5) * 0.0015, s.z);
    camera.rotation.set(s.pitch + Math.sin(t * 0.37) * 0.0012, s.yaw, Math.sin(t * 0.43) * 0.0008 + (-s.vx * 0 ));
    // yakınlık: koltuk / kapı
    s.acc += dt; if (s.acc > 0.12) {
      s.acc = 0; let ns: string | null = null; let nd: string | null = null;
      if (!seated) {
        let best = 1.9; for (const q of world.seats) { const dd = Math.hypot(q.fx - s.x, q.fz - s.z); if (dd < best) { best = dd; ns = q.id; } }
        if (world.door && Math.hypot(world.door.x - s.x, world.door.z - s.z) < 2.3) nd = world.door.targetRoomId;
      }
      ui.setNear(ns, nd);
    }
    s.fcount++; if (s.fcount % 45 === 0) { const f = 1 / Math.max(0.0001, delta); useUi.setState({ fps: Math.round(f) }); }
  });
  return null;
}
