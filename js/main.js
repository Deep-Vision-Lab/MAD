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
  { id: 19560089, title: 'Using a ratchet on a washing machine',
    alt: 'Using a ratchet on a washing machine with a hammer, pliers and an adjustable wrench nearby', points: {
    hands: [232, 252, 93, 213], tool: [439, 106, 322, 43], device: [348, 222, 462, 289] } },
  { id: 12920063, title: 'Hammering a nail into a scaffold board',
    alt: 'Driving a nail with a claw hammer beside a cordless drill on the board', points: {
    hands: [270, 208, 110, 247], tool: [385, 184, 510, 130], device: [213, 134, 125, 78] } },
  { id: 48180025, title: 'Tightening a screw on a PC case',
    alt: 'Holding a screwdriver against the back of a PC while pliers rest on the desk', points: {
    hands: [306, 156, 155, 114], tool: [325, 215, 464, 265], device: [465, 111, 279, 46] } },
  { id: 21770127, title: 'Using a wrench on a vibratory plate',
    alt: 'Turning a bolt with a wrench while a second wrench lies on the bench', points: {
    hands: [270, 139, 95, 117], tool: [421, 154, 528, 128], device: [383, 78, 251, 44] } },
  { id: 66580041, title: 'Measuring the width of a coffee machine', points: {
    hands: [135, 222, 95, 117], tool: [375, 185, 471, 92], device: [319, 119, 264, 46] } },
];
const featuredFrames = featured.map(item => madPreview.images.find(frame => frame.id === item.id));

const roles = { hands: 'Hands', palm: 'Palm boxes', tool: 'Active tool', device: 'Serviced device', other: 'Other objects' };

// Correct the typo only for display. Exports retain the database spelling.
function deviceName(name) {
  return name === 'Coffe Machine' ? 'Coffee machine' : name;
}

function categoryName(id) {
  const name = deviceName(madPreview.categories[id].name);
  const names = { allen: 'Allen key', tapemeasure: 'Tape measure' };
  return names[name] ?? name[0].toUpperCase() + name.slice(1);
}

function setTuple(target, { action, tool, device, hands }) {
  target.replaceChildren('<' + [action, tool || 'None', deviceName(device)].join(', ') + ', ', node('b', hands), '>');
}

const frameURL = frame => 'assets/samples/frames/' + encodeURIComponent(frame.file_name);

function thumbnail(frame, alt, select) {
  const btn = node('button', undefined, 'thumb');
  const image = node('img');
  image.alt = alt;
  image.src = frameURL(frame);
  btn.append(image);
  btn.onclick = select;
  return btn;
}

