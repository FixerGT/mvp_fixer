import { useId } from 'react'
import { MASCARA_BURBUJA, estiloMascara, estiloPieza, type Pieza } from '../../animations/estados'
import { DonNeto } from './don-neto'
import { destello, estrella } from './destello'
import { P } from './paleta'

/**
 * La sala de la historia: pared, ventana con volcán, sofá, mesa, taza, café,
 * la persona, la burbuja del teléfono, el reloj del turno y Don Neto.
 * `fotograma` fija el estado inicial con CSS; GSAP lo toma desde ahí cuando hay animación.
 */
interface EscenaSalaProps {
  fotograma: number
  titulo: string
  descripcion: string
  className?: string
}

const c = { stroke: P.tinta, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const ui = { fontFamily: 'var(--ui)' }
const head = { fontFamily: 'var(--head)' }

export function EscenaSala({ fotograma, titulo, descripcion, className }: EscenaSalaProps) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const ids = {
    titulo: `t-${id}`,
    desc: `d-${id}`,
    tapiz: `tapiz-${id}`,
    mascara: `m-${id}`,
    escena: `e-${id}`,
  }
  const pieza = (p: Pieza) => ({ 'data-pieza': p, style: estiloPieza(p, fotograma) })

  return (
    <svg
      viewBox="0 0 800 800"
      role="img"
      aria-labelledby={`${ids.titulo} ${ids.desc}`}
      className={className}
      data-escena
    >
      <title id={ids.titulo}>{titulo}</title>
      <desc id={ids.desc}>{descripcion}</desc>
      <defs>
        <clipPath id={ids.escena}>
          <rect width="800" height="800" rx="28" />
        </clipPath>
        <clipPath id={ids.mascara}>
          <circle
            data-mascara
            cx={MASCARA_BURBUJA.cx}
            cy={MASCARA_BURBUJA.cy}
            r={MASCARA_BURBUJA.radio}
            style={estiloMascara(fotograma)}
          />
        </clipPath>
        <pattern id={ids.tapiz} width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill={P.textilBase} />
          <path d="M0 5 L5.5 0.5 L11 5 L16.5 0.5 L22 5" stroke={P.textilSol} strokeWidth="2" fill="none" />
          <path d="M0 17 L5.5 21.5 L11 17 L16.5 21.5 L22 17" stroke={P.textilVerde} strokeWidth="2" fill="none" />
          <path d="M11 7 L15 11 L11 15 L7 11 Z" fill={P.textilBlanco} />
          <path d="M0 8 L3 11 L0 14 Z M22 8 L19 11 L22 14 Z" fill={P.textilAzul} />
        </pattern>
      </defs>

      <g clipPath={`url(#${ids.escena})`}>
        {/* Pared y piso */}
        <rect width="800" height="580" fill={P.pared} />
        <path d="M0 0 L800 0 L800 40 C600 52 220 30 0 46 Z" fill={P.paredSombra} opacity="0.6" />
        <rect y="572" width="800" height="228" fill={P.piso} />
        <g stroke={P.pisoLinea} strokeWidth="1.8" strokeLinecap="round">
          {[-60, 40, 140, 240, 340, 440, 540, 640, 740, 840].map((x) => (
            <path key={x} d={`M${x} 580 L${400 + (x - 400) * 1.7} 800`} />
          ))}
          <path d="M70 640 L150 640 M300 690 L380 690 M520 650 L600 650 M610 760 L700 760 M120 750 L200 750" />
        </g>
        <path d="M0 740 C200 728 600 728 800 740 L800 800 L0 800 Z" fill={P.pisoSombra} opacity="0.5" />
        <rect x="-4" y="564" width="808" height="14" fill={P.zocalo} {...c} />

        {/* Tapiz de textil */}
        <path d="M86 150 L222 150" stroke={P.maderaSombra} strokeWidth="6" strokeLinecap="round" />
        <path d="M98 154 L210 154 L210 282 L98 282 Z" fill={`url(#${ids.tapiz})`} {...c} />
        <path d="M104 282 L104 296 M114 282 L114 298 M124 282 L124 296 M134 282 L134 298 M144 282 L144 296 M154 282 L154 298 M164 282 L164 296 M174 282 L174 298 M184 282 L184 296 M194 282 L194 298 M204 282 L204 296" stroke={P.textilBase} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M154 150 L154 132 L142 150 M154 132 L166 150" stroke={P.tinta} strokeWidth="1.8" fill="none" strokeLinecap="round" />

        {/* Ventana con volcán */}
        <rect x="300" y="96" width="176" height="232" rx="6" fill="#FFFFFF" {...c} />
        <rect x="314" y="110" width="148" height="204" fill={P.cielo} />
        <path d="M330 150 C330 140 344 136 352 142 C356 134 372 134 374 146 C384 146 386 158 376 160 L334 160 C326 160 324 152 330 150 Z" fill="#FFFFFF" />
        <path d="M314 314 L314 258 C336 250 360 220 384 182 C392 170 402 170 410 182 C430 214 446 238 462 248 L462 314 Z" fill={P.volcan} />
        <path d="M384 182 C392 170 402 170 410 182 C420 198 430 214 440 228 C420 220 404 204 396 188 Z" fill={P.volcanLuz} />
        <path d="M388 110 L388 314 M314 212 L462 212" stroke="#FFFFFF" strokeWidth="7" />
        <rect x="314" y="110" width="148" height="204" fill="none" {...c} />
        <rect x="290" y="322" width="196" height="14" rx="4" fill="#FFFFFF" {...c} />

        {/* Puerta (la hoja gira hacia la derecha) */}
        <rect x="640" y="250" width="136" height="320" fill="#2A2560" {...c} />
        <path d="M646 570 L770 570 L800 620 L616 620 Z" fill="#FFF0C7" opacity="0.55" />
        <g {...pieza('puerta')}>
          <rect x="646" y="256" width="124" height="314" fill={P.puerta} {...c} />
          <rect x="662" y="276" width="92" height="116" rx="6" fill={P.puertaSombra} />
          <rect x="662" y="414" width="92" height="132" rx="6" fill={P.puertaSombra} />
          <circle cx="660" cy="410" r="6" fill={P.panoleta} {...c} />
        </g>

        {/* Planta */}
        <path d="M600 470 C580 440 584 410 600 396 C606 420 610 444 604 470 Z" fill={P.planta} {...c} />
        <path d="M606 474 C622 440 640 432 654 432 C646 452 632 468 610 478 Z" fill={P.plantaSombra} {...c} />
        <path d="M600 478 C584 462 566 458 552 462 C560 476 576 484 598 484 Z" fill={P.planta} {...c} />
        <path d="M580 480 L628 480 L620 568 L588 568 Z" fill={P.maceta} {...c} />

        {/* Reloj del turno */}
        <g {...pieza('reloj')}>
          <circle cx="600" cy="138" r="64" fill={P.panoleta} {...c} />
          <circle cx="600" cy="138" r="52" fill="#FFFFFF" {...c} />
          <g stroke={P.tinta} strokeWidth="3" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => {
              const a = (Math.PI / 6) * i
              const r1 = i % 3 === 0 ? 38 : 42
              return (
                <path
                  key={i}
                  d={`M${(600 + r1 * Math.sin(a)).toFixed(1)} ${(138 - r1 * Math.cos(a)).toFixed(1)} L${(600 + 46 * Math.sin(a)).toFixed(1)} ${(138 - 46 * Math.cos(a)).toFixed(1)}`}
                />
              )
            })}
          </g>
          <g {...pieza('horario')}>
            <path d="M600 138 L600 112" stroke={P.tinta} strokeWidth="6" strokeLinecap="round" />
          </g>
          <g {...pieza('minutero')}>
            <path d="M600 138 L600 98" stroke={P.guante} strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="600" cy="138" r="5" fill={P.tinta} />
          <rect x="548" y="200" width="104" height="32" rx="16" fill={P.tinta} />
          <text x="600" y="222" textAnchor="middle" fontSize="16" fontWeight="700" fill="#FFFFFF" style={ui}>
            Mañana
          </text>
        </g>

        {/* Sofá */}
        <rect x="40" y="546" width="14" height="22" fill={P.maderaSombra} {...c} />
        <rect x="300" y="546" width="14" height="22" fill={P.maderaSombra} {...c} />
        <path d="M40 404 C40 388 52 378 68 378 L296 378 C312 378 322 388 322 404 L322 500 L40 500 Z" fill={P.sofa} {...c} />
        <rect x="62" y="394" width="120" height="98" rx="16" fill={P.sofaLuz} {...c} />
        <rect x="190" y="394" width="114" height="98" rx="16" fill={P.sofaLuz} {...c} />
        <path d="M28 494 L334 494 L334 548 L28 548 Z" fill={P.sofaSombra} {...c} />
        <rect x="46" y="480" width="272" height="26" rx="10" fill={P.sofa} {...c} />
        <path d="M14 446 C14 430 24 424 38 424 C52 424 60 432 60 446 L60 550 L14 550 Z" fill={P.sofa} {...c} />
        <path d="M302 446 C302 430 312 424 326 424 C340 424 348 432 348 446 L348 550 L302 550 Z" fill={P.sofa} {...c} />
        <path d="M20 450 L20 540 M308 450 L308 540" stroke={P.sofaSombra} strokeWidth="3" strokeLinecap="round" />

        {/* La persona */}
        <g>
          <path d="M232 498 L250 498 L256 588 L238 590 Z" fill={P.pantalonClienteSombra} {...c} />
          <path d="M232 586 L256 586 C266 588 272 594 270 602 L230 602 Z" fill="#E8E6F7" {...c} />
          <path d="M160 392 C166 382 182 378 200 378 C216 378 228 384 232 398 L238 480 L164 486 C158 456 156 420 160 392 Z" fill={P.sueter} {...c} />
          <path d="M160 392 C156 420 158 456 164 486 L178 486 C174 452 172 420 176 390 Z" fill={P.sueterSombra} />
          <path d="M188 381 Q201 391 214 381" stroke={P.sueterSombra} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M164 472 L240 468 C258 468 268 478 268 494 L268 508 C240 510 200 510 168 508 Z" fill={P.pantalonCliente} {...c} />
          <path d="M246 494 L270 492 L280 592 L256 594 Z" fill={P.pantalonCliente} {...c} />
          <path d="M254 588 L282 588 C294 590 300 596 298 604 L252 604 Z" fill="#FFFFFF" {...c} />
          <path d="M254 600 L298 600" stroke={P.guante} strokeWidth="3" />

          <g {...pieza('cabezaCliente')}>
            <path d="M196 362 L210 362 L211 384 L195 384 Z" fill={P.pielClienteSombra} {...c} />
            <circle cx="180" cy="320" r="14" fill={P.peloCliente} {...c} />
            <path d="M184 346 C184 330 194 322 206 322 C218 322 226 332 226 346 C226 358 220 368 208 370 C198 372 190 366 186 358 Z" fill={P.pielCliente} {...c} />
            <path d="M224 342 L231 352 L224 354 Z" fill={P.pielCliente} {...c} />
            <path d="M186 352 C186 362 194 370 204 370 C196 364 192 358 192 350 Z" fill={P.pielClienteSombra} />
            <path d="M180 352 C174 332 186 314 206 314 C220 314 230 324 228 340 C222 332 212 328 202 330 C194 332 190 340 190 354 Z" fill={P.peloCliente} {...c} />
            <circle cx="191" cy="358" r="2.6" fill={P.panoleta} />
            <path d="M210 337 Q214 335 219 337" stroke={P.peloCliente} strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <ellipse cx="215" cy="344" rx="1.7" ry="2.1" fill={P.tinta} />
            <path d="M214 360 Q218 362 222 359" stroke="#7A3A2A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </g>

          <g {...pieza('brazoCliente')}>
            <rect x="104" y="286" width="220" height="220" fill="none" stroke="none" />
            <path d="M214 398 C222 420 226 440 228 452 C238 462 250 468 260 470" fill="none" stroke={P.tinta} strokeWidth="22.4" strokeLinecap="round" />
            <path d="M214 398 C222 420 226 440 228 452 C238 462 250 468 260 470" fill="none" stroke={P.sueter} strokeWidth="18" strokeLinecap="round" />
            <path d="M258 462 C266 459 276 463 277 470 C278 478 270 482 262 480 Z" fill={P.pielCliente} {...c} />
            <g {...pieza('telefonoMano')}>
              <rect x="264" y="444" width="16" height="28" rx="4" fill={P.tinta} />
              <rect x="267" y="448" width="10" height="19" rx="2" fill={P.chaqueta} />
            </g>
          </g>
        </g>

        {/* Mesa de centro */}
        <rect x="378" y="534" width="12" height="78" fill={P.maderaSombra} {...c} />
        <rect x="548" y="534" width="12" height="78" fill={P.maderaSombra} {...c} />
        <path d="M374 504 L566 504 L578 520 L362 520 Z" fill={P.madera} {...c} />
        <rect x="362" y="520" width="216" height="16" fill={P.maderaSombra} {...c} />
        <path d="M392 510 L548 510" stroke={P.maderaLuz} strokeWidth="3" strokeLinecap="round" />
        <rect x="500" y="490" width="52" height="10" rx="2" fill={P.guante} {...c} />
        <rect x="506" y="480" width="42" height="10" rx="2" fill={P.panoleta} {...c} />

        {/* Mancha de café */}
        <g {...pieza('mancha')}>
          <path
            d="M470 700 C466 684 494 676 524 680 C552 670 600 676 618 690 C634 702 612 720 578 718 C552 728 500 726 480 716 C472 712 470 706 470 700 Z"
            fill={P.cafeMancha}
            {...c}
          />
          <path d="M500 698 C510 690 540 688 560 694 C540 700 520 704 500 698 Z" fill={P.cafeBrillo} />
          <ellipse cx="632" cy="716" rx="9" ry="4" fill={P.cafeMancha} />
        </g>
        <g {...pieza('gotas')}>
          <circle cx="548" cy="660" r="5" fill={P.cafe} />
          <circle cx="572" cy="648" r="3.5" fill={P.cafe} />
          <circle cx="596" cy="664" r="4" fill={P.cafe} />
          <circle cx="520" cy="650" r="3" fill={P.cafe} />
          <path d="M534 676 C536 664 540 658 546 652 M560 676 C566 664 574 656 584 652" stroke={P.cafe} strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>

        {/* Taza */}
        <g {...pieza('taza')}>
          <path d="M434 480 C446 480 448 498 434 500" stroke={P.tinta} strokeWidth="7.4" fill="none" strokeLinecap="round" />
          <path d="M434 480 C446 480 448 498 434 500" stroke={P.taza} strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M404 474 L436 474 L432 500 C431 504 428 505 424 505 L416 505 C412 505 409 504 408 500 Z" fill={P.taza} {...c} />
          <path d="M405.6 484 L434.4 484 L433.4 490 L406.6 490 Z" fill={P.guante} />
          <g {...pieza('cafeTaza')}>
            <ellipse cx="420" cy="475" rx="14" ry="2.6" fill={P.cafe} />
          </g>
        </g>
        <g {...pieza('vapor')}>
          <path d="M414 466 C408 458 420 452 414 444 M426 466 C420 456 432 450 426 440" stroke="#4A4970" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.5" />
        </g>

        {/* Don Neto */}
        <g transform="translate(556 380)">
          <g {...pieza('neto')}>
            <DonNeto pose="ambas" estilo={(p) => estiloPieza(p, fotograma)} />
          </g>
        </g>

        {/* Destellos de casa resuelta */}
        <g {...pieza('brillos')}>
          <path d={destello(486, 640, 20)} fill={P.panoleta} {...c} strokeWidth={1.8} />
          <path d={destello(452, 470, 14)} fill={P.guante} {...c} strokeWidth={1.8} />
          <path d={destello(392, 688, 12)} fill={P.panoleta} {...c} strokeWidth={1.8} />
          <path d={destello(536, 590, 10)} fill={P.guante} {...c} strokeWidth={1.8} />
        </g>

        {/* Burbuja del teléfono, revelada con máscara circular desde la mano */}
        <g clipPath={`url(#${ids.mascara})`}>
          <g {...pieza('burbuja')}>
            <circle cx="314" cy="404" r="6" fill="#FFFFFF" {...c} />
            <circle cx="326" cy="386" r="9" fill="#FFFFFF" {...c} />
            <rect x="334" y="34" width="230" height="412" rx="34" fill={P.tinta} />
            <rect x="346" y="46" width="206" height="388" rx="24" fill="#FFFFFF" />
            <rect x="424" y="54" width="50" height="10" rx="5" fill={P.tinta} />
            <path d="M366 100 L380 88 L394 99" stroke={P.chaqueta} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d={destello(390, 86, 5)} fill={P.guante} />
            <text x="402" y="102" fontSize="21" fontWeight="800" fill={P.tinta} style={head}>
              Fixer
            </text>

            <g {...pieza('pantallaPedir')}>
              <text x="364" y="146" fontSize="19" fontWeight="700" fill={P.tinta} style={ui}>
                ¿Qué necesitas?
              </text>
              <rect x="362" y="164" width="174" height="58" rx="14" fill="#E6E5FF" stroke={P.chaqueta} strokeWidth="2.4" />
              <text x="376" y="199" fontSize="16" fontWeight="700" fill="#17155E" style={ui}>
                Limpieza básica
              </text>
              <circle cx="518" cy="193" r="10" fill={P.chaqueta} />
              <path d="M513 193 L517 197 L523 189" stroke="#FFFFFF" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="362" y="232" width="174" height="50" rx="14" fill="#F3F2FF" stroke="#DCDBF0" strokeWidth="2" />
              <text x="376" y="263" fontSize="15" fill="#4A4970" style={ui}>
                Mañana, de 8 a 12
              </text>
              <rect x="362" y="292" width="174" height="50" rx="14" fill="#F3F2FF" stroke="#DCDBF0" strokeWidth="2" />
              <text x="376" y="323" fontSize="15" fill="#4A4970" style={ui}>
                Mixco, zona 4
              </text>
              <rect x="362" y="370" width="174" height="48" rx="24" fill={P.chaqueta} />
              <text x="449" y="400" textAnchor="middle" fontSize="16" fontWeight="700" fill="#FFFFFF" style={ui}>
                Pedir limpieza
              </text>
            </g>

            <g {...pieza('pantallaPrecio')}>
              <circle cx="449" cy="198" r="46" fill="#DDF5E9" />
              <path d="M428 198 L443 213 L471 184" stroke="#0F7B4B" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <text x="449" y="286" textAnchor="middle" fontSize="22" fontWeight="800" fill={P.tinta} style={head}>
                Precio confirmado
              </text>
              <text x="449" y="314" textAnchor="middle" fontSize="15" fill="#4A4970" style={ui}>
                Antes de agendar
              </text>
              <rect x="376" y="342" width="146" height="10" rx="5" fill="#DCDBF0" />
              <rect x="376" y="362" width="96" height="10" rx="5" fill="#DCDBF0" />
            </g>

            <g {...pieza('pantallaEstrellas')}>
              <text x="449" y="168" textAnchor="middle" fontSize="23" fontWeight="800" fill={P.tinta} style={head}>
                ¿Cómo quedó?
              </text>
              <g fill="#F3F2FF" stroke="#C9C7E8" strokeWidth="2" strokeLinejoin="round">
                {[0, 1, 2, 3, 4].map((i) => (
                  <path key={i} d={estrella(381 + i * 34, 228, 15)} />
                ))}
              </g>
              <g {...pieza('estrellas')}>
                <g fill={P.panoleta} stroke="#B87800" strokeWidth="2" strokeLinejoin="round">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <path key={i} d={estrella(381 + i * 34, 228, 15)} />
                  ))}
                </g>
              </g>
              <text x="449" y="292" textAnchor="middle" fontSize="16" fill="#4A4970" style={ui}>
                Quedó como nueva.
              </text>
              <rect x="362" y="370" width="174" height="48" rx="24" fill={P.chaqueta} />
              <text x="449" y="400" textAnchor="middle" fontSize="16" fontWeight="700" fill="#FFFFFF" style={ui}>
                Enviar
              </text>
            </g>
          </g>
        </g>
      </g>
      <rect x="1" y="1" width="798" height="798" rx="28" fill="none" stroke={P.tinta} strokeWidth="2.2" />
    </svg>
  )
}
