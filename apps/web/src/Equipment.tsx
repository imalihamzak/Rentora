import { useId } from 'react'

const list = (n: number) => Array.from({ length: n }, (_, i) => i)
type Paint = {
  paint: string
  shade: string
  shine: string
  glass: string
  steel: string
  tyre: string
  sheen: string
  ram: string
}
function Pin({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="#22292a" stroke="#141819" strokeWidth="1" />
      <circle r={r * 0.72} fill="#acaca3" />
      <circle r={r * 0.48} fill="#444844" />
      <circle cy={-r * 0.1} r={r * 0.28} fill="#d6d7d0" />
    </g>
  )
}
function Tyre({ x, y, r, p }: { x: number; y: number; r: number; p: Paint }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 50})`}>
      <circle r="49" fill="#191f20" />
      {list(30).map((i) => (
        <path key={i} transform={`rotate(${12 * i})`} d="M-5-43l1-7h8l-1 7" fill="#34393a" />
      ))}
      <circle r="44" fill={p.tyre} stroke="#212425" strokeWidth="2" />
      <circle r="35" fill="none" stroke="#424847" strokeWidth="1.3" strokeDasharray="7 2" />
      <circle r="25" fill={p.shine} stroke="#161b1a" strokeWidth="3" />
      <circle r="22" fill={p.paint} />
      <circle r="15" fill={p.shade} />
      {list(8).map((i) => (
        <circle key={i} transform={`rotate(${45 * i})`} cy={-12} r={2} fill="#eee" />
      ))}
      <Pin x={0} y={0} r={8} />
    </g>
  )
}
function Tracks({ p }: { p: Paint }) {
  return (
    <g>
      <path d="M263 246q8-14 31-14h172l66 15-25 52H295l-24-7q-17-9-8-46" fill="#131a1c" />
      {list(6).map((i) => (
        <path key={i} d={`M${267 - i * 1.6} ${246 + 7 * i}l48 10`} stroke="#4a5051" strokeWidth="4" />
      ))}
      <rect
        x="289"
        y="246"
        width="248"
        height="65"
        rx="32.5"
        fill={p.tyre}
        stroke="#141a1b"
        strokeWidth="5"
      />
      <rect
        x="287"
        y="245"
        width="252"
        height="68"
        rx="34"
        fill="none"
        stroke="#363b3c"
        strokeWidth="9"
        strokeDasharray="10 3"
      />
      <rect
        x="287"
        y="245"
        width="252"
        height="68"
        rx="34"
        fill="none"
        stroke="#555a58"
        strokeWidth="5"
        strokeDasharray="2 11"
      />
      <rect x="296" y="254" width="234" height="50" rx="25" fill="#111719" stroke="#3d4141" strokeWidth="2" />
      {list(7).map((i) => (
        <g key={i}>
          <circle cx={354 + i * 20} cy={289} r={10.4} fill={p.steel} stroke="#141b1a" strokeWidth="2" />
          <Pin x={354 + i * 20} y={289} r={6} />
        </g>
      ))}
      <path d="M311 268l53-5 17-8h66l18 8 52 5v13H310z" fill={p.steel} stroke="#181e1f" strokeWidth="2" />
      <path d="M349 271h128" stroke="#868884" strokeWidth="2" />
      {[321, 505].map((x, i) => (
        <g key={x} transform={`translate(${x} 279)`}>
          <circle
            r="23"
            fill={p.steel}
            stroke="#606461"
            strokeWidth="2"
            strokeDasharray={i ? '3 2' : 'none'}
          />
          <circle r="18" fill="#272d2d" stroke="#161b1c" strokeWidth="1" />
          {list(8).map((j) => (
            <circle
              key={j}
              transform={`rotate(${45 * j})`}
              cy="-14"
              r="2.5"
              fill={i ? '#0d1111' : '#989a90'}
            />
          ))}
          <Pin x={0} y={0} r={10} />
        </g>
      ))}
      {list(4).map((i) => (
        <circle key={i} cx={365 + 32 * i} cy={276} r="1.4" fill="#ccc" />
      ))}
      <path d="M301 283l-62-21-7 15 69 21z" fill={p.steel} />
      <path d="M233 247l32 6-8 45-19 9-58-18 22-8 8-39" fill="#181f20" />
      <path d="M209 244l48 11q2 34-19 52l-58-18q26-7 29-45" fill={p.steel} />
      <path d="M185 288l54 16M209 244l48 11" stroke="#8d918a" strokeWidth="3" />
    </g>
  )
}
function Ram(
  { x, y, angle, length, width = 10, st } = { x: 0, y: 0, angle: 0, length: 50, width: 10, st: '' },
) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={`M0 0h${length}`} stroke="#222829" strokeWidth={width * 0.73} />
      <path d={`M0 -1h${length}`} stroke="#e6e9e6" strokeWidth={width * 0.48} />
      <path d={`M0 -3h${length}`} stroke="#969e9f" strokeWidth="1.5" />
      <rect
        y={-width * 0.5}
        width={0.62 * length}
        height={width}
        rx={2}
        fill={st}
        stroke="#303332"
        strokeWidth=".8"
      />
      <path
        d={`M4 0v-${width * 0.52}M${length * 0.62 - 3} ${-width * 0.5}v${width}M${length * 0.62 + 2} ${-width * 0.36}v${width * 0.7}`}
        stroke="#202524"
        strokeWidth="3"
      />
    </g>
  )
}
function Excavator({ p }: { p: Paint }) {
  return (
    <g transform="translate(-17 -1) scale(1.05 1)">
      <Tracks p={p} />
      <path d="M363 245v-22h105v22" fill="#202423" />
      <path d="M354 241h125m-128-7h128" stroke="#525655" strokeWidth="3" />
      <path d="M441 162v-26l20-7h53l15 8 7 32" fill="#232925" />
      <path d="M489 129v-17l7-5v22" stroke="#1c211f" strokeWidth="4" fill="#232925" />
      <path
        d="M304 200l14-25 38-6 20-19h149q22 1 24 26l1 31-7 17-188 5-51-14z"
        fill={p.shade}
        stroke="#3e3b2e"
        strokeWidth="1"
      />
      <path d="M362 170l81-24h79q24 1 28 22v34l-4 6H356z" fill={p.paint} />
      <path d="M431 152h66q27 0 31 12h-96z" fill={p.shine} />
      <rect x="451" y="165" width="88" height="40" rx="5" fill="none" stroke="#3c3729" opacity=".65" />
      {list(7).map((i) => (
        <path d={`M${497 + i * 6} 172l-5 19`} stroke="#393a30" strokeWidth="3" key={i} />
      ))}
      <path d="M447 186h44l-6 15h-38z" fill="#181f20" />
      <path d="M453 191h4l-1 5h-4zm7 0h3l-1 5h-3zm6 0h12l-1 5h-12z" fill="white" />
      <path d="M354 211h196l-4 14q-2 6-11 7H356z" fill={p.steel} />
      <rect x="531" y="213" width="14" height="6" rx="2" fill="#ba3526" />
      <path d="M322 183l2-29 11-64 72-5 14 7 2 111h-78z" fill="#152325" />
      <path d="M329 166l13-68 30 1-8 70z" fill={p.glass} />
      <path d="M332 150l10-50h28l-1 9z" fill="#b7dadd" opacity=".22" />
      <path d="M344 171l-6-27 11-23M348 169l6-14" stroke="#132327" strokeWidth="3" fill="none" />
      <path
        d="M365 196v-39l9-59q2-7 11-8h47q10 0 12 14l4 49-3 39-26 19h-51z"
        fill="#151c1d"
        stroke="#414843"
        strokeWidth="2"
      />
      <path d="M371 181v-24l9-53q1-6 6-6h28l6 82-7 12h-35zM421 97h10q6 0 7 11l3 44-16 1z" fill={p.glass} />
      <path d="M372 164l43-28 2 28-43 23zM380 104h32l-36 24z" fill="#d2f0eb" opacity=".12" />
      <path d="M371 173h12v-10l-5-12 5-2 7 13h6l8-33 8-2-5 31v26l-22 6-11-6z" fill="#152223" opacity=".7" />
      <path d="M365 156h58M414 97l8 86-10 13h-37" fill="none" stroke="#303c3b" strokeWidth="4" />
      <path d="M361 182l2-32 9-47M349 162l2-12 9-43" stroke="#d9d9d0" fill="none" strokeWidth="2.5" />
      <path d="M442 162h-14v19l14-12z" fill={p.paint} />
      <rect x="410" y="159" width="5" height="12" rx="2" fill="#b4b6a9" />
      <path d="M329 96l3-11 28-3 81 1 7 9-5 4z" fill={p.steel} />
      <path d="M339 83l14-6 82 1 9 6z" fill={p.shine} />
      <path d="M417 77v-5h16v5z" fill="#252d2c" />
      <path d="M420 72v-9q5-4 10 0v9z" fill="#ec7e27" />
      <path d="M335 89h8m6 0h8" stroke="#fff4d1" strokeWidth="5" />
      <path d="M367 209h63v9h-63z" fill="#202627" />
      <path d="M369 210h58" stroke="#b8bbb5" strokeDasharray="4 2" strokeWidth="2" />
      <path d="M352 83l-12 2-11-9-1-15" fill="none" stroke="#1f2524" strokeWidth="3" />
      <rect x="324" y="57" width="7" height="14" rx="3" fill="#272b2c" />
      <path d="M339 176q-26-65-65-115-11-16-36-12l-91 23-2 8 84-17c28-7 36 16 44 42l27 86z" fill={p.shade} />
      <path
        d="M345 183Q312 101 270 58q-13-15-28-13L141 65l-4 14 87-6q20-2 30 23l47 111 49 5z"
        fill={p.paint}
        stroke={p.shade}
        strokeWidth="1.5"
      />
      <path d="M145 66l95-20q12-2 21 4l-94 19-25 1z" fill={p.shine} />
      <path d="M246 76q10-4 17 4l54 84-17-8z" fill={p.shade} opacity=".45" />
      <path d="M261 82l12 2 40 66h-13z" fill="#202928" />
      <path d="M273 94l27 44" stroke="white" strokeWidth="5" strokeDasharray="5 2 8 2 7 2 5 3" />
      <path d="M345 190l-40-25-17 3-4 43 17 12h55v-19z" fill={p.paint} stroke={p.shade} strokeWidth="2" />
      <path d="M289 179v27l12 9v-36z" fill={p.shade} />
      <path
        d="M312 170q-11-51-56-107-5-6-14-6L149 77M315 170q-10-50-53-106-8-10-26-10L150 74"
        fill="none"
        stroke="#232727"
        strokeWidth="2.3"
      />
      <path d="M329 185q-14-69-47-100m44 106q-7-63-47-105" fill="none" stroke="#111a1b" strokeWidth="2" />
      <Ram x={299} y={189} length={118} angle={-118} width={15} st={p.ram} />
      <path d="M270 85l-19-15-19 16 18 13 19-3" fill={p.paint} />
      <path d="M271 60l-17-29-24 11-9 14" fill={p.shade} />
      <path d="M160 27l4 24-14 53-29 74-17 93-18 1 7-97 26-104 13-26z" fill={p.shade} />
      <path
        d="M163 26l7 18-19 56-26 72-18 95-13 2 6-91 32-112 2-15z"
        fill={p.paint}
        stroke={p.shade}
        strokeWidth="1"
      />
      <path
        d="M94 195l11-56 36-89 18-25-6-3-22 18-27 49-18 90"
        stroke="#222829"
        strokeWidth="3.3"
        fill="none"
      />
      <path
        d="M162 30q30-24 95-2l14 25m-109-20q40-21 90-1l13 22"
        stroke="#262b2b"
        strokeWidth="2.8"
        fill="none"
      />
      <Ram x={250} y={40} angle={184} length={93} width={13} st={p.ram} />
      <path d="M123 86L92 138l-14 71-5 10-7 24" stroke="#272e2e" strokeWidth="4" fill="none" />
      <Ram x={112} y={95} angle={108} length={151} width={13} st={p.ram} />
      <path d="M114 86L95 86l20-17 10-3 4 28-16 13z" fill={p.paint} />
      <path d="M69 233l37 4 8 37-38-8z" stroke="#252927" fill={p.steel} strokeWidth="2" />
      <path d="M67 238l24 32m-21-29l26-15" stroke="#3d4440" strokeWidth="9" />
      <path d="M63 257l37-6 12 15 42 23 8 12-58 10q-37 2-43-16l-9-25z" fill="#171d1e" />
      <path
        d="M69 258l17-1 13 23 47 19 7 9h-43q-27 0-34-14z"
        fill={p.steel}
        stroke="#242a2a"
        strokeWidth="2"
      />
      <path d="M72 266l15 24 38 13m-62-39l6 30" fill="none" stroke="#737671" strokeWidth="2.5" />
      {list(4).map((i) => (
        <path
          key={i}
          d={`M${136 + i * 5} ${306 - i * 5}l24 5-2 5-19-3z`}
          fill={p.steel}
          stroke="#131a1b"
          strokeWidth="1.4"
        />
      ))}
      {[
        [318, 203, 9],
        [297, 187, 6],
        [244, 86, 7],
        [250, 41, 6],
        [161, 34, 6],
        [143, 72, 8],
        [112, 94, 5],
        [68, 239, 6],
        [98, 229, 5],
        [88, 265, 6],
        [101, 256, 7],
      ].map(([x, y, r]) => (
        <Pin key={x} x={x} y={y} r={r} />
      ))}
    </g>
  )
}

function Utility({ p, kind }: { p: Paint; kind: string }) {
  const loader = kind === 'Skid steers',
    roller = kind === 'Compactors',
    power = kind === 'Generators',
    wash = kind === 'Pressure washers',
    lift = kind === 'Lifts',
    mix = kind === 'Concrete tools'
  if (loader || roller)
    return (
      <g>
        <path d="M476 118h-20V62l8-9 5 3-5 8v39h12z" fill="#282c2a" />
        <path
          d="M224 168l48-114 15-14h81q17 0 23 20l15 117z"
          fill={p.steel}
          stroke="#1e2424"
          strokeWidth="6"
        />
        <path d="M239 161l23-66 20-42h21l-28 108zm46 0l24-108h69l12 108z" fill={p.glass} />
        <path d="M355 80l15-5 4 50-3 29h-55l-6-16h38z" fill="#161c1d" />
        {list(11).map((i) => (
          <path
            d={`M${311 + i * 6} 52l${-21 + 2 * i} 108m-12 ${-3 - i * 9}h109`}
            stroke="#192625"
            strokeWidth="2"
            opacity=".6"
            key={i}
          />
        ))}
        <path d="M255 50l9-17h120l14 16z" fill={p.shine} />
        <path
          d="M195 183h198l7-77h85q22 3 24 25v107l-28 19-302 4z"
          fill={p.paint}
          stroke={p.shade}
          strokeWidth="2"
        />
        <path d="M401 109h82l13 25h-82zM171 218h340v39H168z" fill={p.steel} />
        {list(5).map((i) => (
          <path d={`M${448 + i * 10} 142l-5 24`} stroke="#363c3a" strokeWidth="5" key={i} />
        ))}
        <Tyre x={442} y={247} r={68} p={p} />
        {loader ? (
          <g>
            <Tyre x={265} y={247} r={68} p={p} />
            <path d="M411 211L213 163 135 271" stroke="#262a2c" strokeWidth="27" fill="none" />
            <path
              d="M154 265l43-99 18-13 141 2 49-60 45 2-14 51-63 39-149-8-60 94z"
              fill={p.paint}
              stroke={p.shade}
              strokeWidth="3"
            />
            <Ram x={343} y={202} angle={-45} length={105} width={15} st={p.ram} />
            <Pin x={420} y={118} r={12} />
            <Pin x={231} y={166} />
            <path
              d="M132 210l29 37 29 44-16 22H52l-24-12 98-31z"
              fill={p.steel}
              stroke="#26292a"
              strokeWidth="3"
            />
            <path d="M32 302l49 9 75-17-22-36z" fill="#191f20" />
          </g>
        ) : (
          <g>
            <rect x="57" y="163" width="203" height="149" rx="72" fill={p.steel} />
            <circle cx="187" cy="238" r="74" fill={p.tyre} stroke="#474943" strokeWidth="4" />
            <circle cx="187" cy="238" r="56" fill={p.steel} />
            <rect x="90" y="213" width="240" height="50" rx="15" fill={p.paint} />
            <Pin x={187} y={238} r={20} />
            <path d="M67 170l42-20h181v25H84z" fill={p.paint} />
          </g>
        )}
      </g>
    )
  if (lift)
    return (
      <g>
        <path d="M151 304v-78h302v78z" fill={p.steel} />
        <rect x="143" y="211" width="318" height="51" rx="6" fill={p.paint} />
        {[178, 424].map((x) => (
          <Tyre key={x} p={p} x={x} y={284} r={32} />
        ))}
        {list(3).map((i) => (
          <g key={i} transform={`translate(0 ${115 + i * 34})`}>
            <path d="M177 0l232 38m-232 0L409 0" stroke="#4d5553" strokeWidth="14" strokeLinejoin="round" />
            {[181, 298, 409].map((x) => (
              <Pin key={x} x={x} y={x === 298 ? 18 : 0} r={5} />
            ))}
          </g>
        ))}
        <rect x="125" y="91" width="342" height="22" rx="2" fill={p.paint} />
        <path
          d="M128 95V26h331v68M128 58h331M186 94V27m101 68V27m90 68V27"
          stroke={p.shade}
          strokeWidth="6"
          fill="none"
        />
        <path d="M134 92V28h323v64M134 58h325" stroke={p.shine} strokeWidth="3" fill="none" />
        <rect x="185" y="221" width="168" height="28" rx="2" fill={p.shade} />
        <rect x="363" y="221" width="66" height="28" rx="2" fill="#454846" />
      </g>
    )
  if (power || wash)
    return (
      <g transform={wash ? 'translate(50 8) scale(.87 1)' : ''}>
        <path
          d={
            wash
              ? 'M461 241l19-169q4-24-26-24h-83M140 254V141q0-23 30-23h153'
              : 'M131 241V103q0-24 22-24h288q25 0 25 23v146'
          }
          fill="none"
          stroke={p.steel}
          strokeWidth="24"
        />
        <rect x="166" y="145" width="256" height="132" rx="18" fill={p.paint} />
        <rect x="155" y="102" width="244" height="70" rx="9" fill={p.paint} />
        <rect x="185" y="86" width="51" height="17" rx="5" fill={p.steel} />
        <rect x="139" y="154" width="150" height="101" rx="7" fill={p.steel} />
        {list(3).map((i) => (
          <circle key={i} cx={171 + i * 42} cy="199" r="16" fill="#181e1e" stroke="#90918c" strokeWidth="2" />
        ))}
        <circle cx="360" cy="191" r="62" fill={p.tyre} />
        {list(12).map((i) => (
          <path
            d="M359 145v26"
            transform={`rotate(${30 * i} 360 191)`}
            stroke="#656962"
            strokeWidth="5"
            key={i}
          />
        ))}
        <path d="M124 218l36 60h272l47-38" stroke={p.steel} strokeWidth="18" fill="none" />
        <Tyre x={421} y={262} r={54} p={p} />
        <path d="M158 283h38l-8 30h-25z" fill="#262826" />
        {wash && (
          <>
            <path
              d="M103 175L31 49M76 149q21 149 158 72t51-135q-66-27-92 19"
              fill="none"
              stroke="#232524"
              strokeWidth="8"
            />
            <path d="M92 131l30 53h-19L76 135z" fill={p.paint} />
            <circle cx="321" cy="84" r="30" fill={p.tyre} />
          </>
        )}
      </g>
    )
  if (mix)
    return (
      <g>
        <path d="M219 310l61-142h87l41 118M103 243h321" fill="none" stroke={p.steel} strokeWidth="15" />
        <g transform="rotate(-30 292 139)">
          <path d="M199 59q58-22 97-22l79 12q27 5 29 42v84q-6 38-45 49l-76 5-84-28z" fill={p.paint} />
          <ellipse cx="199" cy="130" rx="31" ry="72" fill={p.tyre} stroke={p.shine} strokeWidth="9" />
          <path d="M287 39q43 100-2 190" stroke="#373933" strokeWidth="16" fill="none" />
        </g>
        <circle cx="348" cy="169" r="49" fill="none" stroke="#303634" strokeWidth="9" />
        <path d="M348 120v98m-49-49h98" stroke="#383a35" strokeWidth="8" />
        <Tyre x={404} y={261} r={53} p={p} />
        <Pin x={348} y={169} r={13} />
      </g>
    )
  return (
    <g>
      <path d="M37 228h184M130 228v74" stroke={p.steel} strokeWidth="15" />
      <path d="M173 219h368l21-146h-35l-23 124H133v-84h-18v119z" fill={p.paint} />
      <path
        d="M122 127h377M116 157h395M152 208v-88m78 88v-88m77 88v-88m76 88v-88m78 88v-88"
        stroke="#343635"
        strokeWidth="9"
      />
      <path d="M158 238h379" stroke={p.steel} strokeWidth="20" />
      <Tyre x={313} y={268} r={48} p={p} />
      <Tyre x={422} y={268} r={48} p={p} />
      <path d="M255 247l27-37h166l30 37" stroke={p.paint} strokeWidth="13" fill="none" />
    </g>
  )
}

function ModelArt({ p, kind, title }: { p: Paint; kind: string; title: string }) {
  // The geometry changes with the tool itself as well as the supplier paint.
  if (/cut-off saw/i.test(title))
    return (
      <g>
        <path d="M361 159l125-2 46 56 2 44-113 4" stroke="#22272a" strokeWidth="21" fill="none" />
        <rect x="451" y="160" width="47" height="12" rx="4" fill="#e8ae55" />
        <path
          d="M203 210l74-75 80-17 73 29 29 87-43 41H212z"
          fill={p.paint}
          stroke={p.shade}
          strokeWidth="3"
        />
        <path
          d="M241 196l23-102q3-17 24-17h53q23 1 34 23l23 46"
          stroke={p.steel}
          strokeWidth="16"
          fill="none"
        />
        <path d="M269 98l13-9h64l15 12" stroke="#444844" strokeWidth="7" fill="none" />
        <circle cx="370" cy="205" r="48" fill={p.tyre} />
        {list(19).map((i) => (
          <path
            key={i}
            d="M370 165v19"
            stroke="#626761"
            strokeWidth="6"
            transform={`rotate(${(i * 360) / 19} 370 205)`}
          />
        ))}
        <path d="M213 213l78-41q29-8 33 20t-21 32l-89 17z" fill={p.steel} />
        <circle cx="169" cy="217" r="99" fill={p.steel} stroke="#bfc0b9" strokeWidth="4" />
        <circle cx="169" cy="217" r="88" fill="#b8b9b4" />
        <circle cx="169" cy="217" r="79" fill={p.sheen} />
        {list(24).map((i) => (
          <path
            key={i}
            d="M169 119v13"
            stroke="#2d3335"
            strokeWidth="3"
            transform={`rotate(${i * 15} 169 217)`}
          />
        ))}
        <path d="M61 233a108 108 0 0 1 215-22z" fill={p.paint} stroke={p.shade} strokeWidth="5" />
        <path d="M95 161q57-73 144-5" stroke={p.shine} strokeWidth="5" fill="none" />
        <path d="M169 217l133-24" stroke={p.tyre} strokeWidth="22" />
        <Pin x={169} y={217} r={18} />
        <Pin x={302} y={193} r={12} />
        <Pin x={370} y={205} r={15} />
      </g>
    )
  if (/power trowel/i.test(title))
    return (
      <g>
        <path d="M257 240l80-109L468 54l68 8" fill="none" stroke={p.steel} strokeWidth="16" />
        <path d="M458 56l31-27h57M399 96l-111 21-72 71" fill="none" stroke="#313536" strokeWidth="6" />
        <rect x="479" y="19" width="66" height="15" rx="5" fill={p.tyre} />
        <rect x="209" y="188" width="52" height="84" rx="14" fill={p.steel} />
        <rect x="154" y="125" width="136" height="75" rx="13" fill={p.paint} />
        <rect x="170" y="110" width="78" height="19" rx="4" fill="#212725" />
        <circle cx="254" cy="162" r="40" fill={p.tyre} />
        <Pin x={254} y={162} r={13} />
        <path d="M81 263l137 10 82 27-140-7zm158 8l87-17 61 6-90 22z" fill={p.steel} />
        <g stroke="#272b29" strokeWidth="7" fill="none">
          <ellipse cx="234" cy="280" rx="176" ry="34" />
          <ellipse cx="234" cy="249" rx="166" ry="30" />
          <path d="M58 280l10-31 137-37m-33 97l2-31 45-53m71 84l-5-30-40-63m165 64l-10-31-138-39" />
        </g>
      </g>
    )
  if (/plate compactor|rammer/i.test(title)) {
    const ram = /rammer/i.test(title)
    return (
      <g>
        <path d={ram ? 'M176 291h169l-15 22H176z' : 'M70 265l45 12h248l9 35H101z'} fill={p.steel} />
        {ram ? (
          <g>
            <path d="M214 182h85v107h-85z" fill={p.shade} />
            {list(9).map((i) => (
              <rect key={i} x="207" y={195 + 9 * i} width="99" height="8" rx="3" fill={p.tyre} />
            ))}
          </g>
        ) : (
          <>
            <rect x="124" y="228" width="220" height="51" rx="15" fill={p.paint} />
            <path
              d="M307 253l99-163 65-36h50m-189 182l106-143 52-14h37"
              stroke={p.steel}
              strokeWidth="13"
              strokeLinejoin="round"
              fill="none"
            />
            <path d="M385 124l32-44 62-25" fill="none" stroke={p.shade} strokeWidth="8" />
            <Pin x={310} y={253} r={14} />
          </>
        )}
        <g transform={ram ? 'translate(19 -64)' : ''}>
          <path
            d={
              ram ? 'M145 191l-21-59q2-25 23-27h205q29 0 53 32l29 42h-94' : 'M154 235l-16-76 15-34h127l17 99'
            }
            fill="none"
            stroke={p.tyre}
            strokeWidth="14"
          />
          <rect x="152" y="151" width="163" height="93" rx="13" fill={p.steel} />
          <rect x="160" y="118" width="116" height="52" rx="10" fill={p.paint} />
          <rect x="184" y="111" width="38" height="11" rx="4" fill="#232925" />
          <rect x="159" y="169" width="61" height="62" rx="5" fill={p.paint} />
          <circle cx="261" cy="201" r="48" fill={p.tyre} />
          {list(14).map((i) => (
            <path
              key={i}
              d="M260 163v19"
              stroke="#606862"
              strokeWidth="7"
              transform={`rotate(${(i * 360) / 14} 261 201)`}
            />
          ))}
          <Pin x={261} y={201} r={12} />
          <path d="M134 240h194v14H134z" fill={p.steel} />
        </g>
      </g>
    )
  }
  if (/boom lift/i.test(title)) {
    const tow = /towable/i.test(title)
    return (
      <g>
        <path d="M45 103V29h109v74M104 29v74M46 66h108" stroke={p.shade} fill="none" strokeWidth="6" />
        <rect x="38" y="98" width="132" height="16" fill={p.paint} rx="3" />
        <path d="M151 105L389 49l49 131" stroke="#343835" strokeWidth="22" fill="none" />
        <path d="M169 104L389 49l65 143" stroke={p.paint} strokeWidth="15" fill="none" />
        <path d="M173 114L389 65l38 139" stroke={p.steel} strokeWidth="7" fill="none" />
        <path d="M243 84l55-13" stroke="#e6e7df" strokeWidth="9" />
        <path d="M311 165l66-91 18 1-42 91z" fill={p.paint} />
        <path d="M312 137l76-88" stroke={p.shade} strokeWidth="22" fill="none" />
        <path d="M312 137l76-88" stroke={p.paint} strokeWidth="16" fill="none" />
        <path d="M273 236l48-102 44 1 82 85" stroke={p.tyre} strokeWidth="18" fill="none" />
        <path d="M273 236l48-102 44 1 82 85" stroke={p.paint} strokeWidth="12" fill="none" />
        <Pin x={389} y={49} r={14} />
        <Pin x={155} y={105} r={9} />
        <Pin x={321} y={136} r={10} />
        <path d="M236 224h264l-31 41H250z" fill={p.steel} />
        <path d="M246 219l14-23 77-2 36-25h73q36 0 45 43l-2 23H248z" fill={p.paint} />
        {list(7).map((i) => (
          <path key={i} d={`M${409 + 8 * i} 184l-6 24`} stroke="#353630" strokeWidth="4" />
        ))}
        {tow ? (
          <>
            <path d="M92 256h450M245 242l-38 61m265-60l36 60" stroke={p.steel} strokeWidth="13" />
            <Tyre p={p} x={361} y={273} r={42} />
          </>
        ) : (
          <>
            <Tyre p={p} x={278} y={269} r={47} />
            <Tyre p={p} x={463} y={269} r={47} />
          </>
        )}
      </g>
    )
  }
  if (/enclosed|flatbed|towable diesel/i.test(title)) {
    const enclosed = /enclosed/i.test(title),
      power = /diesel/i.test(title)
    return (
      <g>
        <path d="M37 228h184M130 228v74" stroke={p.steel} strokeWidth="15" />
        <path d="M158 238h379" stroke={p.steel} strokeWidth="20" />
        {enclosed ? (
          <g>
            <rect
              x="145"
              y="53"
              width="390"
              height="176"
              rx="11"
              fill={p.sheen}
              stroke="#4a5150"
              strokeWidth="5"
            />
            <path d="M155 65h372v152H155z" fill="#e3e5e1" />
            {list(8).map((i) => (
              <path key={i} d={`M${158 + 52 * i} 67v150`} stroke="#b7beb9" strokeWidth="3" />
            ))}
            <rect x="169" y="72" width="79" height="138" fill="#eaeae6" stroke="#687370" strokeWidth="3" />
            <rect x="226" y="127" width="14" height="19" rx="3" fill={p.steel} />
            <path d="M252 130h270l-90 21H270z" fill={p.paint} />
            <path d="M286 158h123l-70 13z" fill={p.steel} />
          </g>
        ) : power ? (
          <g>
            <rect x="182" y="88" width="329" height="140" rx="15" fill={p.paint} />
            <path d="M386 86V64h26v21m-175 1V61l28-9" fill="none" stroke="#232a29" strokeWidth="9" />
            <rect x="194" y="103" width="102" height="90" rx="8" fill={p.steel} />
            {list(10).map((i) => (
              <path key={i} d={`M203 ${113 + 8 * i}h82`} stroke="#59615d" strokeWidth="3" />
            ))}
            <rect
              x="307"
              y="102"
              width="129"
              height="112"
              rx="7"
              stroke={p.shade}
              fill="none"
              strokeWidth="2"
            />
            <rect x="326" y="114" width="56" height="31" rx="4" fill={p.glass} />
            <rect x="443" y="119" width="53" height="43" rx="4" fill="#263432" />
          </g>
        ) : (
          <g>
            <path d="M141 210h392v19H141z" fill={p.paint} />
            <path d="M537 229l27-94" stroke={p.steel} strokeWidth="14" />
            {list(10).map((i) => (
              <path key={i} d={`M${150 + 38 * i} 219h21`} stroke="#fff" strokeWidth="5" />
            ))}
          </g>
        )}
        <Tyre x={313} y={268} r={48} p={p} />
        <Tyre x={422} y={268} r={48} p={p} />
        <path d="M255 247l27-37h166l30 37" stroke={p.paint} strokeWidth="13" fill="none" />
      </g>
    )
  }
  if (/track loader/i.test(title))
    return (
      <>
        <g transform="scale(1 .88)">
          <Utility p={p} kind={kind} />
        </g>
        <g transform="translate(-162 -89) scale(1.25 1.28)">
          <Tracks p={p} />
        </g>
      </>
    )
  return <Utility p={p} kind={kind} />
}

export function Equipment({ listing: l, className }: { listing: any; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const kind = l?.category || 'Excavators'
  const palette =
    l?.vendorId === 'oakline'
      ? ['#d35829', '#913a21', '#ff9158']
      : l?.vendorId === 'lonestar'
        ? ['#299187', '#144c47', '#9ad3cb']
        : ['#f6af25', '#a35813', '#ffda76']
  const gradients: Record<string, string[]> = {
    paint: [palette[2], palette[0], palette[0], palette[1]],
    shade: [palette[1], palette[0], palette[1]],
    shine: [palette[2], palette[0]],
    glass: ['#2c4447', '#517277', '#284145', '#16292c'],
    steel: ['#555a58', '#262c2d', '#1b2022'],
    tyre: ['#494c4b', '#161b1d', '#313738', '#161b1d'],
    sheen: ['#d6dede', '#6d716e', '#e3e8e2'],
    ram: ['#363d3f', '#939692', '#323838', '#222828'],
  }
  const p = Object.fromEntries(Object.keys(gradients).map((k) => [k, `url(#${id}${k})`])) as Paint
  return (
    <svg
      className={className}
      role="img"
      aria-label={l?.title || kind}
      viewBox="0 0 600 340"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {Object.entries(gradients).map(([k, colors]) => (
          <linearGradient key={k} id={id + k} x1="0%" y1="0%" x2={k === 'glass' ? '42%' : '0%'} y2="100%">
            {colors.map((color, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={id + 'shadow'}>
          <stop stopColor="#191b18" stopOpacity=".36" />
          <stop offset="1" stopColor="#1f2722" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="318" cy="311" rx="281" ry="21" fill={`url(#${id}shadow)`} />
      {kind === 'Excavators' ? <Excavator p={p} /> : <ModelArt p={p} kind={kind} title={l?.title || ''} />}
    </svg>
  )
}
