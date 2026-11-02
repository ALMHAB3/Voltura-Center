export default function BrowseCompare() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute right-0 top-0 h-full w-[30vw] bg-primary" />
      <div className="relative flex h-full flex-col justify-center px-[7vw]">
        <h1 className="max-w-[64vw] font-display text-[5vw] font-bold leading-[1.06] tracking-[-0.045em]">
          Browse, compare, choose
        </h1>
        <div className="mt-[5vh] grid max-w-[81vw] grid-cols-2 gap-x-[5vw] gap-y-[3vh]">
          <div className="border-t-[0.45vh] border-primary pt-[1.5vh]">
            <p className="font-display text-[3.2vw] font-bold tracking-[-0.04em]">01</p>
            <p className="mt-[1vh] max-w-[34vw] text-[2vw] leading-snug">
              Start from featured products or categories
            </p>
          </div>
          <div className="border-t-[0.45vh] border-accent pt-[1.5vh]">
            <p className="font-display text-[3.2vw] font-bold tracking-[-0.04em]">02</p>
            <p className="mt-[1vh] max-w-[34vw] text-[2vw] leading-snug">
              Search and narrow the catalog with filters
            </p>
          </div>
          <div className="border-t-[0.45vh] border-accent pt-[1.5vh]">
            <p className="font-display text-[3.2vw] font-bold tracking-[-0.04em]">03</p>
            <p className="mt-[1vh] max-w-[34vw] text-[2vw] leading-snug">
              Open a product page to review details and availability
            </p>
          </div>
          <div className="border-t-[0.45vh] border-primary pt-[1.5vh]">
            <p className="font-display text-[3.2vw] font-bold tracking-[-0.04em]">04</p>
            <p className="mt-[1vh] max-w-[34vw] text-[2vw] leading-snug">
              Add the selection to a persistent cart
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
