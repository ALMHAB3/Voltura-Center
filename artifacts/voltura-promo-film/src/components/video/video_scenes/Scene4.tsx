import { motion } from 'framer-motion';

const WAYPOINTS = [
  { cx: 130, cy: 122, delay: 1.18 },
  { cx: 197, cy: 134, delay: 1.7 },
  { cx: 267, cy: 143, delay: 2.2 },
  { cx: 360, cy: 133, delay: 2.7 },
];

export function Scene4() {
  return (
    <motion.section className="film" initial={{ opacity: 0, clipPath: 'inset(0 0 0 100%)' }} animate={{ opacity: 1, clipPath: 'inset(0 0 0 0)' }} exit={{ opacity: 0, scale: 1.05, transition: { duration: .28 } }} transition={{ duration: .45, ease: [0.2, .9, .25, 1] }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(155deg,#171c3a 0%,#111530 57%,#111530 100%)' }} />
      <motion.div initial={{ opacity: 0, x: -25 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .42, delay: .12 }} style={{ position: 'absolute', zIndex: 3, left: '8%', top: '12%' }}>
        <div className="eyebrow" style={{ color: 'var(--ember)' }}>WE DELIVER TO YOUR AREA</div>
        <h2 style={{ margin: '1.6vmin 0 0', font: '700 7.3vmin/.91 var(--display)', letterSpacing: '-.06em' }}>DELIVERY<br /><span style={{ color: 'var(--lime)' }}>ACROSS LIBYA.</span></h2>
        <div className="copy-ar" dir="rtl" style={{ marginTop: '1.7vmin', textAlign: 'left', fontSize: '3.4vmin', color: 'rgba(232,228,212,.84)' }}>التوصيل داخل ليبيا</div>
      </motion.div>
      <motion.div initial={{ opacity: 0, scale: .9, x: '3vw' }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: .6, delay: .1 }} style={{ position: 'absolute', right: '7%', bottom: '4%', width: '62%', height: '83%' }}>
        <svg viewBox="0 0 440 280" width="100%" height="100%" style={{ overflow: 'visible' }} aria-hidden="true">
          <defs>
            <linearGradient id="mapfill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#262c51" />
              <stop offset="1" stopColor="#171c38" />
            </linearGradient>
          </defs>
          <motion.path d="M115 47 L162 30 L210 27 L258 32 L301 22 L337 38 L355 62 L349 87 L371 104 L363 127 L340 135 L326 177 L301 203 L264 225 L231 215 L200 208 L175 191 L145 187 L130 169 L104 164 L109 139 L91 117 L107 92 L99 71 Z" fill="url(#mapfill)" stroke="rgba(232,228,212,.46)" strokeWidth="1.4" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: .85, ease: 'easeOut' }} />
          <motion.path d="M87 140 C120 118 144 128 180 136 S242 149 277 139 S327 127 360 133" fill="none" stroke="var(--lime)" strokeWidth="3.4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: .48, duration: 2.25, ease: 'easeInOut' }} />
          <motion.path d="M87 140 C120 118 144 128 180 136 S242 149 277 139 S327 127 360 133" fill="none" stroke="rgba(193,250,5,.18)" strokeWidth="11" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: .48, duration: 2.25, ease: 'easeInOut' }} />
          {WAYPOINTS.map((point, i) => (
            <g key={point.cx}>
              <motion.circle cx={point.cx} cy={point.cy} r="9" fill="var(--ink)" stroke={i === 0 ? 'var(--ember)' : 'var(--lime)'} strokeWidth="3" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: point.delay, type: 'spring', stiffness: 270, damping: 20 }} style={{ transformOrigin: `${point.cx}px ${point.cy}px` }} />
              <motion.circle cx={point.cx} cy={point.cy} r="17" fill="none" stroke="rgba(193,250,5,.52)" strokeWidth="1.2" initial={{ scale: .35, opacity: 0 }} animate={{ scale: [0.35, 1.5], opacity: [0, .75, 0] }} transition={{ delay: point.delay + .15, duration: .8 }} style={{ transformOrigin: `${point.cx}px ${point.cy}px` }} />
            </g>
          ))}
          <motion.circle cx="87" cy="140" r="6" fill="var(--ember)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: .5, type: 'spring', stiffness: 270 }} />
        </svg>
        <motion.div initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.05, duration: .4 }} className="eyebrow" style={{ position: 'absolute', right: '5%', top: '19%', padding: '1.1vmin 1.4vmin', color: 'var(--ink)', background: 'var(--lime)', fontSize: '1.4vmin' }}>DELIVERY ACROSS LIBYA</motion.div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.95, duration: .45 }} style={{ position: 'absolute', left: '8%', bottom: '13%', display: 'flex', gap: '1.6vmin', alignItems: 'center' }}>
        <motion.span animate={{ scale: [1, 1.18, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} style={{ width: '1.1vmin', height: '1.1vmin', borderRadius: '50%', background: 'var(--lime)' }} />
        <div>
          <div style={{ font: '500 2.5vmin/1.2 var(--display)' }}>Order from wherever you are.</div>
          <div className="copy-ar" dir="rtl" style={{ marginTop: '.5vmin', textAlign: 'left', fontSize: '1.9vmin', color: 'rgba(232,228,212,.6)' }}>اطلب من مكانك.</div>
        </div>
      </motion.div>
      <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.2, 1] }} transition={{ delay: 4.0, duration: .45 }} style={{ position: 'absolute', zIndex: 8, left: '80.75%', top: '50%', width: '4.5vmin', height: '4.5vmin', background: 'var(--lime)', borderRadius: '50%', boxShadow: '0 0 4vmin rgba(193,250,5,.55)' }} />
    </motion.section>
  );
}
