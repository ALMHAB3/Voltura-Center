const base = import.meta.env.BASE_URL;

export default function StorefrontToolkit() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute inset-y-0 right-0 w-[43vw] bg-[#e8e6db]" />
      <div className="relative grid h-full grid-cols-12 gap-[2vw] px-[6.5vw] py-[8vh]">
        <div className="col-span-6 flex flex-col justify-center">
          <h1 className="max-w-[47vw] font-display text-[4.5vw] font-bold leading-[1.06] tracking-[-0.045em]">
            A focused storefront toolkit
          </h1>
          <div className="mt-[4vh] space-y-[1.7vh]">
            <p className="text-[2.05vw] leading-snug">Browse products by category</p>
            <p className="text-[2.05vw] leading-snug">
              Search and filter the catalog; sort by featured, newest, or price
            </p>
            <p className="text-[2.05vw] leading-snug">
              Review product details, availability, and price
            </p>
            <p className="text-[2.05vw] leading-snug">
              Keep a cart while moving through the store
            </p>
          </div>
        </div>
        <div className="col-span-6 flex items-center justify-center">
          <div className="relative h-[72vh] w-full">
            <div className="absolute left-[6vw] top-[3vh] h-[64vh] w-[32vw] overflow-hidden rounded-[2.8vw] bg-ink">
              <img
                src={`${base}images/keyboard.webp`}
                crossOrigin="anonymous"
                alt="Keyboard from the Voltura Center catalog"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute bottom-[0vh] left-[0vw] h-[20vh] w-[13vw] overflow-hidden rounded-[2vw] border-[0.7vw] border-bg bg-bg">
              <img
                src={`${base}images/mouse.webp`}
                crossOrigin="anonymous"
                alt="Mouse from the Voltura Center catalog"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute right-[0vw] top-[8vh] h-[19vh] w-[14vw] overflow-hidden rounded-[2vw] border-[0.7vw] border-bg bg-bg">
              <img
                src={`${base}images/headset.webp`}
                crossOrigin="anonymous"
                alt="Headset from the Voltura Center catalog"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute bottom-[3vh] right-[1vw] h-[6vh] w-[8vw] rounded-full bg-primary" />
          </div>
        </div>
      </div>
    </div>
  );
}
