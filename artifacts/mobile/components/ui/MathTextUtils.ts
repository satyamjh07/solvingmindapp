export function hasMath(text: string): boolean {
  return /\$[^$]+\$/.test(text) || /\\[a-zA-Z{([]/.test(text);
}

/**
 * Build an HTML page that renders LaTeX via KaTeX.
 *
 * Strategy:
 *  1. Extract math blocks ($$...$$  then  $...$) into indexed sentinels so
 *     they are never touched by plain-text post-processing.
 *  2. HTML-escape the remaining plain text.
 *  3. Convert LaTeX text-mode commands (\textbf, \textit, …) → HTML.
 *  4. Convert line-break markers (\\, \n) → <br>.
 *  5. Restore the math sentinels with only &<> safety-escaping applied.
 *  6. Wrap in a minimal KaTeX auto-render page.
 *
 *  The sendHeight script supports both react-native-webview (native) and
 *  window.parent.postMessage (web iframe), so the same HTML works for both.
 */
export function buildHtml(text: string, color: string, fontSize: number): string {
  const mathStore: string[] = [];
  const S = "\x02M";
  const E = "\x02";

  let body = text;

  body = body.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
    mathStore.push(m); return `${S}${mathStore.length - 1}${E}`;
  });
  body = body.replace(/\$[^$\n]*?\$/g, (m) => {
    mathStore.push(m); return `${S}${mathStore.length - 1}${E}`;
  });
  body = body.replace(/\\\[[\s\S]*?\\\]/g, (m) => {
    mathStore.push(m); return `${S}${mathStore.length - 1}${E}`;
  });
  body = body.replace(/\\\([\s\S]*?\\\)/g, (m) => {
    mathStore.push(m); return `${S}${mathStore.length - 1}${E}`;
  });

  body = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  body = body.replace(/\\textbf\{([^}]*)\}/g, "<strong>$1</strong>");
  body = body.replace(/\\textit\{([^}]*)\}/g, "<em>$1</em>");
  body = body.replace(/\\underline\{([^}]*)\}/g, "<u>$1</u>");
  body = body.replace(/\\text\{([^}]*)\}/g, "$1");

  body = body.replace(/\\\\/g, "<br>");
  body = body.replace(/\n\n+/g, "<br><br>");
  body = body.replace(/\n/g, "<br>");
  body = body.replace(/(^|<br>)\* +/g, "$1\u2022\u202f");

  body = body.replace(
    new RegExp(`${S}(\\d+)${E}`, "g"),
    (_, idx) =>
      mathStore[parseInt(idx)]
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
  );

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"
  onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:'\\\\(',right:'\\\\)',display:false},{left:'\\\\[',right:'\\\\]',display:true}],throwOnError:false});
  function sendHeight(){
    var h=document.body.scrollHeight||document.body.offsetHeight;
    var msg=JSON.stringify({height:h});
    if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(msg);
    else if(window.parent!==window) window.parent.postMessage(msg,'*');
  }
  setTimeout(sendHeight,250);setTimeout(sendHeight,800);
"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:auto}
  body{background:transparent;font-size:${fontSize}px;color:${color};font-family:-apple-system,system-ui,sans-serif;line-height:1.55;word-wrap:break-word;overflow-wrap:break-word;padding:2px 0}
  strong{font-weight:700}
  em{font-style:italic}
  .katex{font-size:1em}
  .katex-display{margin:6px 0;overflow-x:auto;overflow-y:hidden}
</style>
</head>
<body>${body}</body>
</html>`;
}
