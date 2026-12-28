const RUNNER_BOOTSTRAP = `
(async () => {
  parent.postMessage({ type: 'READY' }, '*');
  const MAX = 102400;
  const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js';
  let pyodide = null;
  let pythonLoad = null;
  let runId = null;
  let lines = [];
  let size = 0;
  let finished = false;
  let debug = false;
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

  function info(step, startedAt) {
    if (debug) console.info('[room-python]', step, { durationMs: Math.round(performance.now() - startedAt) });
  }
  function send(type, extra = {}) {
    parent.postMessage({ type, ...extra }, '*');
  }
  function add(value) {
    if (size >= MAX) return;
    const bytes = new TextEncoder().encode(String(value));
    const remaining = MAX - size;
    if (bytes.length > remaining) {
      lines.push(new TextDecoder().decode(bytes.slice(0, remaining)));
      lines.push('(output truncated)');
      size = MAX;
      return;
    }
    size += bytes.length;
    lines.push(String(value));
  }
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = src;
      element.onload = resolve;
      element.onerror = () => reject(new Error('Could not load ' + src + ' (network error or blocked by browser security policy)'));
      document.head.appendChild(element);
    });
  }
  function log(label) {
    return (...args) => add((label ? label + ': ' : '') + args.map((value) => {
      try { return typeof value === 'string' ? value : JSON.stringify(value); }
      catch { return String(value); }
    }).join(' '));
  }
  function finish() {
    if (finished) return;
    finished = true;
    send('RUN_RESULT', { roomRunId: runId, lines: lines.length ? lines.slice() : ['Executed with no output.'], done: true });
  }
  function finishWithError(error) {
    add('Error: ' + (error && error.stack ? error.stack : String(error)));
    finish();
  }
  async function ensurePython() {
    if (pyodide) return pyodide;
    if (pythonLoad) return pythonLoad;
    const startedAt = performance.now();
    pythonLoad = (async () => {
      await loadScript(PYODIDE_URL);
      info('script loaded', startedAt);
      pyodide = await loadPyodide();
      info('runtime ready', startedAt);
      return pyodide;
    })().catch((error) => {
      pyodide = null;
      pythonLoad = null;
      throw error;
    });
    return pythonLoad;
  }
  async function run(data) {
    runId = data.runId;
    lines = [];
    size = 0;
    finished = false;
    debug = Boolean(data.debug);
    window.console.log = log('');
    window.console.warn = log('Warning');
    window.console.error = log('Error');
    try {
      if (data.language === 'Python') {
        const py = await ensurePython();
        const startedAt = performance.now();
        info('run started', startedAt);
        let stdout = '';
        let outSize = 0;
        let truncated = false;
        py.setStdout({ batched: (chunk) => {
          const part = chunk + '\\n';
          const remaining = MAX - outSize;
          if (remaining <= 0) { truncated = true; return; }
          const bytes = new TextEncoder().encode(part);
          if (bytes.length > remaining) {
            stdout += new TextDecoder().decode(bytes.slice(0, remaining));
            outSize = MAX;
            truncated = true;
          } else {
            stdout += part;
            outSize += bytes.length;
          }
        } });
        py.setStderr({ batched: (chunk) => add('Error: ' + chunk) });
        const namespace = py.runPython('dict()');
        try { await py.runPythonAsync(data.code, { globals: namespace }); }
        finally { namespace.destroy(); }
        if (stdout) add(stdout.trimEnd());
        if (truncated) add('(output truncated)');
        info('run finished', startedAt);
      } else if (data.language === 'SQL') {
        await loadScript('/sql-wasm.js');
        const SQL = await initSqlJs({ locateFile: () => '/sql-wasm.wasm' });
        const db = new SQL.Database();
        try {
          for (const result of db.exec(data.code)) {
            add(result.columns.join(' | '));
            for (const row of result.values) add(row.map((value) => value === null ? 'NULL' : String(value)).join(' | '));
          }
        } finally { db.close(); }
      } else {
        let code = data.code;
        if (data.language === 'TypeScript') {
          await loadScript('https://cdn.jsdelivr.net/npm/typescript@5.2.2/lib/typescript.js');
          const result = ts.transpileModule(code, {
            reportDiagnostics: true,
            compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
          });
          const errors = (result.diagnostics || []).filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error);
          if (errors.length) throw new SyntaxError(errors.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\\n')).join('\\n'));
          code = result.outputText;
        }
        await new AsyncFunction(code)();
      }
    } catch (error) {
      finishWithError(error);
      return;
    }
    finish();
  }
  window.addEventListener('error', (event) => {
    if (runId && !finished) finishWithError(event.message || 'Uncaught error');
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (runId && !finished) finishWithError(event.reason || 'Unhandled promise rejection');
  });
  window.addEventListener('message', (event) => {
    if (event.source !== parent || !event.data || typeof event.data !== 'object') return;
    const data = event.data;
    if (data.type === 'LOAD_PYTHON') {
      debug = Boolean(data.debug);
      ensurePython().then(() => send('PYTHON_READY')).catch((error) => {
        send('PYTHON_ERROR', { reason: error instanceof Error ? error.message : String(error) });
      });
      return;
    }
    if (data.type === 'ROOM_RUN') {
      run(data.payload).catch(finishWithError);
    }
  });
})().catch((error) => {
  parent.postMessage({ type: 'BOOT_ERROR', reason: error instanceof Error ? error.message : String(error) }, '*');
});
`;

export function createRunnerFrame(): HTMLIFrameElement {
  if (process.env.NODE_ENV !== 'production') {
    try {
      new Function(RUNNER_BOOTSTRAP);
    } catch (error) {
      console.error('[room-runner] Invalid iframe bootstrap script:', error);
    }
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = 'Isolated code runner';
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0';
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><script>${RUNNER_BOOTSTRAP}</script>`;
  return frame;
}
