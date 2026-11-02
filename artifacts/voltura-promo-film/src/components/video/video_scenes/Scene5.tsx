import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const STATUS = [
  { en: 'Awaiting approval', ar: 'بانتظار الموافقة' },
  { en: 'Approved - in preparation', ar: 'تمت الموافقة - قيد التجهيز' },
  { en: 'With the delivery company', ar: 'مع شركة التوصيل' },
];

export function Scene5() {
  const [active, setActive] = useState(0);
  const [endCard, setEndCard] = useState(false);
  useSceneTimer([
    { time: 1500, callback: () => setActive(1) },
    { time: 2450, callback: () => setActive(2) },
    { time: 3200, callback: () => setEndCard(true) },
  ]);

  return (
    <motion.section className="film" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.04, transition: { duration: .3 } }} transition={{ duration: .35 }}>
      {!endCard ? (
        <motion.div key="tracking" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 60%, #252b50, var(--ink) 70%)' }}>
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }} style={{ position: 'absolute', left: '8%', top: '11%' }}>
            <div className="eyebrow" style={{ color: 'var(--ember)' }}>ORDERS</div>
            <h2 style={{ margin: '1vmin 0 0', font: '700 7vmin/.98 var(--display)', letterSpacing: '-.06em' }}>TRACK YOUR<br /><span style={{ color: 'var(--lime)' }}>ORDER.</span></h2>
            <div className="copy-ar" dir="rtl" style={{ marginTop: '1vmin', textAlign: 'left', fontSize: '2.5vmin', color: 'rgba(232,228,212,.7)' }}>تتبع طلبك</div>
          </motion.div>
          <motion.div initial={{ scaleX: .11, scaleY: .2, opacity: 1 }} animate={{ scaleX: 1, scaleY: 1, opacity: 1 }} transition={{ delay: .12, duration: .45, ease: [0.2, .9, .25, 1] }} style={{ position: 'absolute', right: '7%', top: '41%', width: '23%', height: '22%', transformOrigin: 'center', border: '1px solid rgba(232,228,212,.28)', borderRadius: '50%', overflow: 'hidden', background: 'rgba(255,255,255,.035)', padding: '2vmin', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .36, duration: .3 }}>
              <div className="eyebrow" style={{ color: 'rgba(232,228,212,.62)', fontSize: '1.2vmin' }}>TRACKING CODE</div>
              <div style={{ marginTop: '2vmin', font: '700 2.5vmin/1 var(--mono)', letterSpacing: '.04em', whiteSpace: 'nowrap' }}>VC-XXXXXXXX</div>
            </motion.div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .38, duration: .4 }} style={{ position: 'absolute', left: '9%', right: '9%', bottom: '15%' }}>
            <div style={{ position: 'relative', height: '.35vmin', background: 'rgba(232,228,212,.24)' }}>
              <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: (active + 1) / 3 }} transition={{ duration: .5 }} style={{ height: '100%', background: 'var(--lime)', transformOrigin: 'left' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5vmin' }}>
              {STATUS.map((status, index) => (
                <div key={status.en} style={{ width: '28%', color: index <= active ? 'var(--sand)' : 'rgba(232,228,212,.4)', transition: 'color .25s ease' }}>
                  <motion.div initial={{ scale: .2 }} animate={{ scale: 1 }} transition={{ delay: .52 + index * .12, type: 'spring', stiffness: 260 }} style={{ width: '2.1vmin', height: '2.1vmin', borderRadius: '50%', background: index <= active ? 'var(--lime)' : 'var(--ink)', border: `.28vmin solid ${index <= active ? 'var(--lime)' : 'rgba(232,228,212,.35)'}`, marginTop: '-2.35vmin', marginBottom: '1.2vmin' }} />
                  <div style={{ font: '600 2.15vmin/1.2 var(--display)' }}>{status.en}</div>
                  <div className="copy-ar" dir="rtl" style={{ marginTop: '.35vmin', textAlign: 'left', fontSize: '1.8vmin', opacity: .76 }}>{status.ar}</div>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.0, duration: .35 }} style={{ position: 'absolute', left: '9%', bottom: '7%', font: '500 1.35vmin var(--mono)', letterSpacing: '.06em', color: 'rgba(232,228,212,.58)' }}>
            <div>STATUS REFRESHES AUTOMATICALLY EVERY 15 SECONDS</div>
            <div className="copy-ar" dir="rtl" style={{ marginTop: '.45vmin', textAlign: 'left', fontSize: '1.35vmin', letterSpacing: 0 }}>تتحدث الحالة تلقائياً كل 15 ثانية</div>
          </motion.div>
        </motion.div>
      ) : (
          <motion.div key="brand-lockup" className="film" initial={{ backgroundColor: '#111530' }} animate={{ backgroundColor: '#e8e4d4' }} transition={{ duration: .38, ease: 'easeOut' }} style={{ color: 'var(--ink)' }}>
          <motion.div initial={{ scale: .85, opacity: .38, rotate: -7 }} animate={{ scale: [0.85, 1.035, 1], opacity: 1, rotate: 0 }} transition={{ delay: .3, duration: .65, ease: [0.2, .9, .25, 1] }} style={{ position: 'absolute', left: '50%', top: '43%', marginLeft: '-10.5vmin', marginTop: '-10.5vmin', width: '21vmin', height: '21vmin', borderRadius: '4.8vmin', overflow: 'hidden', boxShadow: '0 2vmin 5vmin rgba(17,21,48,.15)' }}>
            <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Voltura Center logo" style={{ width: '100%', height: '100%', display: 'block' }} />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 12, letterSpacing: '.3em' }} animate={{ opacity: 1, y: 0, letterSpacing: '.17em' }} transition={{ delay: 1.35, duration: .48 }} style={{ position: 'absolute', top: '62%', left: 0, right: 0, textAlign: 'center', color: 'var(--ink)', font: '700 2.3vmin var(--mono)' }}>VOLTURA CENTER</motion.div>
          <motion.div initial={{ scale: 0, rotate: 45 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 2.35, duration: .45, ease: 'easeOut' }} style={{ position: 'absolute', left: '6%', top: '6%', width: '4.2vmin', height: '4.2vmin', borderTop: '.35vmin solid var(--ember)', borderLeft: '.35vmin solid var(--ember)' }} />
        </motion.div>
      )}
    </motion.section>
  );
}
