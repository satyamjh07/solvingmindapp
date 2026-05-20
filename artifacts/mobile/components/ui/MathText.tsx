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
 * Split raw LaTeX text into math segments ($$..$$, $..$, \[..\], \(..\))
 * and plain-text segments. Plain segments get HTML-escaped and have LaTeX
 * text-mode commands converted to HTML.  Math segments are kept verbatim
 * so KaTeX auto-render can process them.
 */
function processLatexText(raw: string): string {
  // Match display math ($$...$$) before inline ($...$) to avoid double-match.
  // Also match \[...\] and \(...\) display/inline forms.
  const mathRe =
    /(\$\$[\s\S]*?\$\$|\$[^$\n]*?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;

  const segs: { math: boolean; content: string }[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = mathRe.exec(raw)) !== null) {
    if (m.index > last) segs.push({ math: false, content: raw.slice(last, m.index) });
    segs.push({ math: true, content: m[0] });
    last = m.index + m[0].length;
  }
  if (last < raw.length) segs.push({ math: false, content: raw.slice(last) });

  return segs
    .map(({ math, content }) => {
      if (math) {
        // Only escape HTML-special chars so KaTeX receives the right text
        return content
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
      }

      // --- Plain-text segment ---
      let t = content;

      // 1. HTML-escape
      t = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

      // 2. LaTeX text-mode commands → HTML equivalents
      // Use a loop so nested content (like "bold text with $math$") still works
      t = t.replace(/\\textbf\{([^}]*)\}/g, "<strong>$1</strong>");
      t = t.replace(/\\textit\{([^}]*)\}/g, "<em>$1</em>");
      t = t.replace(/\\underline\{([^}]*)\}/g, "<u>$1</u>");
      t = t.replace(/\\text\{([^}]*)\}/g, "$1");

      // 3. LaTeX line-break \\ → <br>
      t = t.replace(/\\\\/g, "<br>");

      // 4. Bullet list markers  "* item"
      t = t.replace(
        /^[\t ]*\*[\t ]+(.+)$/gm,
        '<span style="display:block;padding-left:14px;margin:2px 0">• $1</span>'
      );

      // 5. Paragraph / line breaks
      t = t.replace(/\n{2,}/g, '</p><p style="margin:6px 0 0">');
      t = t.replace(/\n/g, "<br>");

      return t;
    })
    .join("");
}

function buildHtml(text: string, color: string, fontSize: number): string {
  const body = processLatexText(text);

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"
  onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:'\\\\(',right:'\\\\)',display:false},{left:'\\\\[',right:'\\\\]',display:true}],throwOnError:false});
  function sendHeight(){var h=document.body.scrollHeight||document.body.offsetHeight;window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({height:h}));}
  setTimeout(sendHeight,250);setTimeout(sendHeight,700);
"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html{height:auto}
  body{background:transparent;font-size:${fontSize}px;color:${color};font-family:-apple-system,system-ui,sans-serif;line-height:1.55;word-wrap:break-word;overflow-wrap:break-word;padding:2px 0}
  p{margin:0}
  strong{font-weight:700}
  em{font-style:italic}
  .katex{font-size:1em}
  .katex-display{margin:6px 0;overflow-x:auto;overflow-y:hidden}
</style>
</head>
<body><p>${body}</p></body>
</html>`;
}

export function MathText({ text, color = "#fff", fontSize = 15, fontFamily }: MathTextProps) {
  const [webHeight, setWebHeight] = useState(fontSize * 1.8);
  const needsMath = useMemo(() => hasMath(text), [text]);
  const html = useMemo(
    () => (needsMath ? buildHtml(text, color, fontSize) : ""),
    [needsMath, text, color, fontSize]
  );

  if (!needsMath || Platform.OS === "web") {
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
