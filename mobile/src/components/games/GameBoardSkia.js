import { memo, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Canvas, ClipOp, Picture, Skia, useFont } from "@shopify/react-native-skia";
import { Fredoka_700Bold } from "@expo-google-fonts/fredoka/700Bold";
import { H, W } from "./core/engine";
import { createSkia2d } from "./skia2d";

/**
 * The game board in the app: runs a shared game core (./core) every frame and draws it natively with Skia.
 * The 450 × 700 world is scaled to fit the board. Touch → core.pointerDown / pointerMove / pointerUp.
 * Raw touch events (not the one-finger responder system), so a thumb can hold ◀ ▶ while another finger
 * aims: the board follows the first finger that lands on it.
 */
function GameBoardSkia({ core, paused, style }) {
  const font = useFont(Fredoka_700Bold, 20);
  const [size, setSize] = useState(null);
  const [picture, setPicture] = useState(null);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const finger = useRef(null); // { id, ox, oy }: the board finger and where the board sits on the page
  const boardRef = useRef(null);
  const origin = useRef({ x: 0, y: 0 }); // the board's place on screen (measured)

  const fit = useMemo(() => {
    if (!size) return null;
    const scale = Math.min(size.width / W, size.height / H);
    return { scale, offX: (size.width - W * scale) / 2, offY: (size.height - H * scale) / 2, ...size };
  }, [size]);

  const fonts = useMemo(
    () => ({
      get(px) {
        if (!font) return null;
        font.setSize(px);
        return font;
      },
    }),
    [font]
  );
  const g = useMemo(() => createSkia2d(fonts), [fonts]);

  useEffect(() => {
    if (!core || !fit) return undefined;
    let frame = 0;
    let last = 0;
    let alive = true;
    const bounds = { x: 0, y: 0, width: fit.width, height: fit.height };
    const world = { x: 0, y: 0, width: W, height: H };
    function tick(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      if (!pausedRef.current) core.update(dt);
      const recorder = Skia.PictureRecorder();
      const canvas = recorder.beginRecording(bounds);
      canvas.translate(fit.offX, fit.offY);
      canvas.scale(fit.scale, fit.scale);
      canvas.clipRect(world, ClipOp.Intersect, true);
      g.bind(canvas);
      core.draw(g);
      setPicture(recorder.finishRecordingAsPicture());
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [core, fit, g]);

  // Pausing lets go of the board finger.
  useEffect(() => {
    if (paused && finger.current) {
      finger.current = null;
      core?.pointerUp();
    }
  }, [paused, core]);

  const toWorld = (x, y) => ({
    x: (x - (fit?.offX || 0)) / (fit?.scale || 1),
    y: (y - (fit?.offY || 0)) / (fit?.scale || 1),
  });

  function measure() {
    boardRef.current?.measureInWindow?.((x, y) => {
      if (Number.isFinite(x) && Number.isFinite(y)) origin.current = { x, y };
    });
  }

  function changed(event) {
    const list = event.nativeEvent.changedTouches;
    return list && list.length ? Array.from(list) : [event.nativeEvent];
  }

  function onTouchStart(event) {
    if (pausedRef.current || finger.current || !core) return;
    const touch = changed(event)[0];
    // Where the board sits on the page: pageX − locationX when the touch carries locationX (phones),
    // else the measured position (web touches). Later moves are read from pageX.
    const local = Number.isFinite(touch.locationX) && Number.isFinite(touch.locationY);
    const ox = local ? touch.pageX - touch.locationX : origin.current.x;
    const oy = local ? touch.pageY - touch.locationY : origin.current.y;
    if (!Number.isFinite(touch.pageX - ox) || !Number.isFinite(touch.pageY - oy)) return;
    finger.current = { id: touch.identifier, ox, oy };
    core.pointerDown(toWorld(touch.pageX - ox, touch.pageY - oy));
    measure();
  }

  function onTouchMove(event) {
    const held = finger.current;
    if (!held || pausedRef.current) return;
    const touch = changed(event).find((item) => item.identifier === held.id);
    if (touch) core?.pointerMove(toWorld(touch.pageX - held.ox, touch.pageY - held.oy));
  }

  function onTouchEnd(event) {
    const held = finger.current;
    if (!held) return;
    if (changed(event).some((item) => item.identifier === held.id)) {
      finger.current = null;
      core?.pointerUp();
    }
  }

  return (
    <View
      ref={boardRef}
      style={[styles.board, style]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width > 0 && height > 0 && (width !== size?.width || height !== size?.height)) setSize({ width, height });
        measure();
      }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {fit ? (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {picture ? <Picture picture={picture} /> : null}
        </Canvas>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, overflow: "hidden" },
});

export default memo(GameBoardSkia);
