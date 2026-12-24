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

  const MAX_IMAGE_WIDTH = 480;
  const MAX_IMAGE_HEIGHT = 360;

  const TOOLS = [
    { icon: 'B', tag: 'strong', title: 'Bold ($B- ... -$B$)', open: '$B- ', close: ' -$B$' },
    { icon: 'I', tag: 'em', title: 'Italic ($I- ... -$I$)', open: '$I- ', close: ' -$I$' },
    { icon: 'U', tag: 'u', title: 'Underline ($U- ... -$U$)', open: '$U- ', close: ' -$U$' },
    { icon: 'S', tag: 's', title: 'Strikethrough ($S- ... -$S$)', open: '$S- ', close: ' -$S$' },
    { icon: 'M', tag: 'small', title: 'Small ($M- ... -$M$)', open: '$M- ', close: ' -$M$' },
    { icon: 'C', title: 'Color ($C:R- ... -$C$)', open: '$C:R- ', close: ' -$C$' },
    { icon: 'F', title: 'Font size ($F:20- ... -$F$)', open: '$F:20- ', close: ' -$F$' },
    { icon: 'T', title: 'Title (##T##)', prefix: '##T## ', line: true },
    { icon: 'ST', title: 'Subtitle (##ST##)', prefix: '##ST## ', line: true },
    { icon: 'H', title: 'Heading (##H##)', prefix: '##H## ', line: true },
    { icon: 'SH', title: 'Subheading (##SH##)', prefix: '##SH## ', line: true }, //SH no evil
    { icon: '🔗', title: 'Embed ($E- ... -$E$)', open: '$E- ', close: ' -$E$' } //link no evil?
   // { icon: '🙈', title: 'See no damn evil! (%%HI%% ... %%HI%%)', open: '%%HI%%', close: '%%HI%%' } //see no evil
  ];
  
  function resolveColor(val) {
    const clean = String(val || '').trim();
    const rgbMatch = clean.match(/^(?:rgb\s*\(\s*)?(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?$/i);
    if (rgbMatch) {
      const r = Math.max(0, Math.min(255, parseInt(rgbMatch[1], 10)));
      const g = Math.max(0, Math.min(255, parseInt(rgbMatch[2], 10)));
      const b = Math.max(0, Math.min(255, parseInt(rgbMatch[3], 10)));
      return `rgb(${r}, ${g}, ${b})`;
    }
    const upper = clean.toUpperCase();
    if (COLOR_MAP[upper]) return COLOR_MAP[upper];
    if (/^#[0-9a-f]{3,6}$/i.test(clean)) return clean;
    return '';
  }


  function resolveFontSize(val) {
    const clean = val.trim();
    const numOnly = clean.match(/^(\d+(?:\.\d+)?)$/);
    if (numOnly) {
      const clamped = Math.max(8, Math.min(48, parseFloat(numOnly[1])));
      return `${clamped}px`;
    }
    const withUnit = clean.match(/^(\d+(?:\.\d+)?)(px|em|rem|%)$/i);
    if (withUnit) {
      const num = parseFloat(withUnit[1]);
      const unit = withUnit[2].toLowerCase();
      if (unit === 'px') return `${Math.max(8, Math.min(48, num))}px`;
      if (unit === 'em' || unit === 'rem') return `${Math.max(0.5, Math.min(3, num))}${unit}`;
      if (unit === '%') return `${Math.max(50, Math.min(300, num))}%`;
    }
    return '';
  }

  function safeUrl(raw) { //SCREW SAFE URLS BOIZ
    try {
      const parsed = new URL(String(raw).trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (_) {
      return '';
    }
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
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.style.maxWidth = `min(100%, ${MAX_IMAGE_WIDTH}px)`;
      img.style.maxHeight = `${MAX_IMAGE_HEIGHT}px`;
      img.style.width = 'auto';
      img.style.height = 'auto';
      img.style.objectFit = 'contain';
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
    const tokenRe = /\$E-\s*([\s\S]*?)\s*-\$E\$|\$([A-Za-z0-9:,.; #]+)-\s*([\s\S]*?)\s*-\$([A-Z]+)\$|%%E%%\s*(\S+)|%%HI%%([\s\S]*?)%%HI%%/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      if (match[1] !== undefined) {
        container.appendChild(createEmbed(match[1]));
      } else if (match[2] !== undefined) {
        const specParts = match[2].split(';').map((s) => s.trim()).filter(Boolean);
        const inner = match[3];
        const closeTag = match[4].toUpperCase();
        const flags = new Set();
        let color = '';
        let fontSize = '';

        if (closeTag !== 'C' && closeTag !== 'F') {
          flags.add(closeTag);
        }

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
        else if (flags.has('I')) el = document.createElement('em');
        else if (flags.has('U')) el = document.createElement('u');
        else el = document.createElement('span');

        if (flags.has('B') && el.tagName !== 'STRONG') el.style.fontWeight = 'bold';
        if (flags.has('S') && el.tagName !== 'S') el.style.textDecoration = 'line-through';
        if (flags.has('M') && el.tagName !== 'SMALL') el.style.fontSize = '0.8em';
        if (flags.has('I') && el.tagName !== 'EM') el.style.fontStyle = 'italic';
        if (flags.has('U') && el.tagName !== 'U') el.style.textDecoration = el.style.textDecoration ? `${el.style.textDecoration} underline` : 'underline';
        if (color) el.style.color = color;
        if (fontSize) el.style.fontSize = fontSize;

        parseInline(inner, el);
        container.appendChild(el);
      } else if (match[5] !== undefined) {
        container.appendChild(createEmbed(match[5]));
      } else if (match[6] !== undefined) {
        const hidden = document.createElement('span');
        hidden.hidden = true;
        hidden.textContent = match[6];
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
      } else if (line.startsWith('##T##')) {
        const h2 = document.createElement('h2');
        parseInline(line.slice(5).trim(), h2);
        container.appendChild(h2);
      } else if (line.startsWith('##ST##')) {
        const h3 = document.createElement('h3');
        parseInline(line.slice(6).trim(), h3);
        container.appendChild(h3);
      } else if (line.startsWith('%%E%%')) {
        container.appendChild(createEmbed(line.slice(5).trim()));
      } else if (/^\$E-\s*[\s\S]*?\s*-\$E\$$/.test(line)) {
        const innerUrl = line.replace(/^\$E-\s*|\s*-\$E\$$/g, '');
        container.appendChild(createEmbed(innerUrl));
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
    parseInline(post.title || '', h2);
    header.appendChild(h2);

    const h3 = document.createElement('h3');
    parseInline(post.subtitle || '', h3);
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

  function toggleBlock(textarea, tool) {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    const selected = val.slice(start, end);

    if (tool.line) {
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const hasPrefix = val.slice(lineStart).startsWith(tool.prefix);
      if (hasPrefix) {
        textarea.setRangeText('', lineStart, lineStart + tool.prefix.length, 'preserve');
      } else {
        textarea.setRangeText(tool.prefix, lineStart, lineStart, 'end');
      }
      textarea.focus();
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    const { open, close } = tool;
    const alreadyWrapped =
      val.slice(start - open.length, start) === open &&
      val.slice(end, end + close.length) === close;

    if (alreadyWrapped) {
      textarea.value = val.slice(0, start - open.length) + selected + val.slice(end + close.length);
      textarea.setSelectionRange(start - open.length, end - open.length);
    } else {
      textarea.setRangeText(`${open}${selected}${close}`, start, end, 'select');
      const innerStart = start + open.length;
      textarea.setSelectionRange(innerStart, innerStart + selected.length);
    }
    textarea.focus();
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function attachWstToolbar(toolbarEl, textarea, previewEl) {
    toolbarEl.textContent = '';
    for (const tool of TOOLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = tool.title;
      btn.setAttribute('aria-label', tool.title);
      if (tool.tag) {
        const inner = document.createElement(tool.tag);
        inner.textContent = tool.icon;
        btn.appendChild(inner);
      } else {
        btn.textContent = tool.icon;
      }
      btn.addEventListener('click', () => toggleBlock(textarea, tool));
      toolbarEl.appendChild(btn);
    }
    if (previewEl) {
      renderWst(textarea.value, previewEl);
      textarea.addEventListener('input', () => {
        renderWst(textarea.value, previewEl);
      });
    }
  }

  window.BlogParser = { renderPost, renderWst, formatDate, attachWstToolbar };
})();
