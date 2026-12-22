import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { SvgXml } from "react-native-svg";

/** Same payment logos as the website's trust bar (frontend/public/trust). */
const COD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 32" fill="none">
  <rect width="48" height="32" rx="6" fill="#166534"/>
  <rect x="6" y="8" width="36" height="16" rx="2" fill="#BBF7D0"/>
  <circle cx="24" cy="16" r="5" fill="#166534"/>
  <path d="M22.2 16.8h1.1V14.2c0-.5.2-.8.7-.8.3 0 .5.1.6.4l1-.3c-.3-.6-.8-1-1.6-1-.9 0-1.7.5-1.7 1.6v2.7H22.2v1.1h1.1v1.1h1.2v-1.1h.7c1.1 0 1.8-.5 1.8-1.4 0-.8-.5-1.3-1.5-1.3h-1zm1.2 1.1h.7c.4 0 .6.2.6.5s-.2.5-.6.5h-.7v-1z" fill="#BBF7D0"/>
</svg>`;

const IMAGES = {
  jazzcash: require("../../assets/pay/jazzcash.png"),
  easypaisa: require("../../assets/pay/easypaisa.jpg"),
};

/** id: "cod" | "jazzcash" | "easypaisa". A rounded tile; width is 1.5× the height like the website's chips. */
export function PayLogo({ id, height = 20, square = false, radius }) {
  const width = square ? height : Math.round(height * 1.5);
  const r = radius ?? Math.round(height * 0.22);
  const box = { width, height, borderRadius: r };
  if (id === "cod") {
    return (
      <View style={[styles.box, box]}>
        <SvgXml xml={COD_SVG} width={width} height={height} preserveAspectRatio="xMidYMid slice" />
      </View>
    );
  }
  const src = IMAGES[id];
  if (!src) return null;
  return (
    <View style={[styles.box, box, { backgroundColor: id === "jazzcash" ? "#000" : "#fff" }]}>
      <Image source={src} style={{ width, height }} contentFit={id === "jazzcash" ? "cover" : "contain"} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden", alignItems: "center", justifyContent: "center" },
});
