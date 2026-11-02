export default function GuestCheckout() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute bottom-0 right-0 h-[76vh] w-[40vw] rounded-tl-[8vw] bg-primary" />
      <div className="absolute right-[8vw] top-[17vh] h-[64vh] w-[34vw] rounded-[3vw] border-[0.35vw] border-ink bg-bg p-[3vw]">
        <div className="h-[7vh] w-[70%] rounded-[1.1vw] bg-[#e8e6db]" />
        <div className="mt-[2vh] h-[7vh] w-full rounded-[1.1vw] bg-[#e8e6db]" />
        <div className="mt-[2vh] h-[7vh] w-[82%] rounded-[1.1vw] bg-[#e8e6db]" />
        <div className="mt-[4vh] flex gap-[1vw]">
          <div className="h-[13vh] flex-1 rounded-[1.5vw] bg-primary" />
          <div className="h-[13vh] flex-1 rounded-[1.5vw] border-[0.25vw] border-line bg-bg" />
        </div>
        <div className="mt-[4vh] h-[7vh] w-full rounded-[1.2vw] bg-ink" />
      </div>
      <div className="relative flex h-full w-[60vw] flex-col justify-center pl-[7vw]">
        <h1 className="max-w-[53vw] font-display text-[5vw] font-bold leading-[1.06] tracking-[-0.045em]">
          Guest checkout and local payment
        </h1>
        <div className="mt-[4vh] space-y-[1.8vh]">
          <p className="max-w-[49vw] text-[2vw] leading-snug">
            Checkout without creating an account
          </p>
          <p className="max-w-[49vw] text-[2vw] leading-snug">
            Enter name, region, and Libyan phone number
          </p>
          <p className="max-w-[49vw] text-[2vw] leading-snug">
            Choose cash on delivery or bank transfer
          </p>
          <p className="max-w-[49vw] text-[2vw] leading-snug">
            Receive an order number after submission
          </p>
        </div>
      </div>
    </div>
  );
}
