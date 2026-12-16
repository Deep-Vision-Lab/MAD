'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const byId = id => document.getElementById(id);

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function svgNode(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function choose(group, onPick) {
  const buttons = all(group + ' button');
  buttons.forEach(btn => btn.addEventListener('click', () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', item === btn));
    onPick(btn.dataset);
  }));
}

function initNavigation() {
  const toggle = $('#nav-toggle');
  const menu = $('#nav-menu');
  function openMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  toggle.onclick = () => {
    openMenu(!menu.classList.contains('open'));
    if (menu.classList.contains('open')) menu.querySelector('a').focus({preventScroll: true});
  };
  document.addEventListener('click', event => {
    if (menu.classList.contains('open') && !toggle.contains(event.target)) openMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      openMenu(false);
      toggle.focus();
    }
  });
  $('.head').addEventListener('focusout', event => {
    if (!$('.head').contains(event.relatedTarget)) openMenu(false);
  });

  const links = all('#nav-menu a');
  const sections = links.map(link => $(link.hash));
  let current = -1;
  function highlight() {
    const threshold = $('.site-header').offsetHeight + 60;
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const index = bottom ? links.length - 1 :
      sections.reduce((n, section, i) => section.getBoundingClientRect().top <= threshold ? i : n, 0);
    if (current === index) return;
    current = index;
    links.forEach(link => link.removeAttribute('aria-current'));
    links[index].setAttribute('aria-current', 'location');
  }
  window.addEventListener('scroll', highlight, { passive: true });
  window.addEventListener('resize', highlight);
  highlight();
}

// Featured callouts use the same 640 × 360 coordinate system as the source masks.
// Each record has a target point and a label position for each visible entity.
const featured = [
  { id: 18156, title: 'Adjustable spanner on a vibratory plate', points: {
    hands: [219, 150, 119, 94], tool: [348, 111, 485, 150], device: [301, 56, 207, 34] } },
  { id: 10770, title: 'Measuring a PC with a tape measure', points: {
    hands: [215, 165, 100, 135], tool: [337, 178, 247, 247], device: [427, 178, 519, 104] } },
  { id: 9366, title: 'Hammer and scaffold board', points: {
    hands: [320, 186, 265, 92], tool: [451, 140, 511, 84], device: [185, 207, 117, 146] } },
  { id: 19501, title: 'Scissors and electronics', points: {
    hands: [295, 134, 174, 104], tool: [444, 180, 532, 251], device: [388, 113, 496, 74] } },
  { id: 12594, title: 'Screwdriver on a PC', points: {
    hands: [359, 287, 231, 250], tool: [426, 234, 516, 163], device: [297, 129, 170, 90] } },
];

const roles = { hands: 'Hands', tool: 'Active tool', device: 'Device' };
const displayNames = {
  1: 'Adjustable spanner', 2: 'Allen key', 5: 'Pliers', 8: 'Tape measure',
  12: 'Electric screwdriver', 17: 'Washing machine', 29: 'Scissors',
};

function categoryName(id) {
  const { name } = madPreview.categories[id];
  // Preserve unresolved IDs instead of guessing their meaning.
  if (/^\d+$/.test(name)) return 'Tool label ' + name;
  return displayNames[id] ?? name[0].toUpperCase() + name.slice(1);
}

const frameURL = frame => 'assets/explore/images_sample/' + encodeURIComponent(frame.file);

function thumbnail(frame, alt, select) {
  const btn = node('button', undefined, 'thumb');
  const image = node('img');
  image.alt = alt;
  image.src = frameURL(frame);
  btn.append(image);
  btn.onclick = select;
  return btn;
}

function draw(frameEl, frame, mode, hidden = new Set()) {
  const overlay = frameEl.querySelector('svg.overlay');
  overlay.replaceChildren();
  if (mode === 'none') return;
  // Render all masks before boxes so objects cannot cover another object's box.
  for (const layer of ['masks', 'boxes']) {
    if (mode !== 'both' && mode !== layer) continue;
    frame.annotations.forEach(({category, path, box}, i) => {
      if (hidden.has(i)) return;
      const { role } = madPreview.categories[category];
      if (layer === 'masks') {
        overlay.append(svgNode('path', { d: path, class: role }));
      } else if (box.length === 4) {
        const [x, y, width, height] = box;
        overlay.append(svgNode('rect', { x, y, width, height, class: role }));
      }
    });
  }
}

