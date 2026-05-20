import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { buildHtml, hasMath } from "./MathTextUtils";

interface MathTextProps {
  text: string;
  color?: string;
  fontSize?: number;
  fontFamily?: string;
}

export function MathText({ text, color = "#fff", fontSize = 15, fontFamily }: MathTextProps) {
  const [height, setHeight] = useState(fontSize * 2.2);
  const needsMath = useMemo(() => hasMath(text), [text]);
  const html = useMemo(
    () => (needsMath ? buildHtml(text, color, fontSize) : ""),
    [needsMath, text, color, fontSize]
  );

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!needsMath) return;
    const handler = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (typeof data.height === "number" && data.height > 0) {
          setHeight(data.height + 6);
        }
      } catch {}
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [needsMath, html]);

  if (!needsMath) {
    return (
      <Text style={[styles.plain, { color, fontSize, fontFamily }]}>
        {text}
      </Text>
    );
  }

  return (
    <View style={{ height: Math.max(height, fontSize * 2.2), width: "100%" }}>
      {React.createElement("iframe", {
        ref: iframeRef,
        srcDoc: html,
        style: {
          width: "100%",
          height: "100%",
          border: "none",
          background: "transparent",
          display: "block",
        },
        sandbox: "allow-scripts",
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  plain: { lineHeight: 24 },
});
