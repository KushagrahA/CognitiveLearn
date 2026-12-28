import React, { useEffect, useRef, useState, useId } from "react";
import { X, Check, SlidersHorizontal } from "lucide-react";

type Creature = "Tide" | "Pip" | "Mira";
type Mood =
  | "idle"
  | "listening"
  | "speaking"
  | "thinking"
  | "celebrate"
  | "encourage"
  | "complete";
export function companion(): Creature {
  try {
    if (localStorage.getItem("cl.companion") === "Pip") return "Pip";
  } catch {}
  return "Mira";
}
// One light source, individual anatomy. Every SVG gets locally scoped paint servers.
export function Spirit({
  name,
  mood = "idle",
}: {
  name: Creature;
  mood?: Mood;
}) {
  const id = useId().replaceAll(":", ""),
    url = (suffix: string) => "url(#" + id + suffix + ")";
  const pip = name === "Pip",
    tide = name === "Tide",
    warm = pip ? "#ffc7a7" : tide ? "#fff3b6" : "#fff3d2",
    color = pip ? "#f6766c" : tide ? "#ffad3b" : "#f68438",
    deep = pip ? "#963451" : tide ? "#b83315" : "#933b1a";
  const body = pip
    ? "M33 90 C28 33 82 29 100 42 C133 16 185 49 169 104 C158 160 45 168 33 90Z"
    : tide
      ? "M25 102 C25 55 76 19 100 10 C112 53 173 41 174 102 C179 157 153 170 130 153 Q102 179 75 155 Q27 179 25 102Z"
      : "M33 105 C30 51 80 20 101 25 C136 29 177 60 165 111 C150 160 60 169 33 105Z";
  const happy = mood === "celebrate" || mood === "complete";
  return (
    <svg
      viewBox="0 0 200 185"
      className={"spirit " + name + " " + mood}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id + "gel"} cx=".37" cy=".21" r=".84">
          <stop stopColor="white" />
          <stop offset=".24" stopColor={warm} />
          <stop offset=".55" stopColor={color} stopOpacity=".91" />
          <stop offset=".86" stopColor={deep} />
          <stop offset="1" stopColor={warm} />
        </radialGradient>
        <radialGradient id={id + "mask"} cy=".84" r=".96">
          <stop stopColor={deep} />
          <stop offset=".57" stopColor="#3c1e1a" />
          <stop offset="1" stopColor={color} />
        </radialGradient>
        <linearGradient id={id + "edge"} x2=".8" y2="1">
          <stop stopColor="white" />
          <stop offset=".45" stopColor={warm} stopOpacity=".36" />
          <stop offset="1" stopColor={warm} />
        </linearGradient>
        <linearGradient id={id + "glint"} x2="0" y2="1">
          <stop stopColor="white" stopOpacity=".93" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="drift">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? "translate(200 0) scale(-1 1)" : ""}>
            <g
              className="fin"
              fill={url("gel")}
              stroke={url("edge")}
              strokeWidth="1.5"
            >
              {pip ? (
                <path d="M48 108C5 117 4 99 25 90C-6 86 1 59 28 69C4 40 29 20 57 64Z" />
              ) : tide ? (
                <path d="M41 109C-1 109 -4 171 32 143L54 129Z" />
              ) : (
                <path d="M61 47C36 58 14 38 7 21C-6 99 36 148 70 103Z" />
              )}
            </g>
            {!tide && (
              <path fill={url("gel")} d="M95 131Q42 142 61 166Q82 175 95 131" />
            )}
          </g>
        ))}
        <g className="shell">
          <path
            d={body}
            fill={url("gel")}
            stroke={url("edge")}
            strokeWidth="2"
          />
          <path
            d={body}
            transform="translate(9 8) scale(.91 .9)"
            fill="none"
            stroke={warm}
            opacity=".39"
          />
          <path
            d="M42 98C44 64 72 61 103 62C136 61 163 76 157 105C151 138 119 138 92 136Q41 136 42 98"
            fill={url("mask")}
            stroke={warm}
            strokeWidth="1.7"
          />
          <path
            d="M49 92 Q54 67 100 66Q142 67 151 90 Q98 75 49 98"
            fill={url("glint")}
            opacity=".38"
          />
          <path d="M43 65 Q57 37 88 35 Q72 57 43 65" fill={url("glint")} />
          <circle cx="51" cy="55" r="3.6" fill="#fff" />
          <path
            d="M135 140Q163 132 165 98"
            stroke={warm}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            opacity=".7"
          />
        </g>
        <g className="gaze" fill={warm}>
          {[75, 125].map((x) => (
            <g key={x}>
              <ellipse
                className="blush"
                cx={x < 90 ? 61 : 139}
                cy="112"
                rx="7"
                ry="3.2"
                fill="#ffae90"
                opacity=".68"
              />
              {happy ? (
                <path
                  d={"M" + (x - 7) + " 102q7 -16 14 0"}
                  stroke={warm}
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : (
                <rect
                  className="blink"
                  x={x - 5}
                  y={pip ? 91 : 86}
                  width="10"
                  height={pip ? 13 : 22}
                  rx="5"
                />
              )}
            </g>
          ))}
          <path
            d="M92 109 Q100 118 108 109"
            fill="none"
            stroke={warm}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {mood === "speaking" && (
            <ellipse className="mouth" cx="100" cy="112" rx="7" ry="5" />
          )}
        </g>
        {mood === "thinking" && (
          <g className="thinkingDots">
            {[0, 1, 2].map((i) => (
              <circle key={i} cx={90 + i * 10} cy="51" r="3" fill="#104861" />
            ))}
          </g>
        )}
        {happy &&
          Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={"rotate(" + 45 * i + " 100 90)"}>
              <path
                className="spark"
                fill={warm}
                d="M100 19l2 7 6 2-6 2-2 8-2-8-6-2 6-2Z"
              />
            </g>
          ))}
      </g>
    </svg>
  );
}

