(function () {
  const COLOR_MAP = {
    R: 'red',
    G: 'green',
    B: 'blue',
    Y: 'gold',
    O: 'orange',
    P: 'purple',
    C: 'cyan',
    M: 'magenta',
    W: 'white',
    K: 'black',
    GRAY: 'gray',
    GREY: 'gray'
  };

  function resolveColor(val) {
    const clean = val.trim();
    if (/^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(clean)) {
      const nums = clean.split(',').map((n) => Math.max(0, Math.min(255, parseInt(n.trim(), 10))));
      return `rgb(${nums[0]}, ${nums[1]}, ${nums[2]})`;
    }
    const upper = clean.toUpperCase();
    if (COLOR_MAP[upper]) return COLOR_MAP[upper];
    if (/^#[0-9a-f]{3,6}$/i.test(clean)) return clean;
    return '';
  }

  function resolveFontSize(val) {
    const clean = val.trim();
    if (/^\d+(\.\d+)?$/.test(clean)) return `${clean}px`;
    if (/^\d+(\.\d+)?(px|em|rem|%)$/i.test(clean)) return clean;
    return '';
  }

  function safeUrl(raw) {
    try {
      const u = new URL(raw.trim(), window.location.href);
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch (_) {}
    return '';
  }

  function isImageUrl(url) {
    return /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
  }

  function createEmbed(raw) {
    const url = safeUrl(raw);
    if (!url) return document.createTextNode('');
    if (isImageUrl(url)) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      img.style.maxWidth = '100%';
      img.style.maxHeight = '360px';
      img.style.height = 'auto';
      img.style.display = 'block';
      return img;
    }
    const box = document.createElement('div');
    box.className = 'embed-box';
    const link = document.createElement('a');
    link.href = url;
    link.textContent = url;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    box.appendChild(link);
    return box;
  }

  function parseInline(text, container) {
    const tokenRe = /\$([A-Za-z0-9:,.; ]+)-\s*([\s\S]*?)\s*-\$([A-Z]+)\$|%%E%%\s*(\S+)|%%HI%%([\s\S]*?)%%HI%%/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (match[1] !== undefined) {
        const specParts = match[1].split(';').map((s) => s.trim()).filter(Boolean);
        const inner = match[2];
        const closeTag = match[3];
        const flags = new Set([closeTag]);
        let color = '';
        let fontSize = '';

        for (const part of specParts) {
          if (/^C:/i.test(part)) {
            color = resolveColor(part.slice(2));
          } else if (/^F:/i.test(part)) {
            fontSize = resolveFontSize(part.slice(2));
          } else {
            flags.add(part.toUpperCase());
          }
        }

        let el;
        if (flags.has('B')) el = document.createElement('strong');
        else if (flags.has('S')) el = document.createElement('s');
        else if (flags.has('M')) el = document.createElement('small');
        else el = document.createElement('span');

        if (flags.has('B') && el.tagName !== 'STRONG') el.style.fontWeight = 'bold';
        if (flags.has('S') && el.tagName !== 'S') el.style.textDecoration = 'line-through';
        if (flags.has('M') && el.tagName !== 'SMALL') el.style.fontSize = '0.8em';
        if (color) el.style.color = color;
        if (fontSize) el.style.fontSize = fontSize;

        parseInline(inner, el);
        container.appendChild(el);
      } else if (match[4] !== undefined) {
        container.appendChild(createEmbed(match[4]));
      } else if (match[5] !== undefined) {
        const hidden = document.createElement('span');
        hidden.hidden = true;
        hidden.textContent = match[5];
        container.appendChild(hidden);
      }

      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < text.length) {
      container.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderBody(rawText, container) {
    const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^%%HI%%/.test(line) && !/%%HI%%[\s\S]+%%HI%%/.test(line)) continue;

      if (line.startsWith('##SH##')) {
        const h5 = document.createElement('h5');
        parseInline(line.slice(6).trim(), h5);
        container.appendChild(h5);
      } else if (line.startsWith('##H##')) {
        const h4 = document.createElement('h4');
        parseInline(line.slice(5).trim(), h4);
        container.appendChild(h4);
      } else if (line.startsWith('%%E%%')) {
        container.appendChild(createEmbed(line.slice(5).trim()));
      } else {
        const p = document.createElement('p');
        parseInline(line, p);
        container.appendChild(p);
      }
    }
  }

  function renderWst(source, target) {
    target.textContent = '';
    const section = document.createElement('section');
    renderBody(source, section);
    target.appendChild(section);
  }

  function renderPost(post, target) {
    target.textContent = '';

    const article = document.createElement('article');
    const header = document.createElement('header');

    const h2 = document.createElement('h2');
    h2.textContent = post.title || '';
    header.appendChild(h2);

    const h3 = document.createElement('h3');
    h3.textContent = post.subtitle || '';
    header.appendChild(h3);

    const meta = document.createElement('p');
    const addr = document.createElement('address');
    addr.textContent = post.author || '';
    const time = document.createElement('time');
    time.dateTime = post.date || '';
    time.textContent = formatDate(post.date || '');
    meta.appendChild(addr);
    meta.appendChild(document.createTextNode(' '));
    meta.appendChild(time);
    header.appendChild(meta);

    article.appendChild(header);

    const section = document.createElement('section');
    renderBody(post.body || '', section);

    article.appendChild(section);
    target.appendChild(article);
  }

  function formatDate(ymd) {
    const parts = ymd.split('-');
    if (parts.length !== 3) return ymd;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (!months[m] || isNaN(d)) return ymd;
    return `${months[m]} ${d}, ${parts[0]}`;
  }

  window.BlogParser = { renderPost, renderWst, formatDate };
})();
