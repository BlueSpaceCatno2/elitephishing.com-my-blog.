(function () {
  const COOKIE_KEY = 'ep_account';
  const COMMENTS_DIR = 'comments';
  const COMMUNITY_FILE = 'comments/community.json';
  const WORKER_URL = 'https://elitephishing-com-my-blog.brian-0eb.workers.dev/';
  const COMMENT_WORD_LIMIT = 500;
  const POST_WORD_LIMIT = 5000;
  const MAX_VISUAL_DEPTH = 4;

  // DONT DECRYPT THIS THIS IS FOR THE PROFANITY FILTER
  const MILD_LIST = ['==gbtFGZ', 'zNXY', '==QZs9GazNXY', '=g2Y0lmY', '==wczlGc', '==wajlGZ', '==waj92Y', '=s2YpJHc', 'lh2Y19GZ', '=QXaoNHbsVnY', '==wczF2ajFma', '==Adph2cwlGZ', '==wczFmYtVHZ', '=M3chRnch12c', 'zNXYkFmY'];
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

  const HOMOGLYPHS = {
    'а': 'a', 'à': 'a', 'á': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a', 'å': 'a', 'α': 'a',
    'в': 'b', 'β': 'b',
    'с': 'c', 'ç': 'c', '¢': 'c',
    'ԁ': 'd',
    'е': 'e', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ε': 'e', '€': 'e',
    'ɡ': 'g',
    'н': 'h',
    'і': 'i', 'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i', 'ι': 'i', 'ı': 'i',
    'ј': 'j',
    'к': 'k', 'κ': 'k',
    'м': 'm',
    'ո': 'n', 'ñ': 'n', 'η': 'n',
    'о': 'o', 'ò': 'o', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o', 'ø': 'o', 'ο': 'o',
    'р': 'p', 'ρ': 'p',
    'г': 'r',
    'ѕ': 's',
    'т': 't', 'τ': 't',
    'υ': 'u', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u', 'µ': 'u',
    'ν': 'v',
    'х': 'x', 'χ': 'x',
    'у': 'y', 'ý': 'y', 'ÿ': 'y',
    'ᴢ': 'z'
  };

  const LEET_MAP = {
    '@': 'a', '4': 'a',
    '8': 'b',
    '(': 'c', '<': 'c',
    '3': 'e',
    '6': 'g', '9': 'g',
    '#': 'h',
    '1': 'i', '!': 'i', '|': 'i',
    '0': 'o',
    '$': 's', '5': 's',
    '7': 't', '+': 't',
    '2': 'z'
  };

  function decodeToken(tok) {
    try {
      return atob(tok.split('').reverse().join('')).toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function collapseRepeats(str) {
    return str.replace(/(.)\1+/g, '$1');
  }

  function buildDecodedList(encodedList) {
    const out = [];
    for (const encoded of encodedList) {
      const raw = decodeToken(encoded);
      if (!raw) continue;
      const clean = raw.replace(/[^a-z0-9]/g, '');
      if (!clean) continue;
      out.push({ raw: clean, collapsed: collapseRepeats(clean) });
    }
    return out;
  }

  const DECODED_SEVERE = buildDecodedList(SEVERE_LIST);
  const DECODED_MILD = buildDecodedList(MILD_LIST);

  function normalizeForFilter(text) {
    let s = String(text || '');
    s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    s = s.toLowerCase();

    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (HOMOGLYPHS[ch]) out += HOMOGLYPHS[ch];
      else if (LEET_MAP[ch]) out += LEET_MAP[ch];
      else out += ch;
    }
    return out;
  }

  function matchesBlockedWord(tokens, squashedTokens, spacedJoined, wordObj) {
    const w = wordObj.raw;
    const wc = wordObj.collapsed;

    if (tokens.has(w) || squashedTokens.has(wc)) return true;

    for (const chunk of spacedJoined) {
      if (chunk === w || collapseRepeats(chunk) === wc) return true;
      if (w.length >= 4 && (chunk.includes(w) || collapseRepeats(chunk).includes(wc))) {
        return true;
      }
    }

    if (w.length >= 4) {
      for (const tok of tokens) {
        if (tok.length >= w.length && (tok.includes(w) || collapseRepeats(tok).includes(wc))) {
          return true;
        }
      }
    }

    return false;
  }

  function checkProfanity(text) {
    const normalized = normalizeForFilter(text);

    const spacedText = normalized.replace(/[^a-z0-9\s]/g, ' ');
    const rawTokens = spacedText.split(/\s+/).filter(Boolean);
    const tokens = new Set(rawTokens);
    const squashedTokens = new Set(rawTokens.map(collapseRepeats));

    const punctNormalized = normalized.replace(/[._\-*'`~]+/g, '');
    const punctTokens = punctNormalized.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    for (const pt of punctTokens) {
      tokens.add(pt);
      squashedTokens.add(collapseRepeats(pt));
    }

    const spacedJoined = [];
    const spacedRuns = spacedText.match(/\b(?:[a-z0-9]\s+){2,}[a-z0-9]\b/g) || [];
    for (const run of spacedRuns) {
      spacedJoined.push(run.replace(/\s+/g, ''));
    }

    for (const wordObj of DECODED_SEVERE) {
      if (matchesBlockedWord(tokens, squashedTokens, spacedJoined, wordObj)) {
        return SEVERE_MESSAGES[Math.floor(Math.random() * SEVERE_MESSAGES.length)];
      }
    }
    for (const wordObj of DECODED_MILD) {
      if (matchesBlockedWord(tokens, squashedTokens, spacedJoined, wordObj)) {
        return MILD_MESSAGES[Math.floor(Math.random() * MILD_MESSAGES.length)];
      }
    }
    return '';
  }

  function countWords(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function createWordCounter(textarea, limit) {
    const counter = document.createElement('small');
    counter.className = 'ep-word-counter';
    counter.style.opacity = '0.8';
    counter.style.fontSize = '0.85em';

    function update() {
      const count = countWords(textarea.value);
      counter.textContent = count.toLocaleString() + ' / ' + limit.toLocaleString() + ' words';
      if (count > limit) {
        counter.style.color = '#c62828';
        counter.style.fontWeight = 'bold';
      } else {
        counter.style.color = '';
        counter.style.fontWeight = '';
      }
    }

    textarea.addEventListener('input', update);
    update();
    return { el: counter, update: update };
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return 'c_' + window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
    return 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function simpleHash(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function getEntryId(item, scopeKey) {
    if (item && item.id) return String(item.id);
    return 'legacy_' + simpleHash(scopeKey + '|' + (item.author || '') + '|' + (item.date || '') + '|' + (item.body || ''));
  }

  function defaultSettings() {
    return {
      name: '',
      theme: 'light',
      font: 'sans',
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
    } else if (settings.font === 'comic') {
      document.body.style.fontFamily = "'Comic Sans MS', 'Comic Sans', cursive";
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

  function getCommunityCommentFilePath(post, index) {
    if (post && post.id) {
      return COMMENTS_DIR + '/community-' + toSlug(post.id) + '.json';
    }
    const base = toSlug((post && post.title) || 'post') || 'post';
    const datePart = toSlug((post && post.date) || '') || 'undated';
    const hashPart = simpleHash((post && post.author || '') + '|' + (post && post.body || '') + '|' + (index || 0));
    return COMMENTS_DIR + '/community-' + base + '-' + datePart + '-' + hashPart + '.json';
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
    nameInput.maxLength = 40;
    nameInput.value = settings.name;
    nameLabel.appendChild(nameInput);
    panel.appendChild(nameLabel);

    const nameStatus = document.createElement('small');
    nameStatus.style.color = '#c62828';
    panel.appendChild(nameStatus);

    const saveNameBtn = document.createElement('button');
    saveNameBtn.type = 'button';
    saveNameBtn.textContent = 'Set name';
    saveNameBtn.addEventListener('click', function () {
      const candidate = nameInput.value.trim();
      if (candidate) {
        const blocked = checkProfanity(candidate);
        if (blocked) {
          nameStatus.textContent = blocked;
          return;
        }
      }
      nameStatus.textContent = '';
      const next = loadSettings();
      next.name = candidate;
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
      ['mono', 'Monospace'],
      ['comic', 'Sans, Yes, I gave you Comic Sans, your welcome.']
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

  function renderPostContent(item, container) {
    if (window.BlogParser && window.BlogParser.renderPost) {
      const inner = document.createElement('div');
      window.BlogParser.renderPost(item, inner);
      container.appendChild(inner);
    } else {
      const h = document.createElement('h3');
      h.textContent = item.title || '';
      const meta = document.createElement('p');
      meta.textContent = (item.author || '') + ' ' + (item.date || '');
      const body = document.createElement('p');
      body.textContent = item.body || '';
      container.appendChild(h);
      container.appendChild(meta);
      container.appendChild(body);
    }
  }

  function todayYmd() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function validateSubmission(text, limit, label, authorName) {
    const nameBlocked = checkProfanity(authorName || '');
    if (nameBlocked) return nameBlocked;
    const words = countWords(text);
    if (words === 0) return 'Write something first.';
    if (words > limit) {
      return label + ' must be ' + limit.toLocaleString() + ' words or fewer (currently ' + words.toLocaleString() + ').';
    }
    return checkProfanity(text);
  }

  function buildCommentForm(placeholder, submitLabel, onSubmit) {
    const form = document.createElement('form');
    form.style.display = 'flex';
    form.style.flexDirection = 'column';
    form.style.gap = '0.4rem';
    form.style.marginBottom = '0.75rem';

    const input = document.createElement('textarea');
    input.rows = 3;
    input.placeholder = placeholder;
    form.appendChild(input);

    const counter = createWordCounter(input, COMMENT_WORD_LIMIT);
    form.appendChild(counter.el);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '0.5rem';
    actions.style.alignItems = 'center';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.textContent = submitLabel;
    actions.appendChild(submitBtn);

    const status = document.createElement('small');
    actions.appendChild(status);
    form.appendChild(actions);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const current = loadSettings();
      if (!current.name) {
        status.textContent = 'set a name first! Use the menu in the top left for dat!';
        return;
      }
      const body = input.value.trim();
      const err = validateSubmission(body, COMMENT_WORD_LIMIT, 'Comments', current.name);
      if (err) {
        status.textContent = err;
        return;
      }
      submitBtn.disabled = true;
      status.textContent = 'Posting...';
      onSubmit(body, current.name, function (ok, msg) {
        submitBtn.disabled = false;
        status.textContent = msg || '';
        if (ok) {
          input.value = '';
          counter.update();
        }
      });
    });

    return { form: form, input: input, status: status };
  }

  function renderCommentTree(target, list, filePath, onReplyAdded) {
    target.textContent = '';

    const seenCounts = new Map();
    const nodes = new Array(list.length);
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      const baseId = getEntryId(item, filePath);
      const count = seenCounts.get(baseId) || 0;
      seenCounts.set(baseId, count + 1);
      nodes[i] = {
        item: item,
        id: count === 0 ? baseId : baseId + '_' + count,
        parentId: item && item.parentId ? String(item.parentId) : '',
        children: []
      };
    }

    const byId = new Map();
    for (const node of nodes) {
      byId.set(node.id, node);
    }

    const roots = [];
    for (const node of nodes) {
      if (node.parentId && byId.has(node.parentId) && node.parentId !== node.id) {
        byId.get(node.parentId).children.push(node);
      } else {
        roots.push(node);
      }
    }

    function countDescendants(node) {
      let total = 0;
      for (const ch of node.children) {
        total += 1 + countDescendants(ch);
      }
      return total;
    }

    function renderNode(node, depth, container) {
      const unit = document.createElement('div');
      unit.className = 'ep-comment-unit';
      unit.dataset.depth = String(depth);
      unit.style.marginBottom = depth === 0 ? '0.9rem' : '0.6rem';

      const wrap = document.createElement('article');
      wrap.className = 'embed-box ep-comment';

      renderPostContent(node.item, wrap);

      const replyBar = document.createElement('div');
      replyBar.style.marginTop = '0.4rem';
      replyBar.style.display = 'flex';
      replyBar.style.gap = '0.5rem';
      replyBar.style.alignItems = 'center';

      const replyBtn = document.createElement('button');
      replyBtn.type = 'button';
      replyBtn.className = 'ep-reply-btn';
      replyBtn.textContent = 'Reply';
      replyBar.appendChild(replyBtn);

      let childWrap = null;
      if (node.children.length > 0) {
        const totalReplies = countDescendants(node);
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'ep-collapse-btn';
        toggleBtn.textContent = 'Hide replies (' + totalReplies + ')';
        toggleBtn.setAttribute('aria-expanded', 'true');
        toggleBtn.addEventListener('click', function () {
          if (!childWrap) return;
          const collapsing = !childWrap.hidden;
          childWrap.hidden = collapsing;
          toggleBtn.setAttribute('aria-expanded', String(!collapsing));
          toggleBtn.textContent = collapsing
            ? 'Show replies (' + totalReplies + ')'
            : 'Hide replies (' + totalReplies + ')';
        });
        replyBar.appendChild(toggleBtn);
      }

      const replySlot = document.createElement('div');
      replySlot.style.marginTop = '0.5rem';
      replySlot.hidden = true;

      let replyFormMounted = false;
      replyBtn.addEventListener('click', function () {
        const opening = replySlot.hidden;
        replySlot.hidden = !opening;
        replyBtn.textContent = opening ? 'Cancel' : 'Reply';
        if (opening && !replyFormMounted) {
          replyFormMounted = true;
          const built = buildCommentForm(
            'Write a reply (max ' + COMMENT_WORD_LIMIT + ' words, WST supported)',
            'Post reply',
            function (body, author, done) {
              const entry = {
                id: generateId(),
                parentId: node.id,
                title: '',
                subtitle: '',
                author: author,
                date: todayYmd(),
                body: body
              };
              postToWorker(filePath, entry).then(function (res) {
                if (!res.ok) {
                  done(false, res.error);
                  return;
                }
                done(true, 'Reply posted.');
                onReplyAdded(entry);
              });
            }
          );
          replySlot.appendChild(built.form);
        }
      });

      wrap.appendChild(replyBar);
      wrap.appendChild(replySlot);
      unit.appendChild(wrap);

      if (node.children.length > 0) {
        childWrap = document.createElement('div');
        childWrap.className = 'ep-comment-replies';
        childWrap.style.marginTop = '0.5rem';
        if (depth < MAX_VISUAL_DEPTH) {
          childWrap.style.marginLeft = '1.25rem';
          childWrap.style.paddingLeft = '0.75rem';
          childWrap.style.borderLeft = '2px solid';
        }
        for (const child of node.children) {
          renderNode(child, depth + 1, childWrap);
        }
        unit.appendChild(childWrap);
      }

      container.appendChild(unit);
    }

    if (roots.length === 0) {
      const empty = document.createElement('p');
      empty.style.opacity = '0.7';
      empty.textContent = 'No comments yet.';
      target.appendChild(empty);
      return;
    }

    for (const root of roots) {
      renderNode(root, 0, target);
    }
  }

  function mountThreadSection(filePath, headingText) {
    const section = document.createElement('section');
    section.className = 'ep-comment-thread';
    section.style.marginTop = '0.75rem';

    if (headingText) {
      const h2 = document.createElement('h2');
      h2.textContent = headingText;
      section.appendChild(h2);
    }

    let comments = [];
    const listEl = document.createElement('div');

    function refreshTree() {
      renderCommentTree(listEl, comments, filePath, function (newReply) {
        comments.unshift(newReply);
        refreshTree();
        if (onCountChange) onCountChange(comments.length);
      });
    }

    let onCountChange = null;

    const topForm = buildCommentForm(
      'Write a comment (max ' + COMMENT_WORD_LIMIT + ' words, WST supported)',
      'Post comment',
      function (body, author, done) {
        const entry = {
          id: generateId(),
          parentId: '',
          title: '',
          subtitle: '',
          author: author,
          date: todayYmd(),
          body: body
        };
        postToWorker(filePath, entry).then(function (res) {
          if (!res.ok) {
            done(false, res.error);
            return;
          }
          comments.unshift(entry);
          done(true, 'Comment posted.');
          refreshTree();
          if (onCountChange) onCountChange(comments.length);
        });
      }
    );

    section.appendChild(topForm.form);
    section.appendChild(listEl);

    const ready = loadCommentFile(filePath).then(function (loaded) {
      comments = loaded;
      refreshTree();
      if (onCountChange) onCountChange(comments.length);
      return comments.length;
    });

    return {
      el: section,
      ready: ready,
      setCountCallback: function (fn) {
        onCountChange = fn;
      }
    };
  }

  function renderCommunityFeed(target, list) {
    target.textContent = '';
    list.forEach(function (item, idx) {
      const wrap = document.createElement('article');
      wrap.className = 'embed-box';
      wrap.style.marginBottom = '1.25rem';

      renderPostContent(item, wrap);

      const commentFile = getCommunityCommentFilePath(item, idx);
      const details = document.createElement('details');
      details.style.marginTop = '0.75rem';
      details.style.borderTop = '1px solid';
      details.style.paddingTop = '0.5rem';

      const summary = document.createElement('summary');
      summary.style.cursor = 'pointer';
      summary.textContent = 'Comments';
      details.appendChild(summary);

      const thread = mountThreadSection(commentFile, '');
      thread.setCountCallback(function (count) {
        summary.textContent = 'Comments (' + count + ')';
      });
      details.appendChild(thread.el);
      wrap.appendChild(details);

      target.appendChild(wrap);
    });
  }

  function mountCommunityPage() {
    const form = document.getElementById('community-form');
    const feed = document.getElementById('community-feed');
    if (!form || !feed) return;

    showHumanWarning();

    const status = document.getElementById('community-status');
    const titleInput = document.getElementById('community-title');
    const bodyInput = document.getElementById('community-body');
    const toolbarEl = document.getElementById('community-wst-toolbar');
    const previewEl = document.getElementById('community-wst-preview');
    const counter = createWordCounter(bodyInput, POST_WORD_LIMIT);
    bodyInput.insertAdjacentElement('afterend', counter.el);

    if (toolbarEl && window.BlogParser && window.BlogParser.attachWstToolbar) {
      window.BlogParser.attachWstToolbar(toolbarEl, bodyInput, previewEl);
    }

    try {
      const exported = localStorage.getItem('ep_wst_export');
      if (exported) {
        localStorage.removeItem('ep_wst_export');
        const data = JSON.parse(exported);
        if (data && typeof data === 'object') {
          if (data.title && !titleInput.value.trim()) titleInput.value = String(data.title);
          if (typeof data.body === 'string') bodyInput.value = data.body;
          bodyInput.dispatchEvent(new Event('input', { bubbles: true }));
          if (status) status.textContent = 'Imported from WST editor.';
        }
      }
    } catch (_) {}

    let posts = [];
    loadCommentFile(COMMUNITY_FILE).then(function (loaded) {
      posts = loaded;
      renderCommunityFeed(feed, posts);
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

      const blockedName = checkProfanity(settings.name);
      if (blockedName) {
        status.textContent = blockedName;
        return;
      }
      const err = validateSubmission(body, POST_WORD_LIMIT, 'Posts', settings.name);
      if (err) {
        status.textContent = err;
        return;
      }
      const blockedTitle = checkProfanity(title);
      if (blockedTitle) {
        status.textContent = blockedTitle;
        return;
      }

      const entry = {
        id: generateId(),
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
        bodyInput.dispatchEvent(new Event('input', { bubbles: true }));
        counter.update();
        status.textContent = 'Posted.';
        renderCommunityFeed(feed, posts);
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

    const thread = mountThreadSection(filePath, 'Comments');
    section.appendChild(thread.el);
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
