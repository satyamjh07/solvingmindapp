import React, { useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

interface MathTextProps {
  text: string;
  color?: string;
  fontSize?: number;
  fontFamily?: string;
}

function hasMath(text: string): boolean {
  return /\$[^$]+\$/.test(text) || /\\[a-zA-Z{([]/.test(text);
}

/**
 * Build an HTML page that renders LaTeX via KaTeX.
 *
 * Strategy:
 *  1. Extract math blocks ($$...$$  then  $...$) into indexed placeholders
 *     so they are never touched by plain-text post-processing.
 *  2. HTML-escape the remaining plain text.
 *  3. Convert LaTeX text-mode commands (\\textbf, \\textit, …) → HTML.
 *  4. Convert line-break markers (\\\\, \\n) → <br>.
 *  5. Restore the math placeholders with only &<> safety-escaping applied.
 *  6. Wrap in a minimal KaTeX auto-render page.
 */
function buildHtml(text: string, color: string, fontSize: number): string {
  const mathStore: string[] = [];
  const SENTINEL = "\x02M";
  const END = "\x02";

  let body = text;

  // -- Step 1: protect math expressions with sentinels --
  // Display math $$...$$ first (must come before inline $...$)
  body = body.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
    mathStore.push(m);
    return `${SENTINEL}${mathStore.length - 1}${END}`;
  });
  // Inline math $...$
  body = body.replace(/\$[^$\n]*?\$/g, (m) => {
    mathStore.push(m);
    return `${SENTINEL}${mathStore.length - 1}${END}`;
  });
  // \[...\] display and \(...\) inline
  body = body.replace(/\\\[[\s\S]*?\\\]/g, (m) => {
    mathStore.push(m);
    return `${SENTINEL}${mathStore.length - 1}${END}`;
  });
  body = body.replace(/\\\([\s\S]*?\\\)/g, (m) => {
    mathStore.push(m);
    return `${SENTINEL}${mathStore.length - 1}${END}`;
  });

  // -- Step 2: HTML-escape the non-math remainder --
  body = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // -- Step 3: LaTeX text-mode commands → HTML --
  body = body.replace(/\\textbf\{([^}]*)\}/g, "<strong>$1</strong>");
  body = body.replace(/\\textit\{([^}]*)\}/g, "<em>$1</em>");
  body = body.replace(/\\underline\{([^}]*)\}/g, "<u>$1</u>");
  // bare \text{} outside math → strip the wrapper, keep content
  body = body.replace(/\\text\{([^}]*)\}/g, "$1");

  // -- Step 4: line breaks --
  body = body.replace(/\\\\/g, "<br>"); // LaTeX \\ line-break
  body = body.replace(/\n\n+/g, "<br><br>");
  body = body.replace(/\n/g, "<br>");

  // bullet list markers "* item" — avoid lookbehind for Hermes compat
  body = body.replace(/(^|<br>)\* +/g, "$1\u2022\u202f");

  // -- Step 5: restore math (only HTML-escape &<> for safety) --
  body = body.replace(
    new RegExp(`${SENTINEL}(\\d+)${END}`, "g"),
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
  function sendHeight(){var h=document.body.scrollHeight||document.body.offsetHeight;window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({height:h}));}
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

export function MathText({ text, color = "#fff", fontSize = 15, fontFamily }: MathTextProps) {
  const [webHeight, setWebHeight] = useState(fontSize * 1.8);
  const needsMath = useMemo(() => hasMath(text), [text]);
  const html = useMemo(
    () => (needsMath ? buildHtml(text, color, fontSize) : ""),
    [needsMath, text, color, fontSize]
  );

  // Plain text fallback (no math commands detected)
  if (!needsMath) {
    return (
      <Text style={[styles.plain, { color, fontSize, fontFamily }]}>
        {text}
      </Text>
    );
  }

  return (
    <View style={{ height: Math.max(webHeight, fontSize * 2.2), width: "100%" }}>
      <WebView
        source={{ html }}
        style={styles.webview}
        scrollEnabled={false}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onMessage={(e) => {
          try {
            const { height } = JSON.parse(e.nativeEvent.data);
            if (height > 0) setWebHeight(height + 6);
          } catch {}
        }}
        javaScriptEnabled
        originWhitelist={["*"]}
        mixedContentMode="always"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  plain: { lineHeight: 24 },
  webview: { backgroundColor: "transparent", flex: 1 },
});
