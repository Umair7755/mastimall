import { ClipOp, PaintStyle, Skia, TileMode } from "@shopify/react-native-skia";

/**
 * A small Canvas 2D drawing context on top of a Skia canvas, so the shared game core (./core), which is
 * written against the browser's canvas API, draws in the app exactly as it does on the website.
 *
 * Covers what the core uses: paths (moveTo, lineTo, quadraticCurveTo, arc, ellipse, rect, roundRect,
 * closePath), fill / stroke, fillRect, linear gradients, text, save / restore, translate / rotate / scale,
 * globalAlpha, clip. Like the games, a path is drawn with the transform in force when fill() / stroke()
 * is called (the core never changes the transform halfway through a path).
 */

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

const colorCache = new Map();
function color(value) {
  let found = colorCache.get(value);
  if (!found) {
    if (colorCache.size > 400) colorCache.clear();
    found = Skia.Color(value);
    colorCache.set(value, found);
  }
  return found;
}

class Gradient {
  constructor(x0, y0, x1, y1) {
    this.from = { x: x0, y: y0 };
    this.to = { x: x1, y: y1 };
    this.stops = [];
    this.shader = null;
  }

  addColorStop(offset, value) {
    this.stops.push([offset, value]);
    this.shader = null;
  }

  toShader() {
    if (!this.shader) {
      const stops = [...this.stops].sort((a, b) => a[0] - b[0]);
      this.shader = Skia.Shader.MakeLinearGradient(
        this.from,
        this.to,
        stops.map((stop) => color(stop[1])),
        stops.map((stop) => stop[0]),
        TileMode.Clamp
      );
    }
    return this.shader;
  }
}

/** Canvas arc sweep (radians → degrees), with the browser's rules for clockwise / anticlockwise. */
function sweepOf(start, end, anticlockwise) {
  let sweep = end - start;
  if (!anticlockwise) {
    if (sweep >= TAU) return 360;
    sweep = ((sweep % TAU) + TAU) % TAU;
  } else {
    if (sweep <= -TAU) return -360;
    sweep = -((((-sweep) % TAU) + TAU) % TAU);
  }
  return sweep * DEG;
}

/**
 * fonts: { get(size) → SkFont | null } (the app passes Fredoka Bold).
 * Returns a context object with the Canvas 2D calls; call `bind(skCanvas)` before drawing each frame.
 */
