export default function OrderTracking() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute left-0 top-0 h-full w-[33vw] bg-[#e8e6db]" />
      <div className="absolute left-[7vw] top-[27vh] flex h-[44vh] w-[19vw] items-center justify-center rounded-[3vw] bg-primary">
        <div className="flex h-[25vh] w-[13vw] items-center justify-center rounded-[2vw] border-[0.45vw] border-ink">
          <div className="h-[7vh] w-[7vh] rounded-full border-[0.65vw] border-ink" />
        </div>
      </div>
      <div className="relative grid h-full grid-cols-12 gap-[2vw] px-[7vw] py-[8vh]">
        <div className="col-span-5" />
        <div className="col-span-7 flex flex-col justify-center pl-[2vw]">
          <h1 className="font-display text-[5.2vw] font-bold leading-[1.04] tracking-[-0.05em]">
            Order tracking
          </h1>
          <div className="mt-[4vh] space-y-[1.7vh]">
            <p className="text-[2.05vw] leading-snug">
              Look up an order with its tracking ID or phone number
            </p>
            <p className="text-[2.05vw] leading-snug">
              Follow pending, approved, shipped, completed, or returned status
            </p>
            <p className="text-[2.05vw] leading-snug">
              Status refreshes automatically while the tracking page is open
            </p>
            <p className="text-[2.05vw] leading-snug">
              Track orders without signing in
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
