// A streetscape drawn in layers. All dimensions are local to the 450 × 180 view.
const ink = '#22574d';
const pine = '#327669';
const cream = '#fff6d9';

function Tree({
  x,
  y,
  size = 1,
  color = pine,
}: {
  x: number;
  y: number;
  size?: number;
  color?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-17-34C-17-48-12-69 0-69S17-49 17-34 10-13 0-13-17-19-17-34Z" fill={color} />
      <path d="M0 0V-51M-10-38 0-28 10-41M0-41 6-49" fill="none" stroke={ink} strokeWidth="1.7" />
    </g>
  );
}

function Cottage({
  x,
  y,
  scale = 1,
  facade,
  roof,
}: {
  x: number;
  y: number;
  scale?: number;
  facade: string;
  roof: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path fill={facade} d="M0 0v-50l21-25 21 25V0Z" />
      <path fill="#cfdbb8" d="M42 0v-50H87V0Z" />
      <path fill={ink} opacity=".18" d="M42 0v-50h45v4H46V0Z" />
      <path fill={roof} d="m21-75 49 0 21 26H42Z" />
      {[30, 38, 46, 54, 62].map((x) => (
        <path
          key={x}
          d={`M${x}-73l18 22`}
          fill="none"
          stroke="#fff"
          opacity=".33"
          strokeWidth=".9"
        />
      ))}
      <path stroke={ink} strokeWidth="2.5" d="m-3-47 24-29 23 29" fill="none" />
      <path fill={ink} d="M15 0v-16a6 6 0 0 1 12 0V0Z" />
      <circle cx="24" cy="-7" r="1" fill={cream} />
      <circle cx="21" cy="-54" r="4" fill={ink} />
      {[8, 26, 50, 62, 74].map((n) => (
        <g key={n} fill={ink}>
          <path d={`M${n}-40h7v12h-7Z`} />
          <path d={`M${n}-36h7`} stroke={cream} strokeWidth="1.1" />
          <path d={`M${n - 1}-27h9`} stroke={cream} strokeWidth="2" />
        </g>
      ))}
      <path d="M49 0v-18h31V0Z" fill={ink} />
      <path d="M59 0v-18M70 0v-18" stroke={cream} strokeWidth="1.6" />
      <path d="M46-14l4-8h29l5 8Z" fill={cream} />
      {[52, 59, 66, 73].map((x) => (
        <path key={x} d={`M${x}-22h3l${(x - 63) / 5} 8h-4Z`} fill="#df754c" />
      ))}
    </g>
  );
}

export function CommonsScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 450 180"
      className={className}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="331" cy="61" r="32" fill="#f3bc66" />
      <path d="M12 137C104 129 205 39 281 79S375 50 450 55V180H13Z" fill="#b8d7be" />
      <path d="M28 142Q109 95 214 109C289 101 385 59 450 82V180H26Z" fill="#8dbda0" />
      <path
        d="M122 64h64c-6-8-17-9-22-6-4-14-26-12-27 0-7-1-12 1-15 6Zm238-26h86c-1-4-9-8-16-6-6-19-33-17-36-2-14-4-20 4-34 8Z"
        fill="#fffdf2"
      />
      <g stroke={ink} strokeWidth="1.5" strokeLinecap="round">
        <path d="M225 35q6 0 8 4 3-6 9-6m9-16q4 0 7 4 1-4 7-5m-66 9q5 0 6 3 3-4 6-4" />
      </g>
      <Tree x={157} y={128} size={0.81} color="#699c73" />
      <Tree x={182} y={133} size={1.02} color="#448776" />
      <Cottage x={132} y={140} scale={0.67} facade="#f9d5a0" roof="#bd6741" />
      <Cottage x={198} y={139} scale={0.94} facade={cream} roof="#408777" />
      <Tree x={280} y={137} size={1.15} color="#649760" />
      <Tree x={361} y={145} size={1.27} color="#589477" />
      <Cottage x={365} y={139} scale={0.76} facade="#f6bf84" roof={ink} />
      <Cottage x={285} y={143} scale={1.08} facade="#ffe5b6" roof="#cf6843" />
      <path d="M0 180c22-39 149-45 211-41l239 1v40Z" fill="#93bc72" />
      <path d="M61 180c89-44 265-22 389-35v35Z" fill="#609d75" />
      <path d="M210 180c-4-20 84-22 105-37h-10c-29 15-137 10-154 37Z" fill="#ffebbd" />
      <path d="M135 180q-1-18 39-24m55 21q10-6 38-7" stroke="#356858" strokeWidth="1.1" />
      <Tree x={106} y={156} size={1.11} color="#427e5e" />
      <Tree x={80} y={161} size={0.76} color="#80a864" />
      <Tree x={394} y={155} size={1.57} color="#2c715e" />
      <Tree x={424} y={167} size={1.93} color="#699c62" />
      <path
        d="M0 180q33-23 59-6 8-16 33-11 8-20 22-9 14-9 24 9v17Zm275 0c6-16 33-15 44-6 5-21 33-40 56-13 11-14 25-15 36-6 6-21 22-33 39-29v54Z"
        fill={ink}
      />
      <g strokeWidth="1.9" strokeLinecap="round">
        <path
          d="M340 180q2-26 18-46m-18 42-11-17m15 3 15-8m-243 25-11-20m7 14 5-16m290 22 12-20"
          stroke="#9cbb6e"
        />
        <path d="M196 149v-7m-2 0v-7h9v7m-9-4h9m-3 0v11m-7-6h12" stroke={ink} />
      </g>
      {[
        [328, 158],
        [358, 134],
        [359, 154],
        [104, 159],
        [117, 156],
        [419, 157],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" fill="#f3aa56" />
      ))}
      <g fill={ink} stroke={ink} strokeWidth="1.7">
        <circle cx="244" cy="145" r="5.5" fill="none" />
        <circle cx="262" cy="145" r="5.5" fill="none" />
        <path d="m244 145 6-8 5 8h-11m11 0 6-10m1 10-3-13h-4m-7 1h5" fill="none" />
      </g>
    </svg>
  );
}
