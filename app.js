// CodeFix Studio - app.js
(() => {
  'use strict';

  // ---------- Utilities ----------
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const debounce = (fn, ms = 350) => {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  };

  const uid = () => 'f_' + Math.random().toString(36).slice(2, 9);

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function log(msg, type = '') {
    const out = $('outputLog');
    const line = document.createElement('div');
    line.className = 'log-line' + (type ? ' log-' + type : '');
    const time = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    line.innerHTML = `<span class="log-time">[${time}]</span>${esc(msg)}`;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }

  function lineFromIndex(text, index) {
    let line = 1;
    for (let i = 0; i < index && i < text.length; i++) if (text[i] === '\n') line++;
    return line;
  }

  function getLine(text, lineNumber) {
    const lines = text.split('\n');
    return lines[lineNumber - 1] || '';
  }

  function replaceLine(text, lineNumber, newLine) {
    const lines = text.split('\n');
    lines[lineNumber - 1] = newLine;
    return lines.join('\n');
  }

  // ---------- Sample files ----------
  const SAMPLE_FILES = [
    {
      name: 'main.js',
      language: 'javascript',
      content: `// Ejemplo: calcula el total con descuento
function calcularTotal(precio, descuento) {
  if (descuento > 100) {
    console.log("El descuento no puede ser mayor a 100")
  }

  const total = precio - (precio * descuento / 100)
  return total
}

const precioBase = 120
const descuento = 15
const resultado = calcularTotal(precioBase, descuento)
console.log("Total:", resultado)

function saludar(nombre) {
  if (nombre == "") {
    return "Hola!"
  }
  return "Hola, " + nombre
}
`
    },
    {
      name: 'index.html',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mi página</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main class="container">
    <h1>Hola mundo</h1>
    <p>Esta es una página de ejemplo.</p>
    <img src="foto.jpg">
    <button id="btnSaludar">Saludar</button>
  </main>

  <script src="app.js"></script>
</body>
</html>
`
    },
    {
      name: 'styles.css',
      language: 'css',
      content: `:root {
  --primary: #4f8bff;
  --bg: #1e1f24;
}

body {
  margin: 0;
  font-family: Arial, sans-serif;
  background: var(--bg);
  color: #fff;
}

.container {
  max-width: 900px;
  margin: 0 auto;
  padding: 32px;
}

.button {
  background: var(--primary);
  color: white;
  padding: 10px 16px;
  border-radius: 8px;
  border: none
}

.card {
  display: flex;
  align-items: center;
  justify-content: center;
}
`
    },
    {
      name: 'script.py',
      language: 'python',
      content: `# Ejemplo: filtrar números pares
def filtrar_pares(numeros):
    resultado = []
    for n in numeros:
        if n % 2 == 0:
            resultado.append(n)
    return resultado


def promedio(valores):
    if len(valores) == 0:
        return 0
    return sum(valores) / len(valores)


numeros = [1, 2, 3, 4, 5, 6, 7, 8]
print("Pares:", filtrar_pares(numeros))
print("Promedio:", promedio(numeros))
`
    },
    {
      name: 'config.json',
      language: 'json',
      content: `{
  "app": "CodeFix Studio",
  "version": "1.0.0",
  "features": [
    "analisis",
    "sugerencias",
    "exportar-ia"
  ],
  "theme": "dark",
  "autoAnalyze": true,
}
`
    }
  ];

  // ---------- State ----------
  const STORAGE_KEY = 'codefix-studio-v1';
  const state = {
    files: [],
    activeFileId: null,
    theme: 'dark',
    autoAnalyze: true,
    showSuggestions: true,
    fontSize: 14,
    wordWrap: 'off',
    favoriteAi: 'chatgpt',
    problems: [],
    fixes: [],
    searchMatches: [],
  };

  function defaultState() {
    const files = SAMPLE_FILES.map(f => ({ id: uid(), ...f, savedContent: f.content }));
    return {
      ...state,
      files,
      activeFileId: files[0].id,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      // Merge safely
      base.theme = parsed.theme === 'light' ? 'light' : 'dark';
      base.autoAnalyze = parsed.autoAnalyze !== false;
      base.showSuggestions = parsed.showSuggestions !== false;
      base.fontSize = [13,14,16,18].includes(parsed.fontSize) ? parsed.fontSize : 14;
      base.wordWrap = parsed.wordWrap === 'on' ? 'on' : 'off';
      base.favoriteAi = parsed.favoriteAi || 'chatgpt';
      if (Array.isArray(parsed.files) && parsed.files.length) {
        base.files = parsed.files.map(f => ({
          id: f.id || uid(),
          name: String(f.name || 'archivo.txt'),
          language: f.language || guessLanguageFromName(f.name || ''),
          content: String(f.content ?? ''),
          savedContent: String(f.savedContent ?? f.content ?? '')
        }));
        base.activeFileId = base.files.find(f => f.id === parsed.activeFileId)?.id || base.files[0].id;
      }
      return base;
    } catch (e) {
      return defaultState();
    }
  }

  function persist() {
    const payload = {
      theme: state.theme,
      autoAnalyze: state.autoAnalyze,
      showSuggestions: state.showSuggestions,
      fontSize: state.fontSize,
      wordWrap: state.wordWrap,
      favoriteAi: state.favoriteAi,
      activeFileId: state.activeFileId,
      files: state.files.map(f => ({
        id: f.id, name: f.name, language: f.language, content: f.content, savedContent: f.savedContent
      }))
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  // ---------- File helpers ----------
  function getActiveFile() {
    return state.files.find(f => f.id === state.activeFileId) || state.files[0];
  }

  function guessLanguageFromName(name) {
    const n = name.toLowerCase();
    if (n.endsWith('.js')) return 'javascript';
    if (n.endsWith('.ts')) return 'typescript';
    if (n.endsWith('.py')) return 'python';
    if (n.endsWith('.html') || n.endsWith('.htm')) return 'html';
    if (n.endsWith('.css')) return 'css';
    if (n.endsWith('.json')) return 'json';
    return 'javascript';
  }

  function iconClassForLang(lang) {
    return ({ javascript: 'js', typescript: 'ts', python: 'py', html: 'html', css: 'css', json: 'json' })[lang] || 'js';
  }

  function labelForLang(lang) {
    return ({ javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python', html: 'HTML', css: 'CSS', json: 'JSON' })[lang] || lang;
  }

  function fileIsModified(file) {
    return file.content !== file.savedContent;
  }

  // ---------- Rendering ----------
  function renderFileList() {
    const list = $('fileList');
    list.innerHTML = '';
    state.files.forEach(file => {
      const li = document.createElement('li');
      li.className = 'file-item' + (file.id === state.activeFileId ? ' active' : '');
      li.dataset.id = file.id;
      const icon = iconClassForLang(file.language);
      li.innerHTML = `
        <span class="file-icon ${icon}">${icon.toUpperCase().slice(0,2)}</span>
        <span class="file-name">${esc(file.name)}</span>
        <span class="file-badge">${fileIsModified(file) ? '●' : ''}</span>
      `;
      li.addEventListener('click', () => setActiveFile(file.id));
      list.appendChild(li);
    });
  }

  function renderTabs() {
    const bar = $('tabsBar');
    // remove old tabs (keep spacer and meta at end)
    $$('.tab', bar).forEach(t => t.remove());
    const spacer = bar.querySelector('.tabs-spacer');
    state.files.forEach(file => {
      const tab = document.createElement('div');
      tab.className = 'tab' + (file.id === state.activeFileId ? ' active' : '') + (fileIsModified(file) ? ' modified' : '');
      tab.dataset.id = file.id;
      const icon = iconClassForLang(file.language);
      tab.innerHTML = `
        <span class="tab-icon ${icon}">${icon.toUpperCase().slice(0,2)}</span>
        <span class="tab-name">${esc(file.name)}</span>
        <span class="tab-dirty"></span>
        <button class="tab-close" title="Cerrar">×</button>
      `;
      tab.addEventListener('click', (e) => {
        if (e.target.closest('.tab-close')) return;
        setActiveFile(file.id);
      });
      tab.querySelector('.tab-close').addEventListener('click', (e) => {
        e.stopPropagation();
        closeFile(file.id);
      });
      bar.insertBefore(tab, spacer);
    });
  }

  function renderEditor() {
    const file = getActiveFile();
    const editor = $('codeEditor');
    if (!file) {
      editor.value = '';
      return;
    }
    editor.value = file.content;
    $('languageSelect').value = file.language;
    $('statusFile').textContent = file.name;
    $('statusLang').textContent = labelForLang(file.language);
    $('statusBarLang').textContent = labelForLang(file.language);
    syncEditorUI();
    markPreviewDirty();
  }

  function syncEditorUI() {
    const editor = $('codeEditor');
    const value = editor.value;
    const lines = value.split('\n').length;
    const lineNums = [];
    const problemLines = new Map();
    state.problems.forEach(p => {
      if (!problemLines.has(p.line)) problemLines.set(p.line, p.severity);
      // error wins over warn
      if (problemLines.get(p.line) !== 'error' && p.severity === 'error') problemLines.set(p.line, 'error');
    });
    for (let i = 1; i <= lines; i++) {
      const cls = problemLines.get(i) === 'error' ? ' has-error' : problemLines.get(i) === 'warning' ? ' has-warn' : '';
      lineNums.push(`<div class="gutter-line${cls}">${i}</div>`);
    }
    $('editorGutter').innerHTML = lineNums.join('');
    $('statusLines').textContent = String(lines);
    $('statusChars').textContent = String(value.length);
    updateCursorStatus();
    renderHighlight();
  }

  function updateCursorStatus() {
    const editor = $('codeEditor');
    const pos = editor.selectionStart || 0;
    const text = editor.value.slice(0, pos);
    const parts = text.split('\n');
    const ln = parts.length;
    const col = parts[parts.length - 1].length + 1;
    $('statusBarCursor').textContent = `Ln ${ln}, Col ${col}`;
  }

  function renderHighlight() {
    const file = getActiveFile();
    const code = $('codeEditor').value;
    $('highlightCode').innerHTML = highlightCode(code, file ? file.language : 'javascript');
    // sync scroll
    $('highlightOverlay').scrollTop = $('codeEditor').scrollTop;
    $('highlightOverlay').scrollLeft = $('codeEditor').scrollLeft;
    $('editorGutter').scrollTop = $('codeEditor').scrollTop;
  }

  function setActiveFile(id) {
    state.activeFileId = id;
    persist();
    renderFileList();
    renderTabs();
    renderEditor();
    runAnalysis(false);
    renderWritingSuggestions();
  }

  function closeFile(id) {
    if (state.files.length === 1) {
      toast('Debe haber al menos un archivo abierto.');
      return;
    }
    const idx = state.files.findIndex(f => f.id === id);
    const file = state.files[idx];
    if (file && fileIsModified(file)) {
      const ok = confirm(`"${file.name}" tiene cambios sin guardar. ¿Cerrar de todos modos?`);
      if (!ok) return;
    }
    state.files.splice(idx, 1);
    if (state.activeFileId === id) {
      const next = state.files[Math.max(0, idx - 1)] || state.files[0];
      state.activeFileId = next.id;
    }
    persist();
    renderFileList();
    renderTabs();
    renderEditor();
    runAnalysis(false);
    renderWritingSuggestions();
  }

  function createNewFile() {
    const name = prompt('Nombre del nuevo archivo (ej: app.js, main.py, index.html):', 'nuevo.js');
    if (!name) return;
    const language = guessLanguageFromName(name);
    const template = templateForLanguage(language);
    const file = { id: uid(), name: name.trim(), language, content: template, savedContent: template };
    state.files.push(file);
    state.activeFileId = file.id;
    persist();
    renderFileList();
    renderTabs();
    renderEditor();
    runAnalysis(false);
    renderWritingSuggestions();
    log(`Archivo creado: ${file.name}`, 'ok');
  }

  function templateForLanguage(lang) {
    switch (lang) {
      case 'python': return '# Nuevo archivo Python\n\ndef main():\n    print("Hola desde Python")\n\n\nif __name__ == "__main__":\n    main()\n';
      case 'html': return '<!DOCTYPE html>\n<html lang="es">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Nuevo documento</title>\n</head>\n<body>\n  \n</body>\n</html>\n';
      case 'css': return '/* Nuevo archivo CSS */\n\nbody {\n  margin: 0;\n  font-family: sans-serif;\n}\n';
      case 'json': return '{\n  "name": "nuevo",\n  "value": true\n}\n';
      case 'typescript': return 'function greet(name: string): string {\n  return `Hola, ${name}`;\n}\n\nconsole.log(greet("mundo"));\n';
      default: return '// Nuevo archivo JavaScript\n\nfunction main() {\n  console.log("Hola desde CodeFix Studio");\n}\n\nmain();\n';
    }
  }
  // ---------- Syntax highlighting (simple) ----------
  function highlightCode(code, lang) {
    // Token-based highlighter on raw code: no regex ever sees HTML tags.
    const TOKEN_RE = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|`(?:\\[\s\S]|[^`])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+\.?\d*\b|[A-Za-z_$][A-Za-z0-9_$]*)/g;
    const keywords = lang === 'python'
      ? ['def','return','if','elif','else','for','while','import','from','as','class','try','except','finally','with','in','is','not','and','or','True','False','None','break','continue','pass','raise','lambda','yield','global','nonlocal','async','await']
      : lang === 'css'
        ? []
        : ['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','new','class','extends','constructor','import','from','export','default','try','catch','finally','throw','async','await','true','false','null','undefined','typeof','instanceof','this','super','of','in','interface','type','enum','implements','public','private','protected','readonly','string','number','boolean','any','void','never','unknown'];

    const kwSet = new Set(keywords);

    function wrap(cls, text) {
      return `<span class="${cls}">${esc(text)}</span>`;
    }

    if (lang === 'html') {
      return code.replace(/<!--[\s\S]*?-->|<\/?[A-Za-z0-9-]+(?:\s[^>]*)?\/?>/g, (tag) => {
        if (tag.startsWith('<!--')) return wrap('tok-comment', tag);
        return tag.replace(/^(&?lt;\/?)([A-Za-z0-9-]+)([\s\S]*?)(\/?&?gt;)$|^<\/?([A-Za-z0-9-]+)([\s\S]*?)(\/?)>$/,
          (m, o1, t1, a1, c1, t2, a2, c2) => {
            const open = o1 || (m.startsWith('</') ? '</' : '<');
            const tagName = t1 || t2;
            const attrs = a1 !== undefined ? a1 : a2;
            const close = c1 || c2 || '>';
            const attrsHtml = esc(attrs).replace(/([A-Za-z-:]+)(=)/g, '<span class="tok-attr">$1</span>$2');
            return `${esc(open)}<span class="tok-tag">${esc(tagName)}</span>${attrsHtml}${esc(close)}`;
          });
      }) + '\n';
    }

    let out = '';
    let last = 0;
    TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = TOKEN_RE.exec(code)) !== null) {
      out += esc(code.slice(last, m.index));
      const tok = m[0];
      let cls = null;
      if (tok.startsWith('/*') || tok.startsWith('//') || (lang === 'python' && tok.startsWith('#'))) cls = 'tok-comment';
      else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) cls = 'tok-string';
      else if (/^\d/.test(tok)) cls = 'tok-number';
      else if (kwSet.has(tok)) cls = lang === 'css' ? 'tok-attr' : 'tok-keyword';
      else if (code[TOKEN_RE.lastIndex] === '(') cls = 'tok-func';
      else if (lang === 'css' && code[TOKEN_RE.lastIndex] === ':') cls = 'tok-attr';
      out += cls ? wrap(cls, tok) : esc(tok);
      last = TOKEN_RE.lastIndex;
    }
    out += esc(code.slice(last));
    return out + '\n';
  }
  // ---------- Analysis engine ----------
  function analyzeCurrentFile() {
    const file = getActiveFile();
    if (!file) return { problems: [], fixes: [] };
    const code = file.content;
    const lang = file.language;
    const problems = [];
    const fixes = [];
    let idCounter = 0;
    const add = (p) => {
      p.id = 'p' + (++idCounter);
      problems.push(p);
      if (p.fix) {
        fixes.push({
          id: p.id,
          title: p.fixTitle || p.message,
          description: p.fixDescription || 'Aplicar corrección automática.',
          line: p.line || 1,
          severity: p.severity,
          apply: p.fix,
        });
      }
    };

    const lines = code.split('\n');

    // Common checks
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      if (/[ \t]+$/.test(line) && line.trim().length > 0) {
        add({
          severity: 'info',
          message: 'Espacios en blanco al final de la línea.',
          line: lineNum,
          source: 'estilo',
          fixTitle: 'Eliminar espacios al final',
          fixDescription: `Línea ${lineNum}: limpia espacios sobrantes.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/[ \t]+$/, ''))
        });
      }
      if (/\b(TODO|FIXME)\b/.test(line)) {
        add({
          severity: 'info',
          message: `Encontrado ${line.match(/\b(TODO|FIXME)\b/)[0]}: pendiente por resolver.`,
          line: lineNum,
          source: 'nota'
        });
      }
    });

    // Bracket balance (generic)
    const stack = [];
    const pairs = { '(': ')', '[': ']', '{': '}' };
    const closers = { ')': '(', ']': '[', '}': '{' };
    let inStr = null, inComment = false, inLineComment = false;
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      const next = code[i+1];
      const prev = code[i-1];
      if (inLineComment) { if (ch === '\n') inLineComment = false; continue; }
      if (inComment) { if (ch === '*' && next === '/') { inComment = false; i++; } continue; }
      if (inStr) {
        if (ch === '\\') { i++; continue; }
        if (ch === inStr) inStr = null;
        continue;
      }
      if (lang !== 'python' && ch === '/' && next === '/') { inLineComment = true; i++; continue; }
      if (lang !== 'python' && ch === '/' && next === '*') { inComment = true; i++; continue; }
      if (lang === 'python' && ch === '#') { inLineComment = true; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if (pairs[ch]) stack.push({ ch, line: lineFromIndex(code, i) });
      if (closers[ch]) {
        const top = stack[stack.length - 1];
        if (!top || top.ch !== closers[ch]) {
          add({ severity: 'error', message: `Cierre inesperado "${ch}". Revisa los paréntesis/llaves.`, line: lineFromIndex(code, i), source: 'sintaxis' });
        } else {
          stack.pop();
        }
      }
    }
    if (stack.length > 0) {
      const last = stack[stack.length - 1];
      add({ severity: 'error', message: `Falta cerrar "${pairs[last.ch]}" (abierto en la línea ${last.line}).`, line: last.line, source: 'sintaxis' });
    }

    if (lang === 'javascript' || lang === 'typescript') {
      analyzeJSLike(code, lines, add, lang);
    } else if (lang === 'python') {
      analyzePython(code, lines, add);
    } else if (lang === 'html') {
      analyzeHTML(code, lines, add);
    } else if (lang === 'css') {
      analyzeCSS(code, lines, add);
    } else if (lang === 'json') {
      analyzeJSON(code, lines, add);
    }

    // Limit noise
    return { problems: problems.slice(0, 60), fixes: fixes.slice(0, 40) };
  }

  function analyzeJSLike(code, lines, add, lang) {
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (!trimmed) return;

      // console.log
      if (/\bconsole\.log\s*\(/.test(line)) {
        add({
          severity: 'info',
          message: 'Uso de console.log detectado (útil para depurar, pero conviene quitarlo al final).',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Quitar console.log',
          fixDescription: `Línea ${lineNum}: elimina esta salida de depuración.`,
          fix: (text) => {
            const ls = text.split('\n');
            ls.splice(lineNum - 1, 1);
            return ls.join('\n');
          }
        });
      }

      // debugger
      if (/^\s*debugger;?\s*$/.test(line)) {
        add({
          severity: 'warning',
          message: 'Sentencia debugger detectada.',
          line: lineNum,
          source: 'depuración',
          fixTitle: 'Quitar debugger',
          fixDescription: `Línea ${lineNum}: elimina la sentencia debugger.`,
          fix: (text) => {
            const ls = text.split('\n');
            ls.splice(lineNum - 1, 1);
            return ls.join('\n');
          }
        });
      }

      // == / !=
      const eqMatch = line.match(/([^=!<>])={2}([^=])/) || line.match(/^={2}([^=])/) || line.match(/([^=!<>])={2}$/);
      if (eqMatch && !/https?:\/\//.test(line)) {
        add({
          severity: 'warning',
          message: 'Comparación con "==" puede causar errores de tipo. Usa "===".',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Cambiar == por ===',
          fixDescription: `Línea ${lineNum}: usa comparación estricta.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/([^=!<>])==([^=])/g, '$1===$2').replace(/^==([^=])/, '===$1'))
        });
      }
      const neqMatch = line.match(/!={1}([^=])/);
      if (neqMatch) {
        add({
          severity: 'warning',
          message: 'Comparación con "!=" puede causar errores de tipo. Usa "!==".',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Cambiar != por !==',
          fixDescription: `Línea ${lineNum}: usa comparación estricta.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/!=([^=])/g, '!==$1'))
        });
      }

      // var
      if (/\bvar\s+/.test(line)) {
        add({
          severity: 'warning',
          message: 'Uso de "var". Es mejor usar "let" o "const".',
          line: lineNum,
          source: 'modernización',
          fixTitle: 'Reemplazar var por let',
          fixDescription: `Línea ${lineNum}: moderniza la declaración.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/\bvar\b/, 'let'))
        });
      }

      // alert
      if (/\balert\s*\(/.test(line)) {
        add({
          severity: 'info',
          message: 'Uso de alert() detectado. Considera una UI menos intrusiva.',
          line: lineNum,
          source: 'ux'
        });
      }

      // empty catch
      if (/catch\s*\(\s*\w*\s*\)\s*\{\s*\}/.test(line)) {
        add({
          severity: 'warning',
          message: 'Bloque catch vacío: los errores se silencian.',
          line: lineNum,
          source: 'calidad'
        });
      }
    });

    // Missing semicolons heuristic (simple)
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (!trimmed) return;
      if (/^(\/\/|\/\*|\*|\*\/|import|export|if|for|while|switch|function|class|try|catch|finally|else|\{|\}|return\s*$)/.test(trimmed)) return;
      if (/[;{},:]$/.test(trimmed)) return;
      if (trimmed.endsWith(')') && !/^(const|let|var|return|throw|await|console|[A-Za-z_$][\w$.\[\]]*\s*=)/.test(trimmed)) return;
      // flag likely statement lines
      if (/^(const|let|var|return|throw|break|continue|await|delete|console\.)/.test(trimmed) || /^[A-Za-z_$][\w$]*\s*(=|\+=|-=|\*=|\/=|\+\+|--)\s*/.test(trimmed) || /^\w[\w$.\]]*\([^;]*\)$/.test(trimmed)) {
        if (!trimmed.endsWith(';')) {
          // avoid false positives on multiline expressions
          const next = (lines[idx+1] || '').trim();
          if (next.startsWith('.') || next.startsWith('?') || next.startsWith(':') || next.startsWith('&&') || next.startsWith('||')) return;
          add({
            severity: 'info',
            message: 'Posible punto y coma faltante al final de la instrucción.',
            line: lineNum,
            source: 'estilo',
            fixTitle: 'Agregar punto y coma',
            fixDescription: `Línea ${lineNum}: añade ";" al final.`,
            fix: (text) => {
              const l = getLine(text, lineNum);
              if (l.trimEnd().endsWith(';')) return text;
              return replaceLine(text, lineNum, l.replace(/\s*$/, ';'));
            }
          });
        }
      }
    });

    // Try to detect syntax errors with Function for JS (best-effort)
    if (lang === 'javascript') {
      try {
        // eslint-disable-next-line no-new-func
        new Function(code);
      } catch (e) {
        const msg = String(e && e.message ? e.message : e);
        add({ severity: 'error', message: `Posible error de sintaxis: ${msg}`, line: guessErrorLineFromMessage(msg, lines.length), source: 'sintaxis' });
      }
    }
  }

  function guessErrorLineFromMessage(msg, max) {
    const m = msg.match(/line\s+(\d+)/i) || msg.match(/<anonymous>:(\d+)/);
    if (m) return Math.min(max, Math.max(1, parseInt(m[1], 10)));
    return 1;
  }

  function analyzePython(code, lines, add) {
    const usesTabs = lines.some(l => l.startsWith('\t'));
    const usesSpaces = lines.some(l => l.startsWith('  '));
    if (usesTabs && usesSpaces) {
      add({ severity: 'warning', message: 'Mezcla de tabulaciones y espacios en la indentación. Usa solo espacios (recomendado).', line: 1, source: 'estilo' });
    }
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (!trimmed) return;
      if (/\bprint\s+[^(]/.test(trimmed) && !trimmed.startsWith('#')) {
        add({
          severity: 'error',
          message: 'En Python 3, print debe usarse como función: print(...).',
          line: lineNum,
          source: 'sintaxis',
          fixTitle: 'Convertir print a función',
          fixDescription: `Línea ${lineNum}: cambia a print(...).`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/\bprint\s+(.+)$/, 'print($1)'))
        });
      }
      if (/^\s*except\s*:\s*$/.test(line)) {
        add({
          severity: 'warning',
          message: 'Uso de "except:" sin tipo de excepción. Es mejor capturar excepciones específicas.',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Usar Exception',
          fixDescription: `Línea ${lineNum}: captura Exception explícitamente.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/except\s*:/, 'except Exception:'))
        });
      }
      if (/==\s*None\b/.test(line) || /\bNone\s*==/.test(line)) {
        add({
          severity: 'warning',
          message: 'Comparación con None debe usar "is None".',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Usar "is None"',
          fixDescription: `Línea ${lineNum}: usa la comparación idiomática.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/==\s*None\b/g, 'is None').replace(/\bNone\s*==/g, 'None is'))
        });
      }
      if (/!=\s*None\b/.test(line)) {
        add({
          severity: 'warning',
          message: 'Comparación con None debe usar "is not None".',
          line: lineNum,
          source: 'calidad',
          fixTitle: 'Usar "is not None"',
          fixDescription: `Línea ${lineNum}: usa la comparación idiomática.`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/!=\s*None\b/g, 'is not None'))
        });
      }
      if (/\bif\s+.*[^=<>!]=[^=].*:/.test(line) && !/==|!=|<=|>=/.test(line)) {
        // weak heuristic, skip
      }
    });
  }
  function analyzeHTML(code, lines, add) {
    if (!/<!doctype\s+html>/i.test(code)) {
      add({
        severity: 'warning',
        message: 'Falta la declaración <!DOCTYPE html> al inicio.',
        line: 1,
        source: 'html',
        fixTitle: 'Agregar DOCTYPE',
        fixDescription: 'Inserta <!DOCTYPE html> en la primera línea.',
        fix: (text) => /<!doctype\s+html>/i.test(text) ? text : '<!DOCTYPE html>\n' + text
      });
    }
    if (/<html[^>]*>/i.test(code) && !/<html[^>]*\blang=/i.test(code)) {
      const line = findLineNumber(lines, /<html[^>]*>/i);
      add({
        severity: 'info',
        message: 'La etiqueta <html> no tiene atributo lang.',
        line,
        source: 'accesibilidad',
        fixTitle: 'Agregar lang="es"',
        fixDescription: `Línea ${line}: mejora accesibilidad e idioma del documento.`,
        fix: (text) => text.replace(/<html(?![^>]*\blang=)([^>]*)>/i, '<html lang="es"$1>')
      });
    }
    if (!/<meta[^>]+charset=/i.test(code)) {
      add({
        severity: 'warning',
        message: 'Falta <meta charset="UTF-8">.',
        line: findLineNumber(lines, /<head>/i) || 1,
        source: 'html',
        fixTitle: 'Agregar meta charset',
        fixDescription: 'Inserta meta charset dentro de <head>.',
        fix: (text) => {
          if (/<meta[^>]+charset=/i.test(text)) return text;
          if (/<head[^>]*>/i.test(text)) return text.replace(/<head([^>]*)>/i, '<head$1>\n  <meta charset="UTF-8">');
          return text;
        }
      });
    }
    if (!/<meta[^>]+name=(?:"viewport"|'viewport')/i.test(code)) {
      add({
        severity: 'info',
        message: 'Falta meta viewport para dispositivos móviles.',
        line: findLineNumber(lines, /<head>/i) || 1,
        source: 'responsive',
        fixTitle: 'Agregar meta viewport',
        fixDescription: 'Inserta la etiqueta viewport recomendada.',
        fix: (text) => {
          if (/<meta[^>]+name=(?:"viewport"|'viewport')/i.test(text)) return text;
          if (/<head[^>]*>/i.test(text)) return text.replace(/<head([^>]*)>/i, '<head$1>\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">');
          return text;
        }
      });
    }

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const imgMatch = line.match(/<img\b(?![^>]*\balt=)[^>]*>/i);
      if (imgMatch) {
        add({
          severity: 'warning',
          message: 'Imagen sin atributo alt. Añade una descripción para accesibilidad.',
          line: lineNum,
          source: 'accesibilidad',
          fixTitle: 'Agregar alt a la imagen',
          fixDescription: `Línea ${lineNum}: añade alt="".`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/<img\b(?![^>]*\balt=)([^>]*)>/i, '<img alt=""$1>'))
        });
      }
      if (/<a\b[^>]*href=(?:"#?"|'#')[^>]*>/i.test(line) || /<a\b(?![^>]*\bhref=)[^>]*>/i.test(line)) {
        add({
          severity: 'info',
          message: 'Enlace sin href válido o sin href.',
          line: lineNum,
          source: 'html'
        });
      }
    });
  }

  function analyzeCSS(code, lines, add) {
    // Simple brace balance already covered. Check common issues.
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (!trimmed) return;
      // missing semicolon inside blocks
      if (/^[a-z-]+\s*:[^;{}]+$/i.test(trimmed) && !trimmed.startsWith('@') && !trimmed.startsWith('/*')) {
        // make sure it's a property line
        add({
          severity: 'warning',
          message: 'Posible punto y coma faltante en la propiedad CSS.',
          line: lineNum,
          source: 'sintaxis',
          fixTitle: 'Agregar punto y coma',
          fixDescription: `Línea ${lineNum}: añade ";" al final.`,
          fix: (text) => {
            const l = getLine(text, lineNum);
            if (l.trimEnd().endsWith(';') || l.trimEnd().endsWith('{') || l.trimEnd().endsWith('}')) return text;
            return replaceLine(text, lineNum, l.replace(/\s*$/, ';'));
          }
        });
      }
      // !important overuse
      if (/!important/.test(line)) {
        add({ severity: 'info', message: 'Uso de !important. Úsalo solo cuando sea necesario.', line: lineNum, source: 'calidad' });
      }
      // duplicate semicolons
      if (/;;+/.test(line)) {
        add({
          severity: 'info',
          message: 'Punto y coma duplicado.',
          line: lineNum,
          source: 'estilo',
          fixTitle: 'Limpiar punto y coma extra',
          fixDescription: `Línea ${lineNum}: elimina ";;".`,
          fix: (text) => replaceLine(text, lineNum, getLine(text, lineNum).replace(/;{2,}/g, ';'))
        });
      }
    });
  }

  function analyzeJSON(code, lines, add) {
    try {
      JSON.parse(code);
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      let line = 1;
      // Try to get position
      const posMatch = msg.match(/position\s+(\d+)/i);
      if (posMatch) line = lineFromIndex(code, parseInt(posMatch[1], 10));
      add({ severity: 'error', message: `JSON inválido: ${msg}`, line, source: 'sintaxis' });

      // Trailing comma common fix
      if (/,\s*[}\]]/.test(code)) {
        add({
          severity: 'warning',
          message: 'Posible coma final sobrante antes de } o ].',
          line: findLineNumber(lines, /,\s*[}\]]/) || line,
          source: 'sintaxis',
          fixTitle: 'Quitar comas finales',
          fixDescription: 'Elimina comas antes de ] o }.',
          fix: (text) => text.replace(/,(\s*[}\]])/g, '$1')
        });
      }
    }
  }

  function findLineNumber(lines, regex) {
    for (let i = 0; i < lines.length; i++) if (regex.test(lines[i])) return i + 1;
    return 1;
  }
  // ---------- Analysis UI ----------
  function runAnalysis(notify = true) {
    const result = analyzeCurrentFile();
    state.problems = result.problems;
    state.fixes = result.fixes;

    renderProblems();
    renderQuickFixes();
    updateHealthStatus();
    syncEditorUI();

    const errors = state.problems.filter(p => p.severity === 'error').length;
    const warnings = state.problems.filter(p => p.severity === 'warning').length;
    const infos = state.problems.filter(p => p.severity === 'info').length;

    $('statusBarProblems').textContent = `${errors + warnings + infos} problema${errors + warnings + infos === 1 ? '' : 's'}`;
    $('statusBarMessage').textContent = errors ? `${errors} error${errors === 1 ? '' : 'es'} detectado${errors === 1 ? '' : 's'}` : 'Análisis completado';
    const dot = $('statusBarMessage').previousElementSibling;
    if (dot) dot.className = 'status-dot ' + (errors ? 'error' : 'ok');

    const badge = $('activityProblemBadge');
    badge.textContent = String(errors + warnings);
    badge.classList.toggle('show', errors + warnings > 0);

    if (notify) {
      log(`Análisis completado: ${errors} errores, ${warnings} avisos, ${infos} sugerencias.`,
        errors ? 'error' : 'ok');
      toast(errors ? `Se detectaron ${errors} error(es) y ${warnings} aviso(s).` : 'Análisis completado sin errores.');
    }
  }

  function severityIcon(severity) {
    if (severity === 'error') return '<svg class="problem-icon error" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 7.5l5 5M12.5 7.5l-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    if (severity === 'warning') return '<svg class="problem-icon warn" viewBox="0 0 20 20" fill="none"><path d="M10 2.8L18 16.8H2L10 2.8z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 7.8v3.6M10 14h.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    return '<svg class="problem-icon info" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M10 9v4M10 6.5h.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }

  function severitySmallIcon(severity) {
    if (severity === 'error') return '<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M7.5 7.5l5 5M12.5 7.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    if (severity === 'warning') return '<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M10 2.8L18 16.8H2L10 2.8z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 8v3.5M10 14h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    return '<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.6"/><path d="M10 9v4M10 6.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }

  function renderProblems() {
    const errors = state.problems.filter(p => p.severity === 'error').length;
    const warnings = state.problems.filter(p => p.severity === 'warning').length;
    const infos = state.problems.filter(p => p.severity === 'info').length;

    $('summaryErrors').textContent = String(errors);
    $('summaryWarnings').textContent = String(warnings);
    $('summaryInfos').textContent = String(infos);
    $('bottomProblemCount').textContent = String(state.problems.length);

    // sidebar list
    const list = $('problemsList');
    if (!state.problems.length) {
      list.innerHTML = '<p class="muted">No se encontraron problemas. Tu código se ve bien.</p>';
    } else {
      list.innerHTML = '';
      state.problems.forEach(p => {
        const div = document.createElement('div');
        div.className = 'problem-item';
        div.innerHTML = `
          <div class="problem-item-head">
            ${severityIcon(p.severity)}
            <div class="problem-msg">${esc(p.message)}</div>
          </div>
          <div class="problem-meta">Línea ${p.line} · ${esc(p.source || 'análisis')}</div>
        `;
        div.addEventListener('click', () => jumpToLine(p.line));
        list.appendChild(div);
      });
    }

    // bottom list
    const bottom = $('bottomProblemsList');
    if (!state.problems.length) {
      bottom.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">✓</span>
          <div>
            <p class="empty-title">Sin problemas detectados</p>
            <p class="empty-text">Ejecuta un análisis para ver errores, avisos y opciones de corrección.</p>
          </div>
        </div>`;
    } else {
      const file = getActiveFile();
      bottom.innerHTML = '';
      state.problems.forEach(p => {
        const row = document.createElement('div');
        row.className = 'bottom-problem-row';
        row.innerHTML = `
          <span class="bp-icon ${p.severity === 'error' ? 'error' : p.severity === 'warning' ? 'warn' : 'info'}">${severitySmallIcon(p.severity)}</span>
          <span class="bp-msg" title="${esc(p.message)}">${esc(p.message)}</span>
          <span class="bp-file">${esc(file ? file.name : '')}</span>
          <span class="bp-line">Ln ${p.line}</span>
        `;
        row.addEventListener('click', () => jumpToLine(p.line));
        bottom.appendChild(row);
      });
    }
  }

  function renderQuickFixes() {
    const list = $('quickFixList');
    $('fixCountPill').textContent = String(state.fixes.length);
    list.innerHTML = '';
    if (!state.fixes.length) {
      list.innerHTML = `
        <div class="suggestion-empty">
          <p class="suggestion-empty-title">Todo se ve bien</p>
          <p class="suggestion-empty-text">Cuando detectemos fallos, aquí aparecerán botones para arreglarlos.</p>
        </div>`;
      return;
    }
    state.fixes.forEach(fix => {
      const card = document.createElement('div');
      card.className = 'fix-card';
      const sevLabel = fix.severity === 'error' ? 'Error' : fix.severity === 'warning' ? 'Aviso' : 'Sugerencia';
      card.innerHTML = `
        <div class="fix-card-head">
          ${severityIcon(fix.severity)}
          <div>
            <div class="fix-card-title">${esc(fix.title)}</div>
            <div class="fix-card-meta">${sevLabel} · Línea ${fix.line}</div>
          </div>
        </div>
        <div class="fix-actions">
          <button class="fix-apply-btn">Arreglar</button>
          <button class="fix-locate-btn">Ir a la línea</button>
        </div>
      `;
      card.querySelector('.fix-apply-btn').addEventListener('click', () => applyFix(fix));
      card.querySelector('.fix-locate-btn').addEventListener('click', () => jumpToLine(fix.line));
      list.appendChild(card);
    });
  }

  function applyFix(fix) {
    const editor = $('codeEditor');
    const before = editor.value;
    const after = fix.apply(before);
    if (after !== before) {
      editor.value = after;
      const file = getActiveFile();
      if (file) file.content = after;
      persist();
      renderFileList();
      renderTabs();
      syncEditorUI();
      runAnalysis(false);
      log(`Corrección aplicada: ${fix.title}`, 'ok');
      toast('Corrección aplicada correctamente.');
    } else {
      toast('No se pudo aplicar automáticamente; revisa esa línea manualmente.');
    }
  }

  function jumpToLine(lineNumber) {
    const editor = $('codeEditor');
    const lines = editor.value.split('\n');
    const clamped = Math.max(1, Math.min(lineNumber, lines.length));
    let pos = 0;
    for (let i = 0; i < clamped - 1; i++) pos += lines[i].length + 1;
    editor.focus();
    editor.setSelectionRange(pos, pos + (lines[clamped - 1] || '').length);
    const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 23;
    const targetScroll = Math.max(0, (clamped - 3) * lineHeight);
    editor.scrollTop = targetScroll;
    syncEditorUI();
    updateCursorStatus();
    // flash the line
    const gutterLine = $('editorGutter').children[clamped - 1];
    if (gutterLine) {
      gutterLine.style.background = 'rgba(79,139,255,0.35)';
      setTimeout(() => { gutterLine.style.background = ''; }, 700);
    }
  }

  function updateHealthStatus() {
    const errors = state.problems.filter(p => p.severity === 'error').length;
    const warnings = state.problems.filter(p => p.severity === 'warning').length;
    const el = $('statusHealth');
    if (errors > 0) {
      el.textContent = `${errors} error(es)`;
      el.className = 'status-value status-error';
    } else if (warnings > 0) {
      el.textContent = `${warnings} aviso(s)`;
      el.className = 'status-value status-warn';
    } else {
      el.textContent = 'Sin errores';
      el.className = 'status-value status-ok';
    }
  }

  // ---------- Writing suggestions ----------
  function getWritingSuggestions() {
    const file = getActiveFile();
    const lang = file ? file.language : 'javascript';
    const code = $('codeEditor').value;
    const editor = $('codeEditor');
    const cursor = editor.selectionStart || 0;
    const before = code.slice(0, cursor);
    const currentLine = before.split('\n').pop() || '';
    const suggestions = [];

    const push = (insert, label, desc) => suggestions.push({ insert, label, desc });

    // Contextual snippets
    if (lang === 'javascript' || lang === 'typescript') {
      if (/\bfor\s*\(/.test(currentLine)) push('let i = 0; i < arr.length; i++) {\n  \n}', 'Bucle for completo', 'Inserta la condición y el cuerpo del bucle.');
      if (/\bif\s*\(/.test(currentLine)) push('condicion) {\n  \n} else {\n  \n}', 'Bloque if / else', 'Completa la condición y añade rama else.');
      if (/\bfunction\b/.test(currentLine)) push('nombre(parametros) {\n  \n}', 'Función', 'Define una función con cuerpo.');
      if (/\bconsole\./.test(code)) push('console.table(datos);', 'console.table', 'Muestra datos en formato tabla para depurar.');
      push('try {\n  \n} catch (error) {\n  console.error(error);\n}', 'Bloque try/catch', 'Manejo seguro de errores.');
      push('const resultado = await fetch(url).then(r => r.json());', 'fetch async', 'Petición HTTP con async/await.');
      push('// TODO: revisar esta función\n', 'Comentario TODO', 'Marca una tarea pendiente.');
    } else if (lang === 'python') {
      if (/\bfor\s+/.test(currentLine)) push('elemento in lista:\n    print(elemento)', 'Bucle for', 'Itera sobre una colección.');
      if (/\bdef\s+/.test(currentLine)) push('mi_funcion(parametro):\n    return parametro', 'Definir función', 'Crea una función con retorno.');
      push('try:\n    pass\nexcept Exception as error:\n    print(error)', 'try/except', 'Captura excepciones de forma segura.');
      push('if __name__ == "__main__":\n    main()', 'Punto de entrada', 'Ejecuta main solo al correr el script.');
      push('# TODO: completar lógica\n', 'Comentario TODO', 'Marca una tarea pendiente.');
    } else if (lang === 'html') {
      if (/<img\b/.test(code) && !/\balt=/.test(code)) push(' alt="descripción"', 'Atributo alt', 'Mejora la accesibilidad de la imagen.');
      push('<section class="card">\n  <h2>Título</h2>\n  <p>Contenido</p>\n</section>', 'Sección con tarjeta', 'Bloque semántico reutilizable.');
      push('<label for="campo">Nombre</label>\n<input id="campo" type="text" name="nombre">', 'Campo de formulario', 'Input accesible con label.');
    } else if (lang === 'css') {
      push('display: flex;\n  align-items: center;\n  justify-content: center;', 'Centrar con flexbox', 'Centra contenido horizontal y verticalmente.');
      push('display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 16px;', 'Grid responsive', 'Rejilla adaptable sin media queries.');
      push('@media (max-width: 768px) {\n  \n}', 'Media query móvil', 'Estilos para pantallas pequeñas.');
      push('transition: all 0.2s ease;', 'Transición suave', 'Añade animación a cambios de estado.');
    } else if (lang === 'json') {
      push('"nuevaClave": "valor"', 'Nueva propiedad', 'Añade una clave al objeto.');
      push('"theme": "dark"', 'Tema oscuro', 'Configuración de tema.');
    }
    return suggestions.slice(0, 6);
  }

  function renderWritingSuggestions() {
    const container = $('writingSuggestions');
    if (!state.showSuggestions) {
      container.innerHTML = '<p class="muted">Sugerencias desactivadas en Configuración.</p>';
      return;
    }
    const suggestions = getWritingSuggestions();
    container.innerHTML = '';
    if (!suggestions.length) {
      container.innerHTML = '<p class="muted">No hay sugerencias para este contexto.</p>';
      return;
    }
    suggestions.forEach(s => {
      const item = document.createElement('div');
      item.className = 'suggestion-item';
      item.innerHTML = `
        <span class="suggestion-insert">+</span>
        <span class="suggestion-text">
          <span class="suggestion-label">${esc(s.label)}</span>
          <span class="suggestion-desc">${esc(s.desc)}</span>
        </span>
      `;
      item.title = 'Clic para insertar en el cursor';
      item.addEventListener('click', () => insertSuggestion(s.insert));
      container.appendChild(item);
    });
  }

  function insertSuggestion(textToInsert) {
    const editor = $('codeEditor');
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const before = editor.value.slice(0, start);
    const after = editor.value.slice(end);
    editor.value = before + textToInsert + after;
    const file = getActiveFile();
    if (file) file.content = editor.value;
    const newPos = start + textToInsert.length;
    editor.focus();
    editor.setSelectionRange(newPos, newPos);
    persist();
    renderFileList();
    renderTabs();
    syncEditorUI();
    renderWritingSuggestions();
    log(`Sugerencia insertada: ${textToInsert.split('\n')[0].slice(0, 48)}`, 'ok');
    toast('Sugerencia insertada en el editor.');
  }
  // ---------- Search ----------
  function searchInCode(query, openSidebar = true) {
    const q = String(query || '').trim();
    const results = $('searchResults');
    const editor = $('codeEditor');
    const text = editor.value;
    state.searchMatches = [];
    if (!q) {
      results.innerHTML = '<p class="muted">Escribe algo para buscar coincidencias en el archivo actual.</p>';
      return;
    }
    const lines = text.split('\n');
    const lowerQ = q.toLowerCase();
    lines.forEach((line, idx) => {
      if (line.toLowerCase().includes(lowerQ)) {
        state.searchMatches.push(idx + 1);
      }
    });

    if (openSidebar) switchSidebar('search');
    results.innerHTML = '';
    if (!state.searchMatches.length) {
      results.innerHTML = `<p class="muted">Sin coincidencias para "${esc(q)}".</p>`;
      toast(`Sin coincidencias para "${q}" en este archivo.`);
      return;
    }
    state.searchMatches.forEach(lineNum => {
      const item = document.createElement('div');
      item.className = 'search-result-item';
      const preview = getLine(text, lineNum).trim().slice(0, 70);
      item.innerHTML = `<span class="search-result-line">Línea ${lineNum}:</span>${esc(preview)}`;
      item.addEventListener('click', () => jumpToLine(lineNum));
      results.appendChild(item);
    });
    log(`${state.searchMatches.length} coincidencia(s) para "${q}".`);
    jumpToLine(state.searchMatches[0]);
  }

  function searchInBrowser(query) {
    const q = String(query || '').trim();
    if (!q) {
      toast('Escribe algo para buscar en el navegador.');
      $('globalSearchInput').focus();
      return;
    }
    const url = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    log(`Búsqueda web abierta: ${q}`);
  }

  // ---------- AI export ----------
  const AI_URLS = {
    chatgpt: 'https://chatgpt.com/',
    claude: 'https://claude.ai/new',
    gemini: 'https://gemini.google.com/app',
    copilot: 'https://github.com/copilot'
  };

  function buildExportPackage() {
    const file = getActiveFile();
    const prompt = $('modalPromptInput').value.trim() || 'Revisa este código, identifica los fallos y dame una versión corregida con explicaciones.';
    const includeProblems = $('includeProblemsCheck').checked;
    const includeFile = $('includeFileNameCheck').checked;
    const lang = file ? labelForLang(file.language) : 'Desconocido';
    const code = $('codeEditor').value;

    let out = prompt + '\n\n';
    if (includeFile) out += `Archivo: ${file ? file.name : 'sin-nombre'}\nLenguaje: ${lang}\n\n`;
    if (includeProblems) {
      if (state.problems.length) {
        out += 'Fallos detectados por CodeFix Studio:\n';
        state.problems.forEach(p => {
          out += `- [${p.severity.toUpperCase()}] Línea ${p.line} (${p.source || 'análisis'}): ${p.message}\n`;
        });
        out += '\n';
      } else {
        out += 'Fallos detectados: ninguno en el análisis automático.\n\n';
      }
    }
    out += '```' + (file ? file.language : '') + '\n' + code + '\n```\n';
    return out;
  }

  function refreshExportPreview() {
    $('exportPreview').textContent = buildExportPackage();
  }

  function openExportModal(customPrompt) {
    const file = getActiveFile();
    $('favoriteAiSelect').value = state.favoriteAi;
    $('modalAiSelect').value = state.favoriteAi;
    const prompt = customPrompt || 'Revisa este código, explica los fallos y dame la versión corregida.';
    $('exportPromptInput').value = prompt;
    $('modalPromptInput').value = prompt;
    refreshExportPreview();
    $('exportModal').classList.remove('hidden');
  }

  function openAiTarget() {
    const ai = $('modalAiSelect').value;
    state.favoriteAi = ai;
    $('favoriteAiSelect').value = ai;
    persist();
    const pkg = buildExportPackage();
    copyText(pkg).then(ok => {
      log(ok ? `Paquete copiado y abriendo ${ai}.` : `No se pudo copiar automáticamente; abriendo ${ai}.`, ok ? 'ok' : 'warn');
      toast(ok ? `Copiado al portapapeles. Abriendo ${ai}...` : `Abriendo ${ai} (pega manualmente).`);
      window.open(AI_URLS[ai] || AI_URLS.chatgpt, '_blank', 'noopener,noreferrer');
      $('exportModal').classList.add('hidden');
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  // ---------- Theme & settings ----------
  function applyTheme() {
    document.body.classList.toggle('theme-dark', state.theme === 'dark');
    document.body.classList.toggle('theme-light', state.theme === 'light');
    $('themeIconMoon').style.display = state.theme === 'dark' ? 'block' : 'none';
    $('themeIconSun').style.display = state.theme === 'light' ? 'block' : 'none';
  }

  function applyEditorSettings() {
    const editor = $('codeEditor');
    const overlay = $('highlightOverlay');
    const size = state.fontSize + 'px';
    [editor, overlay, $('editorGutter')].forEach(el => { el.style.fontSize = size; });
    const wrap = state.wordWrap === 'on';
    editor.style.whiteSpace = wrap ? 'pre-wrap' : 'pre';
    overlay.style.whiteSpace = wrap ? 'pre-wrap' : 'pre';
    editor.style.wordBreak = wrap ? 'break-word' : 'normal';
    overlay.style.wordBreak = wrap ? 'break-word' : 'normal';
  }

  function switchSidebar(panel) {
    $$('.sidebar-panel').forEach(p => p.classList.add('hidden'));
    const target = $('panel-' + panel);
    if (target) target.classList.remove('hidden');
    $$('.activity-btn[data-panel]').forEach(b => b.classList.toggle('active', b.dataset.panel === panel));
    const titles = { explorer: 'EXPLORADOR', search: 'BUSCAR', problems: 'PROBLEMAS', ai: 'EXPORTAR IA' };
    $('sidebarTitle').textContent = titles[panel] || 'PANEL';
    $('newFileBtn').style.display = panel === 'explorer' ? 'flex' : 'none';
  }

  function switchBottom(tab) {
    $$('.panel-tab').forEach(t => t.classList.toggle('active', t.dataset.bottom === tab));
    ['problems', 'output', 'generate', 'tips'].forEach(k => {
      $('bottom-' + k).classList.toggle('hidden', k !== tab);
    });
    if (tab === 'generate') {
      const file = getActiveFile();
      $('promptLangBadge').textContent = file ? labelForLang(file.language) : 'JavaScript';
    }
  }
  // ---------- Run code ----------
  let running = false;

  function appendOutput(text, cls = '') {
    const out = $('outputLog');
    const line = document.createElement('div');
    line.className = 'log-line' + (cls ? ' log-' + cls : '');
    const time = new Date().toLocaleTimeString('es-ES', { hour12: false });
    line.innerHTML = `<span class="log-time">[${time}]</span>${esc(text)}`;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }

  function showHtmlPreview(html) {
    $('outputPreview').srcdoc = html;
    $('outputPreviewWrap').classList.remove('hidden');
  }

  function runInIframe(code) {
    return new Promise((resolve, reject) => {
      const token = 'cf_run_' + Math.random().toString(36).slice(2);
      const iframe = document.createElement('iframe');
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.style.display = 'none';
      let done = false;

      const onMessage = (e) => {
        const d = e.data;
        if (!d || d.__cf !== token) return;
        if (d.type === 'line') {
          appendOutput(d.level === 'error' || d.level === 'warn' ? '✖ ' + d.text : d.text,
            d.level === 'error' ? 'error' : d.level === 'warn' ? 'warn' : '');
        } else if (d.type === 'error') {
          appendOutput('✖ ' + d.text, 'error');
        } else if (d.type === 'done') {
          finish(null);
        }
      };

      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        iframe.remove();
        err ? reject(err) : resolve();
      };

      const timer = setTimeout(() => finish(new Error('Tiempo de ejecución agotado (4 s). Revisa posibles bucles infinitos.')), 4000);
      window.addEventListener('message', onMessage);

      const safeCode = code.replace(/<\/script/gi, '<\\/script');
      const shim = [
        '(function(){',
        `var TOKEN=${JSON.stringify(token)};`,
        'function send(type,p){parent.postMessage(Object.assign({__cf:TOKEN,type:type},p),"*");}',
        'function fmt(v){if(typeof v==="string")return v;if(v instanceof Error)return v.name+": "+v.message;try{return JSON.stringify(v,null,2);}catch(e){return String(v);}}',
        '["log","info","warn","error","table"].forEach(function(k){console[k]=function(){send("line",{level:k,text:Array.prototype.map.call(arguments,fmt).join(" ")});};});',
        'window.onerror=function(m,s,l){send("error",{text:String(m)+(l?" (línea "+l+")":"")});return true;};',
        'window.onunhandledrejection=function(e){send("error",{text:"Promesa rechazada: "+fmt(e.reason)});};',
        'try{',
        safeCode,
        '}catch(err){send("error",{text:(err&&err.name?err.name+": ":"")+(err&&err.message?err.message:String(err))});}',
        'send("done",{});',
        '})();'
      ].join('\n');

      iframe.srcdoc = '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><script>' + shim + '<' + '/script></body></html>';
      document.body.appendChild(iframe);
    });
  }

  function stripSimpleTypes(code) {
    return code
      .replace(/^\s*(?:export\s+)?interface\s+\w+\s*\{[\s\S]*?\}\s*$/gm, '')
      .replace(/^\s*(?:export\s+)?type\s+\w+\s*=[^;]+;\s*$/gm, '')
      .replace(/(\w+)\s*:\s*(string|number|boolean|any|void|unknown|never|object|null|undefined|string\[\]|number\[\])(?=\s*[,)=;{])/g, '$1')
      .replace(/\)\s*:\s*(string|number|boolean|any|void|unknown|never|object|Promise<[^>]+>)\s*(?=\{)/g, ') ')
      .replace(/\s+as\s+(string|number|boolean|any|unknown|never)\b/g, '');
  }

  async function runPythonOnServer(code) {
    let res;
    try {
      const response = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'python', code })
      });
      if (!response.ok) throw new Error('El servidor local respondió ' + response.status);
      res = await response.json();
    } catch (e) {
      appendOutput('No se pudo ejecutar Python: abre la aplicación desde el acceso directo «CodeFix Studio» del Escritorio.', 'warn');
      throw new Error('Ejecución de Python disponible en la app de escritorio.');
    }
    if (res.stdout) res.stdout.replace(/\s+$/, '').split('\n').forEach(l => appendOutput(l));
    if (res.stderr) res.stderr.replace(/\s+$/, '').split('\n').forEach(l => appendOutput(l, 'error'));
    if (res.timedOut) throw new Error('Tiempo de ejecución agotado (8 s).');
    if (res.returncode !== 0) throw new Error('El programa terminó con código ' + res.returncode + '.');
    appendOutput('✓ Ejecución finalizada.', 'ok');
    return res;
  }

  async function runCurrentCode() {
    if (running) { toast('Ya hay una ejecución en curso.'); return; }
    const file = getActiveFile();
    if (!file) return;
    const code = $('codeEditor').value;
    if (!code.trim()) { toast('El editor está vacío.'); return; }

    running = true;
    previewPinnedMedia = false;
    switchBottom('output');
    switchRight('preview');
    $('outputPreviewWrap').classList.add('hidden');
    $('outputLog').innerHTML = '';
    appendOutput(`▶ Ejecutando ${file.name} (${labelForLang(file.language)})...`);
    $('statusBarMessage').textContent = 'Ejecutando...';
    if (file.language === 'python') {
      $('previewTitle').textContent = 'Lo que crea tu código · ' + file.name;
      $('previewFooter').innerHTML = '';
      showPreviewMessage('Ejecutando Python...');
    } else {
      renderLivePreview();
    }

    try {
      if (file.language === 'javascript' || file.language === 'typescript') {
        if (file.language === 'typescript') appendOutput('Nota: TypeScript se convierte de forma básica antes de ejecutar.', 'warn');
        await runInIframe(file.language === 'typescript' ? stripSimpleTypes(code) : code);
        appendOutput('✓ Ejecución finalizada.', 'ok');
      } else if (file.language === 'python') {
        const res = await runPythonOnServer(code);
        if (res) {
          showPythonPreview(res);
          const media = res.media || [];
          if (media.length) {
            media.forEach(m => appendOutput('Archivo creado: ' + m.file, 'ok'));
            const first = media[0];
            const url = first.url + '?t=' + Date.now();
            showPreviewMedia(first.kind, url, 'Creado por tu código Python', first.file);
            openMediaViewer({ kind: first.kind, url, file: first.file });
          }
        }
      } else if (file.language === 'html') {
        showHtmlPreview(code);
        appendOutput('✓ Vista previa HTML generada.', 'ok');
      } else if (file.language === 'css') {
        showHtmlPreview('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>' + code.replace(/<\/style/gi, '<\\/style') + '</style></head><body>' +
          '<div class="card demo"><h1>Título de ejemplo</h1><p>Texto para probar los estilos.</p><button class="button btn">Botón</button></div>' +
          '</body></html>');
        appendOutput('✓ Estilos aplicados en la vista previa.', 'ok');
      } else if (file.language === 'json') {
        const parsed = JSON.parse(code);
        const keys = Array.isArray(parsed) ? `${parsed.length} elemento(s)` : `${Object.keys(parsed).length} propiedad(es)`;
        appendOutput('✓ JSON válido: ' + keys + '.', 'ok');
        appendOutput(JSON.stringify(parsed, null, 2));
      }
      log(`Ejecución de ${file.name} completada.`, 'ok');
    } catch (err) {
      appendOutput('✖ ' + (err && err.message ? err.message : String(err)), 'error');
      log(`Error al ejecutar ${file.name}: ${err && err.message ? err.message : err}`, 'error');
      appendPreviewLine('✖ ' + (err && err.message ? err.message : String(err)), 'error');
    } finally {
      running = false;
      runAnalysis(false);
    }
  }

  // ---------- Panel derecho: vista de lo creado con el código ----------
  let previewToken = '';
  let previewMode = 'code';
  let previewDirty = false;
  let previewTimer = null;
  let lastPreviewMediaUrl = '';
  let lastMediaInfo = null;
  let previewPinnedMedia = false;

  function switchRight(tab) {
    $$('.right-tab').forEach(t => t.classList.toggle('active', t.dataset.right === tab));
    $('rightSuggestionsBody').classList.toggle('hidden', tab !== 'suggestions');
    $('rightPreviewBody').classList.toggle('hidden', tab !== 'preview');
    $('refreshSuggestionsBtn').classList.toggle('hidden', tab !== 'suggestions');
    if (tab === 'preview' && (previewDirty || (!previewMode || previewMode === 'code') && !$('livePreviewFrame').srcdoc)) renderLivePreview();
  }

  function appendPreviewLine(text, cls = '') {
    const el = $('previewFooter');
    const line = document.createElement('div');
    if (cls) line.className = 'log-' + cls;
    line.textContent = text;
    el.appendChild(line);
    while (el.childNodes.length > 40) el.removeChild(el.firstChild);
    el.scrollTop = el.scrollHeight;
  }

  function setPreviewEmpty(show) {
    $('previewEmpty').classList.toggle('hidden', !show);
    if (show) {
      $('livePreviewFrame').classList.add('hidden');
      $('previewMedia').classList.add('hidden');
    }
  }

  function buildStyledDoc(bodyHtml) {
    return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>' +
      'body{margin:0;padding:14px;background:#f7f8fa;color:#2b303a;font:13px/1.6 Segoe UI,Arial,sans-serif}' +
      'pre{margin:0;white-space:pre-wrap;word-break:break-word;font:12px/1.6 Consolas,monospace}' +
      '</style></head><body>' + bodyHtml + '</body></html>';
  }

  function showPreviewMessage(text, cls = '') {
    previewMode = 'code';
    $('previewMedia').classList.add('hidden');
    $('previewEmpty').classList.add('hidden');
    $('livePreviewFrame').classList.remove('hidden');
    $('livePreviewFrame').srcdoc = buildStyledDoc('<pre>' + esc(text) + '</pre>');
    if (cls) appendPreviewLine(text, cls);
  }

  function buildPreviewDoc(code, language, token) {
    if (language === 'html') return code;
    if (language === 'css') {
      return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>' +
        code.replace(/<\/style/gi, '<\\/style') +
        '</style></head><body>' +
        '<div class="card demo"><h1>Título de ejemplo</h1><p>Texto para probar los estilos.</p>' +
        '<button class="button btn">Botón</button><ul><li>Elemento uno</li><li>Elemento dos</li></ul></div>' +
        '</body></html>';
    }
    if (language === 'json') {
      try {
        return buildStyledDoc('<pre>' + esc(JSON.stringify(JSON.parse(code), null, 2)) + '</pre>');
      } catch (e) {
        return buildStyledDoc('<p style="color:#c0392b">JSON inválido: ' + esc(e.message) + '</p>');
      }
    }
    if (language === 'javascript' || language === 'typescript') {
      const runnable = language === 'typescript' ? stripSimpleTypes(code) : code;
      const safeCode = runnable.replace(/<\/script/gi, '<\\/script');
      const shim = [
        '(function(){',
        `var TOKEN=${JSON.stringify(token)};`,
        'function send(type,text,level){parent.postMessage({__cfPreview:TOKEN,type:type,text:text,level:level},"*");}',
        'function fmt(v){if(typeof v==="string")return v;if(v instanceof Error)return v.name+": "+v.message;try{return JSON.stringify(v,null,2);}catch(e){return String(v);}}',
        '["log","info","warn","error","table"].forEach(function(k){console[k]=function(){send("line",(k==="warn"||k==="error"?"✖ ":"")+Array.prototype.map.call(arguments,fmt).join(" "),k);};});',
        'window.onerror=function(m,s,l){send("line",String(m)+(l?" (línea "+l+")":""),"error");return true;};',
        'window.onunhandledrejection=function(e){send("line","Promesa rechazada: "+fmt(e.reason),"error");};',
        'try{',
        safeCode,
        '}catch(err){send("line",(err&&err.name?err.name+": ":"")+(err&&err.message?err.message:String(err)),"error");}',
        'send("done","");',
        '})();'
      ].join('\n');
      return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>' +
        'body{margin:0;padding:10px;background:#fff;color:#1f2430;font:13px/1.5 Segoe UI,Arial,sans-serif}' +
        'canvas,svg,img,video{max-width:100%}</style></head><body><script>' + shim + '<' + '/script></body></html>';
    }
    return buildStyledDoc('<p>Este lenguaje no tiene vista visual. Pulsa <strong>Ejecutar</strong> para ver el resultado.</p>');
  }

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.__cfPreview !== previewToken) return;
    if (e.source !== $('livePreviewFrame').contentWindow) return;
    if (d.type === 'line') appendPreviewLine(d.text, d.level === 'error' ? 'error' : d.level === 'warn' ? 'warn' : '');
    else if (d.type === 'done') appendPreviewLine('✓ Vista previa actualizada.', 'ok');
  });

  function renderLivePreview() {
    const file = getActiveFile();
    if (!file) return;
    const code = $('codeEditor').value;
    previewDirty = false;
    $('previewTitle').textContent = 'Lo que crea tu código · ' + file.name;
    $('previewFooter').innerHTML = '';
    $('previewMedia').classList.add('hidden');
    $('previewOpenFileBtn').classList.add('hidden');
    $('previewImage').classList.add('hidden');
    $('previewVideo').classList.add('hidden');
    $('previewVideo').pause();
    $('previewVideo').removeAttribute('src');
    if (!code.trim()) {
      setPreviewEmpty(true);
      return;
    }
    previewMode = 'code';
    $('previewEmpty').classList.add('hidden');
    $('livePreviewFrame').classList.remove('hidden');
    if (file.language === 'python') {
      previewToken = '';
      showPreviewMessage('Pulsa «Ejecutar» (Ctrl+Enter) para ver la salida y las imágenes que crea tu código Python.');
      return;
    }
    previewToken = 'cf_preview_' + Math.random().toString(36).slice(2);
    $('livePreviewFrame').srcdoc = buildPreviewDoc(code, file.language, previewToken);
  }

  async function refreshPythonPreview(code) {
    try {
      const response = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: 'python', code })
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      showPythonPreview(await response.json());
    } catch (e) {
      showPreviewMessage('No se pudo ejecutar Python: abre la app desde el acceso directo «CodeFix Studio» del Escritorio.', 'warn');
    }
  }

  function showPythonPreview(res) {
    if (previewMode !== 'code') return;
    const out = (res.stdout || '') + (res.stderr ? (res.stdout ? '\n' : '') + res.stderr : '');
    const ok = res.returncode === 0 && !res.timedOut;
    const status = res.timedOut ? 'Tiempo agotado (8 s)' :
      (ok ? '✓ Ejecución finalizada' : '✖ Código de salida ' + res.returncode);
    $('previewFooter').innerHTML = '';
    appendPreviewLine(status, ok ? 'ok' : 'error');
    showPreviewMessage(out.trim() ? out : '(Sin salida textual)');
  }

  function showPreviewMedia(kind, url, title, file) {
    previewMode = 'media';
    previewPinnedMedia = true;
    lastPreviewMediaUrl = url;
    lastMediaInfo = { kind, url, file: file || '', title: title || (kind === 'image' ? 'Imagen creada' : 'Video creado') };
    switchRight('preview');
    $('previewTitle').textContent = lastMediaInfo.title;
    $('previewFooter').innerHTML = '';
    $('previewEmpty').classList.add('hidden');
    $('livePreviewFrame').classList.add('hidden');
    $('previewMedia').classList.remove('hidden');
    $('previewOpenFileBtn').classList.remove('hidden');
    if (kind === 'image') {
      $('previewVideo').classList.add('hidden');
      $('previewVideo').pause();
      $('previewVideo').removeAttribute('src');
      $('previewImage').src = url;
      $('previewImage').classList.remove('hidden');
    } else {
      $('previewImage').classList.add('hidden');
      $('previewVideo').src = url;
      $('previewVideo').classList.remove('hidden');
      $('previewVideo').load();
    }
  }

  function openMediaViewer(info) {
    const data = info || lastMediaInfo;
    if (!data) { toast('Primero genera una imagen o un video.'); return; }
    lastMediaInfo = data;
    $('mediaViewerTitle').textContent = data.kind === 'image' ? 'Imagen generada · archivo' : 'Video generado · archivo';
    $('mediaViewerPath').textContent = data.file ? data.file : data.url;
    $('viewerImage').classList.toggle('hidden', data.kind !== 'image');
    $('viewerVideo').classList.toggle('hidden', data.kind !== 'video');
    $('viewerVideo').pause();
    $('viewerVideo').removeAttribute('src');
    if (data.kind === 'image') {
      $('viewerImage').src = data.url;
    } else {
      $('viewerVideo').src = data.url;
      $('viewerVideo').load();
    }
    $('mediaViewerModal').classList.remove('hidden');
  }

  async function openGeneratedFileOnSystem() {
    const data = lastMediaInfo;
    if (!data) { toast('No hay ningún archivo generado.'); return; }
    if (data.file) {
      try {
        const res = await fetch('/api/open-generated', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: data.file })
        });
        const out = await res.json();
        if (res.ok && out.ok) {
          toast('Archivo abierto con la aplicación predeterminada de Windows.');
          return;
        }
      } catch (e) { /* sin servidor local: abrir en pestaña */ }
    }
    window.open(data.url, '_blank');
  }

  function markPreviewDirty() {
    previewDirty = true;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      if (!previewPinnedMedia && !$('rightPreviewBody').classList.contains('hidden')) renderLivePreview();
    }, 900);
  }

  // ---------- Texto -> Código / Imagen / Video ----------
  let lastGeneratedCode = '';
  let lastMedia = null;

  function normalizeText(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function parseNumber(text, fallback) {
    const range = text.match(/del\s+\d+\s+al\s+(\d+)/);
    if (range) return Math.min(1000, parseInt(range[1], 10));
    const m = text.match(/\b(\d+)\b/);
    const value = m ? parseInt(m[1], 10) : fallback;
    // "del 1 al 10" sin "al" explícito: evita usar el inicio del rango como límite
    return Math.min(1000, value <= 1 ? fallback : value);
  }

  function detectIntent(q) {
    const n = parseNumber(q, 10);
    if (/pedir|leer|entrada|input/.test(q) && /saludar|hola|nombre/.test(q)) return { kind: 'ask_name_greet' };
    if (/saludar|hola|greeting/.test(q)) return { kind: 'greet' };
    if (/impar|impares/.test(q)) return { kind: 'odds', n };
    if (/\bpares?\b/.test(q) && /imprimir|mostrar|listar|numeros|del 1/.test(q)) return { kind: 'evens', n };
    if (/filtrar/.test(q) && /\bpares?\b/.test(q)) return { kind: 'filter_evens' };
    if (/ordenar|sort/.test(q)) return { kind: 'sort' };
    if (/promedio|media/.test(q)) return { kind: 'average' };
    if (/maximo|mayor|minimo|menor/.test(q)) return { kind: /minimo|menor/.test(q) ? 'min' : 'max' };
    if (/invertir|reversa/.test(q)) return { kind: 'reverse' };
    if (/mayuscula|minuscula|capitalizar/.test(q)) return { kind: 'case' };
    if (/caracteres|longitud|contar letras/.test(q)) return { kind: 'length' };
    if (/rest(?:ar|a|e)/.test(q)) return { kind: 'sub' };
    if (/multiplic(?:ar|a|e)|producto/.test(q)) return { kind: 'mul' };
    if (/divid(?:ir|a|e)|division/.test(q)) return { kind: 'div' };
    if (/sum(?:ar|a|e)|calcular/.test(q)) return { kind: 'add' };
    if (/bucle|repetir|contar|iterar|del 1 al|for|while/.test(q)) return { kind: 'count', n };
    if (/pedir|leer|entrada|input/.test(q)) return { kind: 'read_input' };
    if (/clase|objeto|persona/.test(q)) return { kind: 'class' };
    if (/fetch|api|peticion|http|consultar/.test(q)) return { kind: 'fetch' };
    if (/tabla|formulario|boton|tarjeta|pagina|seccion|lista html/.test(q)) return { kind: 'markup' };
    if (/flex|grid|centrar|tarjeta|boton|estilo/.test(q)) return { kind: 'style' };
    if (/si\b|condicion|validar|verificar|comparar/.test(q)) return { kind: 'condition' };
    if (/funcion|metodo/.test(q)) return { kind: 'function' };
    return { kind: 'generic' };
  }

  function emitCode(lang, spec, originalPrompt) {
    const k = spec.kind, n = spec.n || 10;

    if (lang === 'html') {
      if (k === 'markup' || k === 'generic') {
        return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sección generada</title>
</head>
<body>
  <main class="card">
    <h1>${esc(originalPrompt.slice(0, 60))}</h1>
    <p>Contenido generado a partir de tu descripción.</p>
    <button id="accion">Acción</button>
  </main>
</body>
</html>`;
      }
      return `<!-- ${esc(originalPrompt)} -->\n<section class="resultado">\n  <h2>Resultado</h2>\n  <p id="salida"></p>\n</section>`;
    }

    if (lang === 'css') {
      if (k === 'style' || k === 'markup') {
        return `/* ${esc(originalPrompt)} */\n.centro {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 100vh;\n}\n\n.tarjeta {\n  padding: 24px;\n  border-radius: 12px;\n  background: #25262d;\n  color: #fff;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);\n}`;
      }
      return `/* ${esc(originalPrompt)} */\n.resultado {\n  max-width: 640px;\n  margin: 24px auto;\n  padding: 16px;\n  border-radius: 8px;\n}`;
    }

    if (lang === 'json') {
      return `{\n  "descripcion": ${JSON.stringify(originalPrompt)},\n  "activo": true,\n  "elementos": [1, 2, 3, 4, 5],\n  "opciones": {\n    "tema": "dark",\n    "limite": ${n}\n  }\n}`;
    }

    const py = lang === 'python';
    const ts = lang === 'typescript';
    const c = (s) => py ? '# ' + s : '// ' + s;
    const comment = `${c('Generado a partir de: ' + originalPrompt.trim())}\n\n`;

    const op = { add: '+', sub: '-', mul: '*', div: '/' }[k];
    if (op) {
      return py
        ? comment + `def calcular(a, b):\n    return a ${op} b\n\n\nresultado = calcular(10, 5)\nprint("Resultado:", resultado)\n`
        : comment + `function calcular(a${ts ? ': number' : ''}, b${ts ? ': number' : ''})${ts ? ': number' : ''} {\n  return a ${op} b;\n}\n\nconst resultado = calcular(10, 5);\nconsole.log("Resultado:", resultado);\n`;
    }

    if (k === 'greet' || k === 'ask_name_greet') {
      if (k === 'ask_name_greet') {
        return py
          ? comment + `nombre = input("¿Cómo te llamas? ")\nprint(f"Hola, {nombre}!")\n`
          : comment + `const nombre = prompt("¿Cómo te llamas?");\nconsole.log("Hola, " + nombre + "!");\n`;
      }
      return py
        ? comment + `def saludar(nombre):\n    return f"Hola, {nombre}!"\n\n\nprint(saludar("mundo"))\n`
        : comment + `function saludar(nombre${ts ? ': string' : ''})${ts ? ': string' : ''} {\n  return "Hola, " + nombre + "!";\n}\n\nconsole.log(saludar("mundo"));\n`;
    }

    if (k === 'evens' || k === 'odds' || k === 'count') {
      const cond = k === 'evens' ? (py ? 'n % 2 == 0' : 'n % 2 === 0')
        : k === 'odds' ? (py ? 'n % 2 != 0' : 'n % 2 !== 0') : null;
      if (py) {
        return comment + `for n in range(1, ${n} + 1):\n` +
          (cond ? `    if ${cond}:\n        print(n)\n` : `    print(n)\n`);
      }
      return comment + `for (let n = 1; n <= ${n}; n++) {\n` +
        (cond ? `  if (${cond}) {\n    console.log(n);\n  }\n` : `  console.log(n);\n`) + `}\n`;
    }

    if (k === 'filter_evens') {
      return py
        ? comment + `numeros = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]\npares = [n for n in numeros if n % 2 == 0]\nprint("Pares:", pares)\n`
        : comment + `const numeros = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];\nconst pares = numeros.filter(n => n % 2 === 0);\nconsole.log("Pares:", pares);\n`;
    }

    if (k === 'sort') {
      return py
        ? comment + `numeros = [5, 2, 9, 1, 7]\nordenados = sorted(numeros)\nprint("Ordenados:", ordenados)\n`
        : comment + `const numeros = [5, 2, 9, 1, 7];\nconst ordenados = [...numeros].sort((a, b) => a - b);\nconsole.log("Ordenados:", ordenados);\n`;
    }

    if (k === 'average') {
      return py
        ? comment + `def promedio(valores):\n    if not valores:\n        return 0\n    return sum(valores) / len(valores)\n\n\nprint("Promedio:", promedio([4, 8, 6, 10]))\n`
        : comment + `function promedio(valores${ts ? ': number[]' : ''})${ts ? ': number' : ''} {\n  if (valores.length === 0) return 0;\n  return valores.reduce((a, b) => a + b, 0) / valores.length;\n}\n\nconsole.log("Promedio:", promedio([4, 8, 6, 10]));\n`;
    }

    if (k === 'max' || k === 'min') {
      const fn = k === 'max' ? (py ? 'max' : 'Math.max') : (py ? 'min' : 'Math.min');
      const call = py ? `${fn}(numeros)` : `${fn}(...numeros)`;
      return py
        ? comment + `numeros = [5, 2, 9, 1, 7]\nprint("Resultado:", ${call})\n`
        : comment + `const numeros = [5, 2, 9, 1, 7];\nconsole.log("Resultado:", ${call});\n`;
    }

    if (k === 'reverse') {
      return py
        ? comment + `texto = "CodeFix Studio"\ninvertido = texto[::-1]\nprint(invertido)\n`
        : comment + `const texto = "CodeFix Studio";\nconst invertido = texto.split("").reverse().join("");\nconsole.log(invertido);\n`;
    }

    if (k === 'case') {
      return py
        ? comment + `texto = "hola mundo"\nprint(texto.capitalize())\nprint(texto.upper())\n`
        : comment + `const texto = "hola mundo";\nconsole.log(texto.charAt(0).toUpperCase() + texto.slice(1));\nconsole.log(texto.toUpperCase());\n`;
    }

    if (k === 'length') {
      return py
        ? comment + `texto = "CodeFix Studio"\nprint("Caracteres:", len(texto))\n`
        : comment + `const texto = "CodeFix Studio";\nconsole.log("Caracteres:", texto.length);\n`;
    }

    if (k === 'read_input') {
      return py
        ? comment + `dato = input("Escribe un valor: ")\nprint("Recibido:", dato)\n`
        : comment + `const dato = prompt("Escribe un valor:");\nconsole.log("Recibido:", dato);\n`;
    }

    if (k === 'class') {
      return py
        ? comment + `class Persona:\n    def __init__(self, nombre, edad):\n        self.nombre = nombre\n        self.edad = edad\n\n    def saludar(self):\n        return f"Hola, soy {self.nombre} y tengo {self.edad} años"\n\n\np = Persona("Ana", 25)\nprint(p.saludar())\n`
        : comment + `class Persona {\n  constructor(nombre, edad) {\n    this.nombre = nombre;\n    this.edad = edad;\n  }\n\n  saludar() {\n    return "Hola, soy " + this.nombre + " y tengo " + this.edad + " años";\n  }\n}\n\nconst p = new Persona("Ana", 25);\nconsole.log(p.saludar());\n`;
    }

    if (k === 'fetch') {
      return py
        ? comment + `# Petición HTTP con urllib (sin dependencias)\nimport json\nfrom urllib.request import urlopen\n\nwith urlopen("https://jsonplaceholder.typicode.com/todos/1", timeout=5) as resp:\n    datos = json.load(resp)\n\nprint(datos)\n`
        : comment + `async function cargarDatos() {\n  try {\n    const respuesta = await fetch("https://jsonplaceholder.typicode.com/todos/1");\n    if (!respuesta.ok) throw new Error("Error HTTP " + respuesta.status);\n    const datos = await respuesta.json();\n    console.log(datos);\n  } catch (error) {\n    console.error("Error en la petición:", error);\n  }\n}\n\ncargarDatos();\n`;
    }

    if (k === 'condition') {
      return py
        ? comment + `numero = 10\nif numero > 0:\n    print("El número es positivo")\nelif numero < 0:\n    print("El número es negativo")\nelse:\n    print("El número es cero")\n`
        : comment + `const numero = 10;\nif (numero > 0) {\n  console.log("El número es positivo");\n} else if (numero < 0) {\n  console.log("El número es negativo");\n} else {\n  console.log("El número es cero");\n}\n`;
    }

    return py
      ? comment + `def main():\n    # TODO: ${originalPrompt.trim().replace(/[\r\n]+/g, ' ').slice(0, 90)}\n    print("Hola desde Python")\n\n\nif __name__ == "__main__":\n    main()\n`
      : comment + `function main() {\n  // TODO: ${originalPrompt.trim().replace(/[\r\n]+/g, ' ').slice(0, 90)}\n  console.log("Hola desde CodeFix Studio");\n}\n\nmain();\n`;
  }

  function setGenStatus(msg, cls) {
    const el = $('genStatus');
    el.textContent = msg || '';
    el.className = 'gen-status' + (cls ? ' ' + cls : '');
  }

  function showCodeResult(code) {
    lastGeneratedCode = code;
    lastMedia = null;
    $('generatedCode').textContent = code;
    $('generatedCodeBox').classList.remove('hidden');
    $('mediaResult').classList.add('hidden');
    $('generatedImage').classList.add('hidden');
    $('generatedVideo').classList.add('hidden');
    $('generatedVideo').pause();
    $('generatedVideo').removeAttribute('src');
    $('generatedVideo').load();
    $('insertGeneratedBtn').disabled = false;
    $('replaceGeneratedBtn').disabled = false;
    $('openMediaBtn').classList.add('hidden');
    $('copyMediaPathBtn').classList.add('hidden');
    $('genResultTitle').textContent = 'Código generado';
  }

  function buildMediaCode(kind, prompt, filePath) {
    const safe = String(prompt || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ').trim();
    const p = String(filePath || '').replace(/\\/g, '\\\\');
    if (kind === 'image') {
      return `from PIL import Image, ImageDraw, ImageFont\nimport textwrap, os\n\ndescripcion = \"${safe}\"\nsalida = r\"${p}\" if r\"${p}\" else \"imagen_generada.png\"\n\nw, h = 960, 720\nimg = Image.new(\"RGB\", (w, h), (30, 31, 36))\ndraw = ImageDraw.Draw(img)\nfor y in range(h):\n    t = y / max(1, h - 1)\n    r = int(30 + (79 - 30) * (1 - t))\n    g = int(31 + (139 - 31) * (1 - t))\n    b = int(36 + (255 - 36) * (1 - t) * 0.6)\n    draw.line([(0, y), (w, y)], fill=(r, g, b))\n\ndraw.rounded_rectangle((60, 70, w - 60, h - 90), radius=24, fill=(43, 45, 54))\ndraw.text((100, 120), \"CodeFix Studio - Imagen generada\", fill=(160, 190, 255))\ny = 220\nfor linea in textwrap.wrap(descripcion, width=42)[:8]:\n    draw.text((100, y), linea, fill=(235, 238, 245))\n    y += 46\n\nos.makedirs(os.path.dirname(salida) or \".\", exist_ok=True)\nimg.save(salida)\nprint(\"Imagen guardada en:\", salida)\n`;
    }
    return `from PIL import Image, ImageDraw\nimport os, shutil, subprocess, textwrap\n\ndescripcion = \"${safe}\"\nsalida = r\"${p}\" if r\"${p}\" else \"video_generado.mp4\"\n\nimg_path = \"_poster_temp.png\"\nw, h = 1024, 576\nimg = Image.new(\"RGB\", (w, h), (30, 31, 36))\ndraw = ImageDraw.Draw(img)\nfor y in range(h):\n    t = y / max(1, h - 1)\n    r = int(40 + (124 - 40) * t)\n    g = int(45 + (92 - 45) * t)\n    b = int(70 + (255 - 70) * (1 - t) * 0.5)\n    draw.line([(0, y), (w, y)], fill=(r, g, b))\ndraw.rounded_rectangle((70, 60, w - 70, h - 80), radius=24, fill=(38, 40, 50))\ndraw.text((110, 110), \"CodeFix Studio - Video generado\", fill=(170, 200, 255))\ny = 200\nfor linea in textwrap.wrap(descripcion, width=44)[:6]:\n    draw.text((110, y), linea, fill=(240, 242, 248))\n    y += 44\n\nimg.save(img_path)\nffmpeg = shutil.which(\"ffmpeg\")\nif not ffmpeg:\n    raise SystemExit(\"ffmpeg no está disponible en PATH\")\ncmd = [ffmpeg, \"-y\", \"-loop\", \"1\", \"-i\", img_path,\n       \"-vf\", \"scale=1024:576,format=yuv420p\", \"-t\", \"4\",\n       \"-c:v\", \"libx264\", \"-pix_fmt\", \"yuv420p\", \"-movflags\", \"+faststart\", salida]\nsubprocess.run(cmd, check=True)\nos.remove(img_path)\nprint(\"Video guardado en:\", salida)\n`;
  }

  function showMediaResult(kind, url, meta, filePath) {
    const prompt = $('promptToCodeInput').value.trim();
    const code = buildMediaCode(kind, prompt, filePath);
    lastMedia = { kind, url, filePath: filePath || '' };
    lastGeneratedCode = code;
    $('generatedCode').textContent = code;
    $('generatedCodeBox').classList.remove('hidden');
    $('mediaResult').classList.remove('hidden');
    $('insertGeneratedBtn').disabled = false;
    $('replaceGeneratedBtn').disabled = false;
    $('openMediaBtn').classList.remove('hidden');
    $('copyMediaPathBtn').classList.toggle('hidden', !filePath);
    $('mediaMeta').textContent = meta || '';
    if (kind === 'image') {
      $('generatedVideo').classList.add('hidden');
      $('generatedVideo').pause();
      $('generatedImage').src = url;
      $('generatedImage').classList.remove('hidden');
      $('genResultTitle').textContent = 'Imagen generada';
    } else {
      $('generatedImage').classList.add('hidden');
      $('generatedVideo').src = url;
      $('generatedVideo').classList.remove('hidden');
      $('generatedVideo').load();
      $('genResultTitle').textContent = 'Video generado';
    }
  }

  function generateFromPrompt() {
    const raw = $('promptToCodeInput').value.trim();
    if (!raw) { toast('Escribe primero qué quieres generar.'); $('promptToCodeInput').focus(); return; }
    const file = getActiveFile();
    const lang = file ? file.language : 'javascript';
    const spec = detectIntent(normalizeText(raw));
    const code = emitCode(lang, spec, raw);
    showCodeResult(code);
    setGenStatus('Listo', 'ok');
    log(`Código generado para ${labelForLang(lang)} a partir de: "${raw.slice(0, 60)}"`, 'ok');
    toast('Código generado. Insértalo o reemplaza el editor.');
  }

  async function generateMedia(kind) {
    const raw = $('promptToCodeInput').value.trim();
    if (!raw) { toast('Escribe primero qué quieres generar.'); $('promptToCodeInput').focus(); return; }
    const endpoint = kind === 'image' ? '/api/generate-image' : '/api/generate-video';
    const label = kind === 'image' ? 'imagen' : 'video';
    setGenStatus(`Generando ${label}...`, 'busy');
    $('generateImageBtn').disabled = true;
    $('generate3dBtn').disabled = true;
    $('generateVideoBtn').disabled = true;
    $('generateGameBtn').disabled = true;
    $('generateCodeBtn').disabled = true;
    log(`Generando ${label}: "${raw.slice(0, 80)}"`);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: raw })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || ('Error HTTP ' + res.status));
      const src = data.url + '?t=' + Date.now();
      showMediaResult(kind, src, `Archivo: ${data.file || ''}${data.source ? ' · origen: ' + data.source : ''}`, data.file || '');
      showPreviewMedia(kind, src, kind === 'image' ? 'Imagen creada' : 'Video creado', data.file || '');
      openMediaViewer({ kind, url: src, file: data.file || '' });
      setGenStatus(kind === 'image' ? 'Imagen lista' : 'Video listo', 'ok');
      log(`${label.charAt(0).toUpperCase() + label.slice(1)} generada: ${data.file || data.url}`, 'ok');
      toast(`${label.charAt(0).toUpperCase() + label.slice(1)} generada correctamente.`);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setGenStatus('Error al generar', 'error');
      log(`Error generando ${label}: ${msg}`, 'error');
      toast(`No se pudo generar la ${label}. ${msg.includes('Failed to fetch') ? 'Abre la app desde el acceso directo del Escritorio.' : ''}`);
    } finally {
      $('generateImageBtn').disabled = false;
      $('generate3dBtn').disabled = false;
      $('generateVideoBtn').disabled = false;
      $('generateGameBtn').disabled = false;
      $('generateCodeBtn').disabled = false;
    }
  }

  function build3DCode(prompt) {
    const safe = String(prompt || '').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Imagen 3D realista - Three.js</title>
  <style>
    html, body { margin: 0; height: 100%; overflow: hidden; background: #0d1117; color: #e6edf3; font-family: Segoe UI, Arial, sans-serif; }
    #ui { position: fixed; top: 10px; left: 10px; z-index: 10; background: rgba(0,0,0,.45); padding: 10px 12px; border-radius: 10px; backdrop-filter: blur(6px); }
    #ui p { margin: 0 0 8px; font-size: 12px; opacity: .9; max-width: 340px; }
    button { background: #2f81f7; color: #fff; border: 0; padding: 8px 12px; border-radius: 8px; cursor: pointer; font-weight: 600; }
    button:hover { background: #4493ff; }
    canvas { display: block; }
  </style>
</head>
<body>
  <div id="ui">
    <p><strong>Prompt:</strong> ${safe}</p>
    <button id="saveBtn">Guardar imagen PNG</button>
  </div>
  <script type="module">
    import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbfd7ea);
    scene.fog = new THREE.Fog(0xbfd7ea, 12, 38);

    const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
    camera.position.set(5.5, 3.5, 6.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    // Iluminación tipo estudio para aspecto realista
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    scene.add(new THREE.HemisphereLight(0xddeeff, 0x445522, 0.55));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(6, 10, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -10; sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9ecbff, 0.8);
    fill.position.set(-6, 4, -3);
    scene.add(fill);

    // Suelo con sombra suave
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(10, 80),
      new THREE.MeshStandardMaterial({ color: 0xd8dbe2, roughness: 0.95, metalness: 0.0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Objeto principal (material físico realista)
    const main = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 96, 96),
      new THREE.MeshPhysicalMaterial({
        color: 0x7cc6ff, metalness: 0.15, roughness: 0.18,
        clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.0
      })
    );
    main.position.set(0, 1.2, 0);
    main.castShadow = true; main.receiveShadow = true;
    scene.add(main);

    // Aro metálico decorativo
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.08, 32, 120),
      new THREE.MeshStandardMaterial({ color: 0xffd38a, metalness: 1.0, roughness: 0.25 })
    );
    ring.position.set(0, 1.2, 0);
    ring.rotation.x = Math.PI / 2.4;
    ring.castShadow = true;
    scene.add(ring);

    // Pequeños detalles para dar profundidad
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.05 });
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), boxMat);
      const a = (i / 18) * Math.PI * 2;
      b.position.set(Math.cos(a) * 3.2, 0.18, Math.sin(a) * 3.2);
      b.rotation.y = a;
      b.castShadow = true; b.receiveShadow = true;
      scene.add(b);
    }

    // Cámara orbital sencilla
    let isDown = false, lastX = 0, lastY = 0, theta = 0.7, phi = 1.0, radius = 9;
    function updateCamera() {
      phi = Math.max(0.35, Math.min(1.45, phi));
      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, 1.0, 0);
    }
    addEventListener('pointerdown', e => { isDown = true; lastX = e.clientX; lastY = e.clientY; });
    addEventListener('pointerup', () => isDown = false);
    addEventListener('pointermove', e => {
      if (!isDown) return;
      theta -= (e.clientX - lastX) * 0.005;
      phi -= (e.clientY - lastY) * 0.005;
      lastX = e.clientX; lastY = e.clientY;
      updateCamera();
    });
    addEventListener('wheel', e => { radius = Math.max(4, Math.min(18, radius + e.deltaY * 0.01)); updateCamera(); }, { passive: true });

    document.getElementById('saveBtn').addEventListener('click', () => {
      renderer.render(scene, camera);
      const a = document.createElement('a');
      a.download = 'imagen-3d-realista.png';
      a.href = renderer.domElement.toDataURL('image/png');
      a.click();
    });

    function animate(t) {
      requestAnimationFrame(animate);
      main.position.y = 1.2 + Math.sin(t * 0.0012) * 0.08;
      ring.rotation.z += 0.003;
      ring.rotation.x += 0.0015;
      renderer.render(scene, camera);
    }
    updateCamera();
    animate(0);

    addEventListener('resize', () => {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });
  </script>
