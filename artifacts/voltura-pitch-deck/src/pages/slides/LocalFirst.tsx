export default function LocalFirst() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute right-0 top-0 h-full w-[35vw] bg-primary" />
      <div className="absolute right-[5vw] top-[13vh] h-[73vh] w-[25vw] rounded-[3vw] bg-ink" />
      <div className="relative flex h-full flex-col justify-center px-[7vw]">
        <h1 className="max-w-[63vw] font-display text-[5vw] font-bold leading-[1.06] tracking-[-0.045em] text-ink">
          A local-first shopping experience
        </h1>
        <div className="mt-[6vh] grid max-w-[67vw] gap-[2.1vh]">
          <p className="border-b border-line pb-[2vh] text-[2.15vw] font-medium leading-snug">
            Gaming peripherals and desk essentials in one storefront
          </p>
          <p className="border-b border-line pb-[2vh] text-[2.15vw] font-medium leading-snug">
            Product discovery, checkout, and order updates in one flow
          </p>
          <p className="max-w-[58vw] text-[2.15vw] font-medium leading-snug">
            Libyan dinar pricing and delivery across Libya
          </p>
        </div>
      </div>
      <div className="absolute bottom-[8vh] right-[10vw] h-[1.2vh] w-[18vw] rounded-full bg-accent" />
    </div>
  );
}
