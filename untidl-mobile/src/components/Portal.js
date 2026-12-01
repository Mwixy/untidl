// Sheets and other overlays are drawn here, on top of every screen, instead of in a system pop-up window: a picker
// or the photo library can open from a sheet without one window waiting behind another (that froze the app).
import { Fragment, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

const items = new Map();
let redraw = null;

export function PortalHost() {
  const [, set] = useState(0);
  useEffect(() => { redraw = () => set((x) => x + 1); return () => { redraw = null; }; }, []);
  return <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>{[...items.entries()].map(([id, el]) => <Fragment key={id}>{el}</Fragment>)}</View>;
}

/** draws its children in the PortalHost (null removes them) */
export function Portal({ children }) {
  const [id] = useState(() => Math.random().toString(36).slice(2));
  useEffect(() => {
    if (children) items.set(id, children); else items.delete(id);
    redraw?.();
  });
  useEffect(() => () => { items.delete(id); redraw?.(); }, [id]);
  return null;
}
