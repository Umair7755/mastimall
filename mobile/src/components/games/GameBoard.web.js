import { ActivityIndicator, View } from "react-native";
import { WithSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

// The app's web preview only (phones use GameBoard.js): Skia runs on CanvasKit, loaded before the board.
const CANVASKIT = "https://cdn.jsdelivr.net/npm/canvaskit-wasm@0.41.0/bin/full/";

export function GameBoard(props) {
  return (
    <WithSkiaWeb
      getComponent={() => import("./GameBoardSkia")}
      opts={{ locateFile: (file) => `${CANVASKIT}${file}` }}
      fallback={
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color="#ffffff" />
        </View>
      }
      componentProps={props}
    />
  );
}
