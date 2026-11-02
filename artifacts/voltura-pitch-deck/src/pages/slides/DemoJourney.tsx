const base = import.meta.env.BASE_URL;

export default function DemoJourney() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-primary text-ink">
      <div className="absolute right-0 top-0 h-full w-[30vw] bg-ink" />
      <div className="absolute right-[6vw] top-[13vh] h-[74vh] w-[24vw] overflow-hidden rounded-[3vw]">
        <img
          src={`${base}images/hero.webp`}
          crossOrigin="anonymous"
          alt="Voltura Center gaming desk setup"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/50 to-transparent" />
      </div>
      <div className="relative flex h-full w-[73vw] flex-col justify-center pl-[7vw]">
        <img
          src={`${base}logo.svg`}
          crossOrigin="anonymous"
          alt="Voltura Center logo"
          className="mb-[4vh] h-[7vw] w-[7vw] rounded-[1.4vw]"
        />
        <h1 className="max-w-[64vw] font-display text-[5.1vw] font-bold leading-[1.05] tracking-[-0.05em]">
          A complete demo journey
        </h1>
        <p className="mt-[4vh] max-w-[64vw] font-display text-[2.5vw] font-semibold leading-relaxed">
          Browse → product details → cart → guest checkout → order tracking
        </p>
        <p className="mt-[2vh] max-w-[55vw] text-[2vw] leading-relaxed text-ink/75">
          A bilingual storefront connected to the existing services.
        </p>
      </div>
    </div>
  );
}
