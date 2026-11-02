export default function StoreOperations() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute right-0 top-0 h-full w-[36vw] bg-ink" />
      <div className="absolute right-[6vw] top-[18vh] h-[64vh] w-[28vw] rounded-[2.8vw] border-[0.3vw] border-primary bg-bg p-[2.5vw]">
        <div className="flex items-center gap-[1vw] border-b border-line pb-[2vh]">
          <div className="h-[3.2vw] w-[3.2vw] rounded-full bg-primary" />
          <div className="h-[1.2vh] w-[12vw] rounded-full bg-ink" />
        </div>
        <div className="mt-[3vh] flex gap-[1.2vw]">
          <div className="h-[15vh] flex-1 rounded-[1.4vw] bg-[#e8e6db]" />
          <div className="h-[15vh] flex-1 rounded-[1.4vw] bg-primary" />
          <div className="h-[15vh] flex-1 rounded-[1.4vw] bg-[#e8e6db]" />
        </div>
        <div className="mt-[3vh] space-y-[1.8vh]">
          <div className="h-[5vh] w-full rounded-[1vw] bg-[#e8e6db]" />
          <div className="h-[5vh] w-[85%] rounded-[1vw] bg-[#e8e6db]" />
          <div className="h-[5vh] w-[93%] rounded-[1vw] bg-[#e8e6db]" />
          <div className="h-[5vh] w-[72%] rounded-[1vw] bg-[#e8e6db]" />
        </div>
      </div>
      <div className="relative flex h-full w-[62vw] flex-col justify-center pl-[7vw]">
        <h1 className="max-w-[54vw] font-display text-[5.2vw] font-bold leading-[1.04] tracking-[-0.05em]">
          Store operations
        </h1>
        <div className="mt-[5vh] space-y-[2.3vh]">
          <p className="max-w-[49vw] border-b border-line pb-[2vh] text-[2.05vw] leading-snug">
            Admin tools manage products, categories, brands, and tags
          </p>
          <p className="max-w-[49vw] border-b border-line pb-[2vh] text-[2.05vw] leading-snug">
            Review orders and move them through supported statuses
          </p>
          <p className="max-w-[49vw] text-[2.05vw] leading-snug">
            Supabase sign-in protects administrative access
          </p>
        </div>
      </div>
    </div>
  );
}
