/* First-visit intro: a small neural network sparks in the top right corner,
   ignites the cover sheet, and the page appears as the paper burns away.
   Runs once per session. The inline script in <head> decides whether to play it. */
(() => {
    const root = document.documentElement;
    if (!root.classList.contains('intro')) return;

    const IGNITE = 0.9;   // seconds until the paper catches fire
    const BURN = 1.9;     // seconds for the fire to cross the page

    const uncover = () => root.classList.remove('intro');
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return uncover();

    // Network layout in CSS pixels, measured from the top right corner
    const outer = [[270, 56], [225, 150], [120, 232]];
    const inner = [[165, 40], [126, 108], [46, 158]];
    const core = [44, 44];
    const edges = [
        [outer[0], inner[0]], [outer[0], inner[1]], [outer[1], inner[0]], [outer[1], inner[1]],
        [outer[1], inner[2]], [outer[2], inner[1]], [outer[2], inner[2]],
        [inner[0], core], [inner[1], core], [inner[2], core]
    ];

    const vertex = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
    const fragment = `
        precision highp float;
        uniform vec2 size;
        uniform float ratio, time, front, scale;
        uniform vec3 paper, line;
        uniform vec4 edges[10];

        float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }
        float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                       mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) {
            float v = 0.0, a = 0.5;
            for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
            return v;
        }

        void main() {
            // p: distance left of and below the top right corner
            vec2 p = (size - gl_FragCoord.xy) / ratio;
            vec3 col = paper + (noise(p * 0.9) - 0.5) * 0.012;

            // Network printed on the paper, with a pulse running to the core
            if (p.x < 320.0 * scale && p.y < 280.0 * scale) {
                float ink = 0.0, glow = 0.0;
                for (int i = 0; i < 10; i++) {
                    vec2 a = edges[i].xy * scale, b = edges[i].zw * scale, ab = b - a;
                    float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
                    float start = i < 7 ? 0.2 : 0.55;
                    float k = (time - start) / 0.35;
                    ink = max(ink, 0.35 * smoothstep(1.1, 0.3, length(p - a - ab * h)));
                    ink = max(ink, smoothstep(3.6, 2.6, length(p - a)));
                    ink = max(ink, smoothstep(5.0, 4.0, length(p - b)));
                    if (k > 0.0 && k < 1.0) glow += exp(-length(p - a - ab * k) / 5.0);
                }
                col = mix(col, line, ink * smoothstep(0.0, 0.25, time));
                col = mix(col, vec3(1.0, 0.55, 0.16), clamp(glow, 0.0, 1.0));
                float spark = smoothstep(0.75, 0.95, time) * exp(-length(p - edges[9].zw * scale) / 14.0);
                col = mix(col, vec3(1.0, 0.72, 0.36), clamp(spark * 1.6, 0.0, 1.0));
            }

            // e: pixels between here and the burning edge, negative once burnt
            float d = length(p - edges[9].zw * scale);
            float rough = min(1.0, d / 180.0);
            float e = d + (fbm(p / 130.0) - 0.5) * 300.0 * rough + (noise(p / 7.0) - 0.5) * 9.0 - front;
            float lit = step(0.001, front);
            float flicker = 0.75 + 0.25 * noise(vec2(p.x + p.y, time * 260.0) / 30.0);

            col = mix(col, col * vec3(0.66, 0.5, 0.36), lit * smoothstep(75.0, 12.0, e) * 0.75);
            col = mix(col, vec3(0.07, 0.05, 0.045), lit * smoothstep(24.0, 7.0, e));
            vec3 ember = mix(vec3(0.95, 0.3, 0.05), vec3(1.0, 0.82, 0.5), smoothstep(4.0, 0.0, e));
            col = mix(col, ember, lit * smoothstep(8.0, 2.0, e) * flicker);

            float alpha = 1.0 - lit * smoothstep(0.0, -1.5, e);
            vec4 result = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);

            // Warm halo and a few drifting sparks on the revealed side
            if (lit > 0.5 && e < 0.0) {
                float a = 0.22 * exp(e / 16.0) * flicker;
                vec2 q = (p + vec2(sin(p.y / 40.0) * 6.0, time * 90.0)) / 30.0;
                vec2 id = floor(q);
                vec2 c = 0.3 + 0.4 * vec2(hash(id), hash(id + 9.0));
                float s = step(0.86, hash(id + 3.0)) * smoothstep(1.7, 0.5, length(fract(q) - c) * 30.0);
                a = max(a, s * exp(e / 45.0));
                result = max(result, vec4(vec3(1.0, 0.5, 0.14) * a, a));
            }
            gl_FragColor = result;
        }`;

    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return uncover();
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);

    const at = (name) => gl.getUniformLocation(program, name);
    const uTime = at('time');
    const uFront = at('front');
    const dark = root.dataset.theme === 'dark';
    gl.uniform3fv(at('paper'), dark ? [0.094, 0.098, 0.11] : [0.957, 0.949, 0.929]);
    gl.uniform3fv(at('line'), dark ? [0.6, 0.62, 0.66] : [0.36, 0.37, 0.4]);
    gl.uniform4fv(at('edges[0]'), new Float32Array(edges.flat(2)));

    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.className = 'intro-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at('size'), canvas.width, canvas.height);
    gl.uniform1f(at('ratio'), ratio);
    gl.uniform1f(at('scale'), width < 640 ? 0.7 : 1);

    const reach = Math.hypot(width, height) + 170;
    const skipEvents = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
    let start = 0;
    let done = false;

    const finish = () => {
        if (done) return;
        done = true;
        uncover();
        skipEvents.forEach((name) => window.removeEventListener(name, skip));
        window.removeEventListener('resize', skip);
        canvas.remove();
        const context = gl.getExtension('WEBGL_lose_context');
        if (context) context.loseContext();
    };

    // Any interaction fades the cover out at once
    function skip() {
        canvas.style.opacity = '0';
        setTimeout(finish, 200);
    }

    const frame = (now) => {
        if (done) return;
        if (!start) start = now;
        const time = (now - start) / 1000;
        const burn = Math.min(1, Math.max(0, (time - IGNITE) / BURN));
        if (burn >= 1) return finish();
        gl.uniform1f(uTime, time);
        gl.uniform1f(uFront, Math.pow(burn, 1.5) * reach);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        uncover();
        requestAnimationFrame(frame);
    };

    document.body.appendChild(canvas);
    skipEvents.forEach((name) => window.addEventListener(name, skip, { passive: true }));
    window.addEventListener('resize', skip);
    requestAnimationFrame(frame);
})();
