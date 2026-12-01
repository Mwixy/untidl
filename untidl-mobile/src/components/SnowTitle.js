// Heavy snow over a title ("Bu Noel Geliyor" / "Coming This Christmas", app/lives.js): the flakes fall over the whole
// screen and pile up on top of each word of the title and along the bottom, and a finger plays with it: flakes swerve
// around it, and swiping through a pile knocks the snow off, which flies the way you swiped and lands again (nothing
// is lost or made: each bit carries what it took). All of it moves on the UI thread (Reanimated: one frame callback
// moves the flakes, the flying bits and the piles; each is a small view that follows it), so it stays smooth. The
// finger is read without taking the touch (onTouchMove), so the buttons and scrolling under the snow still work.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { Text } from './Txt';

const N = 190;   // flakes ("a lot of snow")
const L = 140;   // bits of knocked-off snow flying at once
const COL = 7;   // px per pile column
const WORD_MAX = 34, FLOOR_MAX = 120;
const REACH = 46;

const rnd = (a, b) => a + Math.random() * (b - a);
function newState(w, h) {
  return {
    fx: Array.from({ length: N }, () => rnd(0, w)), fy: Array.from({ length: N }, () => rnd(-h, h)), fr: Array.from({ length: N }, () => rnd(1.2, 3.4)),
    fv: Array.from({ length: N }, () => rnd(36, 90)), fp: Array.from({ length: N }, () => rnd(0, 6.3)), fvx: new Array(N).fill(0),
    lx: new Array(L).fill(-50), ly: new Array(L).fill(-50), lvx: new Array(L).fill(0), lvy: new Array(L).fill(0), la: new Array(L).fill(0), lon: new Array(L).fill(0),
    p: [],
  };
}

function Flake({ s, i }) {
  const style = useAnimatedStyle(() => {
    const r = s.value.fr[i];
    return { width: r * 2, height: r * 2, borderRadius: r, transform: [{ translateX: s.value.fx[i] - r }, { translateY: s.value.fy[i] - r }] };
  });
  return <Animated.View pointerEvents="none" style={[st.flake, style]} />;
}
function Bit({ s, i }) {
  const style = useAnimatedStyle(() => ({ opacity: s.value.lon[i], transform: [{ translateX: s.value.lx[i] - 2 }, { translateY: s.value.ly[i] - 2 }] }));
  return <Animated.View pointerEvents="none" style={[st.bit, style]} />;
}
function Column({ s, k, x, base }) {
  const style = useAnimatedStyle(() => ({ height: Math.max(0, s.value.p[k] || 0) }));
  return <Animated.View pointerEvents="none" style={[st.col, { left: x, bottom: base }, style]} />;
}

/**
 * words: the title's words; titleStyle(i): each word's text style; header: above the title; children: under it (the
 * snow falls over it, but only piles on the words and the bottom).
 */
