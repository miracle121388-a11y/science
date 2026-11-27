const icons = {
  panelLeft:
    '<rect x="2.5" y="3" width="19" height="18" rx="2"/><path d="M9 3v18"/><path d="M4.5 5h2.6v14H4.5z" fill="currentColor" stroke="none" opacity=".48"/>',
  panelRight:
    '<rect x="2.5" y="3" width="19" height="18" rx="2"/><path d="M15 3v18"/><path d="M17 5h2.7v14H17z" fill="currentColor" stroke="none" opacity=".48"/>',
  new: '<path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M9 15l1-4L18 3a1.8 1.8 0 0 1 3 3l-8 8z"/>',
  atom: '<ellipse cx="12" cy="12" rx="10" ry="4.3" transform="rotate(45 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.3" transform="rotate(-45 12 12)"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  bookOpen:
    '<path d="M12 6c-2-2-5-2.3-9-1.7v14c3.6-.6 6.6-.5 9 1.7 2.4-2.2 5.4-2.3 9-1.7v-14c-4-.6-7-.3-9 1.7Zm0 0v14M6 8.5l2.5.4M15.5 8.9l2.5-.4"/>',
  wand: '<path d="m3 20 1-4L15.4 4.7a2 2 0 0 1 3 3L7 19l-4 1Zm9.9-12.8 3 3M5 3.5v4M3 5.5h4M19 13v5M16.5 15.5h5"/>',
  clipboard:
    '<path d="M9 5H6a2 2 0 0 0-2 2v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7a2 2 0 0 0-2-2h-3"/><rect x="8" y="3" width="8" height="4" rx="1.5"/><path d="M8 11h1m3 0h4m-8 5h1m3 0h4"/>',
  sliders: '<path d="M3 6h8m4 0h6M3 12h3m4 0h11M3 18h11m4 0h3M13 3v6M8 9v6m8 0v6"/>',
  chevron: '<path d="m5 9 7 7 7-7"/>',
  arrow: '<path d="M4 12h15m-6-7 7 7-7 7"/>',
  copy: '<path d="M7 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2"/><rect x="8" y="8" width="13" height="13" rx="2"/>',
  fileCheck:
    '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-7-7Zm0 0v7h7M8.5 15.5l2.5 2.2 4.7-5"/>',
  scatter:
    '<path d="M3 3v17h18"/><circle cx="7" cy="10" r=".8"/><circle cx="11" cy="15" r=".8"/><circle cx="15" cy="6" r=".8"/><circle cx="19" cy="12" r=".8"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3.5 3 8.5 3 12 0v-5m3-1v7"/>',
  notebook:
    '<path d="M12 4H6a2 2 0 0 0-2 2v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M2 8h4m-4 4h4m-4 4h4m5-3 1-3 7-7 2 2-7 7z"/>',
  library: '<path d="M3 4h3v16H3zm6 0h3v16H9zm5.5 1.2 2.8-1 4.6 14.9-2.9.9z"/>',
  shapes:
    '<path d="m6 3 4 6H2l4-6Z"/><rect x="3" y="14" width="6" height="6" rx="1"/><circle cx="16.5" cy="14" r="4.5"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.3 4.7-4.7 2.3 2.3-4.7Z"/>',
  clip: '<path d="m8.5 13.5 7.8-7.8a2.5 2.5 0 1 1 3.5 3.5l-9.5 9.5a4.5 4.5 0 1 1-6.4-6.4L13 3.2a3.5 3.5 0 0 1 5 0"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
};
Object.assign(icons, {
  history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6v6l4 2"/>',
  folder: '<path d="M3 7V5h7l2 2h9v12H3Z"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  graph:
    '<circle cx="5" cy="12" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="m7 11 9-5m-9 7 9 5"/>',
});
for (const node of document.querySelectorAll('[data-icon]')) {
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = '<svg viewBox="0 0 24 24">' + icons[node.dataset.icon] + '</svg>';
}
document.querySelector('.brand-mark').innerHTML =
  '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 23 10-15 13 7-9 13-14-5m10-15 4 20M5 23l23-8"/><g fill="currentColor" stroke="#f8f8f4" stroke-width="1.8"><circle cx="5" cy="23" r="3.5"/><circle cx="15" cy="8" r="4.2"/><circle cx="28" cy="15" r="3.4"/><circle cx="19" cy="28" r="3.6"/></g></svg>';
