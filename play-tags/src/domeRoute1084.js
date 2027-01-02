// Shared route for static and runtime dome audits.
export function domeSamples(d) {
  const line = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2));
    return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]);
  };
  const door = [];
  for (const side of [1, -1]) for (let i = 0; i <= 14; i++) {
    const v = side * (-1.4 + i * 0.2);
    door.push([d.door.x + d.door.nx * v, d.door.z + d.door.nz * v]);
  }
  const entry = line(d.cx, -26.8, d.cx, d.cz + 1.85);
  const ring = Array.from({ length: 73 }, (_, i) => {
    const a = Math.PI / 2 + i / 72 * Math.PI * 2;
    return [d.cx + 1.85 * Math.cos(a), d.cz + 1.85 * Math.sin(a)];
  });
  return { door, entry, ring, exit: [...entry].reverse() };
}