function setPhoto(container, frame, description) {
  const image = container.querySelector('img');
  image.alt = description;
  image.onload = () => container.classList.remove('missing');
  image.onerror = () => container.classList.add('missing');
  image.src = frameURL(frame);
}

function initFeatured() {
  const panel = $('#feature-frame');
  const markers = $('.markers');
  const toggle = $('#feature-toggle');
  const slides = featured.map(item => madPreview.images.find(frame => frame.id === item.id));
  let index = 0;

  function show(next) {
    index = (next + slides.length) % slides.length;
    const frame = slides[index];
    const { points, title } = featured[index];
    setPhoto(panel, frame, title);
    draw(panel, frame, 'masks');
    const lines = svgNode('svg', { viewBox: '0 0 640 360' });
    markers.replaceChildren(lines);
    for (const [role, [x1, y1, x2, y2]] of Object.entries(points)) {
      lines.append(svgNode('line', { x1, y1, x2, y2, class: role }));
      lines.append(svgNode('circle', { cx: x1, cy: y1, r: 4.3, class: role }));
      const label = node('span', roles[role], role);
      label.style.left = x2 / 640 * 100 + '%';
      label.style.top = y2 / 360 * 100 + '%';
      markers.append(label);
    }
    all('#filmstrip button').forEach((btn, i) => btn.setAttribute('aria-pressed', i === index));
    $('#feature-status').textContent = title;
  }
  slides.forEach((frame, i) => {
    $('#filmstrip').append(thumbnail(frame, featured[i].title, () => show(i)));
  });
  $('#feature-prev').onclick = () => show(index - 1);
  $('#feature-next').onclick = () => show(index + 1);
  toggle.onclick = () => {
    const showMasks = toggle.getAttribute('aria-pressed') === 'false';
    toggle.setAttribute('aria-pressed', showMasks);
    panel.querySelector('.overlay').style.display = showMasks ? '' : 'none';
    markers.hidden = !showMasks;
  };
  show(0);
}

function initExplorer() {
  const panel = $('#sample-frame');
  const select = $('#filter-category');
  const gallery = $('#gallery');
  const prev = $('#prev-image');
  const next = $('#next-image');
  const images = madPreview.images;
  const hidden = new Set();
  let filtered = images;
  let index = 0;
  let mode = 'both';
  let galleryStart = -1;

  for (const [key, title] of Object.entries(roles)) {
    const group = node('optgroup');
    group.label = title;
    const ids = Object.keys(madPreview.categories)
      .filter(id => madPreview.categories[id].role === key)
      .sort((a,b) => categoryName(a).localeCompare(categoryName(b)));
    for (const id of ids) {
      const count = images.filter(frame => frame.annotations.some(a => a.category === +id)).length;
      if (count) group.append(new Option(categoryName(id) + ' (' + count + ')', id));
    }
    if (group.children.length) select.append(group);
  }

  function redraw() {
    const frame = filtered[index];
    draw(panel, frame, mode, hidden);
    all('#entities input').forEach((input, i) => {
      input.disabled = mode === 'none' || (mode === 'boxes' && !frame.annotations[i].box.length);
    });
  }

  function show(i) {
    index = i;
    const frame = filtered[index];
    hidden.clear();
    setPhoto(panel, frame, 'Sample ' + frame.id + ' with ' +
      frame.annotations.map(a => categoryName(a.category)).join(', '));
    $('#frame-id').textContent = frame.id;
    $('#frame-file').textContent = frame.file;
    $('#frame-save').href = frameURL(frame);
    $('#image-counter').textContent = (index + 1) + ' / ' + filtered.length;
    prev.disabled = index === 0;
    next.disabled = index === filtered.length - 1;
    $('#entities').replaceChildren();
    frame.annotations.forEach(({category}, n) => {
      const {role} = madPreview.categories[category];
      const label = node('label', undefined, 'entity');
      const description = node('span', categoryName(category));
      description.append(node('small', role === 'hands' ? 'Mask' : roles[role] + ' · Mask and box'));
      const checkbox = node('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.onchange = () => {
        if (checkbox.checked) hidden.delete(n);
        else hidden.add(n);
        redraw();
      };
      label.append(node('i', undefined, role), description, checkbox);
      $('#entities').append(label);
    });
    redraw();

    const start = Math.min(Math.floor(index / 6) * 6, Math.max(0, filtered.length - 6));
    if (start !== galleryStart) {
      galleryStart = start;
      gallery.replaceChildren(...filtered.slice(start, start + 6).map((item, k) =>
        thumbnail(item, 'Show frame ' + item.id, () => show(start + k))));
    }
    all('#gallery button').forEach((btn, k) => btn.setAttribute('aria-pressed', start + k === index));
  }

  select.value = 'all';
  select.onchange = () => {
    filtered = select.value === 'all' ? images :
      images.filter(frame => frame.annotations.some(item => item.category === Number(select.value)));
    galleryStart = -1;
    $('#random').disabled = filtered.length < 2;
    show(0);
  };
  choose('#overlays', ({mode: picked}) => {
    mode = picked;
    redraw();
  });
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  $('#random').onclick = () => {
    const step = 1 + Math.floor(Math.random() * (filtered.length - 1));
    show((index + step) % filtered.length);
  };
  show(images.findIndex(frame => frame.id === 10770));
}

