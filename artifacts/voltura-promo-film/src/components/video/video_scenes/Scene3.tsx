import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const FIELDS = [
  { en: 'Name', ar: 'الاسم' },
  { en: 'City', ar: 'المدينة' },
  { en: 'Phone', ar: 'الهاتف' },
];

export function Scene3() {
  const [confirmed, setConfirmed] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [handoff, setHandoff] = useState(false);
  useSceneTimer([
    { time: 2700, callback: () => setConfirmed(true) },
    { time: 3750, callback: () => setShowCode(true) },
    { time: 4400, callback: () => setHandoff(true) },
  ]);

  return (
    <motion.section className="film" initial={{ opacity: 0, clipPath: 'inset(0 0 0 100%)' }} animate={{ opacity: 1, clipPath: 'inset(0 0 0 0)' }} exit={{ opacity: 0, x: '-4vw', transition: { duration: .3 } }} transition={{ duration: .48, ease: [0.2, .9, .25, 1] }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg,#111530 0%,#111530 45%,#1a2043 45%,#1a2043 100%)' }} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2, duration: .45 }} style={{ position: 'absolute', left: '7%', top: '15%', width: '40%', zIndex: 2 }}>
        <div className="eyebrow" style={{ color: 'var(--ember)' }}>NO ACCOUNT NEEDED</div>
        <motion.div initial={{ opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .15, duration: .6 }}>
          <h2 className="outline-text" style={{ margin: '2.6vmin 0 0', font: '700 9.1vmin/.88 var(--display)', letterSpacing: '-.075em' }}>NO<br />ACCOUNT</h2>
        </motion.div>
        <div style={{ marginTop: '2.5vmin', width: '30vmin', height: '.42vmin', background: 'var(--lime)' }} />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .55, duration: .38 }} style={{ marginTop: '1.4vmin', font: '600 3.2vmin/1.2 var(--display)' }}>Guest checkout</motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .68, duration: .38 }} className="copy-ar" dir="rtl" style={{ marginTop: '.7vmin', textAlign: 'left', fontSize: '2.6vmin', color: 'rgba(232,228,212,.72)' }}>الشراء كضيف</motion.div>
      </motion.div>
      <motion.div initial={{ x: '8vw', opacity: 0, rotateY: -8 }} animate={{ x: 0, opacity: 1, rotateY: 0 }} transition={{ delay: .28, duration: .65, ease: [0.2, .9, .25, 1] }} style={{ position: 'absolute', right: '8%', top: '16%', width: '40%', height: '68%', background: 'var(--sand)', color: 'var(--ink)', padding: '4.3vmin', transformOrigin: 'center', boxShadow: '1.7vmin 2.4vmin 0 rgba(0,0,0,.22)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(17,21,48,.22)', paddingBottom: '1.6vmin' }}>
          <span className="eyebrow" style={{ color: 'var(--ink)' }}>YOUR DETAILS</span>
          <motion.span animate={{ rotate: [0, 45, 45] }} transition={{ delay: .45, duration: .4 }} style={{ width: '1.25vmin', height: '1.25vmin', background: 'var(--ember)', transform: 'rotate(45deg)' }} />
        </div>
        <div style={{ marginTop: '2.2vmin', display: 'grid', gap: '1.55vmin' }}>
          {FIELDS.map((field, i) => (
            <motion.div key={field.en} initial={{ opacity: 0, scaleX: .2 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: .75 + i * .28, duration: .4, ease: 'easeOut' }} style={{ position: 'relative', transformOrigin: 'left', borderBottom: '1px solid rgba(17,21,48,.32)', minHeight: '7.8vmin', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ font: '600 2.3vmin var(--body)', color: 'rgba(17,21,48,.78)' }}>{field.en}</span>
              <span className="copy-ar" style={{ fontSize: '2.1vmin', color: 'rgba(17,21,48,.56)' }} dir="rtl">{field.ar}</span>
              <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: [0, 1, 0] }} transition={{ delay: 1.05 + i * .28, duration: .6 }} style={{ position: 'absolute', bottom: '0', left: 0, width: '100%', height: '.3vmin', background: 'var(--lime)', transformOrigin: 'left' }} />
            </motion.div>
          ))}
        </div>
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .65 }} style={{ marginTop: '2vmin', font: '500 1.35vmin var(--mono)', color: 'rgba(17,21,48,.58)' }}>COMPLETE YOUR ORDER WITHOUT CREATING AN ACCOUNT.</motion.div>
      </motion.div>
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: 1,
          scale: confirmed ? (handoff ? 1.15 : 1) : 1,
          rotate: confirmed ? (handoff ? 0 : -7) : 0,
          right: handoff ? '49.1%' : confirmed ? '5%' : '12%',
          top: handoff ? '46.5%' : confirmed ? '46%' : '52%',
          width: handoff ? '28vmin' : confirmed ? '16vmin' : '4.5vmin',
          height: handoff ? '16vmin' : confirmed ? '16vmin' : '4.5vmin',
          backgroundColor: confirmed ? '#111530' : 'transparent',
        }}
        transition={{ duration: handoff ? .75 : confirmed ? .55 : .15, ease: [0.2, .9, .25, 1] }}
        style={{ position: 'absolute', zIndex: 5, right: '12%', top: '52%', width: '4.5vmin', height: '4.5vmin', display: 'grid', placeItems: 'center', border: '.5vmin solid var(--lime)', borderRadius: '50%', color: 'var(--lime)', textAlign: 'center', background: 'transparent' }}
      >
        {confirmed && !handoff && <span className="eyebrow" style={{ fontSize: '1.1vmin', lineHeight: 1.5 }}>ORDER<br />PLACED<br /><span className="copy-ar" dir="rtl" style={{ display: 'inline-block', marginTop: '.4vmin', fontSize: '1.05vmin', letterSpacing: 0 }}>تم إرسال الطلب</span></span>}
      </motion.div>
      {showCode && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .35 }} style={{ position: 'absolute', zIndex: 6, left: '7%', bottom: '8%', color: 'var(--sand)' }}>
        <div style={{ font: '600 2.2vmin var(--display)' }}>Keep your tracking code.</div>
        <div className="copy-ar" dir="rtl" style={{ marginTop: '.4vmin', fontSize: '1.9vmin', color: 'rgba(232,228,212,.65)' }}>احتفظ برمز التتبع.</div>
      </motion.div>}
    </motion.section>
  );
}
