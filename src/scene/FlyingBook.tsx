import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useLib } from '../store/lib';
import { useUi } from '../store/ui';
import { BookMesh } from './BookMesh';
import { bookWorldPos } from './layout';

const tmpQ = new THREE.Quaternion(); const tmpV = new THREE.Vector3(); const e = new THREE.Euler();
const ease = (x: number) => x * x * (3 - 2 * x);
const cl = (x: number) => Math.max(0, Math.min(1, x));

/** Elde tutulan kitap: kameraya bağlı, hafif sallanan 3D kitap */
export function HeldBook() {
  const id = useLib((s) => s.heldBookId); const book = useLib((s) => s.books.find((b) => b.id === s.heldBookId));
  const reading = useUi((s) => s.readerBookId === id);
  const g = useRef<THREE.Group>(null!); const { camera } = useThree();
  useFrame(({ clock }) => {
    if (!g.current) return; const t = clock.elapsedTime;
    tmpV.set(0.3, -0.26 + Math.sin(t * 1.3) * 0.004, -0.62).applyQuaternion(camera.quaternion).add(camera.position);
    g.current.position.copy(tmpV); e.set(-0.25, -0.5, 0.05 + Math.sin(t * 0.9) * 0.01, 'YXZ'); tmpQ.setFromEuler(e); g.current.quaternion.copy(camera.quaternion).multiply(tmpQ);
  });
  if (!id || !book || reading) return null;
  return <group ref={g}><BookMesh book={book} detail /></group>;
}

/** Rafta tıklanan kitabı raftan çıkarır, kullanıcıya getirir ve kapağını açar; kapatınca geri götürür. */
export function FlyingBook() {
  const id = useUi((s) => s.readerBookId); const stage = useUi((s) => s.readerStage);
  const book = useLib((s) => s.books.find((b) => b.id === id)); const { camera } = useThree();
  const g = useRef<THREE.Group>(null!); const openRef = useRef(0);
  const st = useRef({ t: 0, mode: '', from: new THREE.Vector3(), fromQ: new THREE.Quaternion(), to: new THREE.Vector3(), toQ: new THREE.Quaternion() });
  const setup = () => {
    const s = st.current; const lib = useLib.getState(); if (!book) return;
    const w = bookWorldPos(book, lib.shelves, lib.bookshelves, lib.books);
    if (w) { s.from.copy(w.pos); s.fromQ.setFromEuler(new THREE.Euler(0, w.rot, 0)); }
    else { tmpV.set(0.3, -0.26, -0.62).applyQuaternion(camera.quaternion).add(camera.position); s.from.copy(tmpV); s.fromQ.copy(camera.quaternion); }
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); f.y = THREE.MathUtils.clamp(f.y, -0.5, 0.5); f.normalize(); const up = new THREE.Vector3(0, 1, 0);
    s.to.copy(camera.position).addScaledVector(f, 0.58).addScaledVector(up, -0.03);
    const x = f.clone().negate(), y = up.clone(); const z = new THREE.Vector3().crossVectors(x, y).normalize();
    s.toQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); s.toQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.2)));
  };
  useFrame((_, dt) => {
    const s = st.current;
    if (stage === 'ucus' && s.mode !== 'ucus') { s.mode = 'ucus'; s.t = 0; openRef.current = 0; setup(); }
    if (stage === 'donus' && s.mode !== 'donus') { s.mode = 'donus'; s.t = 0; setup(); }
    if (stage === 'yok') { s.mode = ''; return; }
    if (!g.current || !book) return; s.t += dt;
    let fly = 1, open = 1;
    if (s.mode === 'ucus') { fly = ease(cl(s.t / 1.05)); open = ease(cl((s.t - 0.8) / 0.7)); if (s.t > 1.6 && stage === 'ucus') useUi.getState().readerReady(); }
    else { open = 1 - ease(cl(s.t / 0.45)); fly = 1 - ease(cl((s.t - 0.4) / 0.9)); if (s.t > 1.35) useUi.getState().finishClose(); }
    openRef.current = open;
    g.current.position.copy(s.from).lerp(s.to, fly); g.current.position.y += Math.sin(fly * Math.PI) * 0.12;
    g.current.quaternion.copy(s.fromQ).slerp(s.toQ, ease(cl(fly * 1.15)));
  });
  if (!id || !book || stage === 'yok') return null;
  return <group ref={g}><BookMesh book={book} detail openRef={openRef} /></group>;
}
