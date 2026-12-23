import { dot } from "./data.js";
// Analytic sphere impostors and cylindrical strips. Only uniforms change on a frame.
const vs = `#version 300 es
precision highp float;
precision highp int;
uniform mat3 camera;
uniform vec2 shift, screen, phase;
uniform float size, arrow;
uniform highp int kind;
uniform highp sampler2D atoms;
uniform int atomCount;
layout(location=1) in vec3 cell;
out vec2 uv;
out vec3 color;
out float radius;
vec4 attr(int idx,int slot){
 int k=idx*4+slot;
 return texelFetch(atoms,ivec2(k%1024,k/1024),0);
}
vec3 motion(int idx){
 return phase.x*attr(idx,2).xyz+phase.y*attr(idx,3).xyz;
}
vec3 pos(int idx){
 return camera*(attr(idx,0).xyz+motion(idx));
}
void main(){
 vec2 corner=vec2((gl_VertexID&1)*2-1,((gl_VertexID>>1)&1)*2-1);
 uv=corner;
 int i=gl_InstanceID;
 vec3 p;
 color=vec3(0.65,0.7,0.8); radius=0.;
 if(kind==0){
  p=pos(i); radius=attr(i,0).w*size; p.xy+=corner*radius;
  color=attr(i,1).xyz;
 }else if(kind==3){
  p=camera*cell;
 }else{
  vec3 a,b;
  if(kind==1){vec2 ends=attr(i+atomCount,0).xy; a=pos(int(ends.x));b=pos(int(ends.y));radius=.105;}
  else { a=pos(i); vec3 v=camera*motion(i);b=a+v*arrow;radius=.05; }
  vec2 delta=b.xy-a.xy;
  vec2 perp=vec2(-delta.y,delta.x)/max(.00001,length(delta));
  p=mix(a,b,corner.x*.5+.5);p.xy+=perp*corner.y*radius*(kind==2?3.:1.);
 }
 gl_Position=vec4((p.xy-shift)*screen,-p.z/2000.,1.);
}`;
const fs = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 color;
in float radius;
uniform highp int kind;
out vec4 frag;
void main(){
 gl_FragDepth=gl_FragCoord.z;
 if(kind==3){frag=vec4(.65,.73,.84,1);return;}
 if(kind==2){
  if(abs(uv.y)>(uv.x>.35?(1.-uv.x)/.65:.27))discard;
  frag=vec4(1.,.8,.27,1.);return;
 }
 if(kind==1){
  float t=uv.y;
  float d=sqrt(max(0.,1.-t*t));
  frag=vec4(vec3(.24,.26,.32)+color*(.56*d+.32*t+.55*exp(-36.*(t-.38)*(t-.38))),1.);
  gl_FragDepth-=radius*d/4000.;return;
 }
 float rr=dot(uv,uv);if(rr>1.)discard;
 vec3 n=vec3(uv,sqrt(1.-rr));
 vec3 light=normalize(vec3(-.46,.76,.55));
 float a=max(0.,dot(n,light));
 float spec=max(0.,dot(n,normalize(light+vec3(0.,0.,1.))));
 float rim=pow(1.-n.z,2.);
 vec3 result=color*(.46+.68*a+.16*n.y)+vec3(.68*pow(spec,52.)+.19*pow(spec,9.))+
    vec3(.10,.14,.2)*rim+color*.14*max(0.,-n.y)*rim;
 frag=vec4(result,1.);
 gl_FragDepth-=radius*n.z/4000.;
}`;
export function renderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
  });
  if (!gl) return cpu(canvas);
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.vertexAttribI4ui(0, 0, 0, 0, 0);
  const U = Object.fromEntries(
    [
      "camera",
      "shift",
      "screen",
      "phase",
      "size",
      "arrow",
      "kind",
      "atomCount",
    ].map((k) => [k, gl.getUniformLocation(program, k)]),
  );
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (let f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
  const edges = gl.createBuffer();
  let last, mode, buffer;
  return {
    gpu: true,
    dispose() {
      gl.deleteBuffer(edges);
      gl.deleteTexture(tex);
      gl.deleteProgram(program);
    },
    draw(g, u, r, [scale, dx, dy], p, t) {
      if (g !== last) {
        gl.uniform1i(U.atomCount, g.n);

        gl.bindBuffer(gl.ARRAY_BUFFER, edges);
        gl.bufferData(gl.ARRAY_BUFFER, g.edges, gl.STATIC_DRAW);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(1, 0);
        buffer = new Float32Array(
          Math.ceil((g.n + g.bonds.length / 2) / 256) * 4096,
        );
        for (let k = 0; k < g.bonds.length; k += 2) {
          buffer[(g.n + k / 2) * 16] = g.bonds[k];
          buffer[(g.n + k / 2) * 16 + 1] = g.bonds[k + 1];
        }
        for (let i = 0; i < g.n; i++)
          buffer.set(g.atoms.subarray(i * 7, i * 7 + 7), i * 16);
        last = g;
        mode = null;
      }
      if (u !== mode) {
        for (let i = 0; i < g.n; i++) {
          buffer.set(u.subarray(i * 6, i * 6 + 3), i * 16 + 8);
          buffer.set(u.subarray(i * 6 + 3, i * 6 + 6), i * 16 + 12);
        }
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA32F,
          1024,
          buffer.length / 4096,
          0,
          gl.RGBA,
          gl.FLOAT,
          buffer,
        );
        mode = u;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(
        U.camera,
        false,
        [0, 1, 2].flatMap((j) => r.map((v) => v[j])),
      );
      gl.uniform2f(U.shift, dx, dy);
      gl.uniform2f(
        U.screen,
        (2 * scale) / canvas.width,
        (2 * scale) / canvas.height,
      );
      gl.uniform2f(
        U.phase,
        Math.cos(t) * p.amplitude,
        Math.sin(t) * p.amplitude,
      );
      gl.uniform1f(U.size, p.size);
      gl.uniform1f(U.arrow, 6);
      const draw = (kind, n) => {
        gl.uniform1i(U.kind, kind);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      };
      if (p.cell) {
        gl.enableVertexAttribArray(1);
        gl.uniform1i(U.kind, 3);
        gl.drawArrays(gl.LINES, 0, 24);
        gl.disableVertexAttribArray(1);
      }
      if (p.bonds && g.bonds.length && p.style === "Ball and stick") {
        draw(1, g.bonds.length / 2);
      }
      draw(0, g.n);
      if (p.vectors) draw(2, g.n);
    },
  };
}
// Portable fallback for software-only or remote desktops.
function cpu(canvas) {
  const ctx = canvas.getContext("2d");
  return {
    gpu: false,
    dispose() {},
    draw(g, u, r, [scale, dx, dy], p, t) {
      const w = canvas.width,
        h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const project = (a) => [
        w / 2 + scale * (dot(a, r[0]) - dx),
        h / 2 - scale * (dot(a, r[1]) - dy),
        dot(a, r[2]),
      ];
      const move = (i) =>
        [0, 1, 2].map(
          (k) =>
            p.amplitude *
            (Math.cos(t) * u[i * 6 + k] + Math.sin(t) * u[i * 6 + k + 3]),
        );
      const coords = Array.from({ length: g.n }, (_, i) =>
        project(move(i).map((v, k) => g.atoms[i * 7 + k] + v)),
      );
      const line = (a, b, c, l) => {
        ctx.beginPath();
        ctx.strokeStyle = c;
        ctx.lineWidth = l;
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      if (p.cell)
        for (let i = 0; i < g.edges.length; i += 6)
          line(
            project(g.edges.subarray(i, i + 3)),
            project(g.edges.subarray(i + 3, i + 6)),
            "#abc",
            1.3,
          );
      if (p.bonds && p.style === "Ball and stick")
        for (let i = 0; i < g.bonds.length; i += 2)
          line(
            coords[g.bonds[i]],
            coords[g.bonds[i + 1]],
            "#96a2b8",
            scale * 0.19,
          );
      for (let i of coords
        .map((_, i) => i)
        .sort((a, b) => coords[a][2] - coords[b][2])) {
        const [x, y] = coords[i],
          s = g.atoms[7 * i + 3] * p.size * scale,
          rgb = g.atoms.subarray(7 * i + 4, 7 * i + 7);
        const color = (f) =>
          "rgb(" + Array.from(rgb, (v) => Math.round(v * f)).join(",") + ")";
        let paint = color(240);
        if (g.n < 4000) {
          paint = ctx.createRadialGradient(
            x - s * 0.32,
            y - s * 0.45,
            0,
            x,
            y,
            s,
          );
          paint.addColorStop(0, "#fff");
          paint.addColorStop(0.23, color(290));
          paint.addColorStop(0.8, color(164));
          paint.addColorStop(1, color(93));
        }
        ctx.beginPath();
        ctx.arc(x, y, s, 0, Math.PI * 2);
        ctx.fillStyle = paint;
        ctx.fill();
        if (p.vectors) {
          const a = move(i),
            b = [x + dot(a, r[0]) * scale * 6, y - dot(a, r[1]) * scale * 6];
          line([x, y], b, "#ffcf54", 2);
          const ang = Math.atan2(b[1] - y, b[0] - x);
          if (Math.hypot(b[0] - x, b[1] - y) > 5)
            for (let d of [-0.45, 0.45])
              line(
                b,
                [b[0] - 7 * Math.cos(ang + d), b[1] - 7 * Math.sin(ang + d)],
                "#ffcf54",
                2,
              );
        }
      }
    },
  };
}
