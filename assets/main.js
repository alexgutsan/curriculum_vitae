const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Theme ---------- */
document.getElementById('theme').addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch { /* storage blocked */ }
  field.recolour();
});

/* ---------- Mobile menu ---------- */
{
  const menu = document.getElementById('menu');
  const nav = document.querySelector('.top nav');
  const toggle = (open) => {
    nav.classList.toggle('show', open);
    menu.setAttribute('aria-expanded', open);
  };
  menu.addEventListener('click', () => toggle(!nav.classList.contains('show')));
  nav.addEventListener('click', () => toggle(false));
  document.addEventListener('click', (e) => { if (!e.target.closest('.top')) toggle(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !nav.classList.contains('show')) return;
    toggle(false);
    menu.focus();
  });
}

/* ---------- Hero field: noise that settles into a grid around the pointer ---------- */
const field = (() => {
  const canvas = document.getElementById('field');
  const hero = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const GAP = 28, REACH = 260;
  let w = 0, h = 0, dot = '', dotOn = '', visible = true, frame = 0;
  let pointer = null;
  const focus = { x: 0, y: 0 };

  function recolour() {
    const css = getComputedStyle(root);
    dot = css.getPropertyValue('--dot');
    dotOn = css.getPropertyValue('--dot-on');
    if (still) draw(0);
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = hero.clientWidth;
    h = hero.clientHeight;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (still) draw(0);
  }

  function draw(ms) {
    const t = ms / 1000;
    // With no pointer, the ordered area drifts on its own.
    const goal = pointer || { x: w * (.5 - .42 * Math.cos(t * .25)), y: h * (.5 + .34 * Math.cos(t * .33)) };
    const ease = still ? 1 : .04;
    focus.x += (goal.x - focus.x) * ease;
    focus.y += (goal.y - focus.y) * ease;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    let previous = [];
    for (let gx = GAP / 2; gx < w; gx += GAP) {
      const column = [];
      for (let gy = GAP / 2; gy < h; gy += GAP) {
        const near = Math.max(0, 1 - Math.hypot(gx - focus.x, gy - focus.y) / REACH);
        const order = near * near * (3 - 2 * near);
        const loose = 13 * (1 - order);
        const x = gx + Math.sin(gy * .021 + gx * .013 + t * .35) * loose + Math.sin(gx * 12.99 + gy * 4.1) * loose * .7;
        const y = gy + Math.cos(gx * .019 - gy * .011 + t * .3) * loose + Math.sin(gx * 7.23 + gy * 9.7) * loose * .7;
        const node = { x, y, order };

        // Hairlines join neighbours only where the grid has settled.
        link(node, column[column.length - 1]);
        link(node, previous[column.length]);
        column.push(node);

        ctx.fillStyle = order > .02 ? `rgba(${dotOn}, ${.16 + order * .34})` : `rgba(${dot}, .16)`;
        ctx.beginPath();
        ctx.arc(x, y, .9 + order * .7, 0, Math.PI * 2);
        ctx.fill();
      }
      previous = column;
    }
  }

  function link(a, b) {
    if (!b) return;
    const strength = Math.min(a.order, b.order);
    if (strength < .08) return;
    ctx.strokeStyle = `rgba(${dotOn}, ${strength * .2})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  function loop(ms) {
    draw(ms);
    frame = visible ? requestAnimationFrame(loop) : 0;
  }

  new ResizeObserver(resize).observe(hero);
  resize();
  recolour();

  if (!still) {
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const box = hero.getBoundingClientRect();
      pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    });
    hero.addEventListener('pointerleave', () => { pointer = null; });
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    }).observe(hero);
  }
  return { recolour };
})();

/* ---------- CV questions: prewritten answers from the page's JSON ---------- */
{
  const queries = JSON.parse(document.getElementById('queries').textContent);
  const asks = document.querySelector('.asks');
  const answer = document.querySelector('.answer');

  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  const mark = (index) => {
    [...asks.children].forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  };

  function show(index) {
    const { say, facts, link } = queries[index];
    const sentence = make('p');
    sentence.className = 'say';
    say.split(' ').forEach((word, i) => {
      const span = make('span', word);
      span.style.setProperty('--i', i);
      sentence.append(span, ' ');
    });
    const list = make('dl');
    facts.forEach(([name, value], i) => {
      const row = make('div');
      row.style.setProperty('--i', i);
      row.append(make('dt', name), make('dd', value));
      list.append(row);
    });
    const source = make('a', link[0]);
    source.href = link[1];
    answer.classList.add('fresh');
    answer.replaceChildren(sentence, list, source);
    mark(index);
  }

  queries.forEach((query, i) => {
    const button = make('button', query.ask);
    button.type = 'button';
    button.addEventListener('click', () => show(i));
    asks.append(button);
  });
  // The first answer is already in the HTML.
  mark(0);
}

/* ---------- Project windows ---------- */
document.querySelectorAll('.open').forEach((button) => {
  const sheet = document.getElementById(button.dataset.sheet);
  button.addEventListener('click', () => {
    sheet.showModal();
    sheet.scrollTop = 0;
  });
});
document.querySelectorAll('.sheet').forEach((sheet) => {
  sheet.querySelector('.close').addEventListener('click', () => sheet.close());
  // Clicks on the blurred backdrop land on the dialog itself, outside its box.
  sheet.addEventListener('click', (e) => {
    if (e.target !== sheet) return;
    const box = sheet.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (!inside) sheet.close();
  });
  sheet.addEventListener('close', () => sheet.querySelector('video')?.pause());
});

/* ---------- Scroll: reveals, timeline progress, current section ---------- */
const seen = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('in');
    seen.unobserve(entry.target);
  });
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => seen.observe(el));

const jobs = document.querySelector('.jobs');
let queued = false;
function progress() {
  queued = false;
  const box = jobs.getBoundingClientRect();
  const done = (innerHeight * .65 - box.top) / box.height;
  jobs.style.setProperty('--p', Math.min(1, Math.max(0, done)).toFixed(3));
}
addEventListener('scroll', () => {
  if (!queued) { queued = true; requestAnimationFrame(progress); }
}, { passive: true });
progress();

const links = [...document.querySelectorAll('.top nav a')];
const spy = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    const link = links.find((a) => a.hash === `#${entry.target.id}`);
    link.classList.toggle('on', entry.isIntersecting);
  });
}, { rootMargin: '-45% 0px -54% 0px' });
links.forEach((a) => spy.observe(document.querySelector(a.hash)));

/* ---------- Links to a section: pass to it like a page ---------- */
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || still || !document.startViewTransition || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const target = document.querySelector(link.hash);
  if (!target) return;
  e.preventDefault();
  const down = target.getBoundingClientRect().top > 0;
  root.dataset.go = '';
  root.style.setProperty('--way', down ? 1 : -1);
  const pass = document.startViewTransition(() => {
    // Setting the hash keeps the browser's own scrolling, history and keyboard position.
    if (location.hash === link.hash) target.scrollIntoView();
    else location.hash = link.hash;
    target.querySelectorAll('.reveal').forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
    });
  });
  pass.finished.finally(() => { delete root.dataset.go; });
});
