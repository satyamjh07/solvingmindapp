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
  return /\$[^$]+\$/.test(text) || /\\[a-zA-Z{(]/.test(text);
}

function buildHtml(text: string, color: string, fontSize: number): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"
  onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:'\\\\(',right:'\\\\)',display:false},{left:'\\\\[',right:'\\\\]',display:true}],throwOnError:false});
  function sendHeight(){var h=document.body.scrollHeight||document.body.offsetHeight;window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({height:h}));}
  setTimeout(sendHeight,200);setTimeout(sendHeight,600);
"></script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html{height:auto}
  body{background:transparent;font-size:${fontSize}px;color:${color};font-family:-apple-system,system-ui,sans-serif;line-height:1.5;word-wrap:break-word;overflow-wrap:break-word;padding:2px 0}
  .katex{font-size:1em}
  .katex-display{margin:4px 0;overflow-x:auto;overflow-y:hidden}
</style>
</head>
<body>${escaped}</body>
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
