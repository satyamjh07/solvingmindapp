import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { buildHtml, hasMath } from "./MathTextUtils";

interface MathTextProps {
  text: string;
  color?: string;
  fontSize?: number;
  fontFamily?: string;
}

export function MathText({ text, color = "#fff", fontSize = 15, fontFamily }: MathTextProps) {
  const [webHeight, setWebHeight] = useState(fontSize * 1.8);
  const needsMath = useMemo(() => hasMath(text), [text]);
  const html = useMemo(
    () => (needsMath ? buildHtml(text, color, fontSize) : ""),
    [needsMath, text, color, fontSize]
  );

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
