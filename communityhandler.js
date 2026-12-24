(function () {
  const COOKIE_KEY = 'ep_account';
  const COMMENTS_DIR = 'comments';
  const COMMUNITY_FILE = 'comments/community.json';
  const WORKER_URL = 'https://elitephishing-com-my-blog.brian-0eb.workers.dev/';

  // DONT DECRYPT THIS THIS IS FOR THE PROFANITY FILTER
  const MILD_LIST = ['==gbtFGZ', '==AbsVGa', 'zNXY', '==QZs9GazNXY', '==AZyFGdzFmY', '=g2Y0lmY', '==wczlGc', '==wajlGZ', '==waj92Y', '=s2YpJHc', 'lh2Y19GZ', '=QXaoNHbsVnY', '==wczF2ajFma', '==Adph2cwlGZ', '==wczFmYtVHZ', '=M3chRnch12c', 'zNXYkFmY'];
  const SEVERE_LIST = ['==wajVnZ', 'yV2ajVnZ', '==wZul2ajVnZ', 'yV2ajVnZyVGa09Wb', 'kV2ajVnZ', '==AduV3Y', '==AdhdHd', 'yV2auF2d', '==Ad1x2c', '=Umcvh2d', '=smbht2c', 'kJXY0Vmc', '=QWZkJXY0Vmc'];

  const MILD_MESSAGES = [
    'Whoa there man, you kiss your mother with that?',
    'Now, easy there cowboy.',
    'Nice try.',
    'No.',
    'Dial back the hot sauce on that one!',
    'Thats outtahere!',
    'Try phrasing that without the language, or learn to speak british, everythings a curse word to them.',
    'Blocked that, try again.'
  ];

  const SEVERE_MESSAGES = [
    'Absolutely not. That language is completely banned here.',
    'Dude, cmon, really?',
    'Editor in Chief here: well, we dont have one, but what the hell man?',
    'Holy crap dude, on my site? Crap on your own.',
    'Lets keep it, well, better than that!',
    'Zero tolerance on that.',
    'Why would you even try that on my website?',
    'Your lucky im not just IP banning that'
  ];

  function decodeToken(tok) {
    try {
      return atob(tok.split('').reverse().join('')).toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function checkProfanity(text) {
    const normalized = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const tokens = normalized.split(/\s+/).filter(Boolean);
    for (const encoded of SEVERE_LIST) {
      const word = decodeToken(encoded);
      if (word && tokens.includes(word)) {
        return SEVERE_MESSAGES[Math.floor(Math.random() * SEVERE_MESSAGES.length)];
      }
    }
    for (const encoded of MILD_LIST) {
      const word = decodeToken(encoded);
      if (word && tokens.includes(word)) {
        return MILD_MESSAGES[Math.floor(Math.random() * MILD_MESSAGES.length)];
      }
    }
    return '';
  }

  function defaultSettings() {
    return {
      name: '',
      theme: 'light',
      font: 'serif',
      showBlogComments: false,
      skipWarning: false
    };
  }

  function loadSettings() {
    const prefix = COOKIE_KEY + '=';
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const item = part.trim();
      if (item.startsWith(prefix)) {
        try {
          return Object.assign(defaultSettings(), JSON.parse(decodeURIComponent(item.slice(prefix.length))));
        } catch (_) {
          return defaultSettings();
        }
      }
    }
    return defaultSettings();
  }

  function saveSettings(settings) {
    const encoded = encodeURIComponent(JSON.stringify(settings));
    document.cookie = COOKIE_KEY + '=' + encoded + '; path=/; max-age=31536000; SameSite=Lax';
    applySettings(settings);
  }

  function applySettings(settings) {
    const isDark = settings.theme === 'dark';
    const bg = isDark ? '#111' : '#fff';
    const fg = isDark ? '#eee' : '#000';
    document.body.style.backgroundColor = bg;
    document.body.style.color = fg;
    const menu = document.getElementById('ep-account-menu');
    if (menu) {
      menu.style.backgroundColor = bg;
      menu.style.color = fg;
    }
    if (settings.font === 'sans') {
      document.body.style.fontFamily = 'sans-serif';
    } else if (settings.font === 'mono') {
      document.body.style.fontFamily = 'monospace';
    } else {
      document.body.style.fontFamily = 'serif';
    }
  }

  function toSlug(title) {
    return String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function getCommentFilePath() {
    const heading = document.querySelector('main article h2');
    const slug = heading ? toSlug(heading.textContent.trim()) : '';
    return slug ? COMMENTS_DIR + '/' + slug + '.json' : '';
  }

  function loadCommentFile(filePath) {
    return fetch(filePath + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) return [];
        return r.json();
      })
      .then(function (data) {
        return Array.isArray(data) ? data : [];
      })
      .catch(function () {
        return [];
      });
  }
  
  function postToWorker(filePath, entry) {
    return fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ file: filePath, entry: entry })
    })
      .then(function (r) {
        return r.text().then(function (raw) {
          let data = {};
          try {
            data = JSON.parse(raw);
          } catch (_) {}
          return {
            ok: r.ok,
            error: data.error || ('HTTP ' + r.status + ': ' + raw.slice(0, 120))
          };
        });
      })
      .catch(function (err) {
        return { ok: false, error: 'Fetch failed: ' + String(err) };
      });
  }



  function showHumanWarning(onContinue) {
    const settings = loadSettings();
    if (settings.skipWarning) {
      if (onContinue) onContinue();
      return;
    }
    if (document.getElementById('ep-human-warning')) return;

    const box = document.createElement('div');
    box.id = 'ep-human-warning';
    box.className = 'embed-box';
    box.style.marginBottom = '1rem';

    const msg = document.createElement('p');
    msg.textContent = 'Warning: these are human made posts and comments.';
    box.appendChild(msg);

    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    label.appendChild(cb);
    label.appendChild(document.createTextNode(' Do not tell me again'));
    box.appendChild(label);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'OK';
    btn.style.marginLeft = '0.75rem';
    btn.addEventListener('click', function () {
      if (cb.checked) {
        const updated = loadSettings();
        updated.skipWarning = true;
        saveSettings(updated);
      }
      box.remove();
      if (onContinue) onContinue();
    });
    box.appendChild(btn);

    document.body.insertBefore(box, document.body.firstChild);
  }

  function mountAccountDropdown() {
    if (document.getElementById('ep-account-menu')) return;
    const settings = loadSettings();

    const details = document.createElement('details');
    details.id = 'ep-account-menu';
    details.style.position = 'fixed';
    details.style.top = '0.5rem';
    details.style.left = '0.5rem';
    details.style.zIndex = '100';
    details.style.border = '1px solid';
    details.style.padding = '0.25rem 0.5rem';
    details.style.backgroundColor = settings.theme === 'dark' ? '#111' : '#fff';
    details.style.color = settings.theme === 'dark' ? '#eee' : '#000';

    const summary = document.createElement('summary');
    summary.textContent = settings.name ? 'Account: ' + settings.name : 'Account';
    details.appendChild(summary);

    const panel = document.createElement('div');
    panel.style.display = 'flex';
    panel.style.flexDirection = 'column';
    panel.style.gap = '0.5rem';
    panel.style.marginTop = '0.5rem';
    panel.style.minWidth = '14rem';

    const nameLabel = document.createElement('label');
    nameLabel.textContent = 'Name: ';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = settings.name;
    nameLabel.appendChild(nameInput);
    panel.appendChild(nameLabel);

    const saveNameBtn = document.createElement('button');
    saveNameBtn.type = 'button';
    saveNameBtn.textContent = 'Set name';
    saveNameBtn.addEventListener('click', function () {
      const next = loadSettings();
      next.name = nameInput.value.trim();
      saveSettings(next);
      summary.textContent = next.name ? 'Account: ' + next.name : 'Account';
    });
    panel.appendChild(saveNameBtn);

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.textContent = 'Open settings';
    panel.appendChild(settingsBtn);

    const settingsArea = document.createElement('div');
    settingsArea.hidden = true;
    settingsArea.style.display = 'none';
    settingsArea.style.flexDirection = 'column';
    settingsArea.style.gap = '0.4rem';
    settingsArea.style.borderTop = '1px solid';
    settingsArea.style.paddingTop = '0.4rem';

    const themeLabel = document.createElement('label');
    themeLabel.textContent = 'Mode: ';
    const themeSelect = document.createElement('select');
    ['light', 'dark'].forEach(function (mode) {
      const opt = document.createElement('option');
      opt.value = mode;
      opt.textContent = mode === 'light' ? 'Light mode' : 'Dark mode';
      if (settings.theme === mode) opt.selected = true;
      themeSelect.appendChild(opt);
    });
    themeSelect.addEventListener('change', function () {
      const next = loadSettings();
      next.theme = themeSelect.value;
      saveSettings(next);
    });
    themeLabel.appendChild(themeSelect);
    settingsArea.appendChild(themeLabel);

    const fontLabel = document.createElement('label');
    fontLabel.textContent = 'Font: ';
    const fontSelect = document.createElement('select');
    [
      ['serif', 'Serif'],
      ['sans', 'Sans-serif'],
      ['mono', 'Monospace']
    ].forEach(function (pair) {
      const opt = document.createElement('option');
      opt.value = pair[0];
      opt.textContent = pair[1];
      if (settings.font === pair[0]) opt.selected = true;
      fontSelect.appendChild(opt);
    });
    fontSelect.addEventListener('change', function () {
      const next = loadSettings();
      next.font = fontSelect.value;
      saveSettings(next);
    });
    fontLabel.appendChild(fontSelect);
    settingsArea.appendChild(fontLabel);

const blogCommentsLabel = document.createElement('label');
const blogCommentsCb = document.createElement('input');
blogCommentsCb.type = 'checkbox';
blogCommentsCb.checked = Boolean(settings.showBlogComments);
blogCommentsCb.addEventListener('change', function () {
const next = loadSettings();
next.showBlogComments = blogCommentsCb.checked;
saveSettings(next);
mountBlogComments();
});
blogCommentsLabel.appendChild(blogCommentsCb);
blogCommentsLabel.appendChild(document.createTextNode(' show comments on blogs'));
settingsArea.appendChild(blogCommentsLabel);
settingsBtn.addEventListener('click', function () {
const opening = settingsArea.hidden;
settingsArea.hidden = !opening;
settingsArea.style.display = opening ? 'flex' : 'none';
});
panel.appendChild(settingsArea);
details.appendChild(panel);
document.body.insertBefore(details, document.body.firstChild);
}
function renderEntries(target, list) {
target.textContent = '';
for (const item of list) {
const wrap = document.createElement('article');
wrap.className = 'embed-box';
wrap.style.marginBottom = '1rem';
if (window.BlogParser && window.BlogParser.renderPost) {
const inner = document.createElement('div');
window.BlogParser.renderPost(item, inner);
wrap.appendChild(inner);
} else {
const h = document.createElement('h3');
h.textContent = item.title || '';
const meta = document.createElement('p');
meta.textContent = (item.author || '') + ' ' + (item.date || '');
const body = document.createElement('p');
body.textContent = item.body || '';
wrap.appendChild(h);
wrap.appendChild(meta);
wrap.appendChild(body);
}
target.appendChild(wrap);
}
}
function todayYmd() {
const d = new Date();
const m = String(d.getMonth() + 1).padStart(2, '0');
const day = String(d.getDate()).padStart(2, '0');
return d.getFullYear() + '-' + m + '-' + day;
}
function mountCommunityPage() {
const form = document.getElementById('community-form');
const feed = document.getElementById('community-feed');
if (!form || !feed) return;
showHumanWarning();
const status = document.getElementById('community-status');
const titleInput = document.getElementById('community-title');
const bodyInput = document.getElementById('community-body');
let posts = [];
loadCommentFile(COMMUNITY_FILE).then(function (loaded) {
posts = loaded;
renderEntries(feed, posts);
});
form.addEventListener('submit', function (e) {
e.preventDefault();
const settings = loadSettings();
if (!settings.name) {
status.textContent = 'set a name first! Use the menu in the top left for dat!';
return;
}
const title = titleInput.value.trim();
const body = bodyInput.value.trim();
if (!title || !body) return;
const blocked = checkProfanity(title + ' ' + body);
if (blocked) {
status.textContent = blocked;
return;
}
const entry = {
title: title,
subtitle: 'Community Blog',
author: settings.name,
date: todayYmd(),
body: body
};
postToWorker(COMMUNITY_FILE, entry).then(function (res) {
if (!res.ok) {
status.textContent = res.error;
return;
}
posts.unshift(entry);
titleInput.value = '';
bodyInput.value = '';
status.textContent = 'Posted.';
renderEntries(feed, posts);
});
});
}
function mountBlogComments() {
const existing = document.getElementById('ep-blog-comments');
if (existing) existing.remove();
if (document.getElementById('community-form')) return;
const settings = loadSettings();
if (!settings.showBlogComments) return;
const anchor = document.querySelector('main') || document.getElementById('latest');
if (!anchor || !anchor.querySelector('article')) return;
const filePath = getCommentFilePath();
if (!filePath) return;
showHumanWarning();
const section = document.createElement('section');
section.id = 'ep-blog-comments';
section.style.marginTop = '2rem';
const h2 = document.createElement('h2');
h2.textContent = 'Comments';
section.appendChild(h2);
const form = document.createElement('form');
form.style.display = 'flex';
form.style.flexDirection = 'column';
form.style.gap = '0.5rem';
form.style.marginBottom = '1rem';
const input = document.createElement('textarea');
input.rows = 3;
input.placeholder = 'Write a comment (WST supported)';
form.appendChild(input);
const submitBtn = document.createElement('button');
submitBtn.type = 'submit';
submitBtn.textContent = 'Post comment';
form.appendChild(submitBtn);
const status = document.createElement('p');
section.appendChild(form);
section.appendChild(status);
const listEl = document.createElement('div');
section.appendChild(listEl);
let comments = [];
loadCommentFile(filePath).then(function (loaded) {
comments = loaded;
renderEntries(listEl, comments);
});
form.addEventListener('submit', function (e) {
e.preventDefault();
const current = loadSettings();
if (!current.name) {
status.textContent = 'set a name first! Use the menu in the top left for dat!';
return;
}
const body = input.value.trim();
if (!body) return;
const blocked = checkProfanity(body);
if (blocked) {
status.textContent = blocked;
return;
}
const entry = {
title: '',
subtitle: '',
author: current.name,
date: todayYmd(),
body: body
};
postToWorker(filePath, entry).then(function (res) {
if (!res.ok) {
status.textContent = res.error;
return;
}
comments.unshift(entry);
input.value = '';
status.textContent = 'Comment posted.';
renderEntries(listEl, comments);
});
});
anchor.insertAdjacentElement('afterend', section);
}
document.addEventListener('DOMContentLoaded', function () {
applySettings(loadSettings());
mountAccountDropdown();
mountCommunityPage();
mountBlogComments();
const mainEl = document.querySelector('main');
if (mainEl && !document.getElementById('community-form')) {
let lastFile = getCommentFilePath();
const observer = new MutationObserver(function () {
const nextFile = getCommentFilePath();
if (nextFile !== lastFile) {
lastFile = nextFile;
mountBlogComments();
}
});
observer.observe(mainEl, { childList: true, subtree: true });
}
});
})();
