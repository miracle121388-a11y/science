// Serialized into a blob Worker created by an opaque-origin, network-disabled iframe.
export function labWorker() {
  self.onmessage = async (event) => {
    const {files, roots, code} = event.data;
    const bytes = new Map(files);
    const base = 'https://runtime.invalid/v0.27.7/';
    function asset(url) {
      const target = new URL(typeof url === 'string' ? url : (url.url ?? url.toString()), base);
      const name = target.pathname.slice(target.pathname.lastIndexOf('/') + 1);
      if (target.origin !== 'https://runtime.invalid' || !bytes.has(name))
        throw Error('隔离环境没有此依赖：' + name);
      return [name, bytes.get(name)];
    }
    const say = (type, text) => self.postMessage({type, text: String(text).slice(0, 16000)});
    try {
      // All assets were retrieved and SHA-256 checked by the host before the frame was started.
      self.fetch = async (url) => {
        const [name, data] = asset(url);
        return new Response(data, {
          headers: {
            'Content-Type': name.endsWith('.wasm')
              ? 'application/wasm'
              : name.endsWith('.json')
                ? 'application/json'
                : 'application/octet-stream',
          },
        });
      };
      const nativeImport = self.importScripts.bind(self);
      self.importScripts = (...urls) => {
        for (const url of urls) {
          const [name, buffer] = asset(url);
          if (!['pyodide.js', 'pyodide.asm.js'].includes(name)) throw Error('不支持的运行模块');
          const blob = URL.createObjectURL(new Blob([buffer], {type: 'text/javascript'}));
          try {
            nativeImport(blob);
          } finally {
            URL.revokeObjectURL(blob);
          }
        }
      };
      say('status', '初始化 Python 3.12…');
      self.importScripts(base + 'pyodide.js');
      const py = await self.loadPyodide({
        indexURL: base,
        env: {MPLBACKEND: 'Agg', MPLCONFIGDIR: '/tmp/matplotlib'},
      });
      if (roots.length) {
        say('status', '载入 ' + roots.join('、') + '…');
        await py.loadPackage(roots, {
          messageCallback: () => {},
          errorCallback: (msg) => say('stderr', msg),
        });
      }
      // Limit output in the worker before large buffers can reach the app.
      let chars = 0,
        lines = 0;
      const stream = (type) => (line) => {
        if (chars >= 160000 || lines >= 1500) return;
        const s = String(line).slice(0, 16000);
        chars += s.length;
        lines++;
        say(type, s);
        if (chars >= 160000 || lines >= 1500) say('stderr', '已达到本次文本输出上限。');
      };
      py.setStdout({batched: stream('stdout')});
      py.setStderr({batched: stream('stderr')});
      say('status', '正在运行代码…');
      const value = await py.runPythonAsync(code);
      if (value != null) {
        try {
          say('stdout', String(value));
        } finally {
          value.destroy?.();
        }
      }
      if (roots.includes('matplotlib')) {
        const plots =
          await py.runPythonAsync(`import io as _io, base64 as _b64, json as _json, sys as _sys
def _render_lab_figures():
    plt = _sys.modules.get('matplotlib.pyplot')
    images = []
    if plt is not None:
        for n in plt.get_fignums()[:6]:
            stream = _io.BytesIO()
            plt.figure(n).savefig(stream, format='png', dpi=105)
            if stream.tell() <= 5000000:
                images.append(_b64.b64encode(stream.getvalue()).decode('ascii'))
    return images
_json.dumps(_render_lab_figures())`);
        for (const data of JSON.parse(plots)) self.postMessage({type: 'figure', data});
      }
      say('done', '运行完成');
    } catch (error) {
      say('error', error?.message || error);
    }
  };
}