function initVideo() {
  const clips = [
    ['GH016142(1)', 'Working with a spanner'],
    ['GH012499', 'Measuring a computer case'],
    ['GH017494', 'Using a cordless driver'],
    ['GH010195', 'Measuring a surface'],
    ['GH013456', 'Working on a computer case'],
    ['GH013926', 'Using a screwdriver'],
    ['GH016196', 'Working on a machine'],
    ['GH016242', 'Hammering a board'],
    ['GH016282', 'Measuring equipment'],
    ['GOPR4110', 'Working on a washing machine'],
    ['plier', 'Working with electronics'],
    ['screwdriver(1)', 'Using a hand tool'],
    ['uncover2hands', 'Removing a cover'],
  ];
  const video = $('#clip');
  let index = 0;
  function change(step) {
    index = (index + step + clips.length) % clips.length;
    const [name, title] = clips[index];
    $('#clip-title').textContent = title;
    $('#clip-number').textContent = 'Clip ' + String(index + 1).padStart(2, '0') + ' / ' + clips.length;
    video.src = 'assets/videos/' + name + '_web.mp4';
    video.play().catch(() => { /* The native play button remains available. */ });
  }
  $('#clip-prev').onclick = () => change(-1);
  $('#clip-next').onclick = () => change(1);
  new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) video.pause();
  }).observe(video);
}

function bar(label, value, max = 100) {
  const row = node('div', label, 'bar');
  row.style.setProperty('--value', value / max * 100 + '%');
  row.append(node('span'), node('b', value + (max === 100 ? '%' : '')));
  return row;
}

function initCharts() {
  const charts = {
    coverage: ['Share of annotated frames containing each entity', 100,
      [['Hands', 95.1], ['Active tool', 91.1], ['Device', 78.9], ['All three', 69.9]]],
    hands: ['Share of clips by number of hands used', 100,
      [['One hand', 37.2], ['Two hands', 62.8]]],
    sites: ['Number of recording locations by setting', 5,
      [['Workshop', 5], ['Home / DIY', 4], ['Industrial', 3], ['Outdoor', 3]]],
  };
  function render({chart}) {
    const [description, max, rows] = charts[chart];
    $('#chart').replaceChildren(node('p', description));
    for (const [label, value] of rows) $('#chart').append(bar(label, value, max));
  }
  choose('#chart-tabs', render);
  render({chart: 'coverage'});

  const models = $('#compare-model');
  madResults.seen.slice(1).forEach(([name]) => models.add(new Option(name, name)));
  function compare() {
    const chart = $('#comparison-bars');
    chart.replaceChildren();
    for (const [label, column] of [['Verb', 1], ['Noun', 4]]) {
      const group = node('div');
      group.append(node('strong', label));
      for (const key of ['seen', 'unseen']) {
        const rows = madResults[key].slice(1).filter(row => !models.value || row[0] === models.value);
        const mean = rows.reduce((sum, row) => sum + Number(row[column]), 0) / rows.length;
        group.append(bar(key === 'seen' ? 'Seen' : 'Unseen', mean.toFixed(2)));
      }
      chart.append(group);
    }
  }
  models.onchange = compare;
  compare();
}

