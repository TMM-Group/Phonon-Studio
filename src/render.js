import { dot } from "./data.js";
import { modes } from "./crystal.js";
import { imageModes } from "./polyhedra.js";
// Analytic sphere impostors and cylindrical strips. Only uniforms change on a frame.
const vs = `#version 300 es
precision highp float;
precision highp int;
uniform mat3 camera;
uniform vec2 shift, screen, phase;
uniform float size, arrow;
uniform highp int kind;
uniform highp sampler2D atoms;
uniform int atomCount, siteCount, atomBase, imageStart, imageBase, faceBase;
uniform ivec2 repeats;
uniform vec3 wave;
layout(location=1) in vec3 cell;
out vec2 uv;
out vec3 color;
out float radius;
vec4 texel(int k){
 return texelFetch(atoms,ivec2(k%1024,k/1024),0);
}
vec4 attr(int idx,int slot){
 return texel(atomBase+idx*2+slot);
}
// Translation R contributes exp(i*q.R) once. Fold this phase into the two
// frame coefficients so every translated image can use the same basis data.
vec3 motion(int idx){
 if(phase.x==0. && phase.y==0.) return vec3(0.);
 int site=idx%siteCount;
 int cellIndex=idx/siteCount;
 vec3 translation=vec3(cellIndex/(repeats.x*repeats.y),
   (cellIndex/repeats.y)%repeats.x,cellIndex%repeats.y);
 if(idx>=imageStart){
  vec4 imageData=texel(imageBase+idx-imageStart);
  translation=imageData.xyz;
  site=int(imageData.w);
 }
 float angle=dot(wave,translation);
 float c=cos(angle),s=sin(angle);
 vec2 weights=mat2(c,-s,s,c)*phase;
 return weights.x*texel(site*2).xyz+weights.y*texel(site*2+1).xyz;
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
 }else if(kind==4){
  vec4 face=texel(faceBase+i);
  p=pos(int(face[gl_VertexID]));
  uv=vec2(gl_VertexID==0 ? 1. : 0.,gl_VertexID==1 ? 1. : 0.);
  color=p; radius=face.w;
 }else{
  vec3 a,b;
  if(kind==1){vec2 ends=texel(atomBase+2*atomCount+i).xy; a=pos(int(ends.x));b=pos(int(ends.y));radius=.105;}
  else { vec3 v=camera*motion(i);a=camera*attr(i,0).xyz+v;b=a+v*arrow;radius=.05; }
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
uniform float opacity, edgeWidth;
uniform vec3 tint;
out vec4 frag;
void main(){
 gl_FragDepth=gl_FragCoord.z;
 if(kind==4){
  vec3 bary=vec3(uv,1.-uv.x-uv.y);
  vec3 widths=max(vec3(.0000001),fwidth(bary));
  vec3 edge=1.-smoothstep(widths*max(0.,edgeWidth-.6),widths*(edgeWidth+.6),bary);
  int mask=int(radius+.5);
  float stroke=max((mask&1)!=0?edge.x:0.,max((mask&2)!=0?edge.y:0.,(mask&4)!=0?edge.z:0.));
  vec3 n=normalize(cross(dFdx(color),dFdy(color)));
  float lit=dot(n,normalize(vec3(-.46,.76,.55)));
  vec3 shade=tint*(.77+.31*lit)+vec3(.04+.08*max(0.,lit));
  vec3 rgb=mix(shade,tint*.86+vec3(.14),stroke);
  float a=min(.92,opacity*(1.+1.25*stroke));
  frag=vec4(rgb,gl_FrontFacing?a:a*.48);
  return;
 }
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
      "siteCount",
      "imageStart",
      "imageBase",
      "faceBase",
      "tint",
      "opacity",
      "edgeWidth",
      "atomBase",
      "repeats",
      "wave",
    ].map((k) => [k, gl.getUniformLocation(program, k)]),
  );
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (let f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
  const edges = gl.createBuffer();
  let last, previousMode, scratch, modeWidth, modeHeight;
  return {
    gpu: true,
    dispose() {
      gl.deleteBuffer(edges);
      gl.deleteTexture(tex);
      gl.deleteProgram(program);
    },
    draw(g, mode, r, [scale, dx, dy], p, t) {
      // Texture layout: two texels per input site (dynamic), two per
      // displayed atom (static), one per bond, then optional periodic
      // image translations and triangle indices. No frame-by-frame uploads.
      const visible = g.poly?.fit ?? g;
      const rebuild = g !== last;
      if (rebuild) {
        gl.uniform1i(U.atomCount, visible.n);
        gl.uniform1i(U.imageStart, g.explicit ? 0 : g.n);
        gl.uniform1i(U.siteCount, g.sites);
        gl.uniform2i(U.repeats, g.reps[1], g.reps[2]);
        gl.bindBuffer(gl.ARRAY_BUFFER, edges);
        gl.bufferData(gl.ARRAY_BUFFER, g.edges, gl.STATIC_DRAW);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(1, 0);
        modeWidth = Math.min(g.sites * 2, 1024);
        modeHeight = Math.ceil((g.sites * 2) / 1024);
        scratch = new Float32Array(modeWidth * modeHeight * 4);
        last = g;
      }
      if (rebuild || mode !== previousMode) {
        const v = mode?.vector;
        if (v) {
          for (let i = 0; i < g.sites; i++) {
            const k = 8 * i;
            for (let j = 0; j < 3; j++) {
              scratch[k + j] = v[6 * i + j];
              scratch[k + j + 4] = v[6 * i + 3 + j];
            }
          }
        } else scratch.fill(0);
        const q = mode?.q ?? [0, 0, 0];
        gl.uniform3f(
          U.wave,
          ...q.map((v) => (v - Math.round(v)) * 2 * Math.PI),
        );
        if (rebuild) {
          const base = scratch.length / 4;
          gl.uniform1i(U.atomBase, base);
          const imageBase = base + visible.n * 2 + visible.bonds.length / 2;
          const faceBase =
            imageBase + (g.explicit ? visible.n : visible.n - g.n);
          const count = faceBase + (g.poly?.faces?.length ?? 0) / 4;
          const buffer = new Float32Array(Math.ceil(count / 1024) * 4096);
          buffer.set(scratch);
          for (let i = 0; i < visible.n; i++) {
            const k = (base + 2 * i) * 4;
            for (let j = 0; j < 7; j++)
              buffer[k + j] = visible.atoms[7 * i + j];
          }
          for (let i = 0; i < visible.bonds.length; i += 2) {
            const k = (base + 2 * visible.n + i / 2) * 4;
            buffer[k] = visible.bonds[i];
            buffer[k + 1] = visible.bonds[i + 1];
          }
          gl.uniform1i(U.imageBase, imageBase);
          if (g.explicit) buffer.set(g.explicit, imageBase * 4);
          if (g.poly?.count) {
            gl.uniform1i(U.faceBase, faceBase);
            gl.uniform3fv(U.tint, g.poly.tint);
            buffer.set(g.poly.shifts, (imageBase + (g.explicit ? g.n : 0)) * 4);
            buffer.set(g.poly.faces, faceBase * 4);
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
        } else {
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            modeWidth,
            modeHeight,
            gl.RGBA,
            gl.FLOAT,
            scratch,
          );
        }
        previousMode = mode;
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
      const amplitude = mode ? p.amplitude : 0;
      gl.uniform2f(U.phase, Math.cos(t) * amplitude, Math.sin(t) * amplitude);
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
      if (p.bonds && visible.bonds.length && p.style === "Ball and stick") {
        draw(1, visible.bonds.length / 2);
      }
      draw(0, visible.n);
      if (p.vectors && amplitude) draw(2, g.n);
      if (g.poly?.count) {
        // Opaque objects retain depth. Draw translucent back faces first,
        // then front faces. The lattice and arrows stay depth-tested.
        gl.uniform1i(U.kind, 4);
        gl.uniform1f(U.opacity, p.polyOpacity ?? 0.34);
        gl.uniform1f(U.edgeWidth, Math.max(0.7, scale * 0.016));
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(
          gl.SRC_ALPHA,
          gl.ONE_MINUS_SRC_ALPHA,
          gl.ONE,
          gl.ONE_MINUS_SRC_ALPHA,
        );
        gl.enable(gl.CULL_FACE);
        for (const side of [gl.FRONT, gl.BACK]) {
          gl.cullFace(side);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, g.poly.faces.length / 4);
        }
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
    },
  };
}
// Portable fallback for software-only or remote desktops.
function cpu(canvas) {
  const ctx = canvas.getContext("2d");
  let last, previousMode, u;
  return {
    gpu: false,
    dispose() {},
    draw(g, mode, r, [scale, dx, dy], p, t) {
      if (g !== last || previousMode !== mode) {
        u = imageModes(g, modes(g, mode?.vector, mode?.q), mode);
        last = g;
        previousMode = mode;
      }
      const visible = g.poly?.fit ?? g;
      const ca = Math.cos(t),
        sa = Math.sin(t);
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
          (k) => p.amplitude * (ca * u[i * 6 + k] + sa * u[i * 6 + k + 3]),
        );
      const coords = Array.from({ length: visible.n }, (_, i) =>
        project(move(i).map((v, k) => visible.atoms[i * 7 + k] + v)),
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
        for (let i = 0; i < visible.bonds.length; i += 2)
          line(
            coords[visible.bonds[i]],
            coords[visible.bonds[i + 1]],
            "#96a2b8",
            scale * 0.19,
          );
      if (g.poly?.count) {
        const { faces, tint } = g.poly;
        const ordered = Array.from(
          { length: faces.length / 4 },
          (_, i) => i * 4,
        );
        const depth = (i) =>
          coords[faces[i]][2] +
          coords[faces[i + 1]][2] +
          coords[faces[i + 2]][2];
        ordered.sort((i, j) => depth(i) - depth(j));
        const opacity = p.polyOpacity ?? 0.34;
        const paint = (factor, alpha) =>
          "rgba(" +
          Array.from(tint, (v) => Math.min(255, Math.round(v * factor))).join(
            ",",
          ) +
          "," +
          alpha +
          ")";
        const stroke = paint(255, Math.min(0.92, opacity * 1.8));
        const frontFill = paint(250, opacity);
        const backFill = paint(165, opacity * 0.48);
        const width = Math.max(1, scale * 0.022);
        for (const i of ordered) {
          const a = coords[faces[i]],
            b = coords[faces[i + 1]],
            c = coords[faces[i + 2]];
          const mask = faces[i + 3];
          const normal =
            (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
          const front = normal < 0;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(c[0], c[1]);
          ctx.closePath();
          ctx.fillStyle = front ? frontFill : backFill;
          ctx.fill();
          if (mask & 1) line(b, c, stroke, width);
          if (mask & 2) line(c, a, stroke, width);
          if (mask & 4) line(a, b, stroke, width);
        }
      }
      for (let i of coords
        .map((_, i) => i)
        .sort((a, b) => coords[a][2] - coords[b][2])) {
        const [x, y] = coords[i],
          s = visible.atoms[7 * i + 3] * p.size * scale,
          rgb = visible.atoms.subarray(7 * i + 4, 7 * i + 7);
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
        if (p.vectors && i < g.n) {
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
