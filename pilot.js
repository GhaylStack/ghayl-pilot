'use strict';
const root = document.documentElement;
const toggle = document.querySelector('#theme');
const modeKey = 'ghayl-site-theme';
function theme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-pressed', String(dark));
}
let preference;
try { preference = localStorage.getItem(modeKey); } catch {}
theme(preference ? preference === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
toggle.hidden = false;
toggle.addEventListener('click', () => {
  theme(root.dataset.theme !== 'dark');
  try { localStorage.setItem(modeKey, root.dataset.theme); } catch {}
});
const language = document.querySelector('#language');
language.addEventListener('click', () => {
  if (document.getElementById(location.hash.slice(1))) language.hash = location.hash;
});

const copy = document.querySelector('.copy');
const initial = copy.textContent;
copy.hidden = false;
let restore;
copy.addEventListener('click', async () => {
  const command = document.querySelector('.shell code');
  try {
    await navigator.clipboard.writeText(command.textContent);
    copy.textContent = copy.dataset.done;
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(command);
    copy.textContent = copy.dataset.error;
  }
  clearTimeout(restore);
  restore = setTimeout(() => { copy.textContent = initial; }, 3200);
});

const surface = document.querySelector('canvas');
const choices = [...document.querySelectorAll('.choices button')];
let active = 0;
function draw() {
  const w = surface.clientWidth, h = surface.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  surface.width = w * ratio;
  surface.height = h * ratio;
  const g = surface.getContext('2d');
  if (!g || !w || !h) return;
  g.scale(ratio, ratio);
  if (root.dir === 'rtl') { g.translate(w, 0); g.scale(-1, 1); }
  const wave = g.createLinearGradient(0, 0, w, 0);
  wave.addColorStop(0, '#0969b340');
  wave.addColorStop(0.32, '#2fbfdf');
  wave.addColorStop(0.62, '#56f3c5');
  wave.addColorStop(0.88, '#49d4f8');
  wave.addColorStop(1, '#1a78a8');
  g.strokeStyle = wave;
  g.lineWidth = 1;
  const phase = active * 1.7;
  for (let i = 0; i < 44; i++) {
    const v = i / 43;
    g.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const u = x / w;
      const lift = Math.sin(u * Math.PI) * 0.115;
      const y = 0.395 + 0.047 * Math.cos(13*u + phase) +
        (0.025 + lift) * Math.sin(10*u - 3.9*v + phase + 0.8) +
        (0.02 + lift*0.54) * Math.sin(15*u + v*1.1 - phase) + (0.5-v)*0.06;
      g.lineTo(x, y*h);
    }
    g.globalAlpha = 0.19 + 0.45 * Math.sin(v*Math.PI);
    g.stroke();
  }
}
function select(button) {
  active = choices.indexOf(button);
  for (const option of choices) option.setAttribute('aria-pressed', String(option === button));
  document.querySelector('.outcome').textContent = button.dataset.summary;
  const hint = document.querySelector('.hint');
  hint.textContent = button.dataset.hint;
  if (button.dataset.keys) {
    const group = document.createElement('bdi');
    group.dir = 'ltr';
    for (const key of button.dataset.keys.split(',')) {
      const node = document.createElement('kbd');
      node.textContent = key;
      group.append(node);
    }
    hint.append(group);
  }
  draw();
}
for (const button of choices) button.addEventListener('click', () => select(button));
select(choices[0]);
new ResizeObserver(draw).observe(surface);
