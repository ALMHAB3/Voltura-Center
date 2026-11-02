export default function ArabicEnglish() {
  return (
    <div className="relative h-screen w-screen overflow-hidden bg-bg text-ink">
      <div className="absolute left-0 top-0 h-[35vh] w-[28vw] rounded-br-[7vw] bg-primary" />
      <div className="absolute bottom-0 right-0 h-[30vh] w-[30vw] rounded-tl-[7vw] bg-[#e8e6db]" />
      <div className="relative grid h-full grid-cols-12 gap-[2vw] px-[7vw] py-[9vh]">
        <div className="col-span-5 flex flex-col justify-center">
          <h1 className="font-display text-[5.4vw] font-bold leading-[1.05] tracking-[-0.05em]">
            Arabic and English
          </h1>
          <div className="mt-[5vh] h-[1.2vh] w-[15vw] rounded-full bg-accent" />
        </div>
        <div className="col-span-7 flex flex-col justify-center gap-[2.2vh] pl-[2vw]">
          <p className="border-b border-line pb-[2vh] text-[2.1vw] leading-snug">
            Switch between Arabic and English
          </p>
          <p className="border-b border-line pb-[2vh] text-[2.1vw] leading-snug">
            Arabic layout supports right-to-left reading
          </p>
          <p className="border-b border-line pb-[2vh] text-[2.1vw] leading-snug">
            Product names and descriptions follow the selected language
          </p>
          <p className="text-[2.1vw] leading-snug">Prices display in LYD / د.ل</p>
        </div>
      </div>
    </div>
  );
}
