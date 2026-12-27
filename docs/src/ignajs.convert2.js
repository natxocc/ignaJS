// ignajs.convert2.js

const names = ['div', 'button', 'span', 'p', 'a', 'input', 'ul', 'li', 'ol', 'img', 'script', 'style', 'h', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

function ignajs2html(code) {
    const BOOL = new Set(["allowfullscreen", "async", "autofocus", "autoplay", "checked", "controls", "default", "defer", "disabled", "formnovalidate", "hidden", "ismap", "itemscope", "loop", "multiple", "muted", "novalidate", "open", "playsinline", "readonly", "required", "reversed", "selected", "truespeed"]);

    const build = (tag, args) => {
        let props = {}, children = [];
        if (args.length && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0]) && !(args[0] instanceof Node)) {
            props = args[0];
            children = args.slice(1);
        } else {
            children = args;
        }
        return { tag, props, children };
    };

    const scope = {};
    for (const n of names) scope[n] = (...args) => build(n, args);

    let root;
    try {
        const fn = new Function(...names, `return (${code});`);
        root = fn(...names.map(n => scope[n]));
    } catch (e) {
        return "Error: " + e.message;
    }

    const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const ser = (node) => {
        if (node == null || node === false || node === true) return '';
        if (typeof node === 'function') return '';
        if (typeof node === 'object' && node.tag) {
            const attrs = [];
            for (const [k, v] of Object.entries(node.props)) {
                if (v === undefined || v === null || v === false) continue;
                if (typeof v === 'function') continue;
                const name = k.toLowerCase();
                if (BOOL.has(name)) { attrs.push(name); continue; }
                if (/^on/i.test(name)) { attrs.push(`${name}="() => { /* handler */ }"`); continue; }
                attrs.push(`${name}="${esc(v)}"`);
            }
            const inner = node.children.map(ser).join('');
            return `<${node.tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>${inner}</${node.tag}>`;
        }
        return esc(node);
    };

    return ser(root);
}

const converter = () => {
    const { signal } = window.ignaJS;

    const inS = signal(`div({ class: 'app' },
  h1({ class: 'title' }, 'Hello ignaJS'),
  button({ onclick: () => alert('clicked') }, 'Click me')
)`);

    let frame;

    const render = () => {
        if (!frame) return;
        let html;
        try {
            html = ignajs2html(inS());
        } catch (e) {
            html = "Error: " + e.message;
        }
        frame.srcdoc = `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"></head>
            <body style="margin:0;padding:10px;font-family:sans-serif">
            ${html || ''}
            </body>
            </html>
        `;
    };

    const clearAll = () => {
        inS("");
        render();
    };

    const txS = "width:100%;height:220px;padding:10px;border:1px solid #ccc;border-radius:4px;font-family:monospace;font-size:14px;box-sizing:border-box;resize:vertical";
    const btS = "padding:8px 16px;border:none;border-radius:4px;cursor:pointer;margin-right:8px;font-size:14px";

    return div({ style: "margin:20px auto;font-family:sans-serif" },
        h1("ignaJS → Live Preview"),
        div({ style: "margin-bottom:10px" },
            span({ style: "opacity:0.7;font-size:13px" }, "Escribe código ignaJS a la izquierda y mira el resultado en vivo.")
        ),
        div({ style: "display:flex;gap:10px" },
            button({ style: btS + ";background:#3b82f6;color:#fff", onclick: render }, "Render"),
            button({ style: btS + ";background:#d1d5db", onclick: clearAll }, "Clear")
        ),
        div({ style: "display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:15px;width:100%" },
            div({ style: "border:1px solid #ccc;border-radius:8px;padding:10px;display:flex;flex-direction:column" },
                label({ style: "font-weight:bold;margin-bottom:8px" }, "ignaJS"),
                textarea({
                    style: txS,
                    placeholder: "div({ class: 'app' }, h1('Hello'))",
                    value: inS,
                    oninput: e => { inS(e.target.value); render(); }
                })
            ),
            div({ style: "border:1px solid #ccc;border-radius:8px;padding:10px;display:flex;flex-direction:column" },
                label({ style: "font-weight:bold;margin-bottom:8px" }, "Live Preview"),
                iframe({
                    style: "flex:1;width:100%;border:1px solid #e2e8f0;border-radius:4px;background:white;",
                    ref: el => { frame = el; },
                    sandbox: "allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
                })
            )
        )
    );
};

window.ignajs2html = ignajs2html;
window.converter2 = converter;
