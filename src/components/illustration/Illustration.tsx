/** Drawings of what companies rent. Decoration: the text next to one says what it is. */
import type { Drawing } from "@/lib/directory/illustration";

function WoodTub() {
  return (
    <>
      <g fill="none" stroke="#8FB6CC" strokeWidth={5} strokeLinecap="round" opacity={0.55}>
        <path d="M70 58c-12 -12 12 -22 0 -36" />
        <path d="M102 58c-12 -12 12 -22 0 -36" />
        <path d="M134 58c-12 -12 12 -22 0 -36" />
      </g>
      <rect x={188} y={26} width={13} height={70} fill="#6B7C8C" />
      <path d="M182 28l12-12 13 12z" fill="#6B7C8C" />
      <path d="M69 88c0-20 34-20 34 0z" fill="#E9B993" />
      <circle cx={86} cy={58} r={12} fill="#E9B993" />
      <path d="M73 57c0-19 26-19 26 0c-7-6-19-6-26 0z" fill="#4A2E20" />
      <path d="M119 88c0-20 34-20 34 0z" fill="#C98F66" />
      <circle cx={136} cy={58} r={12} fill="#C98F66" />
      <path d="M123 57c0-19 26-19 26 0c-7-6-19-6-26 0z" fill="#1F1A1A" />
      <path d="M30 90H210L198 180H42Z" fill="#C99A6B" />
      <path d="M54 94L62 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M78 94L83 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M102 94L104 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M126 94L125 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M150 94L146 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M174 94L168 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M198 94L189 178" stroke="#8F653C" strokeWidth={2} />
      <path d="M33 112H207M39 158H201" stroke="#6B7C8C" strokeWidth={6} />
      <rect x={22} y={80} width={196} height={15} rx={7} fill="#DDB68C" />
      <path d="M54 180h24v10H54zM162 180h24v10h-24z" fill="#8F653C" />
    </>
  );
}

function ElectricTub() {
  return (
    <>
      <g fill="none" stroke="#8FB6CC" strokeWidth={5} strokeLinecap="round" opacity={0.55}>
        <path d="M86 66c-12 -12 12 -22 0 -36" />
        <path d="M118 66c-12 -12 12 -22 0 -36" />
        <path d="M150 66c-12 -12 12 -22 0 -36" />
      </g>
      <rect x={28} y={92} width={184} height={90} rx={22} fill="#CFE1EC" />
      <rect x={18} y={80} width={204} height={20} rx={10} fill="#7E9BAF" />
      <circle cx={70} cy={72} r={6} fill="#3E9BC4" />
      <circle cx={98} cy={68} r={9} fill="#3E9BC4" />
      <circle cx={126} cy={73} r={5} fill="#3E9BC4" />
      <circle cx={150} cy={69} r={8} fill="#3E9BC4" />
      <circle cx={174} cy={73} r={5} fill="#3E9BC4" />
      <path d="M52 124H188M52 142H188M52 160H188" stroke="#7E9BAF" strokeWidth={3} opacity={.55} />
      <rect x={102} y={116} width={36} height={20} rx={6} fill="#FF7A3D" />
    </>
  );
}

function TrailerSauna() {
  return (
    <>
      <g fill="none" stroke="#8FB6CC" strokeWidth={3} strokeLinecap="round" opacity={0.55}>
        <path d="M158.0 26c-7.199999999999999 -7.199999999999999 7.199999999999999 -13.2 0 -21.599999999999998" />
        <path d="M177.2 26c-7.199999999999999 -7.199999999999999 7.199999999999999 -13.2 0 -21.599999999999998" />
        <path d="M196.4 26c-7.199999999999999 -7.199999999999999 7.199999999999999 -13.2 0 -21.599999999999998" />
      </g>
      <rect x={168} y={28} width={12} height={34} fill="#6B7C8C" />
      <rect x={30} y={54} width={170} height={92} rx={34} fill="#C99A6B" />
      <path d="M40 76H190M31 98H199M36 122H194" stroke="#8F653C" strokeWidth={2} />
      <rect x={58} y={74} width={38} height={72} rx={5} fill="#8F653C" />
      <circle cx={88} cy={112} r={3} fill="#FF7A3D" />
      <rect x={118} y={78} width={52} height={32} rx={6} fill="#FF7A3D" />
      <path d="M144 78v32" stroke="#8F653C" strokeWidth={3} />
      <path d="M18 150H232" stroke="#6B7C8C" strokeWidth={8} strokeLinecap="round" />
      <circle cx={92} cy={164} r={19} fill="#6B7C8C" />
      <circle cx={92} cy={164} r={8} fill="#7E9BAF" />
      <circle cx={140} cy={164} r={19} fill="#6B7C8C" />
      <circle cx={140} cy={164} r={8} fill="#7E9BAF" />
    </>
  );
}

const DRAWINGS: Record<Drawing, () => React.ReactNode> = {
  wood: WoodTub,
  electric: ElectricTub,
  sauna: TrailerSauna,
  saunaAndTub: () => (
    <>
      <g transform="translate(-4 20) scale(0.58)">
        <TrailerSauna />
      </g>
      <g transform="translate(120 82) scale(0.5)">
        <WoodTub />
      </g>
    </>
  ),
};

export function Illustration({ drawing, className }: { drawing: Drawing; className?: string }) {
  const Shape = DRAWINGS[drawing];
  return (
    <svg viewBox="0 0 240 200" aria-hidden="true" className={className}>
      <Shape />
    </svg>
  );
}
