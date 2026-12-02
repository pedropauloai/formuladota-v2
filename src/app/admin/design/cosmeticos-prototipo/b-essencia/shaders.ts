// PROTÓTIPO, direção B: o código de todos os efeitos num arquivo só, compilado em um programa por efeito
// (#define KIND): o D3D11 do Chrome no Windows não compila o shader com todos juntos. Saída pré-multiplicada,
// com pontilhado abaixo de 1/255 contra faixas no degradê escuro.

export const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

export const TIPO = { anel: 0, cantos: 1, fumaca: 2, aurora: 3, nebulosa: 4, linha: 5, nucleo: 6 } as const;

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform vec2 u_org;
uniform float u_time;
uniform float u_style;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform float u_dual;
uniform float u_int;
uniform float u_seed;
uniform vec4 u_box;
uniform float u_rad;

#define PI 3.14159265

float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return v; }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec2 circ(float a, float k){ return vec2(cos(a), sin(a)) * k; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float sdHex(vec2 p, float r){
  vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

#if KIND == 0
// Fagulhas que saem da borda do quadrado e somem (laço de tamanho fixo: o D3D11 não compila o laço com saída variável).
float faiscas(vec2 p, float S, float t){
  float sp = 0.0;
  for (int i = 0; i < N_FAISCAS; i++){
    float fi = float(i);
    float pr = fract(hash(vec2(fi, 3.1 + u_seed)) + t * (0.22 + hash(vec2(fi, 5.7)) * 0.3));
    float ang = hash(vec2(fi, u_seed)) * 2.0 * PI + pr * 0.5;
    vec2 dir = vec2(cos(ang), sin(ang));
    float borda = (S * 0.5) / max(abs(dir.x), abs(dir.y));
    vec2 pos = dir * (borda + pr * S * 0.5) + vec2(0.0, pr * S * 0.12);
    float vida = (1.0 - pr) * smoothstep(0.0, 0.12, pr);
    sp += smoothstep(S * 0.032, 0.0, length(p - pos)) * vida;
  }
  return sp;
}

// Cada estilo do anel é um programa próprio (ESTILO e DUPLO definidos na compilação), sem desvio por uniforme.
vec4 anel(vec2 px){
  vec2 p = px - (u_box.xy + u_box.zw * 0.5);
  float S = u_box.z;
  float d = sdBox(p, u_box.zw * 0.5, u_rad);
  float dn = d / S;
  float fora = max(dn, 0.0);
  float t = u_time;
  float fio = exp(-abs(dn) * 42.0);
  float dentro = (1.0 - step(0.0, d)) * exp(min(dn, 0.0) * 30.0) * 0.22;
  // Tudo o que não é o fio fica fora da foto: a energia contorna o rosto, não pinta por cima.
  float ext = smoothstep(-0.01, 0.025, dn);
  vec3 col = vec3(0.0);
  float a = 0.0;
#if ESTILO == 0
  float resp = 0.5 + 0.5 * sin(t * 2.0 + u_seed);
  float halo = exp(-fora * 10.0) * (0.35 + 0.65 * resp) * ext;
  col = u_c1 * (fio * 1.3 + halo * 0.8 + dentro);
  a = fio + halo * 0.7 + dentro;
#else
  float ang = atan(p.y, p.x);
  float f1 = fbm(circ(ang - t * 0.9, 2.3) + vec2(dn * 7.0, u_seed));
  float corr = smoothstep(0.4, 0.8, f1) * exp(-fora * 8.0) * ext;
  float aura = exp(-fora * 12.0) * ext;
  col = u_c1 * (fio * 1.2 + corr * 1.7 + aura * 0.35 + dentro);
  a = fio + corr + aura * 0.3 + dentro;
#if DUPLO == 1
  float f2 = fbm(circ(ang + t * 0.75, 2.3) + vec2(dn * 7.0, u_seed + 7.3));
  float c2 = smoothstep(0.52, 0.84, f2) * exp(-fora * 9.0) * ext;
  col += u_c3 * c2 * 1.6;
  a += c2;
#endif
#if ESTILO >= 2
  float sp = faiscas(p, S, t);
  col += (u_c3 + vec3(0.45)) * sp * 1.5;
  a += sp;
#endif
#if ESTILO >= 3
  float n1 = fbm(circ(ang, 3.1) + vec2(u_seed, dn * 5.5 - t * 2.2));
  float n2 = fbm(circ(ang, 6.3) + vec2(u_seed + 3.0, dn * 10.0 - t * 3.0));
  float chama = smoothstep(0.0, 0.5, n1 * 0.78 + n2 * 0.36 - fora * 2.7 - 0.1) * step(0.0, d + S * 0.02);
  vec3 fc = mix(u_c2, u_c1, smoothstep(0.0, 0.45, chama));
  fc = mix(fc, vec3(1.0, 0.93, 0.78), smoothstep(0.5, 1.0, chama) * exp(-fora * 18.0));
  col += fc * chama * 1.35;
  a += chama * 0.95;
#endif
#endif
  return vec4(col, a) * u_int;
}
#endif

#if KIND == 1
vec4 cantos(vec2 px){
  vec2 p = px - (u_box.xy + u_box.zw * 0.5);
  float S = u_box.z;
  float h = S * 0.5;
  vec2 q = abs(p);
  float off = S * 0.1;
  float comp = S * 0.36;
  float k = h + off;
  float dh = length(vec2(clamp(q.x, h - comp, k), k) - q);
  float dv = length(vec2(k, clamp(q.y, h - comp, k)) - q);
  float dl = min(dh, dv);
  float w = max(0.9, S * 0.028);
  float linha = smoothstep(w, w * 0.3, dl);
  float brilho = exp(-dl / (S * 0.07));
  float t = u_time;
  float L = (k - (h - comp)) * 2.0;
  float ao = dh < dv ? (q.x - (h - comp)) : (k - (h - comp)) + (k - q.y);
  float s = clamp(ao / L, 0.0, 1.0);
  float resp = u_style < 0.5 ? 0.55 + 0.45 * sin(t * 2.0 + u_seed) : 0.8;
  vec3 col = u_c1 * (linha * 1.1 + brilho * 0.55 * resp);
  float a = linha * 0.95 + brilho * 0.5 * resp;
  if (u_style > 0.5) {
    float ph = fract(t * 0.42);
    float e1 = (s - ph) * 7.0;
    float corre = exp(-e1 * e1) * (linha + brilho * 0.8);
    col += (u_c1 + vec3(0.35)) * corre * 1.4;
    a += corre;
    if (u_dual > 0.5) {
      float ph2 = fract(-t * 0.34 + 0.5);
      float e2 = (s - ph2) * 7.0;
      float c2 = exp(-e2 * e2) * (linha + brilho * 0.8);
      col += u_c3 * c2 * 1.5;
      a += c2;
    }
  }
  return vec4(col, a) * u_int;
}
#endif

#if KIND == 2
vec4 fumaca(vec2 px){
  vec2 uv = px / u_res;
  float asp = u_res.x / u_res.y;
  float t = u_time * 0.085;
  vec2 p = vec2(uv.x * asp, uv.y) * 2.4;
  p.y -= t * 2.4;
  vec2 q = vec2(fbm(p + u_seed), fbm(p + vec2(5.2, 1.3)));
  vec2 r = vec2(fbm(p + 2.0 * q + vec2(1.7, 9.2) + t), fbm(p + 2.0 * q + vec2(8.3, 2.8) - t));
  float d = pow(clamp(fbm(p + 2.0 * r), 0.0, 1.0), 1.5);
  d *= smoothstep(1.0, 0.05, uv.y) * 1.5;
  vec3 col = mix(u_c1 * 0.12, u_c1, smoothstep(0.05, 0.5, d));
  col = mix(col, u_c2, smoothstep(0.42, 0.9, d));
  col += u_c2 * pow(d, 2.6);
  float a = d * u_int;
  float brasa = 0.0;
  for (int i = 0; i < 14; i++){
    float fi = float(i);
    float pr = fract(hash(vec2(fi, 9.1)) + u_time * (0.05 + hash(vec2(fi, 3.7)) * 0.07));
    vec2 pos = vec2(hash(vec2(fi, 7.13)) * asp + sin(pr * 6.0 + fi) * 0.04, pr * 1.1 - 0.05);
    float dd = length(vec2(uv.x * asp, uv.y) - pos);
    brasa += smoothstep(0.006, 0.0, dd) * (1.0 - pr) * (0.65 + 0.35 * sin(u_time * 9.0 + fi * 5.0));
  }
  col += (u_c2 + vec3(0.5)) * brasa * 2.0;
  a += brasa * 1.6 * u_int;
  return vec4(col * min(a, 1.0), a);
}
#endif

#if KIND == 3
vec4 aurora(vec2 px){
  vec2 uv = px / u_res;
  float t = u_time;
  vec3 col = mix(vec3(0.008, 0.016, 0.028), vec3(0.02, 0.05, 0.07), uv.y);
  vec2 g = floor(px / 2.5);
  float st = step(0.9965, hash(g + u_seed)) * (0.55 + 0.45 * sin(t * 1.3 + hash(g) * 30.0));
  col += vec3(0.85, 0.9, 1.0) * st * smoothstep(0.35, 0.95, uv.y) * 0.7;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float base = 0.34 + fi * 0.11 + 0.2 * fbm(vec2(uv.x * 1.5 + t * 0.025 + fi * 3.1, fi + u_seed));
    float dy = uv.y - base;
    float cortina = exp(-max(dy, 0.0) * (4.0 + fi * 2.5)) * smoothstep(-0.06, 0.0, dy);
    float raios = 0.45 + 0.55 * fbm(vec2(uv.x * 24.0 + fi * 7.0 + t * 0.15, t * 0.2 + fi));
    vec3 cc = mix(u_c1, u_c2, clamp(dy * 3.0 + fi * 0.3, 0.0, 1.0));
    col += cc * cortina * raios * (0.62 - fi * 0.14);
  }
  float horizonte = 0.16 + 0.07 * fbm(vec2(uv.x * 3.5 + u_seed, 0.5));
  col = mix(col, vec3(0.006, 0.008, 0.012), smoothstep(horizonte + 0.006, horizonte - 0.006, uv.y));
  return vec4(col, 1.0);
}
#endif

#if KIND == 4
vec4 nebulosa(vec2 px){
  vec2 uv = px / u_res;
  float asp = u_res.x / u_res.y;
  float t = u_time * 0.05;
  vec2 p = vec2(uv.x * asp, uv.y) * 2.1;
  vec2 q = vec2(fbm(p + vec2(0.0, t) + u_seed), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p + 3.0 * q + vec2(8.3, 2.8)));
  float f = fbm(p + 2.5 * r);
  vec3 col = vec3(0.022, 0.01, 0.012);
  col = mix(col, u_c2 * 0.6, smoothstep(0.3, 0.72, f));
  col = mix(col, u_c1, smoothstep(0.58, 0.95, f) * clamp(length(q), 0.0, 1.0));
  col += u_c3 * pow(smoothstep(0.5, 1.0, f * length(r)), 3.0) * 1.3;
  float brasa = 0.0;
  for (int i = 0; i < 16; i++){
    float fi = float(i);
    float pr = fract(hash(vec2(fi, 2.2)) + u_time * (0.03 + hash(vec2(fi, 6.1)) * 0.05));
    vec2 pos = vec2(hash(vec2(fi, 4.4)) * asp, pr * 1.1 - 0.05);
    brasa += smoothstep(0.005, 0.0, length(vec2(uv.x * asp, uv.y) - pos)) * (1.0 - pr) * (0.6 + 0.4 * sin(u_time * 8.0 + fi * 3.0));
  }
  col += (u_c3 + vec3(0.4)) * brasa * 1.8;
  return vec4(col, 1.0);
}
#endif

