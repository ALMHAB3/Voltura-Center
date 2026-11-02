export default function SharedServices() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute left-0 top-0 h-[37vh] w-[29vw] rounded-br-[7vw] bg-primary" />
      <div className="absolute bottom-0 right-0 h-[31vh] w-[27vw] rounded-tl-[7vw] bg-[#e8e6db]" />
      <div className="relative flex h-full flex-col justify-center px-[7vw]">
        <h1 className="max-w-[86vw] font-display text-[4.2vw] font-bold leading-[1.06] tracking-[-0.045em]">
          Shared API and existing services
        </h1>
        <div className="mt-[4.5vh] space-y-[1.7vh]">
          <p className="border-b border-line pb-[1.5vh] text-[2.05vw] leading-snug">
            Storefront uses the shared API for catalog, checkout, order tracking, and admin operations
          </p>
          <p className="border-b border-line pb-[1.5vh] text-[2.05vw] leading-snug">
            API connects to the existing PostgreSQL database
          </p>
          <p className="border-b border-line pb-[1.5vh] text-[2.05vw] leading-snug">
            Supabase handles authentication and product-image storage
          </p>
          <p className="border-b border-line pb-[1.5vh] text-[2.05vw] leading-snug">
            No replacement database or separate storefront API
          </p>
        </div>
      </div>
    </div>
  );
}
