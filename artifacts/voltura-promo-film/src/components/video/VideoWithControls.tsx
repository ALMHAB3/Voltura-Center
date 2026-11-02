import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import VideoTemplate, { SCENE_DURATIONS } from '@/components/video/VideoTemplate';
import { SCENE_DETAILS } from '@/components/video/sceneMeta';

const REPEAT_SUFFIX_RE = /_r[12]$/;
const PROGRESS_TICK_MS = 60;
const TITLES = ['Intro', 'Discovery', 'Guest checkout', 'Delivery across Libya', 'Order tracking'];

function formatTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function rotateDurations(durations: Record<string, number>, startIndex: number) {
  const keys = Object.keys(durations);
  const result: Record<string, number> = {};
  keys.forEach((_, i) => {
    const key = keys[(startIndex + i) % keys.length];
    result[key] = durations[key];
  });
  return result;
}

function PlaybackBar({
  sceneKeys,
  activeIndex,
  activeDuration,
  activeStartTime,
  totalDuration,
  tick,
  paused,
  onJump,
}: {
  sceneKeys: string[];
  activeIndex: number;
  activeDuration: number;
  activeStartTime: number;
  totalDuration: number;
  tick: number;
  paused: boolean;
  onJump: (index: number) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    setElapsed(0);
    elapsedRef.current = 0;
  }, [tick]);
  useEffect(() => {
    if (paused) return;
    const startedAt = performance.now();
    const id = window.setInterval(() => setElapsed(elapsedRef.current + performance.now() - startedAt), PROGRESS_TICK_MS);
    return () => {
      window.clearInterval(id);
      elapsedRef.current += performance.now() - startedAt;
    };
  }, [tick, paused]);

  const totalElapsed = Math.min(totalDuration, activeStartTime + Math.min(elapsed, activeDuration));
  const progress = activeDuration > 0 ? Math.min(1, elapsed / activeDuration) : 0;
  return (
    <>
      <div className="control-progress">
        {sceneKeys.map((key, index) => (
          <button key={key} aria-label={`Jump to ${TITLES[index]}`} onClick={() => onJump(index)} aria-current={index === activeIndex ? 'true' : undefined}>
            <i style={{ width: `${index < activeIndex ? 100 : index === activeIndex ? progress * 100 : 0}%` }} />
          </button>
        ))}
      </div>
      <span className="control-label">{activeIndex + 1}/{sceneKeys.length}</span>
      <span className="control-label" style={{ minWidth: '9ch', textAlign: 'right', fontFamily: 'var(--mono)' }} role="timer">{formatTime(totalElapsed)} / {formatTime(totalDuration)}</span>
    </>
  );
}

export default function VideoWithControls() {
  const isIframed = typeof window !== 'undefined' && window.self !== window.top;
  const sceneKeys = useMemo(() => Object.keys(SCENE_DURATIONS), []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mountKey, setMountKey] = useState(0);
  const [tick, setTick] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [tapPinned, setTapPinned] = useState(false);
  const sensorRef = useRef<HTMLDivElement | null>(null);

  const durations = useMemo(() => {
    if (locked) {
      const key = sceneKeys[activeIndex];
      return { [`${key}_r1`]: SCENE_DURATIONS[key], [`${key}_r2`]: SCENE_DURATIONS[key] };
    }
    return rotateDurations(SCENE_DURATIONS, activeIndex);
  }, [locked, activeIndex, sceneKeys]);

  const totalDuration = useMemo(() => Object.values(SCENE_DURATIONS).reduce((sum, duration) => sum + duration, 0), []);
  const activeStartTime = useMemo(() => sceneKeys.slice(0, activeIndex).reduce((sum, key) => sum + SCENE_DURATIONS[key], 0), [activeIndex, sceneKeys]);
  const onSceneChange = useCallback((rawKey: string) => {
    const key = rawKey.replace(REPEAT_SUFFIX_RE, '');
    const index = sceneKeys.indexOf(key);
    if (index >= 0) {
      setActiveIndex(index);
      setTick((value) => value + 1);
    }
  }, [sceneKeys]);
  const jumpTo = useCallback((index: number) => {
    setActiveIndex(index);
    setPaused(false);
    setMountKey((value) => value + 1);
    setTick((value) => value + 1);
    const key = sceneKeys[index];
    const detail = SCENE_DETAILS[key];
    if (detail) {
      window.parent.postMessage({
        type: 'REPLIT_VIDEO_SCENE_SELECTED',
        payload: {
          sceneIndex: index,
          sceneCount: sceneKeys.length,
          sceneTitle: detail.title || key,
          filePath: detail.filePath,
          lineNumber: 1,
        },
      }, '*');
    }
  }, [sceneKeys]);
  const toggleLock = useCallback(() => {
    setLocked((value) => !value);
    setPaused(false);
    setMountKey((value) => value + 1);
    setTick((value) => value + 1);
  }, []);
  const visible = !collapsed || hovering || tapPinned;

  useEffect(() => {
    if (!(collapsed && tapPinned)) return;
    const onDocumentDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      if (sensorRef.current && !sensorRef.current.contains(event.target as Node)) setTapPinned(false);
    };
    document.addEventListener('pointerdown', onDocumentDown);
    return () => document.removeEventListener('pointerdown', onDocumentDown);
  }, [collapsed, tapPinned]);

  if (!isIframed) return <VideoTemplate />;

  return (
    <div className="relative w-full h-screen">
      <VideoTemplate key={mountKey} durations={durations} loop paused={paused} muted={muted} onSceneChange={onSceneChange} />
      <div
        ref={sensorRef}
        className="control-sensor"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovering(true); }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovering(false); }}
        onPointerDown={(event) => { if (event.pointerType !== 'mouse' && collapsed) setTapPinned(true); }}
      >
        <div style={{ flex: 1 }} aria-hidden="true" />
        <div className={`film-controls${visible ? '' : ' is-hidden'}`} aria-hidden={!visible}>
          <button onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Play' : 'Pause'} title={paused ? 'Play' : 'Pause'}>{paused ? 'PLAY' : 'PAUSE'}</button>
          <button onClick={toggleLock} aria-label={locked ? 'Unlock scene loop' : 'Loop this scene'} aria-pressed={locked} style={{ color: locked ? 'var(--lime)' : undefined }}>{locked ? 'LOOP ON' : 'LOOP'}</button>
          <button onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? 'MUTED' : 'SOUND ON'}</button>
          <div style={{ width: 1, alignSelf: 'stretch', background: 'rgba(232,228,212,.2)' }} />
          <PlaybackBar sceneKeys={sceneKeys} activeIndex={activeIndex} activeDuration={SCENE_DURATIONS[sceneKeys[activeIndex]]} activeStartTime={activeStartTime} totalDuration={totalDuration} tick={tick} paused={paused} onJump={jumpTo} />
          <button onClick={() => setCollapsed((value) => { if (!value) { setHovering(false); setTapPinned(false); } return !value; })} aria-label={collapsed ? 'Show controls' : 'Hide controls'}>{collapsed ? '▲' : '▼'}</button>
        </div>
      </div>
    </div>
  );
}