#if KIND == 5
vec4 linha(vec2 px){
  vec2 uv = px / u_res;
  float t = u_time;
  float x = (px.x - u_box.x) / max(u_res.y, 1.0);
  float alcance = exp(-max(x, 0.0) * 0.32) * smoothstep(-0.6, 0.2, x);
  float y = (uv.y - 0.5) * 2.0;
  float v = clamp(1.0 - y * y, 0.0, 1.0);
  float n1 = fbm(vec2(x * 0.9 - t * 0.7, uv.y * 2.0 + u_seed));
  float n2 = fbm(vec2(x * 1.7 - t * 1.1, uv.y * 3.0 + u_seed + 4.0));
  float w = smoothstep(0.34, 0.8, n1 * 0.72 + n2 * 0.48) * alcance * v * 1.35;
  vec3 col = mix(u_c2, u_c1, w) * w;
  float a = w;
  if (u_dual > 0.5) {
    float m = fbm(vec2(x * 1.2 + t * 0.55, uv.y * 2.4 + u_seed + 9.0));
    float w2 = smoothstep(0.55, 0.9, m) * alcance * v;
    col += u_c3 * w2;
    a += w2 * 0.8;
  }
  float base = alcance * v * 0.24;
  col += u_c2 * base;
  a += base;
  return vec4(col * u_int, a * u_int);
}
#endif