export function Preferences({ children }: { children: React.ReactNode }) {
  const panel = useRef<HTMLDialogElement>(null);
  const [name, pick] = useState(companion),
    [error, warn] = useState(false);
  return (
    <>
      <button
        className="dropButton"
        aria-label="Choose a learning companion"
        onClick={() => panel.current?.showModal()}
      >
        {children}
        <Spirit name={name} />
        <span>
          <SlidersHorizontal />
          {name}
        </span>
      </button>
      <dialog
        ref={panel}
        className="companions"
        aria-label="Companion preferences"
      >
        <div className="bar">
          <h2>Your learning companion</h2>
          <button
            aria-label="Close preferences"
            onClick={() => panel.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>Choose who joins your lessons. Tide hosts your voice interviews.</p>
        <div className="options">
          {(["Mira", "Pip"] as const).map((n) => (
            <button
              key={n}
              className="companionOption"
              aria-pressed={n === name}
              onClick={() => {
                pick(n);
                try {
                  localStorage.setItem("cl.companion", n);
                } catch {
                  warn(true);
                }
              }}
            >
              <Spirit name={n} mood={name === n ? "celebrate" : "idle"} />
              <strong>
                {n} {name === n && <Check />}
              </strong>
              <small>
                {n === "Mira" ? "Calm & curious" : "Bright & playful"}
              </small>
            </button>
          ))}
        </div>
        <p role="status">
          {error
            ? "Storage unavailable. Choice is temporary."
            : name + " will join your next lesson."}
        </p>
        <button className="ghost" onClick={() => panel.current?.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}

// Optical lens over the same landscape, with dispersion, Fresnel rim and a
// traveling surface wave. Each disc samples its own region of the scene.
export function Lens() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      button = canvas.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
    });
    if (!gl) return;
    const prog = gl.createProgram()!;
    for (const [kind, source] of [
      [
        gl.VERTEX_SHADER,
        "attribute vec2 a; varying vec2 p; void main(){p=a;gl_Position=vec4(a,0.,1.);}",
      ],
      [
        gl.FRAGMENT_SHADER,
        `precision highp float;
 varying vec2 p;
 uniform sampler2D lake;
 uniform vec2 aim;
 uniform float t;
 vec4 bubble(vec2 q,vec2 at,float size){
   float r=length(q);if(r>=1.)return vec4(0.);
   float z=sqrt(max(0.,1.-r*r));
   vec3 n=normalize(vec3(q,z)+.001);
   vec3 l=normalize(vec3(-.51,.62,.65)+vec3(aim*.27,0.));
   float rim=pow(1.-z,2.);
   vec2 pos=at+q*vec2(.13,-.36)*size;
   vec2 d=q*(.14+.38*pow(r,4.)) *vec2(1.,-1.)*size;
   d+=.013*aim+.005*sin(t+q.yx*9.);
   vec3 col=vec3(texture2D(lake,pos-d*1.045).r,texture2D(lake,pos-d).g,texture2D(lake,pos-d*.94).b);
   float spec=pow(max(dot(n,l),0.),145.);
   float arc=pow(max(dot(n,l),0.),8.);
   float caustic=pow(max(dot(n,vec3(.4,-.82,.4)),0.),28.);
   float reflected=dot(col,vec3(.28,.57,.15));
   col=mix(vec3(.6,.13,.03),vec3(1.,.79,.42),sqrt(reflected))+.16*vec3(z,q.y,q.y)+rim*vec3(.7,.84,.77)+.32*arc+spec+caustic*vec3(1.,.75,.3);
   col+=vec3(1.,.7,.4)*smoothstep(.88,1.,r)*(.7+.3*sin(9.*q.y+t));
   col+=vec3(1.,.87,.63)*exp(-95.*abs(r-.87))*(arc*2.4+caustic);
   return vec4(col,(.76+rim*.24)*(1.-smoothstep(.981,1.,r)));
 }
 void main(){
   vec2 q=p-.014*aim;
   float k=1.+.012*sin(t+3.*q.x)+.013*cos(.9*t+q.y*5.);
   vec4 a=bubble(q*k/.735,vec2(.72,.47),1.);
   vec4 b=bubble((p-vec2(.74,.59+.038*sin(t))-.09*aim)/.126,vec2(.79,.34),.26);
   vec4 c=bubble((p-vec2(-.78,-.39+.05*cos(t))-.07*aim)/.093,vec2(.6,.7),.19);
   gl_FragColor=c.a>.01?c:b.a>.01?b:a;
 }`,
      ],
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(prog, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer(),
      texture = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const point = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
    const pos = gl.getUniformLocation(prog, "aim"),
      time = gl.getUniformLocation(prog, "t");
    let raf = 0,
      last = -100,
      visible = false,
      ready = false,
      x = 0,
      y = 0,
      dx = 0,
      dy = 0;
    function draw(now: number) {
      if (!ready || !visible || document.hidden) return;
      if (now - last > 30 || reduced.matches) {
        x += (dx - x) * 0.28;
        y += (dy - y) * 0.28;
        gl!.uniform2f(pos, x, y);
        gl!.uniform1f(time, reduced.matches ? 0 : now / 1300);
        gl!.drawArrays(gl!.TRIANGLES, 0, 3);
        last = now;
      }
      if (!reduced.matches) raf = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(raf);
      last = -100;
      draw(performance.now());
    }
    const source = new Image();
    source.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      ready = true;
      canvas.classList.add("ready");
      restart();
    };
    source.src = "/lab/northern-lake.png";
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      restart();
    });
    observer.observe(canvas);
    function move(e: PointerEvent) {
      const rect = button.getBoundingClientRect();
      dx = (2 * (e.clientX - rect.left)) / rect.width - 1;
      dy = 1 - (2 * (e.clientY - rect.top)) / rect.height;
    }
    function leave() {
      dx = dy = 0;
    }
    button.addEventListener("pointermove", move);
    button.addEventListener("pointerleave", leave);
    reduced.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    return () => {
      cancelAnimationFrame(raf);
      source.onload = null;
      observer.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteTexture(texture);
      gl.deleteProgram(prog);
      button.removeEventListener("pointermove", move);
      button.removeEventListener("pointerleave", leave);
      reduced.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);
  return <canvas width="500" height="500" ref={ref} aria-hidden="true" />;
}
