/**
 * PXDE Real-Time WebGL2 Liquid Glass Optical Engine
 * Implements:
 *  - Curved-lens SDF refraction (Snell-inspired UV bending)
 *  - RGB chromatic aberration dispersion at lens edges
 *  - Dynamic cursor-reactive specular highlights
 *  - Simulated material thickness & depth shadows
 *  - Ambient light bleed from surrounding scene colors
 *  - Content-aware luminance sampling per pill
 */
(function () {
  const MAX_PILLS = 12;

  const VS_SOURCE = `#version 300 es
    in vec2 a_pos;
    out vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FS_SOURCE = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    out vec4 outColor;

    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_pointer;
    uniform int u_wallpaper;
    uniform float u_scrollY;

    // Optical uniforms
    uniform float u_blur;
    uniform float u_transparency;
    uniform float u_ior;
    uniform float u_dispersion;
    uniform float u_thickness;
    uniform float u_specular;
    uniform float u_bleed;
    uniform float u_clear_mode; // 1.0 = Clear, 0.0 = Regular
    uniform float u_a11y_frost;
    uniform float u_a11y_contrast;

    // Pill rects: xy = center px, zw = half-size px
    uniform int u_pill_count;
    uniform vec4 u_pill_rect[${MAX_PILLS}];
    // x = radius px, y = thickness multiplier, z = active/expanded (0..1), w = unused
    uniform vec4 u_pill_meta[${MAX_PILLS}];

    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }

    // Procedural rich background + scrollable content cards so refraction & dispersion are clearly visible
    vec3 sampleScene(vec2 uv) {
      vec2 p = uv;
      vec3 bg;
      if (u_wallpaper == 1) { // Obsidian
        bg = mix(vec3(0.02, 0.03, 0.06), vec3(0.08, 0.11, 0.22), uv.y);
        bg += 0.28 * vec3(0.35, 0.40, 0.95) * exp(-6.0 * length(p - vec2(0.28 + 0.05 * sin(u_time * 0.4), 0.30)));
        bg += 0.24 * vec3(0.05, 0.72, 0.90) * exp(-7.0 * length(p - vec2(0.75, 0.72 + 0.04 * cos(u_time * 0.35))));
      } else if (u_wallpaper == 2) { // Solar
        bg = mix(vec3(0.11, 0.04, 0.12), vec3(0.15, 0.12, 0.32), uv.y);
        bg += 0.55 * vec3(0.98, 0.55, 0.22) * exp(-5.0 * length(p - vec2(0.22, 0.24 + 0.04 * sin(u_time * 0.4))));
        bg += 0.48 * vec3(0.92, 0.28, 0.60) * exp(-5.5 * length(p - vec2(0.80 + 0.03 * cos(u_time * 0.3), 0.35)));
      } else { // Aurora
        bg = mix(vec3(0.03, 0.05, 0.10), vec3(0.07, 0.10, 0.18), uv.y);
        bg += 0.52 * vec3(0.22, 0.74, 0.97) * exp(-5.0 * length(p - vec2(0.20 + 0.06 * sin(u_time * 0.35), 0.26)));
        bg += 0.45 * vec3(0.66, 0.33, 0.97) * exp(-5.2 * length(p - vec2(0.80, 0.32 + 0.05 * cos(u_time * 0.3))));
        bg += 0.38 * vec3(0.06, 0.72, 0.50) * exp(-5.5 * length(p - vec2(0.50, 0.82)));
      }

      // Subtle geometric grid + floating bright prism bands that scroll, making lens bending unmistakable
      vec2 gp = fract((uv + vec2(0.0, u_scrollY * 0.0004)) * vec2(12.0, 7.0));
      float grid = smoothstep(0.03, 0.0, abs(gp.x - 0.5)) + smoothstep(0.03, 0.0, abs(gp.y - 0.5));
      bg += grid * 0.06 * vec3(0.75, 0.88, 1.0);

      // Luminous accent ribbon behind center
      float ribbon = exp(-28.0 * pow(uv.y - 0.5 + 0.14 * sin(uv.x * 5.0 + u_time * 0.5 - u_scrollY * 0.002), 2.0));
      bg += ribbon * 0.26 * vec3(0.5, 0.85, 1.0);

      return clamp(bg, 0.0, 1.0);
    }

    vec3 blurScene(vec2 uv, float radiusPx) {
      vec2 texel = radiusPx / u_res;
      vec3 acc = vec3(0.0);
      float wsum = 0.0;
      const vec2 dirs[8] = vec2[8](
        vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
        vec2(0.707, 0.707), vec2(-0.707, 0.707), vec2(0.707, -0.707), vec2(-0.707, -0.707)
      );
      acc += sampleScene(uv) * 2.0;
      wsum += 2.0;
      for (int i = 0; i < 8; i++) {
        acc += sampleScene(uv + dirs[i] * texel * 0.5) * 1.2;
        acc += sampleScene(uv + dirs[i] * texel * 1.0) * 0.8;
        wsum += 2.0;
      }
      return acc / wsum;
    }

    void main() {
      vec2 fragPx = vec2(v_uv.x * u_res.x, (1.0 - v_uv.y) * u_res.y);
      vec3 col = sampleScene(v_uv);

      for (int i = 0; i < MAX_PILLS; i++) {
        if (i >= u_pill_count) break;

        vec4 rect = u_pill_rect[i];
        vec4 meta = u_pill_meta[i];
        vec2 local = fragPx - rect.xy;
        float d = sdRoundBox(local, rect.zw, meta.x);

        float thick = u_thickness * meta.y;

        // Simulated material thickness shadow
        if (d > 0.0 && d < 36.0 + thick) {
          float shadow = exp(-d / (14.0 + thick * 0.6)) * (0.34 + 0.16 * meta.z);
          col *= (1.0 - shadow);
        }

        // Inside the Liquid Glass lens
        if (d <= 0.0) {
          float edgeDist = -d;
          float rimFactor = 1.0 - smoothstep(0.0, max(4.0, thick), edgeDist);

          // Surface normal from SDF gradient
          float eps = 1.5;
          vec2 grad = normalize(vec2(
            sdRoundBox(local + vec2(eps, 0.0), rect.zw, meta.x) - sdRoundBox(local - vec2(eps, 0.0), rect.zw, meta.x),
            sdRoundBox(local + vec2(0.0, eps), rect.zw, meta.x) - sdRoundBox(local - vec2(0.0, eps), rect.zw, meta.x)
          ) + vec2(1e-5));

          // 1. Real-time lens refraction & RGB chromatic dispersion
          float bendStrength = (u_ior - 1.0) * 0.055 * rimFactor * meta.y;
          vec2 refrUv = v_uv - grad * vec2(bendStrength, -bendStrength);

          float disp = u_dispersion * 0.012 * rimFactor * meta.y;
          float blurAmt = mix(u_blur * 0.35, u_blur, 1.0 - u_clear_mode * 0.65);
          if (u_a11y_frost > 0.5) blurAmt *= 1.8;

          float r = blurScene(refrUv + grad * disp, blurAmt).r;
          float g = blurScene(refrUv, blurAmt).g;
          float b = blurScene(refrUv - grad * disp, blurAmt).b;
          vec3 glassCol = vec3(r, g, b);

          // 2. Ambient light bleed from surrounding area
          vec3 ambient = blurScene(v_uv, 68.0);
          glassCol = mix(glassCol, ambient, u_bleed * 0.32 * rimFactor);

          // 3. Tint & Clear vs Regular vs Reduced Transparency
          float alpha = mix(u_transparency, u_transparency * 0.45, u_clear_mode);
          if (u_a11y_frost > 0.5) alpha = max(alpha, 0.78);
          glassCol = mix(glassCol, vec3(0.84, 0.93, 1.0), alpha * 0.55);

          // 4. Dynamic cursor-reactive specular highlights
          vec2 lightVec = normalize(u_pointer - fragPx + vec2(1e-4));
          float spec = pow(max(dot(grad, lightVec), 0.0), 4.0) * rimFactor * u_specular;
          float fresnel = pow(rimFactor, 2.2) * 0.38 * u_specular;
          glassCol += vec3(1.0) * (spec * 0.85 + fresnel);

          // 5. Crisp inner/outer bevel border (sharper in Increased Contrast mode)
          float borderWidth = u_a11y_contrast > 0.5 ? 2.2 : 1.3;
          float border = 1.0 - smoothstep(0.0, borderWidth, edgeDist);
          float borderAlpha = u_a11y_contrast > 0.5 ? 0.95 : (0.35 + 0.45 * spec);
          glassCol = mix(glassCol, vec3(1.0), border * borderAlpha);

          col = glassCol;
        }
      }

      outColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  class LiquidGlassEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
      this.pointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.3 };
      this.scrollY = 0;
      this.config = {
        variant: "regular",
        blur_px: 24,
        transparency: 0.22,
        refraction_index: 1.48,
        dispersion_strength: 0.65,
        thickness_px: 18,
        specular_intensity: 0.72,
        ambient_bleed: 0.55,
        outer_radius: 30,
        a11y_reduced_transparency: false,
        a11y_increased_contrast: false,
        a11y_reduced_motion: false,
        wallpaper: "aurora"
      };
      this.surfaces = [];
      if (this.gl) {
        this._initGL();
        this._bindEvents();
        this._loop(0);
      }
    }

    _initGL() {
      const gl = this.gl;
      const vs = compileShader(gl, gl.VERTEX_SHADER, VS_SOURCE);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FS_SOURCE);
      this.prog = gl.createProgram();
      gl.attachShader(this.prog, vs);
      gl.attachShader(this.prog, fs);
      gl.linkProgram(this.prog);
      gl.useProgram(this.prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(this.prog, "a_pos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      this.uni = {};
      [
        "u_res", "u_time", "u_pointer", "u_wallpaper", "u_scrollY",
        "u_blur", "u_transparency", "u_ior", "u_dispersion", "u_thickness",
        "u_specular", "u_bleed", "u_clear_mode", "u_a11y_frost", "u_a11y_contrast",
        "u_pill_count"
      ].forEach((n) => (this.uni[n] = gl.getUniformLocation(this.prog, n)));

      this.uniRects = [];
      this.uniMeta = [];
      for (let i = 0; i < MAX_PILLS; i++) {
        this.uniRects.push(gl.getUniformLocation(this.prog, `u_pill_rect[${i}]`));
        this.uniMeta.push(gl.getUniformLocation(this.prog, `u_pill_meta[${i}]`));
      }
    }

    _bindEvents() {
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.floor(window.innerWidth * dpr);
        this.canvas.height = Math.floor(window.innerHeight * dpr);
        this.dpr = dpr;
      };
      resize();
      window.addEventListener("resize", resize);
      window.addEventListener("pointermove", (e) => {
        this.pointer.x = e.clientX;
        this.pointer.y = e.clientY;
      });
    }

    setConfig(cfg) {
      Object.assign(this.config, cfg);
    }

    setScrollY(y) {
      this.scrollY = y;
    }

    registerSurfaces(elements) {
      this.surfaces = Array.from(elements);
    }

    _loop(t) {
      const gl = this.gl;
      const dpr = this.dpr || 1;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.prog);

      const wpMap = { aurora: 0, obsidian: 1, sunset: 2 };
      const c = this.config;
      const timeSec = c.a11y_reduced_motion ? 0.0 : t * 0.001;

      gl.uniform2f(this.uni.u_res, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uni.u_time, timeSec);
      gl.uniform2f(this.uni.u_pointer, this.pointer.x * dpr, this.pointer.y * dpr);
      gl.uniform1i(this.uni.u_wallpaper, wpMap[c.wallpaper] ?? 0);
      gl.uniform1f(this.uni.u_scrollY, this.scrollY);

      gl.uniform1f(this.uni.u_blur, c.blur_px * dpr);
      gl.uniform1f(this.uni.u_transparency, c.transparency);
      gl.uniform1f(this.uni.u_ior, c.refraction_index);
      gl.uniform1f(this.uni.u_dispersion, c.dispersion_strength);
      gl.uniform1f(this.uni.u_thickness, c.thickness_px * dpr);
      gl.uniform1f(this.uni.u_specular, c.specular_intensity);
      gl.uniform1f(this.uni.u_bleed, c.ambient_bleed);
      gl.uniform1f(this.uni.u_clear_mode, c.variant === "clear" ? 1.0 : 0.0);
      gl.uniform1f(this.uni.u_a11y_frost, c.a11y_reduced_transparency ? 1.0 : 0.0);
      gl.uniform1f(this.uni.u_a11y_contrast, c.a11y_increased_contrast ? 1.0 : 0.0);

      const els = this.surfaces.length ? this.surfaces : Array.from(document.querySelectorAll("[data-glass-surface]"));
      let count = 0;
      for (let i = 0; i < els.length && count < MAX_PILLS; i++) {
        const el = els[i];
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const cx = (r.left + r.width * 0.5) * dpr;
        const cy = (r.top + r.height * 0.5) * dpr;
        const hw = r.width * 0.5 * dpr;
        const hh = r.height * 0.5 * dpr;
        const rad = Math.min(parseFloat(getComputedStyle(el).borderRadius) || c.outer_radius, Math.min(r.width, r.height) * 0.5) * dpr;
        const expanded = el.classList.contains("is-expanded") || el.matches(":hover") ? 1.0 : 0.0;
        const thickMult = 1.0 + expanded * 0.45;

        gl.uniform4f(this.uniRects[count], cx, cy, hw, hh);
        gl.uniform4f(this.uniMeta[count], rad, thickMult, expanded, 0.0);
        count++;
      }
      gl.uniform1i(this.uni.u_pill_count, count);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame((nt) => this._loop(nt));
    }
  }

  window.PXDELiquidGlass = {
    init(canvasId = "glassCanvas") {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return null;
      return new LiquidGlassEngine(canvas);
    }
  };
})();

