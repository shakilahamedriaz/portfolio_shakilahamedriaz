/* First-visit intro: a faint neural network flows once across the page,
   from the top right corner to the bottom left. The page stays readable throughout.
   Runs once per session. Skipped for reduced motion and section links. */
(() => {
    const DURATION = 2200; // milliseconds

    try {
        if (location.hash || sessionStorage.getItem('intro') ||
            matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        sessionStorage.setItem('intro', '1');
    } catch (e) { return; }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.className = 'intro-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    ctx.scale(ratio, ratio);

    const dark = document.documentElement.dataset.theme === 'dark';
    const ink = dark ? '200, 205, 215' : '60, 66, 80';
    const accent = dark ? '157, 176, 255' : '39, 67, 166';

    // Nodes on a loose grid; "along" is the distance travelled from the top right corner
    const step = width < 640 ? 80 : 120;
    const diagonal = Math.hypot(width, height);
    const band = diagonal * 0.24;
    const nodes = [];
    for (let gx = -step / 2; gx < width + step; gx += step) {
        for (let gy = -step / 2; gy < height + step; gy += step) {
            const x = gx + (Math.random() - 0.5) * step * 0.8;
            const y = gy + (Math.random() - 0.5) * step * 0.8;
            nodes.push({ x, y, along: ((width - x) * width + y * height) / diagonal });
        }
    }

    // Links always point downstream, so signals follow the flow
    const links = [];
    nodes.forEach((a, i) => {
        for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            if (Math.hypot(a.x - b.x, a.y - b.y) > step * 1.3) continue;
            links.push({ from: a.along < b.along ? a : b, to: a.along < b.along ? b : a, signal: Math.random() < 0.3 });
        }
    });

    const dot = (x, y, radius, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    };

    const draw = (progress) => {
        ctx.clearRect(0, 0, width, height);
        const eased = progress * progress * (3 - 2 * progress);
        const front = -band + eased * (diagonal + 2 * band);
        const visible = (along) => {
            const d = Math.abs(along - front) / band;
            return d < 1 ? (1 - d * d) * (1 - d * d) : 0;
        };

        ctx.lineWidth = 1;
        links.forEach(({ from, to, signal }) => {
            const alpha = visible((from.along + to.along) / 2);
            if (!alpha) return;
            ctx.strokeStyle = `rgba(${ink}, ${0.2 * alpha})`;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
            ctx.stroke();
            const k = (front - from.along + step * 0.5) / (step * 1.6);
            if (signal && k > 0 && k < 1) {
                dot(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, 2, `rgba(${accent}, ${0.85 * alpha})`);
            }
        });
        nodes.forEach((n) => {
            const alpha = visible(n.along);
            if (alpha) dot(n.x, n.y, 2, `rgba(${ink}, ${0.4 * alpha})`);
        });
    };

    const skipEvents = ['pointerdown', 'wheel', 'touchmove', 'keydown', 'resize'];
    let start = 0;
    let done = false;

    const finish = () => {
        done = true;
        canvas.remove();
        skipEvents.forEach((name) => window.removeEventListener(name, skip));
    };

    // Any interaction fades the network out at once
    function skip() {
        canvas.style.opacity = '0';
        setTimeout(finish, 200);
    }

    const frame = (now) => {
        if (done) return;
        if (!start) start = now;
        const progress = (now - start) / DURATION;
        if (progress >= 1) return finish();
        draw(progress);
        requestAnimationFrame(frame);
    };

    document.body.appendChild(canvas);
    skipEvents.forEach((name) => window.addEventListener(name, skip, { passive: true }));
    requestAnimationFrame(frame);
})();