</body>
</html>`;
  }

  async function generate3DImage() {
    const raw = $('promptToCodeInput').value.trim();
    if (!raw) { toast('Escribe primero qué quieres generar en 3D.'); $('promptToCodeInput').focus(); return; }
    setGenStatus('Renderizando imagen 3D con Three.js...', 'busy');
    $('generateImageBtn').disabled = true;
    $('generate3dBtn').disabled = true;
    $('generateVideoBtn').disabled = true;
    $('generateGameBtn').disabled = true;
    $('generateCodeBtn').disabled = true;
    log(`Generando imagen 3D: "${raw.slice(0, 80)}"`);

    let cleanup = () => {};
    try {
      const mod = await import('https://unpkg.com/three@0.160.0/build/three.module.js');
      const THREE = mod;
      const w = 1280, h = 720;
      const canvas = document.createElement('canvas');
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
      renderer.setSize(w, h, false);
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xbfd7ea);
      scene.fog = new THREE.Fog(0xbfd7ea, 12, 38);
      const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
      camera.position.set(5.5, 3.5, 6.5);
      camera.lookAt(0, 1.0, 0);

      scene.add(new THREE.AmbientLight(0xffffff, 0.35));
      scene.add(new THREE.HemisphereLight(0xddeeff, 0x445522, 0.55));
      const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
      sun.position.set(6, 10, 4);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      scene.add(sun);
      const fill = new THREE.DirectionalLight(0x9ecbff, 0.8);
      fill.position.set(-6, 4, -3);
      scene.add(fill);

      const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 80), new THREE.MeshStandardMaterial({ color: 0xd8dbe2, roughness: 0.95, metalness: 0.0 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

      const main = new THREE.Mesh(new THREE.SphereGeometry(1.2, 96, 96), new THREE.MeshPhysicalMaterial({ color: 0x7cc6ff, metalness: 0.15, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.08 }));
      main.position.set(0, 1.2, 0); main.castShadow = true; main.receiveShadow = true; scene.add(main);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 32, 120), new THREE.MeshStandardMaterial({ color: 0xffd38a, metalness: 1.0, roughness: 0.25 }));
      ring.position.set(0, 1.2, 0); ring.rotation.x = Math.PI / 2.4; ring.rotation.z = 0.35; ring.castShadow = true; scene.add(ring);

      const boxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.05 });
      for (let i = 0; i < 18; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), boxMat);
        const a = (i / 18) * Math.PI * 2;
        b.position.set(Math.cos(a) * 3.2, 0.18, Math.sin(a) * 3.2);
        b.rotation.y = a; b.castShadow = true; b.receiveShadow = true; scene.add(b);
      }

      renderer.render(scene, camera);
      const dataUrl = canvas.toDataURL('image/png');

      // Guardar archivo y mostrar en visor
      let fileInfo = { url: dataUrl, file: '' };
      try {
        const saveRes = await fetch('/api/save-image-data', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, nameHint: 'imagen_3d.png', prompt: raw })
        });
        const saved = await saveRes.json();
        if (saveRes.ok && saved.ok) fileInfo = { url: saved.url + '?t=' + Date.now(), file: saved.file || '' };
      } catch (e) { /* sin servidor: se muestra en memoria */ }

      showMediaResult('image', fileInfo.url, `Archivo: ${fileInfo.file || '(vista previa en memoria)'} · origen: three.js (WebGL)`, fileInfo.file || '');
      lastGeneratedCode = build3DCode(raw);
      lastMedia = { kind: 'image', url: fileInfo.url, filePath: fileInfo.file || '', is3d: true };
      $('generatedCode').textContent = lastGeneratedCode;
      $('insertGeneratedBtn').disabled = false;
      $('replaceGeneratedBtn').disabled = false;
      $('genResultTitle').textContent = 'Imagen 3D (Three.js)';
      showPreviewMedia('image', fileInfo.url, 'Imagen 3D creada (Three.js)', fileInfo.file || '');
      openMediaViewer({ kind: 'image', url: fileInfo.url, file: fileInfo.file || '' });
      setGenStatus('Imagen 3D lista', 'ok');
      log('Imagen 3D generada con Three.js.', 'ok');
      toast('Imagen 3D realista generada. También tienes el código Three.js listo para insertar.');

      cleanup = () => {
        renderer.dispose();
        scene.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) { (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => m.dispose()); }
        });
      };
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      setGenStatus('Error al generar 3D', 'error');
      log(`Error generando imagen 3D: ${msg}`, 'error');
      toast('No se pudo generar la imagen 3D. ' + (msg.includes('Failed to fetch') ? 'Necesitas conexión para cargar Three.js la primera vez.' : msg));
    } finally {
      cleanup();
      $('generateImageBtn').disabled = false;
      $('generate3dBtn').disabled = false;
      $('generateVideoBtn').disabled = false;
      $('generateGameBtn').disabled = false;
      $('generateCodeBtn').disabled = false;
    }
  }

  function buildGameCode(prompt) {
    const safe = String(prompt || 'Videojuego arcade').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const p = normalizeText(prompt);
    const isPlatform = /plataforma|saltar|mario|salto|platform/.test(p);
    const isSnake = /serpiente|snake/.test(p);

    if (isSnake) {
      return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Snake - ${safe}</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#111827;color:#e5e7eb;font-family:Segoe UI,Arial,sans-serif}
  h1{margin:0 0 8px;font-size:22px} .hud{margin-bottom:10px;font-size:14px;color:#9ca3af}
  canvas{background:#0b1220;border:2px solid #334155;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  .hint{margin-top:10px;font-size:12px;color:#9ca3af} button{margin-top:10px;background:#2563eb;color:#fff;border:0;padding:8px 14px;border-radius:8px;cursor:pointer}
</style>
</head>
<body>
  <h1>🐍 Snake</h1>
  <div class="hud">Puntos: <span id="score">0</span> · Récord: <span id="best">0</span></div>
  <canvas id="c" width="480" height="480"></canvas>
  <div class="hint">Flechas o WASD para moverte · R para reiniciar</div>
  <button id="restart">Reiniciar</button>
<script>
const c=document.getElementById('c'),ctx=c.getContext('2d');
const N=24,S=c.width/N; let snake,dir,next,food,score,best=0,loop,dead;
function placeFood(){ do{ food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}; } while(snake.some(s=>s.x===food.x&&s.y===food.y)); }
function reset(){ snake=[{x:12,y:12},{x:11,y:12},{x:10,y:12}]; dir={x:1,y:0}; next={x:1,y:0}; score=0; dead=false; document.getElementById('score').textContent=score; placeFood(); clearInterval(loop); loop=setInterval(tick,110); draw(); }
function tick(){ if(dead) return; dir=next; const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
  if(head.x<0||head.y<0||head.x>=N||head.y>=N||snake.some(s=>s.x===head.x&&s.y===head.y)){ dead=true; clearInterval(loop); draw(); return; }
  snake.unshift(head);
  if(head.x===food.x&&head.y===food.y){ score+=10; document.getElementById('score').textContent=score; if(score>best){best=score; document.getElementById('best').textContent=best;} placeFood(); }
  else snake.pop();
  draw();
}
function draw(){ ctx.fillStyle='#0b1220'; ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle='#162033'; for(let i=0;i<=N;i++){ ctx.beginPath(); ctx.moveTo(i*S,0); ctx.lineTo(i*S,c.height); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,i*S); ctx.lineTo(c.width,i*S); ctx.stroke(); }
  ctx.fillStyle='#f97316'; ctx.beginPath(); ctx.arc(food.x*S+S/2,food.y*S+S/2,S*0.38,0,Math.PI*2); ctx.fill();
  snake.forEach((s,i)=>{ ctx.fillStyle=i===0?'#4ade80':'#22c55e'; ctx.fillRect(s.x*S+2,s.y*S+2,S-4,S-4); });
  if(dead){ ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(0,0,c.width,c.height); ctx.fillStyle='#fff'; ctx.font='bold 34px Segoe UI'; ctx.textAlign='center'; ctx.fillText('Game Over',c.width/2,c.height/2-10); ctx.font='18px Segoe UI'; ctx.fillText('Pulsa R o Reiniciar',c.width/2,c.height/2+24); }
}
addEventListener('keydown',e=>{ const k=e.key.toLowerCase();
  if(k==='arrowup'||k==='w'){ if(dir.y!==1) next={x:0,y:-1}; }
  if(k==='arrowdown'||k==='s'){ if(dir.y!==-1) next={x:0,y:1}; }
  if(k==='arrowleft'||k==='a'){ if(dir.x!==1) next={x:-1,y:0}; }
  if(k==='arrowright'||k==='d'){ if(dir.x!==-1) next={x:1,y:0}; }
  if(k==='r') reset();
});
document.getElementById('restart').onclick=reset; reset();
</script>
</body>
</html>`;
    }

    if (isPlatform) {
      return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Plataformas - ${safe}</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(#7ec8ff,#dff3ff);font-family:Segoe UI,Arial,sans-serif;color:#1f2937}
  h1{margin:0 0 8px;font-size:22px}.hud{margin-bottom:10px;font-size:14px}
  canvas{background:linear-gradient(#9ed8ff 0%,#cfefff 60%,#9ad06b 60%,#7dbb52 100%);border:2px solid #5b7c5b;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.2)}
  .hint{margin-top:10px;font-size:12px;color:#374151} button{margin-top:10px;background:#2563eb;color:#fff;border:0;padding:8px 14px;border-radius:8px;cursor:pointer}
</style>
</head>
<body>
  <h1>🎮 Juego de Plataformas</h1>
  <div class="hud">Monedas: <span id="score">0</span> · Vidas: <span id="lives">3</span></div>
  <canvas id="c" width="800" height="420"></canvas>
  <div class="hint">← → o A D mover · Espacio / W / ↑ saltar · R reiniciar</div>
  <button id="restart">Reiniciar</button>
<script>
const c=document.getElementById('c'),ctx=c.getContext('2d');
const W=c.width,H=c.height,ground=H-60;
let player,keys,coins,enemies,score,lives,cam,won,over;
function reset(){ player={x:60,y:ground-40,w:30,h:40,vx:0,vy:0,onGround:false}; keys={}; score=0;lives=3;won=false;over=false;cam=0;
  coins=[{x:260,y:ground-90,t:0},{x:430,y:ground-170,t:0},{x:620,y:ground-90,t:0},{x:860,y:ground-170,t:0},{x:1050,y:ground-100,t:0},{x:1260,y:ground-180,t:0}];
  enemies=[{x:500,y:ground-30,w:34,h:30,dir:1,min:430,max:620},{x:980,y:ground-30,w:34,h:30,dir:-1,min:900,max:1120}];
  updateHud(); }
function updateHud(){ document.getElementById('score').textContent=score; document.getElementById('lives').textContent=lives; }
const plats=[{x:0,y:ground,w:1600,h:60},{x:220,y:ground-70,w:120,h:16},{x:390,y:ground-140,w:120,h:16},{x:580,y:ground-70,w:120,h:16},{x:820,y:ground-140,w:140,h:16},{x:1020,y:ground-80,w:120,h:16},{x:1210,y:ground-150,w:140,h:16}];
function rect(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
function loop(){
  const left=keys['arrowleft']||keys['a'], right=keys['arrowright']||keys['d'], jump=keys['arrowup']||keys['w']||keys[' '];
  if(!won&&!over){ player.vx = left?-4: right?4:0; if(jump && player.onGround){ player.vy=-11.5; player.onGround=false; } }
  player.vy += 0.6; player.x += player.vx; player.y += player.vy; player.onGround=false;
  for(const p of plats){ if(rect(player,p)){ const prevY=player.y-player.vy; if(prevY+player.h <= p.y+8){ player.y=p.y-player.h; player.vy=0; player.onGround=true; } else if(prevY>=p.y+p.h-8){ player.y=p.y+p.h; player.vy=0; } } }
  if(player.y>H+100){ lives--; updateHud(); if(lives<=0) over=true; else { player.x=60; player.y=ground-40; player.vx=0; player.vy=0; } }
  for(const e of enemies){ e.x += e.dir*1.6; if(e.x<e.min||e.x+e.w>e.max) e.dir*=-1; if(!won&&!over && rect(player,e)){ lives--; updateHud(); player.x=60; player.y=ground-40; player.vy=0; if(lives<=0) over=true; } }
  for(const coin of coins){ coin.t+=0.05; if(!coin.got && rect(player,{x:coin.x-12,y:coin.y-12,w:24,h:24})){ coin.got=true; score+=1; updateHud(); if(score===coins.length) won=true; } }
  cam = Math.max(0, Math.min(player.x - W*0.35, 1600-W));
  // draw
  ctx.clearRect(0,0,W,H);
  // clouds
  ctx.fillStyle='rgba(255,255,255,0.8)'; [120,420,760,1100].forEach((x,i)=>{ const cx=x-cam*0.5; ctx.beginPath(); ctx.ellipse(cx,70+i*15,50,20,0,0,Math.PI*2); ctx.ellipse(cx+35,75+i*15,35,16,0,0,Math.PI*2); ctx.fill(); });
  // platforms
  for(const p of plats){ const x=p.x-cam; ctx.fillStyle = p.h>30 ? '#6b8e4e' : '#8b5a2b'; ctx.fillRect(x,p.y,p.w,p.h); ctx.fillStyle='#7ec850'; if(p.h>30) ctx.fillRect(x,p.y,p.w,10); else ctx.fillRect(x,p.y,p.w,4); }
  // goal
  ctx.fillStyle='#d97706'; ctx.fillRect(1500-cam,ground-120,10,120); ctx.fillStyle='#ef4444'; ctx.beginPath(); ctx.moveTo(1510-cam,ground-120); ctx.lineTo(1560-cam,ground-100); ctx.lineTo(1510-cam,ground-80); ctx.fill();
  // coins
  for(const coin of coins){ if(coin.got) continue; const x=coin.x-cam, y=coin.y+Math.sin(coin.t)*4; ctx.fillStyle='#fbbf24'; ctx.beginPath(); ctx.arc(x,y,10,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#b45309'; ctx.stroke(); }
  // enemies
  for(const e of enemies){ const x=e.x-cam; ctx.fillStyle='#dc2626'; ctx.fillRect(x,e.y,e.w,e.h); ctx.fillStyle='#fff'; ctx.fillRect(x+7,e.y+8,6,6); ctx.fillRect(x+21,e.y+8,6,6); }
  // player
  const px=player.x-cam; ctx.fillStyle='#2563eb'; ctx.fillRect(px,player.y,player.w,player.h); ctx.fillStyle='#fde68a'; ctx.fillRect(px+5,player.y-10,20,14); ctx.fillStyle='#111'; ctx.fillRect(px+10,player.y-5,3,3); ctx.fillRect(px+18,player.y-5,3,3);
  if(won||over){ ctx.fillStyle='rgba(0,0,0,.45)'; ctx.fillRect(0,0,W,H); ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='bold 40px Segoe UI'; ctx.fillText(won?'¡Has ganado!':'Game Over',W/2,H/2-10); ctx.font='20px Segoe UI'; ctx.fillText('Pulsa R para reiniciar',W/2,H/2+28); }
  requestAnimationFrame(loop);
}
addEventListener('keydown',e=>{ keys[e.key.toLowerCase()]=true; if(e.key.toLowerCase()==='r') reset(); if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) e.preventDefault(); });
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
document.getElementById('restart').onclick=reset; reset(); loop();
</script>
</body>
</html>`;
    }

    // Default: space shooter
    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Videojuego - ${safe}</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at top,#1e293b,#020617);color:#e5e7eb;font-family:Segoe UI,Arial,sans-serif}
  h1{margin:0 0 6px;font-size:22px} .sub{font-size:12px;color:#94a3b8;margin-bottom:8px;max-width:720px;text-align:center}
  .hud{margin-bottom:10px;font-size:14px;color:#cbd5e1}
  canvas{background:linear-gradient(#020617,#0f172a);border:2px solid #334155;border-radius:10px;box-shadow:0 12px 35px rgba(0,0,0,.5)}
  .hint{margin-top:10px;font-size:12px;color:#94a3b8} button{margin-top:10px;background:#2563eb;color:#fff;border:0;padding:8px 14px;border-radius:8px;cursor:pointer}
</style>
</head>
<body>
  <h1>🚀 Astro Defender</h1>
  <div class="sub">${safe}</div>
  <div class="hud">Puntos: <span id="score">0</span> · Vidas: <span id="lives">3</span> · Nivel: <span id="level">1</span></div>
  <canvas id="c" width="800" height="480"></canvas>
  <div class="hint">← → o A D mover · Espacio disparar · R reiniciar</div>
  <button id="restart">Reiniciar</button>
<script>
const c=document.getElementById('c'),ctx=c.getContext('2d');
const W=c.width,H=c.height; let player,keys,bullets,enemies,stars,score,lives,level,over,tick,lastShot;
function reset(){ player={x:W/2-20,y:H-60,w:40,h:28,speed:6}; keys={}; bullets=[]; enemies=[]; stars=Array.from({length:90},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*2+0.5,s:Math.random()*1.5+0.4}));
  score=0;lives=3;level=1;over=false;tick=0;lastShot=0; hud(); }
function hud(){ document.getElementById('score').textContent=score; document.getElementById('lives').textContent=lives; document.getElementById('level').textContent=level; }
function spawnEnemy(){ const size=26+Math.random()*22; enemies.push({x:Math.random()*(W-size),y:-size,w:size,h:size,vy:1.2+Math.random()*1.4+level*0.25,hp:1+(Math.random()<Math.min(0.25,level*0.03)?1:0)}); }
function rect(a,b){ return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y; }
function shoot(now){ if(now-lastShot<220) return; lastShot=now; bullets.push({x:player.x+player.w/2-3,y:player.y-8,w:6,h:14,vy:-9}); }
function loop(now){
  tick++;
  // stars
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#fff'; for(const s of stars){ s.y+=s.s; if(s.y>H){s.y=0;s.x=Math.random()*W;} ctx.globalAlpha=0.4+ s.r/3; ctx.fillRect(s.x,s.y,s.r,s.r);} ctx.globalAlpha=1;
  if(!over){
    const left=keys['arrowleft']||keys['a'], right=keys['arrowright']||keys['d'];
    if(left) player.x-=player.speed; if(right) player.x+=player.speed;
    player.x=Math.max(0,Math.min(W-player.w,player.x));
    if(keys[' ']) shoot(now||0);
    if(tick%Math.max(18,48-level*3)===0) spawnEnemy();
  }
  // bullets
  for(const b of bullets){ b.y+=b.vy; }
  for(let i=bullets.length-1;i>=0;i--) if(bullets[i].y < -20) bullets.splice(i,1);
  // enemies
  for(const e of enemies){ e.y+=e.vy; }
  for(let i=enemies.length-1;i>=0;i--){
    const e=enemies[i];
    if(e.y>H+40){ enemies.splice(i,1); if(!over){ lives--; hud(); if(lives<=0) over=true; } continue; }
    if(!over && rect(e,player)){ enemies.splice(i,1); lives--; hud(); if(lives<=0) over=true; continue; }
    for(let j=bullets.length-1;j>=0;j--){ if(rect(e,bullets[j])){ bullets.splice(j,1); e.hp--; if(e.hp<=0){ enemies.splice(i,1); score+=10; if(score%100===0){ level++; } hud(); } break; } }
  }
  // draw player
  ctx.save(); ctx.translate(player.x+player.w/2,player.y+player.h/2);
  ctx.fillStyle='#60a5fa'; ctx.beginPath(); ctx.moveTo(0,-18); ctx.lineTo(20,16); ctx.lineTo(0,8); ctx.lineTo(-20,16); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#93c5fd'; ctx.fillRect(-4,-2,8,14);
  ctx.restore();
  // bullets
  ctx.fillStyle='#fde047'; for(const b of bullets){ ctx.fillRect(b.x,b.y,b.w,b.h); }
  // enemies
  for(const e of enemies){ ctx.fillStyle=e.hp>1?'#f97316':'#ef4444'; ctx.beginPath(); ctx.arc(e.x+e.w/2,e.y+e.h/2,e.w/2,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#1f2937'; ctx.beginPath(); ctx.arc(e.x+e.w/2,e.y+e.h/2,e.w/4,0,Math.PI*2); ctx.fill(); }
  if(over){ ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(0,0,W,H); ctx.fillStyle='#fff'; ctx.textAlign='center'; ctx.font='bold 42px Segoe UI'; ctx.fillText('Game Over',W/2,H/2-10); ctx.font='20px Segoe UI'; ctx.fillText('Puntuación: '+score+' · Pulsa R para reiniciar',W/2,H/2+28); }
  requestAnimationFrame(loop);
}
addEventListener('keydown',e=>{ const k=e.key.toLowerCase(); keys[k]=true; if(k==='r') reset(); if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k)) e.preventDefault(); });
addEventListener('keyup',e=>{ keys[e.key.toLowerCase()]=false; });
document.getElementById('restart').onclick=reset; reset(); requestAnimationFrame(loop);
</script>
</body>
</html>`;
  }

  function generateGame() {
    const raw = $('promptToCodeInput').value.trim() || 'un videojuego arcade de naves espaciales';
    setGenStatus('Creando videojuego...', 'busy');
    $('generateImageBtn').disabled = true;
    $('generate3dBtn').disabled = true;
    $('generateVideoBtn').disabled = true;
    $('generateGameBtn').disabled = true;
    $('generateCodeBtn').disabled = true;
    try {
      const code = buildGameCode(raw);
      lastGeneratedCode = code;
      lastMedia = { kind: 'game' };
      $('generatedCode').textContent = code;
      $('generatedCodeBox').classList.remove('hidden');
      $('mediaResult').classList.add('hidden');
      $('insertGeneratedBtn').disabled = false;
      $('replaceGeneratedBtn').disabled = false;
      $('openMediaBtn').classList.add('hidden');
      $('copyMediaPathBtn').classList.add('hidden');
      $('genResultTitle').textContent = 'Videojuego generado (código)';
      previewMode = 'code';
      previewPinnedMedia = true;
      lastPreviewMediaUrl = '';
      switchRight('preview');
      $('previewTitle').textContent = 'Videojuego jugable · vista previa';
      $('previewFooter').innerHTML = '';
      $('previewMedia').classList.add('hidden');
      $('previewOpenFileBtn').classList.add('hidden');
      $('previewImage').classList.add('hidden');
      $('previewVideo').classList.add('hidden');
      $('previewVideo').pause();
      $('previewEmpty').classList.add('hidden');
      $('livePreviewFrame').classList.remove('hidden');
      $('livePreviewFrame').srcdoc = code;
      setGenStatus('Videojuego listo', 'ok');
      log(`Videojuego generado: "${raw.slice(0, 80)}"`, 'ok');
      toast('Videojuego creado. Juega en la vista previa o inserta el código en el editor.');
    } catch (err) {
      setGenStatus('Error al crear videojuego', 'error');
      log('Error creando videojuego: ' + (err && err.message ? err.message : err), 'error');
      toast('No se pudo crear el videojuego.');
    } finally {
      $('generateImageBtn').disabled = false;
      $('generate3dBtn').disabled = false;
      $('generateVideoBtn').disabled = false;
      $('generateGameBtn').disabled = false;
      $('generateCodeBtn').disabled = false;
    }
  }

  // ---------- Event wiring ----------
  function bindEvents() {
    // Editor input
    const editor = $('codeEditor');
    const debouncedAnalyze = debounce(() => {
      const file = getActiveFile();
      if (file) file.content = editor.value;
      persist();
      renderFileList();
      renderTabs();
      syncEditorUI();
      if (state.autoAnalyze) runAnalysis(false);
      renderWritingSuggestions();
    }, 420);

    editor.addEventListener('input', debouncedAnalyze);
    editor.addEventListener('input', markPreviewDirty);
    editor.addEventListener('scroll', () => {
      $('highlightOverlay').scrollTop = editor.scrollTop;
      $('highlightOverlay').scrollLeft = editor.scrollLeft;
      $('editorGutter').scrollTop = editor.scrollTop;
    });
    editor.addEventListener('keyup', updateCursorStatus);
    editor.addEventListener('click', () => { updateCursorStatus(); renderWritingSuggestions(); });
    editor.addEventListener('keydown', (e) => {
      // Tab inserts 2 spaces
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        editor.value = editor.value.slice(0, start) + '  ' + editor.value.slice(end);
        editor.selectionStart = editor.selectionEnd = start + 2;
        editor.dispatchEvent(new Event('input'));
      }
      // Ctrl/Cmd + F -> search sidebar
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        switchSidebar('search');
        $('sidebarSearchInput').focus();
        $('sidebarSearchInput').select();
      }
      // Ctrl/Cmd + Enter -> run code
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCurrentCode();
      }
      // Ctrl/Cmd + S -> mark saved
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const file = getActiveFile();
        if (file) {
          file.savedContent = editor.value;
          file.content = editor.value;
          persist();
          renderFileList();
          renderTabs();
          toast('Archivo guardado en el navegador.');
          log(`Guardado: ${file.name}`, 'ok');
        }
      }
    });

    // Language selector
    $('languageSelect').addEventListener('change', (e) => {
      const file = getActiveFile();
      if (!file) return;
      file.language = e.target.value;
      persist();
      renderFileList();
      renderTabs();
      $('statusLang').textContent = labelForLang(file.language);
      $('statusBarLang').textContent = labelForLang(file.language);
      syncEditorUI();
      runAnalysis(false);
      renderWritingSuggestions();
    });

    // Top bar buttons
    $('runCheckBtn').addEventListener('click', () => {
      switchBottom('problems');
      switchSidebar('problems');
      runAnalysis(true);
    });

    $('themeToggleBtn').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      persist();
      log(`Tema cambiado a ${state.theme === 'dark' ? 'oscuro' : 'claro'}.`);
      toast(`Tema ${state.theme === 'dark' ? 'oscuro' : 'claro'} activado.`);
    });

    $('runCodeBtn').addEventListener('click', () => runCurrentCode());
    $('clearOutputBtn').addEventListener('click', () => {
      $('outputLog').innerHTML = '';
      $('outputPreviewWrap').classList.add('hidden');
      appendOutput('Salida limpiada.', 'ok');
    });

    // Texto -> Código / Imagen / Video
    $('generateCodeBtn').addEventListener('click', generateFromPrompt);
    $('generateImageBtn').addEventListener('click', () => generateMedia('image'));
    $('generate3dBtn').addEventListener('click', generate3DImage);
    $('generateVideoBtn').addEventListener('click', () => generateMedia('video'));
    $('generateGameBtn').addEventListener('click', generateGame);
    $('promptToCodeInput').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') generateFromPrompt();
    });
    $('clearPromptBtn').addEventListener('click', () => {
      $('promptToCodeInput').value = '';
      $('generatedCode').textContent = 'Aquí aparecerá el código, la imagen o el video generado a partir de tu descripción.';
      $('generatedCodeBox').classList.remove('hidden');
      $('mediaResult').classList.add('hidden');
      $('generatedImage').classList.add('hidden');
      $('generatedVideo').classList.add('hidden');
      $('generatedVideo').pause();
      $('generatedVideo').removeAttribute('src');
      $('openMediaBtn').classList.add('hidden');
      $('copyMediaPathBtn').classList.add('hidden');
      $('genResultTitle').textContent = 'Resultado';
      setGenStatus('', '');
      lastGeneratedCode = '';
      lastMedia = null;
      $('insertGeneratedBtn').disabled = true;
      $('replaceGeneratedBtn').disabled = true;
      $('promptToCodeInput').focus();
    });
    $$('.example-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        $('promptToCodeInput').value = chip.textContent.trim();
        const kind = chip.dataset.kind || 'code';
        if (kind === 'image') generateMedia('image');
        else if (kind === 'video') generateMedia('video');
        else generateFromPrompt();
      });
    });
    $('insertGeneratedBtn').addEventListener('click', () => {
      if (!lastGeneratedCode) return;
      insertSuggestion('\n' + lastGeneratedCode + '\n');
    });
    $('replaceGeneratedBtn').addEventListener('click', () => {
      if (!lastGeneratedCode) return;
      const editor = $('codeEditor');
      editor.value = lastGeneratedCode;
      const file = getActiveFile();
      if (file) {
        file.content = lastGeneratedCode;
        // El código que acompaña a lo generado: Python (imagen/video) o HTML (Three.js 3D / videojuego)
        if (lastMedia && lastMedia.kind) {
          const lang = (lastMedia.is3d || lastMedia.kind === 'game') ? 'html' : 'python';
          file.language = lang;
          $('languageSelect').value = lang;
          $('statusLang').textContent = labelForLang(lang);
          $('statusBarLang').textContent = labelForLang(lang);
        }
      }
      persist();
      renderFileList();
      renderTabs();
      syncEditorUI();
      markPreviewDirty();
      runAnalysis(false);
      renderWritingSuggestions();
      log('Editor reemplazado con código generado.', 'ok');
      toast('Editor reemplazado con el código generado.');
    });
    $('openMediaBtn').addEventListener('click', () => openMediaViewer());
    $('copyMediaPathBtn').addEventListener('click', async () => {
      if (!lastMedia || !lastMedia.filePath) return;
      const ok = await copyText(lastMedia.filePath);
      toast(ok ? 'Ruta del archivo copiada.' : 'No se pudo copiar la ruta.');
    });
    $('askAiFromPromptBtn').addEventListener('click', () => {
      const raw = $('promptToCodeInput').value.trim();
      openExportModal(raw || undefined);
    });

    $('exportAiBtn').addEventListener('click', () => { switchSidebar('ai'); openExportModal(); });
    $('openAiBtn').addEventListener('click', () => openAiTarget());
    $('copyAiPromptBtn').addEventListener('click', async () => {
      const text = $('exportPromptInput').value.trim() || 'Revisa este código y corrige los fallos:\n\n' + $('codeEditor').value;
      const ok = await copyText(text + '\n\n' + $('codeEditor').value);
      toast(ok ? 'Prompt y código copiados.' : 'No se pudo copiar automáticamente.');
      log(ok ? 'Prompt y código copiados al portapapeles.' : 'Error al copiar.', ok ? 'ok' : 'warn');
    });

    // Global search
    const globalInput = $('globalSearchInput');
    globalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') searchInCode(globalInput.value);
    });
    $('searchCodeBtn').addEventListener('click', () => searchInCode(globalInput.value));
    $('searchWebBtn').addEventListener('click', () => searchInBrowser(globalInput.value || $('sidebarSearchInput').value));

    // Sidebar search
    $('sidebarSearchBtn').addEventListener('click', () => searchInCode($('sidebarSearchInput').value, false));
    $('sidebarSearchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') searchInCode($('sidebarSearchInput').value, false);
    });

    // Activity bar
    $$('.activity-btn[data-panel]').forEach(btn => {
      btn.addEventListener('click', () => switchSidebar(btn.dataset.panel));
    });

    // New file
    $('newFileBtn').addEventListener('click', createNewFile);

    // Bottom tabs
    $$('.panel-tab').forEach(tab => tab.addEventListener('click', () => switchBottom(tab.dataset.bottom)));

    // Right panel tabs and preview controls
    $$('.right-tab').forEach(tab => tab.addEventListener('click', () => switchRight(tab.dataset.right)));
    $('previewToggleBtn').addEventListener('click', () => {
      const current = $('rightSuggestionsBody').classList.contains('hidden') ? 'preview' : 'suggestions';
      switchRight(current === 'suggestions' ? 'preview' : 'suggestions');
    });
    $('previewRefreshBtn').addEventListener('click', () => {
      if (previewMode === 'media' && lastPreviewMediaUrl) {
        if ($('previewVideo').classList.contains('hidden')) $('previewImage').src = lastPreviewMediaUrl + '?t=' + Date.now();
        else { $('previewVideo').src = lastPreviewMediaUrl; $('previewVideo').load(); }
      } else {
        previewPinnedMedia = false;
        const file = getActiveFile();
        if (file && file.language === 'python') {
          $('previewFooter').innerHTML = '';
          showPreviewMessage('Ejecutando Python...');
          refreshPythonPreview($('codeEditor').value);
        } else {
          renderLivePreview();
        }
      }
      toast('Vista previa actualizada.');
    });
    $('previewPopoutBtn').addEventListener('click', () => {
      if (previewMode === 'media' && lastPreviewMediaUrl) {
        window.open(lastPreviewMediaUrl, '_blank');
        return;
      }
      const doc = $('livePreviewFrame').srcdoc;
      if (!doc) { toast('Aún no hay vista previa para abrir.'); return; }
      const url = URL.createObjectURL(new Blob([doc], { type: 'text/html;charset=utf-8' }));
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });

    // Generated file viewer
    $('previewOpenFileBtn').addEventListener('click', () => openMediaViewer());
    $('previewImage').addEventListener('click', () => openMediaViewer());
    $('previewVideo').addEventListener('click', () => openMediaViewer());
    $('viewerOpenSystemBtn').addEventListener('click', openGeneratedFileOnSystem);
    $('viewerOpenTabBtn').addEventListener('click', () => {
      if (lastMediaInfo && lastMediaInfo.url) window.open(lastMediaInfo.url, '_blank');
    });
    $('viewerDownloadBtn').addEventListener('click', () => {
      if (!lastMediaInfo || !lastMediaInfo.url) return;
      const a = document.createElement('a');
      a.href = lastMediaInfo.url;
      const name = lastMediaInfo.file ? lastMediaInfo.file.split(/[\\/]/).pop() : (lastMediaInfo.kind === 'image' ? 'imagen.png' : 'video.mp4');
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    ['closeMediaViewerBtn', 'viewerCloseBtn'].forEach(id => {
      $(id).addEventListener('click', () => $('mediaViewerModal').classList.add('hidden'));
    });
    $('mediaViewerModal').addEventListener('click', (e) => {
      if (e.target === $('mediaViewerModal')) $('mediaViewerModal').classList.add('hidden');
    });

    // Refresh suggestions
    $('refreshSuggestionsBtn').addEventListener('click', () => {
      renderWritingSuggestions();
      syncEditorUI();
      toast('Sugerencias actualizadas.');
    });

    // Export modal
    $('closeExportModalBtn').addEventListener('click', () => $('exportModal').classList.add('hidden'));
    $('exportModal').addEventListener('click', (e) => { if (e.target === $('exportModal')) $('exportModal').classList.add('hidden'); });
    ['modalAiSelect', 'modalPromptInput', 'includeProblemsCheck', 'includeFileNameCheck'].forEach(id => {
      $(id).addEventListener('input', refreshExportPreview);
      $(id).addEventListener('change', refreshExportPreview);
    });
    $('modalCopyBtn').addEventListener('click', async () => {
      const ok = await copyText(buildExportPackage());
      toast(ok ? 'Paquete copiado al portapapeles.' : 'No se pudo copiar automáticamente.');
      log(ok ? 'Paquete para IA copiado.' : 'Error al copiar paquete.', ok ? 'ok' : 'warn');
    });
    $('modalOpenBtn').addEventListener('click', openAiTarget);

    // Settings modal
    $('settingsBtn').addEventListener('click', () => {
      $('fontSizeSelect').value = String(state.fontSize);
      $('wordWrapSelect').value = state.wordWrap;
      $('autoAnalyzeCheck').checked = state.autoAnalyze;
      $('showSuggestionsCheck').checked = state.showSuggestions;
      $('settingsModal').classList.remove('hidden');
    });
    $('closeSettingsModalBtn').addEventListener('click', () => $('settingsModal').classList.add('hidden'));
    $('settingsModal').addEventListener('click', (e) => { if (e.target === $('settingsModal')) $('settingsModal').classList.add('hidden'); });
    $('saveSettingsBtn').addEventListener('click', () => {
      state.fontSize = Number($('fontSizeSelect').value);
      state.wordWrap = $('wordWrapSelect').value;
      state.autoAnalyze = $('autoAnalyzeCheck').checked;
      state.showSuggestions = $('showSuggestionsCheck').checked;
      applyEditorSettings();
      renderWritingSuggestions();
      persist();
      $('settingsModal').classList.add('hidden');
      toast('Ajustes guardados.');
      log('Configuración actualizada.', 'ok');
    });

    // Donaciones
    $('donateBtn').addEventListener('click', () => $('donateModal').classList.remove('hidden'));
    $('closeDonateModalBtn').addEventListener('click', () => $('donateModal').classList.add('hidden'));
    $('donateModal').addEventListener('click', (e) => { if (e.target === $('donateModal')) $('donateModal').classList.add('hidden'); });

    // Menus (simple)
    $('menuFileBtn').addEventListener('click', () => createNewFile());
    $('menuEditBtn').addEventListener('click', () => { editor.focus(); toast('Editor enfocado: escribe o pega tu código.'); });
    $('menuViewBtn').addEventListener('click', () => $('themeToggleBtn').click());
    $('menuHelpBtn').addEventListener('click', () => switchBottom('tips'));

    // Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $('exportModal').classList.add('hidden');
        $('settingsModal').classList.add('hidden');
        $('donateModal').classList.add('hidden');
        $('mediaViewerModal').classList.add('hidden');
      }
    });
  }

  // ---------- Init ----------
  function init() {
    Object.assign(state, loadState());
    applyTheme();
    applyEditorSettings();
    $('favoriteAiSelect').value = state.favoriteAi;
    renderFileList();
    renderTabs();
    renderEditor();
    runAnalysis(false);
    renderWritingSuggestions();
    bindEvents();
    // Latido para que el servidor local siga vivo mientras la ventana esté abierta
    setInterval(() => { fetch('/api/ping').catch(() => {}); }, 5000);
    fetch('/api/ping').catch(() => {});
    log('CodeFix Studio listo. Selecciona un archivo y pulsa Analizar.');
  }

  init();
})();
