import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const ITEMS = [
  { name: 'Keyboards', ar: 'لوحات مفاتيح', src: 'keyboard.webp', width: '99vmin', height: '94%', left: '22%', top: '29%', rotate: 3, focusLeft: '68%', focusTop: '67%' },
  { name: 'Headsets', ar: 'سماعات', src: 'headset.webp', width: '78vmin', height: '94%', left: '1%', top: '14%', rotate: -5, focusLeft: '39%', focusTop: '55%' },
  { name: 'Mice', ar: 'فئران', src: 'mouse.webp', width: '92vmin', height: '90%', left: '37%', top: '32%', rotate: -4, focusLeft: '77%', focusTop: '64%' },
];

export function Scene2() {
  const [focus, setFocus] = useState(0);
  const [showEssentials, setShowEssentials] = useState(false);
  useSceneTimer([
    { time: 2200, callback: () => setFocus(1) },
    { time: 3600, callback: () => setFocus(2) },
    { time: 4500, callback: () => setShowEssentials(true) },
  ]);
  const item = ITEMS[focus];

  return (
    <motion.section className="film film-grain" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.06, transition: { duration: 0.3 } }} transition={{ duration: 0.38 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 71% 54%, rgba(46,52,85,.72), transparent 44%),var(--ink)' }} />
      <motion.div initial={{ x: '-4vw', opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: .45 }} style={{ position: 'absolute', zIndex: 4, left: '7%', top: '8%' }}>
        <div className="eyebrow" style={{ color: 'var(--ember)' }}>DISCOVER</div>
        <h2 style={{ margin: '1vmin 0 0', font: '700 5.7vmin/.98 var(--display)', letterSpacing: '-.05em' }}>SHOP BY<br /><span style={{ color: 'var(--lime)' }}>CATEGORY.</span></h2>
        <div className="copy-ar" dir="rtl" style={{ marginTop: '.9vmin', textAlign: 'left', color: 'rgba(232,228,212,.82)', fontSize: '2.6vmin' }}>تسوّق حسب الفئة</div>
      </motion.div>
      <div style={{ position: 'absolute', inset: '0 0 0 0', perspective: '1100px' }}>
        <AnimatePresence mode="sync">
          <motion.img
            key={item.src}
            className="film-photo"
            src={`${import.meta.env.BASE_URL}images/${item.src}`}
            alt=""
            initial={{ opacity: 0, scale: 1.28, rotate: item.rotate + 7, x: '3vw', filter: 'blur(12px)' }}
            animate={{ opacity: 1, scale: 1, rotate: item.rotate, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.78, rotate: item.rotate - 8, x: '-4vw', transition: { duration: .25 } }}
            transition={{ duration: .72, ease: [0.18, .9, .25, 1] }}
            style={{ width: item.width, height: item.height, left: item.left, top: item.top, objectFit: 'contain', zIndex: 2 }}
          />
        </AnimatePresence>
      </div>
      <motion.div
        key={`range-${focus}`}
        initial={{ opacity: 0, scale: .65, rotate: -22 }}
        animate={{ opacity: .9, scale: 1, rotate: 0 }}
        transition={{ duration: .55, ease: [0.18, .9, .25, 1] }}
        style={{ position: 'absolute', zIndex: 3, left: item.focusLeft, top: item.focusTop, marginLeft: '-6vmin', marginTop: '-6vmin', width: '12vmin', height: '12vmin', border: '.26vmin solid var(--lime)', borderRadius: '50%', boxShadow: '0 0 0 .8vmin rgba(193,250,5,.07)' }}
      >
        <span style={{ position: 'absolute', height: '1.7vmin', width: '.22vmin', left: '50%', top: '-1.1vmin', background: 'var(--lime)' }} />
        <span style={{ position: 'absolute', height: '.22vmin', width: '1.7vmin', right: '-1.1vmin', top: '50%', background: 'var(--lime)' }} />
      </motion.div>
      <motion.div key={`label-${focus}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4 }} style={{ position: 'absolute', zIndex: 5, right: '9%', bottom: '14%', textAlign: 'right' }}>
        <div style={{ font: '700 4.4vmin/1 var(--display)', letterSpacing: '-.04em' }}>{item.name}</div>
        <div className="copy-ar" dir="rtl" style={{ marginTop: '.7vmin', color: 'var(--lime)', fontSize: '3vmin' }}>{item.ar}</div>
      </motion.div>
      <motion.div initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: .25, duration: .65 }} style={{ position: 'absolute', left: '7%', bottom: '13%', width: '34%', transformOrigin: 'left', borderTop: '1px solid rgba(232,228,212,.24)' }}>
        {showEssentials
          ? <motion.div initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32 }} style={{ marginTop: '1.4vmin', font: '600 2.1vmin var(--display)', color: 'rgba(232,228,212,.86)' }}>Gaming &amp; desk essentials</motion.div>
          : <div style={{ marginTop: '1.4vmin', font: '500 1.35vmin var(--mono)', letterSpacing: '.08em', color: 'rgba(232,228,212,.42)' }}>01 — 03</div>}
      </motion.div>
      <motion.div initial={{ opacity: 0, scale: .2 }} animate={{ opacity: 1, scale: [0.2, 1.1, 1] }} transition={{ delay: 4.7, duration: .52 }} style={{ position: 'absolute', zIndex: 6, right: '12%', top: '52%', width: '4.5vmin', height: '4.5vmin', border: '.5vmin solid var(--lime)', borderRadius: '50%', boxShadow: '0 0 2vmin rgba(193,250,5,.55)' }} />
    </motion.section>
  );
}