function initBenchmarks() {
  const captions = {
    detection: 'MAD-Spatial · Detection results · Table 6',
    segmentation: 'MAD-Spatial · Segmentation results · Table 7',
    seen: 'MAD-Full · Seen combinations · Table 8',
    unseen: 'MAD-Full · Unseen combinations · Table 8',
    spatial: 'MAD-Spatial · RGB alone → RGB with spatial masks · Table 9',
  };
  const notes = {
    detection: 'AP is average precision. AP50 and AP75 use overlap thresholds of 0.50 and 0.75. Scores are percentages except for frames per second (FPS).',
    segmentation: 'AP is mask average precision across IoU thresholds from 0.50 to 0.95. mIoU is mean intersection over union. All scores are percentages.',
    recognition: 'Top-1 and Top-5 measure accuracy. mCA is mean per-class accuracy. All scores are percentages.',
  };
  const table = $('#scores');
  let recognition = 'seen';

  function render(key) {
    const [head, ...rows] = madResults[key];
    const paired = key === 'spatial';
    const max = head.map((_, i) => Math.max(...rows.map(row => Number(row[i]))));
    $('#result-caption').textContent = captions[key];
    $('#score-note').textContent = notes[key] ?? notes.recognition;
    table.replaceChildren();
    const header = table.createTHead().insertRow();
    const body = table.createTBody();
    function populate() {
      body.replaceChildren();
      for (const row of rows) {
        const tr = body.insertRow();
        const label = node('th', row[0]);
        label.scope = 'row';
        tr.append(label);
        for (let i = 1; i < row.length; i++) {
          const cell = tr.insertCell();
          cell.textContent = row[i];
          if (Number(row[i]) === max[i]) cell.className = 'best';
        }
      }
    }
    head.forEach((name, i) => {
      const th = node('th');
      th.scope = 'col';
      header.append(th);
      if (paired || i === 0) {
        th.textContent = name;
        return;
      }
      const sort = node('button', name, 'sort');
      sort.setAttribute('aria-label', 'Sort by ' + name);
      sort.onclick = () => {
        const ascending = th.getAttribute('aria-sort') === 'descending';
        for (const cell of header.cells) cell.removeAttribute('aria-sort');
        th.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
        rows.sort((a, b) => ascending ? a[i] - b[i] : b[i] - a[i]);
        populate();
      };
      th.append(sort);
    });
    populate();
    table.parentElement.scrollLeft = 0;
  }
  choose('.task-tabs', ({task}) => {
    for (const panel of all('.task')) panel.hidden = panel.id !== task;
    render(task === 'recognition' ? recognition : task);
  });
  choose('#protocols', ({result}) => {
    recognition = result;
    render(result);
  });
  render('detection');
}

function initResources() {
  // The supplied manuscript is a local working copy. Set a release URL once public.
  const publicPaperURL = '';
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const pdf = $('#pdf');
  const readPaper = $('[data-paper]');
  function linkPaper(url) {
    readPaper.lastChild.textContent = ' Read paper';
    pdf.href = url;
    pdf.hidden = false;
    readPaper.href = url;
    readPaper.target = '_blank';
    readPaper.rel = 'noopener';
  }
  if (publicPaperURL) linkPaper(publicPaperURL);
  else if (local) {
    const path = 'MAD%20(3).pdf';
    if (location.protocol === 'file:') linkPaper(path);
    else fetch(path, { method: 'HEAD' }).then(response => {
      if (response.ok && response.headers.get('content-type')?.includes('application/pdf')) linkPaper(path);
    }).catch(() => {});
  }

  const box = $('#lightbox');
  all('[data-enlarge]').forEach(btn => {
    btn.onclick = () => {
      const source = byId(btn.dataset.enlarge);
      const image = source.querySelector('img');
      box.querySelector('img').src = image.src;
      box.querySelector('img').alt = image.alt;
      box.querySelector('.overlay').replaceWith(source.querySelector('.overlay').cloneNode(true));
      box.showModal();
    };
  });
  all('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target === dialog) {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
      }
    });
  });
  $('#citation').onclick = () => {
    $('#copy-result').textContent = '';
    $('#cite-dialog').showModal();
  };
  $('#copy-citation').onclick = async () => {
    const code = $('#bibtex');
    try {
      await navigator.clipboard.writeText(code.textContent);
      $('#copy-result').textContent = 'Copied to clipboard.';
    } catch {
      window.getSelection().selectAllChildren(code);
      $('#copy-result').textContent = 'Citation selected. Use your device’s copy command.';
    }
  };
}

initNavigation();
initVideo();
initCharts();
initBenchmarks();
initResources();
initFeatured();
initExplorer();