#if KIND == 6
vec4 nucleo(vec2 px){
  vec2 p = (px - u_res * 0.5) / (min(u_res.x, u_res.y) * 0.5);
  float d = sdHex(p, 0.8);
  float t = u_time;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float sw = fbm(circ(ang + t * 0.7, 1.6) + vec2(r * 3.0 - t * 0.9, u_seed));
  vec3 col = mix(u_c2 * 0.35, u_c1, smoothstep(0.3, 0.8, sw));
  col += vec3(1.0) * exp(-r * 4.2) * (0.85 + 0.15 * sin(t * 3.0));
  float dentro = smoothstep(0.03, -0.03, d);
  float aro = exp(-abs(d) * 26.0);
  vec3 c = col * dentro + u_c3 * aro * 1.3;
  float a = max(dentro, aro);
  return vec4(c, a) * u_int;
}
#endif

void main(){
  vec2 px = gl_FragCoord.xy - u_org;
#if KIND == 0
  vec4 o = anel(px);
#elif KIND == 1
  vec4 o = cantos(px);
#elif KIND == 2
  vec4 o = fumaca(px);
#elif KIND == 3
  vec4 o = aurora(px);
#elif KIND == 4
  vec4 o = nebulosa(px);
#elif KIND == 5
  vec4 o = linha(px);
#else
  vec4 o = nucleo(px);
#endif
  o.a = clamp(o.a, 0.0, 1.0);
  o.rgb = min(o.rgb, vec3(o.a));
  float dz = (ign(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(o.rgb + dz, 0.0, 1.0), clamp(o.a + dz, 0.0, 1.0));
}
`;

/** Fonte do programa de um efeito: só a função dele entra no shader; o anel ganha o estilo e as duas correntes. */
export const fragDe = (tipo: number, estilo = 1, duplo = false) =>
  `#define KIND ${tipo}
#define ESTILO ${estilo}
#define DUPLO ${duplo ? 1 : 0}
#define N_FAISCAS ${estilo >= 3 ? 16 : 11}
${FRAG}`;
