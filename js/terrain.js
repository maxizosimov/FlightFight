// One height function written twice: JavaScript for physics, GLSL for drawing. Keep them identical.
const { sin, abs, max, min } = Math;
const smooth = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridge = v => { const r = 1 - abs(sin(v)); return r * r; };
export const course = z => 160 * sin(z * 0.00083) + 70 * sin(z * 0.0021 + 1.3);   // the valley the flight follows
// T = [hills, mountains, water level, dune sharpness]
export function height(x, z, T) {
  const wx = x + 60 * sin(z * 0.0031) + 25 * sin(z * 0.011 + x * 0.004), wz = z + 70 * sin(x * 0.0027) + 20 * sin(x * 0.012);
  const side = abs(x - course(z)), far = smooth(170, 1500, side);
  let h = T[0] * (0.55 * sin(wx * 0.0083 + 0.6) * sin(wz * 0.0071) + 0.3 * sin(wx * 0.019 + wz * 0.013) + 0.15 * sin(wz * 0.041 - wx * 0.033));
  h += T[1] * far * (0.62 * ridge(wx * 0.0019 + wz * 0.0008) + 0.28 * ridge(wz * 0.0037 - wx * 0.0021) + 0.13 * ridge(wx * 0.0096 + wz * 0.0071));
  h += T[3] * ridge(wx * 0.011 + wz * 0.006);
  h *= smooth(-40, 260, -z) * 0.92 + 0.08;                                       // flat apron under the ramp
  return max(h, T[2]);
}
export const HEIGHT_GLSL = `
uniform vec4 uT;
float ridge(float v){float r=1.-abs(sin(v));return r*r;}
float course(float z){return 160.*sin(z*.00083)+70.*sin(z*.0021+1.3);}
float rawHeight(vec2 p){float x=p.x,z=p.y;
 float wx=x+60.*sin(z*.0031)+25.*sin(z*.011+x*.004),wz=z+70.*sin(x*.0027)+20.*sin(x*.012);
 float far=smoothstep(170.,1500.,abs(x-course(z)));
 float h=uT.x*(.55*sin(wx*.0083+.6)*sin(wz*.0071)+.3*sin(wx*.019+wz*.013)+.15*sin(wz*.041-wx*.033));
 h+=uT.y*far*(.62*ridge(wx*.0019+wz*.0008)+.28*ridge(wz*.0037-wx*.0021)+.13*ridge(wx*.0096+wz*.0071));
 h+=uT.w*ridge(wx*.011+wz*.006);
 return h*(smoothstep(-40.,260.,-z)*.92+.08);}
float height(vec2 p){return max(rawHeight(p),uT.z);}
`;