export function createSkia2d(fonts) {
  const fillPaint = Skia.Paint();
  fillPaint.setAntiAlias(true);
  fillPaint.setStyle(PaintStyle.Fill);
  const strokePaint = Skia.Paint();
  strokePaint.setAntiAlias(true);
  strokePaint.setStyle(PaintStyle.Stroke);

  let canvas = null;
  let path = Skia.PathBuilder.Make();
  let hasPoint = false;
  let stack = [];
  let style = { fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, globalAlpha: 1, font: "16px sans-serif", textAlign: "start" };

  function paintFor(paint, value) {
    if (value instanceof Gradient) {
      paint.setShader(value.toShader());
      paint.setColor(color("#000000"));
      paint.setAlphaf(style.globalAlpha);
    } else {
      paint.setShader(null);
      paint.setColor(color(value));
      paint.setAlphaf(paint.getAlphaf() * style.globalAlpha);
    }
    return paint;
  }

  function fontSize() {
    const match = /(\d+(?:\.\d+)?)px/.exec(style.font);
    return match ? Number(match[1]) : 16;
  }

  function textX(font, text, x) {
    if (style.textAlign !== "center" && style.textAlign !== "right" && style.textAlign !== "end") return x;
    const width = font.getTextWidth(text);
    return style.textAlign === "center" ? x - width / 2 : x - width;
  }

  function addArc(cx, cy, rx, ry, start, sweep) {
    const oval = { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 };
    const startDeg = start * DEG;
    if (Math.abs(sweep) >= 360) {
      // Skia drops a full 360° arc: draw it as two halves, joined to the current point like the browser.
      const half = sweep > 0 ? 180 : -180;
      path.arcToOval(oval, startDeg, half, false);
      path.arcToOval(oval, startDeg + half, half, false);
    } else {
      path.arcToOval(oval, startDeg, sweep, false);
    }
    hasPoint = true;
  }

  const g = {
    bind(skCanvas) {
      canvas = skCanvas;
      stack = [];
      path = Skia.PathBuilder.Make();
      hasPoint = false;
    },

    get fillStyle() {
      return style.fillStyle;
    },
    set fillStyle(value) {
      style.fillStyle = value;
    },
    get strokeStyle() {
      return style.strokeStyle;
    },
    set strokeStyle(value) {
      style.strokeStyle = value;
    },
    get lineWidth() {
      return style.lineWidth;
    },
    set lineWidth(value) {
      style.lineWidth = value;
    },
    get globalAlpha() {
      return style.globalAlpha;
    },
    set globalAlpha(value) {
      style.globalAlpha = Math.max(0, Math.min(1, Number(value) || 0));
    },
    get font() {
      return style.font;
    },
    set font(value) {
      style.font = value;
    },
    get textAlign() {
      return style.textAlign;
    },
    set textAlign(value) {
      style.textAlign = value;
    },

    save() {
      stack.push({ ...style });
      canvas.save();
    },
    restore() {
      if (stack.length) style = stack.pop();
      canvas.restore();
    },
    translate(x, y) {
      canvas.translate(x, y);
    },
    rotate(radians) {
      canvas.rotate(radians * DEG, 0, 0);
    },
    scale(x, y) {
      canvas.scale(x, y);
    },

    beginPath() {
      path = Skia.PathBuilder.Make();
      hasPoint = false;
    },
    closePath() {
      if (hasPoint) path.close();
    },
    moveTo(x, y) {
      path.moveTo(x, y);
      hasPoint = true;
    },
    lineTo(x, y) {
      if (hasPoint) path.lineTo(x, y);
      else path.moveTo(x, y);
      hasPoint = true;
    },
    quadraticCurveTo(cx, cy, x, y) {
      if (!hasPoint) path.moveTo(cx, cy);
      path.quadTo(cx, cy, x, y);
      hasPoint = true;
    },
    arc(x, y, r, start, end, anticlockwise = false) {
      addArc(x, y, r, r, start, sweepOf(start, end, anticlockwise));
    },
    ellipse(x, y, rx, ry, rotation, start, end, anticlockwise = false) {
      if (!rotation) {
        addArc(x, y, rx, ry, start, sweepOf(start, end, anticlockwise));
        return;
      }
      // Rotated ellipse (only small highlights use it): trace it point by point.
      const sweep = sweepOf(start, end, anticlockwise) / DEG;
      const steps = 28;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      for (let i = 0; i <= steps; i += 1) {
        const t = start + (sweep * i) / steps;
        const px = Math.cos(t) * rx;
        const py = Math.sin(t) * ry;
        g.lineTo(x + px * cos - py * sin, y + px * sin + py * cos);
      }
    },
    rect(x, y, w, h) {
      path.addRect({ x, y, width: w, height: h });
      hasPoint = true;
    },
    roundRect(x, y, w, h, r = 0) {
      const radius = Math.max(0, Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
      path.addRRect({ rect: { x, y, width: w, height: h }, rx: radius, ry: radius });
      hasPoint = true;
    },
    fill() {
      canvas.drawPath(path.build(), paintFor(fillPaint, style.fillStyle));
    },
    stroke() {
      strokePaint.setStrokeWidth(style.lineWidth);
      canvas.drawPath(path.build(), paintFor(strokePaint, style.strokeStyle));
    },
    clip() {
      canvas.clipPath(path.build(), ClipOp.Intersect, true);
    },

    fillRect(x, y, w, h) {
      canvas.drawRect({ x, y, width: w, height: h }, paintFor(fillPaint, style.fillStyle));
    },
    clearRect() {},

    createLinearGradient(x0, y0, x1, y1) {
      return new Gradient(x0, y0, x1, y1);
    },

    fillText(text, x, y) {
      const font = fonts?.get(fontSize());
      if (!font) return;
      canvas.drawText(String(text), textX(font, String(text), x), y, paintFor(fillPaint, style.fillStyle), font);
    },
    strokeText(text, x, y) {
      const font = fonts?.get(fontSize());
      if (!font) return;
      strokePaint.setStrokeWidth(style.lineWidth);
      canvas.drawText(String(text), textX(font, String(text), x), y, paintFor(strokePaint, style.strokeStyle), font);
    },
  };
  return g;
}
