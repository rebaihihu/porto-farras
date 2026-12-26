/* Farras Zahran portfolio.
   Scroll scenes (hero drawing to photo, intro words, MiniFrac curve, safety figure) are
   redrawn in one animation frame, only while one of them is on screen. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 900px)');
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  let motion = false;

  /* ---------- Hero: a line drawing that becomes the photo ---------- */
  const hero = $('.hero');
  const stage = $('.stage');
  const windowBox = $('.window');
  const scene = $('.scene');
  const yardLines = $('.yardline');
  const figure = $('.figure');
  const photo = $('.photo');
  const him = $('.him');
  const nav = $('.nav');
  const [first, last] = $$('.name span');
  const [leftText, rightText] = $$('.details');
  const movers = [nav, first, last, leftText, rightText];
  const layers = [yardLines, figure, photo, him];
  let frame = null; // start and end states, measured from the layout

  // One timeline, as shares of the hero's scroll. `him` colours the man first, `camera` widens the view
  // (names leave with it, the yard's lines spread with it), `colour` spreads the photo to both sides.
  const timeline = { him: [0.02, 0.28], camera: [0.3, 0.66], colour: [0.68, 0.95] };
  // White edges that soften the spreading lines
  const [softLeft, softRight, softTop] = $$('.scene > .soft');
  const softShins = $('.figure .soft');
  const softs = [softLeft, softRight, softTop, softShins];

  // The later layers are only fetched when the scene runs
  function loadLayers() {
    [yardLines, photo, him].forEach((img) => {
      if (img.src) return;
      img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
    });
  }

  function measureHero() {
    if (!motion) return;
    loadLayers();
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const s = stage.getBoundingClientRect();
    const w = windowBox.getBoundingClientRect();
    const box = { left: w.left - s.left, top: w.top - s.top, width: w.width, height: w.height };
    // On a phone his helmet rises beside the name, so the name has further to leave than the window's top
    const name = $('.name');
    const push = wide.matches ? box.top : Math.max(box.top, name.offsetTop + name.offsetHeight);
    // Cover scale at the end; at the start he stands whole in the window, feet on its lower edge
    const cover = Math.max(W / 1600, H / 1200);
    const near = Math.min(box.width / 420, box.height / 1060);
    frame = {
      W, H, box, push, cover, near,
      from: { x: box.left + box.width / 2 - 1048 * near, y: box.top + box.height - 1200 * near },
      to: { x: clamp(W / 2 - 1052 * cover, W - 1600 * cover, 0), y: Math.min(0, Math.max((H - 1200 * cover) * 0.3, 24 - 152 * cover)) },
    };
    scene.style.width = `${1600 * cover}px`;
  }

  function drawHero() {
    if (!frame) return;
    const travel = hero.offsetHeight - stage.offsetHeight;
    const p = clamp(-hero.getBoundingClientRect().top / (travel * 0.92));
    const span = ([a, b]) => {
      const t = clamp((p - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
    const { W, H, box, push, cover, near, from, to } = frame;
    const t = span(timeline.camera);
    const x = mix(from.x, to.x, t);
    const y = mix(from.y, to.y, t);
    const zoom = mix(near, cover, t); // screen pixels per photo pixel
    scene.style.transform = `translate(${x}px, ${y}px) scale(${zoom / cover})`;

    // Cut a layer to a rectangle of the screen, expressed in the scene's own pixels
    const cut = (layer, [left, top, right, bottom]) => {
      const local = (value, shift) => ((value - shift) * cover) / zoom;
      const inset = [local(top, y), 1600 * cover - local(right, x), 1200 * cover - local(bottom, y), local(left, x)];
      const edges = inset.map((n) => Math.max(0, n));
      layer.style.clipPath = `inset(${edges.map((n) => `${n.toFixed(2)}px`).join(' ')})`;
      return edges;
    };
    // A soft edge lies just inside a cut: moved and shrunk so it never leaves the cut's rectangle
    const soften = (el, left, top, sx, sy, opacity) => {
      el.style.transform = `translate(${left}px, ${top}px) scale(${clamp(sx)}, ${clamp(sy)})`;
      el.style.opacity = String(clamp(opacity));
    };
    const chest = [x + 1048 * zoom, y + 520 * zoom];

    // The yard's lines spread outward from him, as fast as the names get out of the way
    const sceneW = 1600 * cover;
    const sceneH = 1200 * cover;
    const [cutTop, cutRight, cutBottom, cutLeft] = cut(yardLines,
      [mix(chest[0], 0, t), mix(push, 0, t), mix(chest[0], W, t), mix(y + 1200 * zoom, H, t)]);
    const wideCut = Math.max(0, sceneW - cutLeft - cutRight);
    const highCut = Math.max(0, sceneH - cutTop - cutBottom);
    // The soft edges are gone by the time the scene reaches its full size
    const soft = (1 - t) / 0.2;
    soften(softLeft, cutLeft, cutTop, wideCut / 2 / (sceneW * 0.12), highCut / sceneH, soft);
    soften(softRight, -cutRight, cutTop, wideCut / 2 / (sceneW * 0.12), highCut / sceneH, soft);
    soften(softTop, cutLeft, cutTop, wideCut / sceneW, highCut / 2 / (sceneH * 0.16), soft);

    const c = span(timeline.colour);
    // The colour spreads from his chest to both edges
    cut(photo, [mix(chest[0], 0, c), 0, mix(chest[0], W, c), H]);
    photo.style.visibility = c > 0 ? '' : 'hidden';
    yardLines.style.visibility = t > 0 && c < 1 ? '' : 'hidden';
    [softLeft, softRight, softTop].forEach((el) => { el.style.visibility = yardLines.style.visibility; });
    // At rest the drawing fades out at the shins (phones)
    softShins.style.opacity = String(clamp(1 - p / 0.1));

    // Colour runs down him first, and the drawing is cut away where it has passed
    const worn = span(timeline.him);
    const edge = mix(140, 1200, worn) * cover;
    figure.style.clipPath = worn > 0 ? `inset(${edge}px 0 0 0)` : '';
    him.style.clipPath = `inset(0 0 ${1200 * cover - edge}px 0)`;
    him.style.visibility = worn > 0 && c < 1 ? '' : 'hidden';
    figure.style.visibility = c < 1 ? '' : 'hidden';

    // Whatever stands around the window is pushed out at the camera's speed
    const right = W - box.left - box.width;
    const bottom = H - box.top - box.height;
    const up = `translateY(${-t * push}px)`;
    nav.style.transform = up;
    if (wide.matches) {
      first.style.transform = leftText.style.transform = `translateX(${-t * box.left}px)`;
      last.style.transform = rightText.style.transform = `translateX(${t * right}px)`;
    } else {
      first.style.transform = last.style.transform = up;
      leftText.style.transform = rightText.style.transform = `translateY(${t * bottom}px)`;
    }
  }

  // Scrolling ends the first-load drawing at once
  addEventListener('scroll', () => root.classList.remove('draw-in'), { passive: true, once: true });
  $('.ink').addEventListener('animationend', () => root.classList.remove('draw-in'));

  // The other language opens at the section the reader is in; at the top, at the top
  const sectionIn = () => {
    // At the very end the last section counts, even if it cannot reach the line
    if (scrollY + innerHeight >= root.scrollHeight - 2) return $('#contact');
    return $$('main, main > section[id]').filter((el) => el.getBoundingClientRect().top <= innerHeight * 0.4).at(-1);
  };
  $$('.lang a').forEach((a) => {
    a.addEventListener('click', () => {
      const here = sectionIn();
      a.hash = scrollY > 4 && here ? here.id : '';
    });
  });

  /* ---------- The bar after the hero, and the menu on small screens ---------- */
  const bar = $('#bar');
  const menu = $('#menu');
  const menuButtons = $$('.menu-btn');
  const places = $$('.bar nav a, .menu li a');

  function drawBar() {
    // With the scene running: once it has nearly ended. Otherwise: once the hero's links have left.
    bar.classList.toggle('on', motion
      ? -hero.getBoundingClientRect().top >= (hero.offsetHeight - stage.offsetHeight) * 0.9
      : nav.getBoundingClientRect().bottom <= 0);
    const id = sectionIn()?.id;
    places.forEach((a) => {
      if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  menuButtons.forEach((button) => {
    button.addEventListener('click', () => {
      menu.showModal();
      button.setAttribute('aria-expanded', 'true');
      (menu.querySelector('li a[aria-current]') || menu.querySelector('li a')).focus();
    });
  });
  menu.addEventListener('close', () => menuButtons.forEach((button) => button.setAttribute('aria-expanded', 'false')));
  $('.menu-close').addEventListener('click', () => menu.close());
  // A choice closes the menu and then follows the link; a tap on the dimmed page only closes it
  menu.addEventListener('click', (event) => { if (event.target === menu || event.target.closest('a')) menu.close(); });
  addEventListener('resize', () => { if (menu.open && menuButtons.every((button) => !button.offsetParent)) menu.close(); });
  let barQueued = false;
  addEventListener('scroll', () => {
    if (barQueued) return;
    barQueued = true;
    requestAnimationFrame(() => { barQueued = false; drawBar(); });
  }, { passive: true });

  // A focused link must not stay pushed off screen
  stage.addEventListener('focusin', (event) => {
    if (motion && scrollY > 4 && event.target.matches(':focus-visible')) scrollTo({ top: 0, behavior: 'instant' });
  });

  /* ---------- Intro: words darken as they pass the middle of the screen ---------- */
  const intro = $('.intro p');
  intro.innerHTML = intro.textContent.trim().split(/\s+/).map((word) => `<span class="w">${word}</span>`).join(' ');
  const words = $$('.intro .w');

  function drawIntro() {
    const box = intro.getBoundingClientRect();
    const reached = clamp((innerHeight * 0.68 - box.top) / box.height) * words.length;
    words.forEach((word, i) => { word.style.opacity = String(mix(0.62, 1, clamp((reached - i) / 3))); });
  }

  /* ---------- MiniFrac ---------- */
  const chart = $('#chart');
  const curve = chart.querySelector('.curve');
  const lits = $$('#chart .lit');
  const marker = chart.querySelector('.marker');
  const buttons = $$('.stages button');
  const texts = $$('.panel > div');
  const pin = $('.pin');
  const sticky = $('.frame');
  // Drawn in a 1000 x 520 space, then scaled to the real size of the chart
  const parts = [
    { from: [90, 330], path: [['L', 230, 40], ['C', 245, 105, 258, 150, 290, 150]], dot: [230, 40] },
    { from: [290, 150], path: [['L', 530, 138]], dot: [410, 144] },
    { from: [530, 138], path: [['L', 530, 205]], dot: [530, 205] },
    { from: [530, 205], path: [['C', 570, 250, 640, 278, 720, 290]], dot: [720, 290] },
    { from: [720, 290], path: [['C', 780, 322, 880, 344, 1000, 352]], dot: [873, 335] },
  ];
  let sx = 1, sy = 1;
  let ends = [];   // length of the curve at the end of each stage
  let starts = []; // and at the start of each stage
  let total = 0;
  let stageNow = 0;
  let pinned = false;
  let held = null; // { pick, at }: a clicked stage holds until scroll reaches another

  const point = (x, y) => `${(x * sx).toFixed(1)} ${(y * sy).toFixed(1)}`;
  const commands = (path) => path.map(([c, ...n]) => c + (c === 'L' ? point(...n) : [0, 2, 4].map((i) => point(n[i], n[i + 1])).join(' '))).join('');

  function buildChart() {
    chart.removeAttribute('style');
    pinned = motion;
    pin.classList.remove('loose');
    const width = chart.parentElement.clientWidth;
    let height;
    if (motion) {
      // Give the chart what the pinned screen has left over, up to 60% of it
      const used = [...sticky.children].reduce((sum, el) => {
        if (el.matches('.plot') || (wide.matches && el.matches('.panel'))) return sum;
        return sum + el.offsetHeight;
      }, 0);
      const short = innerHeight < (wide.matches ? 600 : 700);
      const spare = wide.matches ? (short ? 110 : 150) : (short ? 96 : 148);
      // The bar takes this much more of the frame's top than the padding `spare` already allows for
      const free = sticky.clientHeight - used - spare - (parseFloat(getComputedStyle(sticky).paddingTop) - 16);
      // Too little left for a readable chart: this section stays unpinned, and complete
      pinned = free >= 96;
      height = clamp(free, 96, Math.min(sticky.clientHeight * 0.6, width * (wide.matches ? 0.62 : 0.9)));
    } else {
      height = clamp(width * 0.55, 200, 520);
    }
    pin.classList.toggle('loose', motion && !pinned);
    sx = width / 1000;
    sy = height / 520;
    chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
    chart.style.height = `${height}px`;
    chart.querySelector('.axes').setAttribute('d', `M${point(0, 0)}V${520 * sy}H${width}`);
    chart.querySelector('.rate').setAttribute('d', `M${point(0, 505)}H${90 * sx}V${440 * sy}H${530 * sx}V${505 * sy}H${width}`);
    const lead = `M${point(0, 330)}L${point(90, 330)}`;
    let so = lead;
    ends = [];
    starts = [90 * sx];
    parts.forEach((part, i) => {
      so += commands(part.path);
      curve.setAttribute('d', so);
      ends.push(curve.getTotalLength());
      lits[i].setAttribute('d', `M${point(...part.from)}${commands(part.path)}`);
      if (i) starts.push(ends[i - 1]);
      const own = ends[i] - starts[i];
      lits[i].style.strokeDasharray = `${own} ${own}`;
      lits[i].style.strokeDashoffset = '0';
    });
    total = ends.at(-1);
    curve.style.strokeDasharray = `${total} ${total}`;
    showStage(stageNow);
  }

  function showStage(index) {
    stageNow = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    texts.forEach((text, i) => text.classList.toggle('on', i === index));
    lits.forEach((lit, i) => lit.classList.toggle('on', i === index));
    marker.style.transform = `translate(${parts[index].dot[0] * sx}px, ${parts[index].dot[1] * sy}px)`;
    if (!pinned) curve.style.strokeDashoffset = '0';
  }

  // 0 to 5 while the frame is pinned: one unit per stage
  const scrolled = () => clamp(-pin.getBoundingClientRect().top / (pin.offsetHeight - sticky.offsetHeight)) * 5;
  const stageAt = (s) => Math.min(4, Math.floor(s));

  function drawFrac() {
    if (!pinned) {
      curve.style.strokeDashoffset = '0';
      marker.style.opacity = '';
      return;
    }
    const s = scrolled();
    const i = stageAt(s);
    if (held && held.at !== i) held = null;
    // Each stage finishes drawing early in its stretch, then rests
    const before = i ? ends[i - 1] : ends[0] * 0.3;
    let length = mix(before, ends[i], clamp((s - i) / 0.55));
    const show = held ? held.pick : i;
    if (held) length = Math.max(length, ends[held.pick]);
    curve.style.strokeDashoffset = String(total - length);
    if (show !== stageNow) showStage(show);
    // The highlight follows the pen; the dot appears once the pen is past it
    const own = ends[show] - starts[show];
    const inked = clamp(length - starts[show], 0, own);
    lits[show].style.strokeDashoffset = String(own - inked);
    marker.style.opacity = inked > own * 0.55 ? '1' : '0';
  }

  function pick(index) {
    if (pinned) held = { pick: index, at: stageAt(scrolled()) };
    showStage(index);
    if (pinned) {
      drawFrac();
    } else {
      lits[index].style.strokeDashoffset = '0';
    }
  }

  buttons.forEach((button, i) => {
    button.addEventListener('click', () => pick(i));
    button.addEventListener('keydown', (event) => {
      const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!move) return;
      event.preventDefault();
      const next = (i + move + buttons.length) % buttons.length;
      buttons[next].focus({ preventScroll: true });
      pick(next);
    });
  });

  /* ---------- Safety: only the figure drifts, downwards, so no gap opens under him ---------- */
  const safety = $('.safety');
  const man = $('.man img');

  function drawMan() {
    const box = safety.getBoundingClientRect();
    man.style.transform = `translateY(${clamp((innerHeight - box.top) / (innerHeight + box.height)) * 40}px)`;
  }

  /* ---------- Papers: a focused link is brought out from under the next sheet ---------- */
  const sheets = $$('.sheet');
  sheets.forEach((sheet, i) => {
    sheet.addEventListener('focusin', (event) => {
      if (getComputedStyle(sheet).position !== 'sticky' || !event.target.matches(':focus-visible')) return;
      const list = sheet.parentElement;
      let y = list.getBoundingClientRect().top + scrollY;
      for (let j = 0; j < i; j++) y += sheets[j].offsetHeight + parseFloat(getComputedStyle(sheets[j + 1]).marginTop);
      scrollTo({ top: y - parseFloat(getComputedStyle(sheet).top), behavior: 'instant' });
    });
  });

  /* ---------- Copy email ---------- */
  const copy = $('#copy');
  const email = $('#email');
  const status = copy.querySelector('span');
  copy.hidden = false;
  copy.querySelector('button').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email.textContent);
      status.textContent = copy.dataset.copied;
    } catch {
      getSelection().selectAllChildren(email);
      status.textContent = copy.dataset.selected;
    }
  });

  /* ---------- Documents: links open in a viewer over the page ---------- */
  const viewer = $('#viewer');
  const view = viewer.querySelector('.viewer-view');
  const sheet = $('#viewer-img');
  const zoom = $('#viewer-zoom');
  // Button and page wording comes from the HTML, so each language has its own
  const zoomIn = zoom.textContent;
  const prev = $('#viewer-prev');
  const next = $('#viewer-next');
  const pdf = $('#viewer-pdf');
  // "Page 1 of 3" in the page's language, with the real numbers put in
  const pageLabel = (...numbers) => viewer.dataset.page.replace(/\d+/g, () => numbers.shift());
  // Every page of every document, in the order they stand in the Certificates section
  const pages = $$('.doc').flatMap((link) => {
    const id = link.dataset.doc;
    const count = Number(link.dataset.pages || 1);
    const folder = link.getAttribute('href').replace(/[^/]*$/, '');
    const land = link.parentElement.style.getPropertyValue('--r') > 1;
    return Array.from({ length: count }, (_, i) => ({
      id,
      title: link.dataset.title,
      src: `${folder}${id}${count > 1 ? `-${i + 1}` : ''}.webp`,
      land,
      folder,
      noPdf: link.hasAttribute('data-nopdf'),
      label: count > 1 ? pageLabel(i + 1, count) : '',
      group: 'documents',
      r: land ? 1.414 : 0.707,
      zoomed: land ? '1400px' : '1000px',
      max: 'none',
    }));
  });
  // Photos, the video and the papers' first pages: each data-view name is a set to walk through
  const views = $$('a[data-view]');
  const photoLabel = (...numbers) => viewer.dataset.photo.replace(/\d+/g, () => numbers.shift());
  views.forEach((link) => {
    const set = views.filter((other) => other.dataset.view === link.dataset.view);
    const [width, height] = link.dataset.size.split('x').map(Number);
    pages.push({
      link,
      group: link.dataset.view,
      title: link.querySelector('img')?.alt ?? link.getAttribute('aria-label'),
      src: link.getAttribute('href'),
      poster: link.dataset.poster,
      video: 'video' in link.dataset,
      noPdf: true,
      label: set.length > 1 ? photoLabel(set.indexOf(link) + 1, set.length) : '',
      r: width / height,
      zoomed: `${width}px`,
      max: `${width}px`,
    });
  });
  const video = $('#viewer-video');
  const stop = () => {
    video.pause();
    video.removeAttribute('src');
    video.hidden = true;
  };
  // A preview that cannot play the file shows the still and says so
  video.addEventListener('error', () => {
    const page = pages[current];
    if (!page.video || !video.getAttribute('src')) return;
    stop();
    sheet.hidden = false;
    sheet.src = page.poster;
    $('#viewer-page').textContent = viewer.dataset.novideo;
  });
  let current = 0;
  let opener = null;

  function setZoom(on) {
    viewer.classList.toggle('zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? zoom.dataset.fit : zoomIn;
    view.scrollTo(0, 0);
  }

  function turnTo(index) {
    current = clamp(index, 0, pages.length - 1);
    const page = pages[current];
    viewer.style.setProperty('--r', page.r);
    viewer.style.setProperty('--zoom', page.zoomed);
    viewer.style.setProperty('--max', page.max);
    stop();
    sheet.removeAttribute('src');
    sheet.hidden = Boolean(page.video);
    zoom.hidden = Boolean(page.video);
    if (page.video) {
      video.hidden = false;
      video.poster = page.poster;
      video.src = page.src;
      video.setAttribute('aria-label', page.title);
    } else {
      sheet.src = page.src;
    }
    sheet.alt = [page.title, page.label].filter(Boolean).join(', ');
    $('#viewer-title').textContent = page.title;
    $('#viewer-page').textContent = page.label;
    // A document without a published PDF gets no link to one
    pdf.hidden = page.noPdf;
    if (page.noPdf) pdf.removeAttribute('href');
    else pdf.href = `${page.folder}pdf/${page.id}.pdf`;
    prev.disabled = pages[current - 1]?.group !== page.group;
    next.disabled = pages[current + 1]?.group !== page.group;
    // A button that has just been disabled would drop the focus
    if (document.activeElement === document.body || document.activeElement?.disabled) view.focus();
    setZoom(false);
  }

  // Previous and next stay inside the set that was opened
  const step = (by) => { if (pages[current + by]?.group === pages[current].group) turnTo(current + by); };
  $$('a[data-doc], a[data-view]').forEach((link) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || !viewer.showModal) return;
      event.preventDefault();
      opener = link;
      turnTo(pages.findIndex((page) => (link.dataset.view ? page.link === link : page.id === link.dataset.doc)));
      viewer.showModal();
      $('#viewer-close').focus();
    });
  });
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('zoomed')));
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  $('#viewer-close').addEventListener('click', () => viewer.close());
  // The empty ground around the paper is the backdrop
  view.addEventListener('click', (event) => { if (event.target === view) viewer.close(); });
  viewer.addEventListener('keydown', (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    // While zoomed the arrows move around the page, and on the video they seek
    if (!by || viewer.classList.contains('zoomed') || event.altKey || event.target === video) return;
    event.preventDefault();
    step(by);
  });
  viewer.addEventListener('close', () => {
    stop();
    opener?.focus({ preventScroll: true });
  });

  /* ---------- One frame for all scenes ---------- */
  const scenes = new Map([[hero, drawHero], [intro, drawIntro], [pin, drawFrac], [safety, drawMan]]);
  const onScreen = new Set();
  let queued = false;

  function schedule() {
    if (queued || !motion || !onScreen.size) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (motion) onScreen.forEach((scene) => scenes.get(scene)());
    });
  }

  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) onScreen.add(entry.target);
      else {
        onScreen.delete(entry.target);
        if (motion) scenes.get(entry.target)(); // leave it in its end state
      }
    });
    schedule();
  });
  scenes.forEach((draw, scene) => watcher.observe(scene));

  function setUp() {
    // Short screens (a phone on its side) get the static page
    motion = !still.matches && innerHeight >= (wide.matches ? 440 : 500);
    root.classList.toggle('motion', motion);
    if (!motion) {
      [...movers, scene, ...layers, ...softs, man, marker, ...words, ...lits].forEach((el) => {
        el.style.transform = el.style.clipPath = el.style.opacity = el.style.visibility = '';
      });
      scene.style.width = '';
      root.classList.remove('draw-in');
      lits.forEach((lit) => { lit.style.strokeDashoffset = '0'; });
      frame = null;
      held = null;
    }
    measureHero();
    buildChart();
    if (motion) scenes.forEach((draw) => draw());
    drawBar();
    root.classList.add('ready');
  }

  // Rebuild on real layout changes only, not when a phone hides its address bar
  let size = '';
  function resized() {
    const next = [stage.clientWidth, stage.clientHeight, chart.parentElement.clientWidth, still.matches].join();
    if (next === size) return;
    size = next;
    setUp();
  }

  setUp();
  document.fonts.ready.then(() => {
    setUp();
    // The pinned parts changed the page height, so land on the anchor again
    if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', resized);
  still.addEventListener('change', setUp);
})();