function saveText(name, type, contents) {
  const link = node('a');
  link.href = URL.createObjectURL(new Blob([contents], { type }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

// Preview paths are simplified. Downloads always use the original polygons.
async function frameAnnotations(frame) {
  const url = $('#sample-json').href;
  const match = rows => rows.filter(row => row.image_id === frame.id);
  const complete = rows => rows.length === frame.annotations.length &&
    rows.every((row, i) => row.category_id === frame.annotations[i].category);
  if (frame.range) {
    try {
      const response = await fetch(url, { headers: { Range: 'bytes=' + frame.range.join('-') } });
      // A server without range support may return the entire file.
      if (response.status === 200) {
        const rows = match((await response.json()).annotations);
        if (complete(rows)) return rows;
      }
      if (response.status === 206) {
        const rows = match(JSON.parse('[' + await response.text() + ']'));
        if (complete(rows)) return rows;
      }
    } catch {
      // Retry without offsets if the host encodes or reformats the JSON.
    }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('Sample unavailable');
  const rows = match((await response.json()).annotations);
  if (!complete(rows)) throw new Error('Mismatched sample');
  return rows;
}

function explorerURL(frame, { mode = 'masks', category = 'all', split, hidden = [] }) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = 'explore';
  url.searchParams.set('frame', frame.id);
  url.searchParams.set('overlay', mode);
  if (category !== 'all') url.searchParams.set('category', category);
  if (split != null) url.searchParams.set('split', split);
  // A frame may have multiple layers in the same category.
  if (hidden.length) url.searchParams.set('hidden', hidden.join(','));
  return url;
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
      if (layer === 'masks' && path) {
        overlay.append(svgNode('path', { d: path, class: role }));
      } else if (layer === 'boxes' && box.length === 4) {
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
  let index = 0;

  function show(next) {
    index = (next + featuredFrames.length) % featuredFrames.length;
    const frame = featuredFrames[index];
    const { points, title, alt } = featured[index];
    setPhoto(panel, frame, alt || title);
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
    $('#inspect-feature').href = explorerURL(frame, { category: 'featured', split: 50 });
  }
  featuredFrames.forEach((frame, i) => {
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
  const compare = $('#compare-frame');
  const divider = $('#frame-divider');
  const position = $('#split-position');
  const manualLink = $('#frame-link');
  const status = $('#link-status');
  const exportButton = $('#annotation-save');
  const note = $('#export-note');
  exportButton.hidden = location.protocol === 'file:';
  const noteText = exportButton.hidden ? 'Open the site over HTTP to download individual annotations.' : note.textContent;
  let filtered = images;
  let index = 0;
  let mode = 'both';
  let galleryStart = -1;

  // A single filter includes database labels, object categories and linked clips.
  const start = images.indexOf(featuredFrames[0]);
  const filters = new Map([['all', images.slice(start).concat(images.slice(0, start))]]);
  function addFilter(group, label, value, matches) {
    if (!matches.length) return;
    filters.set(value, matches);
    group.append(new Option(label + ' (' + matches.length + ')', value));
  }
  addFilter(select, 'Featured frames', 'featured', featuredFrames);
  const counts = node('optgroup');
  counts.label = 'Hand count in clip';
  for (const n of [1, 2]) {
    addFilter(counts, n === 1 ? 'One hand' : 'Two hands', 'hands-' + n,
      images.filter(f => madPreview.videos[f.video_id].hands === n));
  }
  const actions = node('optgroup');
  actions.label = 'Action';
  for (const name of [...new Set(images.map(f => madPreview.videos[f.video_id].action))].sort()) {
    addFilter(actions, name, 'action-' + name, images.filter(f => madPreview.videos[f.video_id].action === name));
  }
  select.append(counts, actions);
  for (const [key, title] of Object.entries(roles)) {
    const group = node('optgroup');
    group.label = title;
    const ids = Object.keys(madPreview.categories)
      .filter(id => madPreview.categories[id].role === key)
      .sort((a,b) => categoryName(a).localeCompare(categoryName(b)));
    for (const id of ids) {
      addFilter(group, categoryName(id), id, images.filter(frame => frame.annotations.some(a => a.category === +id)));
    }
    if (group.children.length) select.append(group);
  }
  const clips = node('optgroup');
  clips.label = 'Source clip';
  const ids = [...new Set(images.map(frame => frame.video_id))].sort((a, b) => a - b);
  for (const id of ids) {
    addFilter(clips, 'Clip ' + id, 'video-' + id, images.filter(f => f.video_id === id));
  }
  select.append(clips);

  function viewLink() {
    return explorerURL(filtered[index], {
      mode, category: select.value, hidden: [...hidden],
      split: divider.hidden ? null : position.value,
    });
  }

  function viewChanged() {
    status.textContent = '';
    manualLink.hidden = true;
    if (location.protocol !== 'file:' && location.hash === '#explore' && new URLSearchParams(location.search).has('frame')) {
      history.replaceState(history.state, '', viewLink());
    }
  }

  function setPosition() {
    document.documentElement.style.setProperty('--split-at', position.value + '%');
    position.setAttribute('aria-valuetext', position.value + '% original');
  }

  position.oninput = setPosition;
  position.onchange = viewChanged;
  compare.onclick = () => {
    divider.hidden = !divider.hidden;
    compare.setAttribute('aria-pressed', !divider.hidden);
    viewChanged();
  };

  function redraw() {
    const frame = filtered[index];
    draw(panel, frame, mode, hidden);
    all('#entities input').forEach((input, i) => {
      const { box, path } = frame.annotations[i];
      input.disabled = mode === 'none' || (mode === 'boxes' && !box.length) || (mode === 'masks' && !path);
    });
    compare.disabled = !panel.querySelector('.overlay').childElementCount;
    if (compare.disabled) divider.hidden = true;
    compare.setAttribute('aria-pressed', !divider.hidden);
    viewChanged();
  }

  function show(i, disabledLayers = []) {
    index = i;
    const frame = filtered[index];
    hidden.clear();
    for (const layer of disabledLayers) {
      if (Number.isInteger(layer) && layer >= 0 && layer < frame.annotations.length) hidden.add(layer);
    }
    note.textContent = noteText;
    setPhoto(panel, frame, 'Sample ' + frame.id + ' with ' +
      frame.annotations.map(a => categoryName(a.category)).join(', '));
    $('#frame-id').textContent = frame.id;
    $('#frame-source').textContent = 'Clip ' + frame.video_id + ' · Frame ' + frame.frame_index;
    setTuple($('#frame-tuple'), madPreview.videos[frame.video_id]);
    $('#frame-file').textContent = frame.file_name;
    $('#frame-save').href = frameURL(frame);
    $('#image-counter').textContent = (index + 1) + ' / ' + filtered.length;
    prev.disabled = index === 0;
    next.disabled = index === filtered.length - 1;
    $('#entities').replaceChildren();
    frame.annotations.forEach((annotation, n) => {
      const { category } = annotation;
      const {role} = madPreview.categories[category];
      const label = node('label', undefined, 'entity');
      const instances = frame.annotations.filter(item => item.category === category);
      const suffix = instances.length > 1 ? ' · Layer ' + (instances.indexOf(annotation) + 1) : '';
      const palm = annotation.side === 'left' ? 'Left palm' : 'Right palm';
      const description = node('span', role === 'palm' ? palm : categoryName(category) + suffix);
      const geometry = role === 'hands' ? 'Mask' : role === 'palm' ? 'Palm box' : roles[role] + ' · Mask and box';
      description.append(node('small', geometry));
      const checkbox = node('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !hidden.has(n);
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

  function filter(category) {
    select.value = category;
    filtered = filters.get(category);
    galleryStart = -1;
    $('#random').disabled = filtered.length < 2;
  }
  select.onchange = () => {
    filter(select.value);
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
  function restore() {
    const params = new URLSearchParams(location.search);
    const frame = images.find(item => String(item.id) === params.get('frame'));
    const category = params.get('category');
    filter(filters.get(category)?.includes(frame) ? category : 'all');
    const buttons = all('#overlays button');
    mode = (frame && buttons.find(btn => btn.dataset.mode === params.get('overlay'))?.dataset.mode) || 'both';
    buttons.forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.mode === mode));
    const split = params.get('split');
    divider.hidden = !frame || !/^([0-9]{1,2}|100)$/.test(split);
    position.value = divider.hidden ? 50 : split;
    setPosition();
    const layers = frame && params.get('hidden') ? params.get('hidden').split(',').filter(Boolean).map(Number) : [];
    show(frame ? filtered.indexOf(frame) : 0, layers);
  }

  function inspect(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || location.protocol === 'file:') return;
    event.preventDefault();
    history.pushState(null, '', event.currentTarget.href);
    restore();
    $('#filter-category').focus({ preventScroll: true });
    $('#explore').scrollIntoView();
  }
  all('#inspect-feature, .clip-frames').forEach(link => { link.onclick = inspect; });
  window.addEventListener('popstate', () => {
    if (location.hash === '#explore') restore();
  });
  $('#copy-frame').onclick = async () => {
    const url = viewLink().href;
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied.';
      manualLink.hidden = true;
    } catch {
      status.textContent = 'Select and copy this link.';
      manualLink.value = url;
      manualLink.hidden = false;
      manualLink.select();
    }
  };

  exportButton.onclick = async () => {
    const frame = filtered[index];
    exportButton.disabled = true;
    note.textContent = 'Loading original annotations…';
    try {
      const annotations = await frameAnnotations(frame);
      const categories = [...new Set(annotations.map(row => row.category_id))].map(id => {
        const { role, ...source } = madPreview.categories[id];
        return source;
      });
      const { range, annotations: previewLayers, ...image } = frame;
      const images = [image];
      const videos = [madPreview.videos[frame.video_id]];
      saveText(frame.file_name.replace(/\.jpg$/i, '.json'), 'application/json', JSON.stringify({ images, annotations, categories, videos }));
      if (frame === filtered[index]) {
        const unique = new Set(annotations.map(row => row.id));
        note.textContent = unique.size < annotations.length ?
          'Some source IDs repeat. The JSON preserves all ' + annotations.length + ' records.' : noteText;
      }
    } catch {
      if (frame === filtered[index]) note.textContent = 'Could not load the annotations. Try again or use the full sample under Resources.';
    } finally {
      exportButton.disabled = false;
    }
  };
  restore();
}

function initVideo() {
  const pairs = madPreview.pairs;
  const picker = $('#clip-picker');
  const cards = all('.clip-card');
  const players = all('.clip-card video');
  const play = $('#play-pair');
  const status = $('#pair-status');
  const number = value => String(value).padStart(2, '0');
  const playing = () => players.some(video => !video.paused && !video.ended);
  const pause = () => players.forEach(video => video.pause());
  let index = 0;

  pairs.forEach(([first], i) => {
    const { action, device } = madPreview.videos[first];
    picker.add(new Option(action + ' · ' + device, i));
  });

  function updatePlayback() {
    play.querySelector('use').setAttribute('href', playing() ? '#i-pause' : '#i-play');
    play.querySelector('span').textContent = playing() ? 'Pause both' : 'Play both';
  }

  function showPair(next) {
    pause();
    index = (next + pairs.length) % pairs.length;
    picker.value = index;
    status.textContent = '';
    $('#clip-number').textContent = 'Pair ' + number(index + 1) + ' / ' + number(pairs.length);
    pairs[index].forEach((id, side) => {
      const card = cards[side];
      const clip = madPreview.videos[id];
      const video = players[side];
      const frames = madPreview.images.filter(frame => frame.video_id === id);
      const link = card.querySelector('.clip-frames');
      link.hidden = !frames.length;
      if (frames.length) {
        link.href = explorerURL(frames[0], { mode: 'both', category: 'video-' + id });
        link.querySelector('span').textContent = 'Inspect ' + frames.length + ' frames';
      }
      video.poster = 'assets/samples/posters/mad-' + id + '.jpg';
      video.src = 'assets/samples/videos/mad-' + id + '.mp4';
      video.setAttribute('aria-label', clip.action + ', ' + clip.device + ', ' + (side ? 'two hands' : 'one hand'));
      card.querySelector('.clip-id').textContent = 'Clip ' + id;
      setTuple(card.querySelector('.clip-label'), clip);
      card.querySelector('.clip-save').href = video.src;
    });
    updatePlayback();
  }

  for (const video of players) {
    for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, updatePlayback);
    video.onerror = () => { status.textContent = 'Could not load this clip. Try the MP4 link.'; };
  }
  play.onclick = async () => {
    if (playing()) return pause();
    status.textContent = '';
    const selected = index;
    const restart = players.some(video => video.ended) ||
      Math.abs(players[0].currentTime - players[1].currentTime) > 0.25;
    if (restart) players.forEach(video => { video.currentTime = 0; });
    try {
      await Promise.all(players.map(video => video.play()));
    } catch (error) {
      if (selected === index && error.name !== 'AbortError') {
        pause();
        status.textContent = 'Use the play button on each video to play the clips individually.';
      }
    }
  };
  picker.onchange = () => showPair(Number(picker.value));
  $('#clip-prev').onclick = () => showPair(index - 1);
  $('#clip-next').onclick = () => showPair(index + 1);
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) pause();
  }).observe($('#videos'));
  showPair(0);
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
      [[roles.hands, 95.1], [roles.tool, 91.1], [roles.device, 78.9], ['All three', 69.9]]],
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
    $('#export-results').onclick = () => {
      // Keep the displayed sort order. Give each Table 9 condition its own numeric column.
      const data = paired ? [
        [head[0], ...head.slice(1).flatMap(name => [name + ' (RGB)', name + ' (RGB + masks)'])],
        ...rows.map(([model, ...scores]) => [model, ...scores.flatMap(score => score.split(' → '))]),
      ] : [head, ...rows];
      const csv = data.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(',')).join('\r\n');
      saveText('MAD-' + key + '.csv', 'text/csv;charset=utf-8', csv + '\r\n');
    };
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
      const divider = source.querySelector('#frame-divider');
      if (divider && !divider.hidden) {
        box.querySelector('.frame').append(divider);
        box.addEventListener('close', () => source.insertBefore(divider, btn), { once: true });
      }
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
