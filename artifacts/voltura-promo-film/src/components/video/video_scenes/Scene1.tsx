import { motion } from 'framer-motion';

const EASE = [0.2, 0.9, 0.2, 1] as const;

export function Scene1() {
  return (
    <motion.section className="film film-grain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.035, transition: { duration: 0.28 } }}>
      <motion.img
        src={`${import.meta.env.BASE_URL}images/hero.webp`}
        alt=""
        initial={{ scale: 1.02 }}
        animate={{ scale: 1.09 }}
        transition={{ duration: 4.7, ease: 'linear' }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 56%' }}
      />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,rgba(17,21,48,.97) 0%,rgba(17,21,48,.84) 38%,rgba(17,21,48,.18) 75%,rgba(17,21,48,.25) 100%),linear-gradient(0deg,rgba(17,21,48,.5),transparent 58%)' }} />
      <motion.div className="frame-corner frame-corner--tl" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.12 }} style={{ borderColor: 'var(--ember)' }} />
      <motion.div className="frame-corner frame-corner--br" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 280, damping: 18, delay: 0.56 }} />

      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: '-4vw', transition: { duration: .24 } }} transition={{ duration: 0.5, ease: EASE, delay: 0.18 }} style={{ position: 'absolute', left: '9%', top: '19%', zIndex: 3 }}>
        <div className="eyebrow" style={{ color: 'var(--lime)', marginBottom: '2.5vmin' }}>VOLTURA CENTER <span style={{ color: 'var(--ember)' }}> / </span> LIBYA</div>
        <h1 style={{ margin: 0, font: '700 8.6vmin/.99 var(--display)', letterSpacing: '-.055em', maxWidth: '58vmin' }}>
          <span className="copy-ar" style={{ display: 'block', fontSize: '6.8vmin', letterSpacing: '-.035em' }} dir="rtl">طوّر مكتبك.</span>
          <motion.span initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.54, duration: 0.55, ease: EASE }} style={{ display: 'block', marginTop: '.5vmin' }}>LEVEL UP<br /><span style={{ color: 'var(--lime)' }}>YOUR DESK.</span></motion.span>
        </h1>
        <motion.div initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: 1.2, duration: 0.45, ease: EASE }} style={{ transformOrigin: 'left', width: '31vmin', height: '.35vmin', background: 'var(--ember)', marginTop: '2.7vmin' }} />
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.56, duration: 0.45 }} style={{ margin: '1.8vmin 0 0', maxWidth: '58vmin', color: 'rgba(232,228,212,.8)', font: '500 2.2vmin/1.35 var(--body)' }}>Headsets, mice, keyboards and everything that completes your gaming setup.</motion.p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.28, duration: 0.45 }} style={{ position: 'absolute', right: '8.5%', top: '9%', display: 'flex', alignItems: 'center', gap: '1.2vmin', zIndex: 3 }}>
        <span className="eyebrow" style={{ color: 'var(--sand)', letterSpacing: '.08em' }}>العربية</span>
        <span style={{ width: '.65vmin', height: '.65vmin', transform: 'rotate(45deg)', background: 'var(--lime)' }} />
        <span className="eyebrow" style={{ color: 'var(--sand)', letterSpacing: '.08em' }}>ENGLISH</span>
      </motion.div>
      <motion.img src={`${import.meta.env.BASE_URL}logo.svg`} alt="Voltura" initial={{ opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: 'spring', stiffness: 250, damping: 22 }} style={{ position: 'absolute', zIndex: 3, right: '8%', bottom: '10%', width: '8.4vmin', height: '8.4vmin', borderRadius: '1.6vmin' }} />
      <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 3.8, duration: 0.5, ease: EASE }} style={{ position: 'absolute', zIndex: 4, left: '68%', top: '61%', height: '12vmin', width: '.4vmin', background: 'var(--lime)', transformOrigin: 'center', boxShadow: '0 0 4vmin rgba(193,250,5,.25)' }} />
    </motion.section>
  );
}