const composer = document.querySelector('#composer'),
  prompt = document.querySelector('#prompt');
const scrim = document.querySelector('.scrim');
function dismissPanels() {
  document.body.classList.remove('rail-open', 'files-open');
  scrim.hidden = true;
}
for (const b of document.querySelectorAll('[data-toggle]'))
  b.onclick = () => {
    const cls = b.dataset.toggle + '-open';
    const show = !document.body.classList.contains(cls);
    dismissPanels();
    if (show) {
      document.body.classList.add(cls);
      scrim.hidden = false;
    }
  };
scrim.onclick = dismissPanels;
const toolsDialog = document.querySelector('#tasksDialog');
document.querySelector('#taskMenu').onclick = () => toolsDialog.showModal();
document.querySelector('[data-close-tools]').onclick = () => toolsDialog.close();
toolsDialog.addEventListener('click', (e) => {
  if (e.target.closest('[data-prompt],[data-open-examples]')) toolsDialog.close();
});
for (const button of document.querySelectorAll('.modes [data-mode]')) {
  button.addEventListener('click', () => {
    composer.dataset.mode = button.dataset.mode;
    for (const option of document.querySelectorAll('.modes [data-mode]'))
      option.setAttribute('aria-pressed', String(option === button));
  });
}
for (const button of document.querySelectorAll('[data-prompt]')) {
  button.addEventListener('click', () => {
    toolsDialog.close();
    prompt.value = button.dataset.prompt;
    prompt.dispatchEvent(new Event('input', {bubbles: true}));
    prompt.focus();
    prompt.setSelectionRange(prompt.value.length, prompt.value.length);
  });
}
document
  .querySelector('[data-open-examples]')
  .addEventListener('click', () => document.querySelector('#examples').click());
const settingsButton = document.querySelector('#settingsBtn');
const settingsMenu = document.querySelector('#settingsMenu');
function toggleSettings(visible) {
  settingsButton.setAttribute('aria-expanded', String(visible));
  settingsMenu.hidden = !visible;
}
settingsButton.addEventListener('click', () => toggleSettings(settingsMenu.hidden));
document.addEventListener('click', (event) => {
  if (!event.target.closest('.settings-wrap')) toggleSettings(false);
});
for (const option of settingsMenu.querySelectorAll('[data-depth]')) {
  option.addEventListener('click', () => {
    composer.dataset.depth = option.dataset.depth;
    for (const sibling of settingsMenu.querySelectorAll('[data-depth]'))
      sibling.setAttribute('aria-pressed', String(sibling === option));
    document.querySelector('.depth-label').textContent =
      option.dataset.depth === 'detailed' ? ' · 详细' : ' · 标准';
    toggleSettings(false);
    settingsButton.focus();
  });
}
const guide = document.querySelector('#guideDialog');
const guides = {
  tour: {
    title: '从第一个科学问题开始',
    html: '<ol><li>在知识图中查看问题的前提、假说与目标。点击节点可以查看依据并继续提问。</li><li>选择「直接执行」开始建模，或选择「规划与验证」先梳理求解路径。</li><li>查看结果中的变量、方程和验证条件。可以在当前会话继续追问。</li></ol>',
  },
  overview: {
    title: '工作台指南',
    html: '<p><strong>输入资料</strong>　使用右侧「添加文件」将研究资料加入当前会话。</p><p><strong>建立模型</strong>　输入研究目标、已知量与单位，说明要推导或预测的量。</p><p><strong>检查结果</strong>　对照原始条件核验参数与方程，再更换条件进行比较。</p>',
  },
  runtime: {
    title: '运行说明',
    html: '<p>DeepSeek 根据提问和会话资料生成建模建议。可计算模型的数值结果依赖输入的参数、单位和假设。</p><p>阅读结果时，请区分模型解释、实际计算值和仍需实验确认的假设。</p>',
  },
};
for (const trigger of document.querySelectorAll('[data-guide]')) {
  trigger.addEventListener('click', () => {
    const entry = guides[trigger.dataset.guide];
    document.querySelector('#guideTitle').textContent = entry.title;
    document.querySelector('#guideContent').innerHTML = entry.html;
    guide.showModal();
  });
}
for (const button of guide.querySelectorAll('[data-close-guide]'))
  button.addEventListener('click', () => guide.close());
guide.addEventListener('click', (event) => {
  if (event.target === guide) guide.close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    dismissPanels();
    toggleSettings(false);
  }
});
