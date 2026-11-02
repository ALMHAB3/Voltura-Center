const base = import.meta.env.BASE_URL;

export default function VolturaCenter() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute inset-y-0 right-0 w-[47vw]">
        <img
          src={`${base}images/hero.webp`}
          crossOrigin="anonymous"
          alt="Gaming desk setup"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/10 to-transparent" />
      </div>
      <div className="absolute -bottom-[23vh] -left-[12vw] h-[46vw] w-[46vw] rounded-full bg-primary" />
      <div className="absolute right-[43vw] top-[15vh] h-[14vh] w-[1.1vw] rotate-[28deg] bg-accent" />
      <div className="relative flex h-full w-[61vw] flex-col justify-center pl-[7vw]">
        <img
          src={`${base}logo.svg`}
          crossOrigin="anonymous"
          alt="Voltura Center logo"
          className="mb-[5vh] h-[8vw] w-[8vw] rounded-[1.5vw]"
        />
        <h1 className="max-w-[48vw] font-display text-[6.5vw] font-bold leading-[1.03] tracking-[-0.055em] text-ink">
          Voltura Center
        </h1>
        <p className="mt-[3vh] max-w-[44vw] font-display text-[3vw] font-semibold leading-tight text-ink">
          Level up your desk.
        </p>
        <p className="mt-[2vh] max-w-[39vw] text-[2vw] leading-relaxed text-muted">
          Gaming gear and desk setups, with shopping in Arabic and English.
        </p>
      </div>
      <div className="absolute bottom-[7vh] right-[7vw] h-[1.2vh] w-[13vw] rounded-full bg-primary" />
    </div>
  );
}
