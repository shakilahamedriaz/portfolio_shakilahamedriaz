(() => {
    const root = document.documentElement;

    // 1. Theme toggle — follows the system until the visitor picks one
    const toggle = document.querySelector('.theme-toggle');
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const currentTheme = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');

    if (toggle) {
        toggle.addEventListener('click', () => {
            const next = currentTheme() === 'dark' ? 'light' : 'dark';
            root.dataset.theme = next;
            try {
                localStorage.setItem('theme', next);
            } catch (e) { /* storage unavailable — theme still applies for this visit */ }
        });
    }

    // 2. Hairline under the header once the page scrolls
    const header = document.querySelector('.site-header');
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const reveals = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
        reveals.forEach((el) => el.classList.add('in'));
        return;
    }

    // 3. Fade sections in as they enter the viewport
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08 });
    reveals.forEach((el) => revealObserver.observe(el));

    // 4. Highlight the nav link of the section being read
    const navLinks = new Map();
    document.querySelectorAll('.nav a[href^="#"]').forEach((a) => {
        navLinks.set(a.getAttribute('href').slice(1), a);
    });

    const navObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            navLinks.forEach((a) => a.classList.remove('active'));
            const link = navLinks.get(entry.target.id);
            if (link) link.classList.add('active');
        });
    }, { rootMargin: '-40% 0px -55% 0px' });

    document.querySelectorAll('main > section[id]').forEach((s) => navObserver.observe(s));
})();