export default function SnowTitle({ words, titleStyle, children, header }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [row, setRow] = useState(null);
  const [wl, setWl] = useState({});
  const wrap = useRef(null);
  const origin = useRef({ x: 0, y: 0 });
  const s = useSharedValue(newState(400, 800));
  const layout = useSharedValue({ words: [], floor: { off: 0, n: 0 }, w: 0, h: 0 });
  const touch = useSharedValue({ x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, on: false });

  const piles = useMemo(() => {
    if (!box.w || !row || words.some((_, i) => !wl[i])) return null;
    let off = 0;
    const ws = words.map((_, i) => {
      const l = wl[i];
      const x = row.x + l.x + l.w * 0.04, w = l.w * 0.92, n = Math.max(1, Math.floor(w / COL));
      const o = { x, y: row.y + l.y + l.h * 0.18, w: n * COL, n, off };
      off += n;
      return o;
    });
    const fn = Math.ceil(box.w / COL);
    return { words: ws, floor: { off, n: fn }, total: off + fn };
  }, [box, row, wl, words]);

  useEffect(() => {
    if (!piles) return;
    const st0 = newState(box.w, box.h);
    st0.p = new Array(piles.total).fill(0);
    s.value = st0;
    layout.value = { words: piles.words, floor: piles.floor, w: box.w, h: box.h };
  }, [piles]); // eslint-disable-line react-hooks/exhaustive-deps

  // the finger (read on the JS side, without taking the touch away from the buttons under it)
  const onTouch = (e) => {
    const p = e.nativeEvent.touches?.[0] || e.nativeEvent;
    const x = p.pageX - origin.current.x, y = p.pageY - origin.current.y, now = Date.now();
    const o = touch.value;
    const dt = Math.max(8, now - o.t) / 1000;
    touch.value = o.on ? { x, y, vx: o.vx * 0.4 + ((x - o.x) / dt) * 0.6, vy: o.vy * 0.4 + ((y - o.y) / dt) * 0.6, t: now, on: true } : { x, y, vx: 0, vy: 0, t: now, on: true };
  };
  const onTouchEnd = () => { touch.value = { ...touch.value, on: false, x: -1e4, y: -1e4 }; };

  useFrameCallback((f) => {
    'worklet';
    const Lo = layout.value;
    if (!Lo.w) return;
    const dt = Math.min(0.05, (f.timeSincePreviousFrame || 16) / 1000);
    const T = touch.value;
    s.modify((x) => {
      'worklet';
      const p = x.p;
      // which pile a point is falling onto (and that pile's columns and limit)
      const landOn = (fx, yPrev, fy) => {
        for (let j = 0; j < Lo.words.length; j++) {
          const wd = Lo.words[j];
          if (fx < wd.x || fx >= wd.x + wd.w) continue;
          const k = wd.off + Math.min(wd.n - 1, Math.floor((fx - wd.x) / COL));
          const top = wd.y - (p[k] || 0);
          if (yPrev <= top && fy >= top) return [k, wd.off, wd.off + wd.n - 1, WORD_MAX];
        }
        const k = Lo.floor.off + Math.max(0, Math.min(Lo.floor.n - 1, Math.floor(fx / COL)));
        if (fy >= Lo.h - (p[k] || 0)) return [k, Lo.floor.off, Lo.floor.off + Lo.floor.n - 1, FLOOR_MAX];
        return null;
      };
      const put = (hit, amt) => {
        const [k, lo, hi, max] = hit;
        p[k] = Math.min(max, (p[k] || 0) + amt * 0.6);
        if (k - 1 >= lo) p[k - 1] = Math.min(max, (p[k - 1] || 0) + amt * 0.2);
        if (k + 1 <= hi) p[k + 1] = Math.min(max, (p[k + 1] || 0) + amt * 0.2);
      };
      // a swipe through a pile: snow off it, thrown the way the finger went
      const speed = Math.sqrt(T.vx * T.vx + T.vy * T.vy);
      if (T.on && speed > 40) {
        const sweep = (off, n, baseX, baseY, isFloor) => {
          for (let c = 0; c < n; c++) {
            const k = off + c;
            if ((p[k] || 0) < 0.5) continue;
            const cx = baseX + c * COL + COL / 2, cy = baseY - p[k];
            const dy = T.y > cy && T.y <= baseY ? 0 : cy - T.y;
            const d = Math.sqrt((cx - T.x) * (cx - T.x) + dy * dy);
            const reach = isFloor ? REACH * 1.3 : REACH;
            if (d > reach) continue;
            const take = Math.min(p[k], (1 - d / reach) * Math.min(5, speed / 160));
            // a free slot for it (a full pool: it stays in the pile)
            let slot = -1;
            for (let q = 0; q < L; q++) if (!x.lon[q]) { slot = q; break; }
            if (slot < 0) return;
            p[k] -= take;
            x.lon[slot] = 1; x.la[slot] = take;
            x.lx[slot] = cx; x.ly[slot] = cy - 2;
            x.lvx[slot] = T.vx * (0.4 + Math.random() * 0.5) + (Math.random() - 0.5) * 70;
            x.lvy[slot] = Math.min(isFloor ? -170 : -70, T.vy * 0.6) - Math.random() * (isFloor ? 260 : 150);
          }
        };
        for (let j = 0; j < Lo.words.length; j++) { const wd = Lo.words[j]; sweep(wd.off, wd.n, wd.x, wd.y, false); }
        sweep(Lo.floor.off, Lo.floor.n, 0, Lo.h, true);
      }
      // the flakes (pushed aside by the finger)
      for (let i = 0; i < N; i++) {
        const yPrev = x.fy[i];
        if (T.on) {
          const dx = x.fx[i] - T.x, dy = x.fy[i] - T.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 70 && d > 0.1) x.fvx[i] += (dx / d) * (1 - d / 70) * 1500 * dt + T.vx * 0.02;
        }
        x.fvx[i] *= 0.94;
        x.fp[i] += dt * 1.4;
        x.fx[i] += (Math.sin(x.fp[i]) * 14 + x.fvx[i]) * dt;
        x.fy[i] += x.fv[i] * dt;
        if (x.fx[i] < -6) x.fx[i] = Lo.w + 5; else if (x.fx[i] > Lo.w + 6) x.fx[i] = -5;
        const hit = landOn(x.fx[i], yPrev, x.fy[i]);
        if (hit || x.fy[i] > Lo.h + 6) {
          if (hit) put(hit, x.fr[i] * 0.9);
          x.fx[i] = Math.random() * Lo.w;
          x.fy[i] = -10 - Math.random() * 60;
          x.fvx[i] = 0;
        }
      }
      // the knocked-off bits: thrown, then they fall and land again with what they carry
      for (let q = 0; q < L; q++) {
        if (!x.lon[q]) continue;
        const yPrev = x.ly[q];
        x.lvy[q] += 650 * dt; x.lvx[q] *= 0.985;
        x.lx[q] += x.lvx[q] * dt; x.ly[q] += x.lvy[q] * dt;
        if (x.lx[q] < 0 || x.lx[q] > Lo.w) { x.lvx[q] *= -0.4; x.lx[q] = Math.max(0, Math.min(Lo.w - 1, x.lx[q])); }
        const hit = x.lvy[q] > 0 ? landOn(x.lx[q], yPrev, x.ly[q]) : null;
        if (hit) { put(hit, x.la[q]); x.lon[q] = 0; } else if (x.ly[q] > Lo.h + 10) x.lon[q] = 0;
      }
      // settle each pile (no needles); the ends of a word's pile stay low (snow slides off a ledge)
      const smooth = (a, b) => { for (let k = a + 1; k <= b; k++) { const d = p[k] - p[k - 1]; if (Math.abs(d) > 2) { const m = d * 0.3; p[k] -= m; p[k - 1] += m; } } };
      for (let j = 0; j < Lo.words.length; j++) {
        const wd = Lo.words[j];
        smooth(wd.off, wd.off + wd.n - 1);
        for (let e = 0; e < Math.min(3, wd.n); e++) { const cap = (e + 1) * 4; if (p[wd.off + e] > cap) p[wd.off + e] = cap; if (p[wd.off + wd.n - 1 - e] > cap) p[wd.off + wd.n - 1 - e] = cap; }
      }
      smooth(Lo.floor.off, Lo.floor.off + Lo.floor.n - 1);
      return x;
    });
    if (T.on) touch.value = { ...T, vx: T.vx * 0.9, vy: T.vy * 0.9 };
  });

  return (
    <View ref={wrap} style={st.wrap}
      onLayout={(e) => { setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) }); wrap.current?.measureInWindow?.((x, y) => { origin.current = { x, y }; }); }}
      onTouchStart={onTouch} onTouchMove={onTouch} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
      {header}
      <View style={st.row} onLayout={(e) => setRow({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}>
        {words.map((w, i) => (
          <Text key={w + i} style={titleStyle(i)} onLayout={(e) => { const l = e.nativeEvent.layout; setWl((o) => (o[i] && Math.abs(o[i].x - l.x) < 1 && Math.abs(o[i].y - l.y) < 1 && Math.abs(o[i].w - l.width) < 1 ? o : { ...o, [i]: { x: l.x, y: l.y, w: l.width, h: l.height } })); }}>{w}</Text>
        ))}
      </View>
      {children}
      {piles ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {piles.words.map((wd) => Array.from({ length: wd.n }, (_, c) => <Column key={`w${wd.off + c}`} s={s} k={wd.off + c} x={wd.x + c * COL} base={box.h - wd.y} />))}
          {Array.from({ length: piles.floor.n }, (_, c) => <Column key={`f${c}`} s={s} k={piles.floor.off + c} x={c * COL} base={0} />)}
          {Array.from({ length: N }, (_, i) => <Flake key={i} s={s} i={i} />)}
          {Array.from({ length: L }, (_, i) => <Bit key={`b${i}`} s={s} i={i} />)}
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, paddingHorizontal: 18 },
  flake: { position: 'absolute', left: 0, top: 0, backgroundColor: 'rgba(255,255,255,0.9)' },
  bit: { position: 'absolute', left: 0, top: 0, width: 4, height: 4, borderRadius: 2, backgroundColor: '#fff' },
  col: { position: 'absolute', width: COL + 2, marginLeft: -1, backgroundColor: '#fff', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
