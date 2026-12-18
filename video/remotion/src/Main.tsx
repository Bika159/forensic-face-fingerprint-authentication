import React from 'react';
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {C, F, FPS, prog, rise, sec} from './theme';
import {Captions} from './captions';
import {Center, Check, Chip, Cross, Frame, Grid, Label, Person, Pic, Vignette} from './parts';
import fpMatch from '../public/img/fp_match.json';

// ---------------------------------------------------------------- timeline (seconds, from vo.json)
export const T = {
  hook: [0, 14.45], program: [14.45, 30.1], data: [30.1, 43.15], face: [43.15, 50.65], finger: [50.65, 58.0],
  fusion: [58.0, 64.5], results: [64.5, 78.3], noise: [78.3, 89.45], recover: [89.45, 104.0], outro: [104.0, 117.4],
} as const;
export const TOTAL_FRAMES = sec(117.4);

/** visible window with a short push-in / blur transition at both ends; slow drift zoom inside */
const Scene: React.FC<{t: number; win: readonly [number, number]; children: React.ReactNode}> = ({t, win, children}) => {
  const [a, b] = win;
  if (t < a - 0.01 || t > b + 0.45) return null;
  const pin = prog(t, a, 0.5);
  const pout = interpolate(t, [b, b + 0.45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const drift = 1 + 0.035 * ((t - a) / (b - a));
  const s = (0.94 + 0.06 * pin) * drift * (1 + 0.08 * pout);
  return (
    <AbsoluteFill style={{opacity: pin * (1 - pout), transform: `scale(${s})`, filter: `blur(${(1 - pin) * 10 + pout * 12}px)`}}>
      {children}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 1. hook: night CCTV + glass
const Hook: React.FC<{t: number}> = ({t}) => {
  const heavy = t > 6.6;
  const shake = heavy ? Math.sin(t * 40) * 2 : 0;
  const scan = ((t - 10.2) % 1.6) / 1.6;
  return (
    <>
      <Center>
        <div style={{display: 'flex', gap: 120, alignItems: 'center', direction: 'ltr'}}>
          <div style={rise(t, 0.3, 0.8)}>
            <Frame w={520} h={520} style={{transform: `translateX(${shake}px)`}}>
              <Pic src={heavy ? 'face_heavy.png' : 'face_gauss.png'} pixel style={{filter: 'grayscale(1) contrast(1.1) brightness(0.85)'}} />
              <div style={{position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 5px)'}} />
              <div style={{position: 'absolute', top: 18, left: 20, display: 'flex', gap: 10, alignItems: 'center'}}>
                <div style={{width: 18, height: 18, borderRadius: 9, background: C.red, opacity: Math.floor(t * 2) % 2 ? 1 : 0.25}} />
                <Label mono size={26} color="#fff">REC  CAM-04</Label>
              </div>
              <Label mono size={26} color="#fff" style={{position: 'absolute', bottom: 16, right: 20}}>02:14:37 AM</Label>
              {t > 10.2 && (
                <div style={{position: 'absolute', left: 0, right: 0, top: `${scan * 100}%`, height: 4, background: C.yellow, boxShadow: `0 0 24px ${C.yellow}`}} />
              )}
            </Frame>
          </div>
          <div style={{...rise(t, 2.6, 0.8), position: 'relative', width: 380, height: 520}}>
            {/* glass outline */}
            <svg width="380" height="520" viewBox="0 0 380 520" style={{position: 'absolute', inset: 0}}>
              <path d="M60 40 L320 40 L285 480 Q282 500 262 500 L118 500 Q98 500 95 480 Z" fill="rgba(255,255,255,0.04)" stroke={C.line} strokeWidth="5" strokeLinejoin="round" />
              <path d="M75 130 L305 130" stroke={C.line} strokeWidth="2" opacity="0.4" />
            </svg>
            <div style={{position: 'absolute', left: 105, top: 200, width: 170, height: 170, borderRadius: '50%', overflow: 'hidden',
              opacity: 0.85, WebkitMaskImage: heavy ? `linear-gradient(110deg, #000 ${40}%, transparent ${62}%)` : 'none'}}>
              <Pic src="fp_glow.png" style={{objectFit: 'contain'}} />
            </div>
          </div>
        </div>
      </Center>
      {t > 10.2 && (
        <div style={{position: 'absolute', top: 60, left: 0, right: 0, textAlign: 'center', ...rise(t, 10.25, 0.5)}}>
          <span style={{fontFamily: F.display, fontWeight: 700, fontSize: 120, color: C.yellow}}>?</span>
        </div>
      )}
    </>
  );
};

// ---------------------------------------------------------------- 2. the program
const Program: React.FC<{t: number}> = ({t}) => {
  const imp = t > 24.5;
  const noisy = t > 26.4;
  const auth = t > 21.6;
  const face = noisy ? 'face_heavy.png' : imp ? 'face_imp.png' : 'face.png';
  const fp = noisy ? 'fp_heavy.png' : imp ? 'fp_imp.png' : 'fp.png';
  const good = auth && !imp;
  return (
    <Center>
      <div style={{...rise(t, 14.6, 0.8), width: 1420, height: 680, borderRadius: 24, background: '#1a1a1e', border: `3px solid ${C.line}`, overflow: 'hidden',
        boxShadow: '0 40px 80px rgba(0,0,0,0.5)', position: 'relative'}}>
        <div style={{height: 64, background: '#26262b', display: 'flex', alignItems: 'center', gap: 12, padding: '0 24px', direction: 'ltr'}}>
          {[C.red, C.yellow, C.green].map((c) => <div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />)}
          <Label mono size={26} color={C.muted} style={{marginLeft: 16}}>Forensic Biometric Authentication</Label>
        </div>
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 46, height: 616, direction: 'ltr'}}>
          <div style={{...rise(t, 18.6, 0.6), textAlign: 'center'}}>
            <Frame w={330} h={330}><Pic src={face} pixel /></Frame>
            <Label size={30} style={{marginTop: 14}}>Face</Label>
          </div>
          <div style={{...rise(t, 19.6, 0.6), textAlign: 'center'}}>
            <Frame w={330} h={330} style={{background: '#fff'}}><Pic src={fp} style={{objectFit: 'contain'}} /></Frame>
            <Label size={30} style={{marginTop: 14}}>Fingerprint</Label>
          </div>
          <svg width="90" height="60" viewBox="0 0 90 60" style={{opacity: prog(t, 20.4)}}>
            <path d="M5 30 H75 M55 10 L78 30 L55 50" fill="none" stroke={C.line} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{width: 380, height: 330, borderRadius: 22, border: `3px dashed ${C.muted}`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'}}>
            {noisy && (
              <div style={{textAlign: 'center', ...rise(t, 26.45, 0.5)}}>
                <div style={{fontFamily: F.display, fontWeight: 700, fontSize: 170, color: C.yellow, lineHeight: 1}}>?</div>
                <Label size={34} color={C.yellow}>Still correct?</Label>
              </div>
            )}
            {auth && !noisy && (
              <div key={imp ? 'imp' : 'gen'} style={{textAlign: 'center', ...rise(t, imp ? 24.55 : 21.6, 0.5)}}>
                <div style={{width: 120, height: 120, borderRadius: 60, background: good ? C.green : C.red, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px'}}>
                  {good ? <Check size={76} /> : <Cross size={76} />}
                </div>
                <Label size={good ? 42 : 36} color={good ? C.green : C.red}>{good ? 'Authenticated' : 'Not Authenticated'}</Label>
                {good && <Label size={30} color={C.line} style={{marginTop: 8}}>Person 02</Label>}
              </div>
            )}
          </div>
        </div>
        {noisy && (
          <div style={{position: 'absolute', top: 92, left: 120, ...rise(t, 26.4, 0.5)}}><Chip size={36}>+ Noise</Chip></div>
        )}
        {t > 28.3 && (
          <div style={{position: 'absolute', top: 92, right: 70, ...rise(t, 28.3, 0.5)}}><Chip size={36} color={C.red} ink="#fff">Error ?</Chip></div>
        )}
      </div>
    </Center>
  );
};

// ---------------------------------------------------------------- 3. data
const Data: React.FC<{t: number}> = ({t}) => {
  const people = t > 37.6;
  const out = prog(t, 37.4, 0.6);
  return (
    <>
      {!people || out < 1 ? (
        <Center>
          <div style={{display: 'flex', gap: 80, direction: 'ltr', opacity: 1 - out, transform: `scale(${1 - out * 0.15})`}}>
            {[['faces_grid.png', 'AT&T Faces', '40 people × 10 images', 30.3], ['fp_grid.png', 'FVC2002 Fingerprints', '40 fingers × 8 impressions', 34.5]].map(([src, name, sub, at]) => (
              <div key={src as string} style={{textAlign: 'center', ...rise(t, at as number, 0.7)}}>
                <Frame w={720} h={290}><Pic src={src as string} /></Frame>
                <div style={{marginTop: 22}}><Chip size={38}>{name}</Chip></div>
                <Label size={28} color={C.muted} mono style={{marginTop: 12}}>{sub}</Label>
              </div>
            ))}
          </div>
        </Center>
      ) : null}
      {people && (
        <Center>
          <div style={{textAlign: 'center'}}>
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(10, 92px)', gap: '18px 22px', direction: 'ltr'}}>
              {Array.from({length: 40}).map((_, i) => {
                const p = prog(t, 37.7 + i * 0.025, 0.4);
                const col = i < 30 ? (t > 39.3 + i * 0.02 ? C.green : C.line) : t > 41.0 ? C.red : C.line;
                return <div key={i} style={{opacity: p, transform: `scale(${0.6 + 0.4 * p})`}}><Person color={col} size={92} /></div>;
              })}
            </div>
            <div style={{display: 'flex', gap: 40, justifyContent: 'center', marginTop: 34, direction: 'rtl'}}>
              <div style={rise(t, 39.3, 0.5)}><Chip color={C.green} ink="#fff">30 متسجلين</Chip></div>
              <div style={rise(t, 41.0, 0.5)}><Chip color={C.red} ink="#fff">10 غُرَبا (Impostors)</Chip></div>
            </div>
          </div>
        </Center>
      )}
    </>
  );
};

// ---------------------------------------------------------------- 4. face: Fisherfaces = PCA -> LDA
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const DOTS = Array.from({length: 60}, (_, i) => ({x: rnd(i) * 2 - 1, y: rnd(i + 99) * 2 - 1, c: i % 3}));
const CL = [C.yellow, C.green, C.blue];
const Face: React.FC<{t: number}> = ({t}) => {
  const pca = prog(t, 45.7, 1.2);
  const lda = prog(t, 47.6, 1.3);
  const centers = [[-0.62, -0.35], [0.62, -0.35], [0, 0.6]];
  return (
    <Center>
      <div style={{display: 'flex', alignItems: 'center', gap: 70, direction: 'ltr'}}>
        <div style={{textAlign: 'center', ...rise(t, 43.3, 0.7)}}>
          <Frame w={400} h={400}>
            <Pic src="face.png" pixel style={{imageRendering: 'pixelated', filter: `contrast(${1 + pca * 0.2})`}} />
            <div style={{position: 'absolute', inset: 0, opacity: pca * 0.85,
              backgroundImage: `linear-gradient(rgba(246,199,49,0.55) 1px, transparent 1px), linear-gradient(90deg, rgba(246,199,49,0.55) 1px, transparent 1px)`, backgroundSize: '25px 25px'}} />
          </Frame>
          <Label mono size={28} color={C.muted} style={{marginTop: 14}}>64 × 64 = 4096 numbers</Label>
        </div>
        <svg width="90" height="60" viewBox="0 0 90 60" style={{opacity: prog(t, 45.6)}}>
          <path d="M5 30 H75 M55 10 L78 30 L55 50" fill="none" stroke={C.line} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{position: 'relative', width: 560, height: 470, ...rise(t, 45.7, 0.6)}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 24, border: `3px solid ${C.line}`, background: 'rgba(255,255,255,0.02)'}} />
          {DOTS.map((d, i) => {
            const px = d.x * (1 - 0.55 * pca);
            const py = d.y * (1 - 0.8 * pca);
            const [cx, cy] = centers[d.c];
            const x = px + (cx + d.x * 0.13 - px) * lda;
            const y = py + (cy + d.y * 0.13 - py) * lda;
            const col = lda > 0.05 ? CL[d.c] : C.line;
            return <div key={i} style={{position: 'absolute', left: 280 + x * 230 - 11, top: 235 + y * 190 - 11, width: 22, height: 22, borderRadius: 11, background: col}} />;
          })}
          <div style={{position: 'absolute', top: -34, left: 30, display: 'flex', gap: 16}}>
            <div style={{opacity: prog(t, 45.7)}}><Chip size={34}>PCA</Chip></div>
            <div style={{opacity: prog(t, 47.6)}}><Chip size={34}>LDA</Chip></div>
          </div>
        </div>
      </div>
      <div style={{position: "absolute", top: -110, ...rise(t, 43.4, 0.6)}}><Chip size={44}>Fisherfaces</Chip></div>
    </Center>
  );
};

// ---------------------------------------------------------------- 5. finger: CLAHE -> SIFT -> RANSAC
const FW = 420, FH = 405; // display size of a 388x374 print
const Finger: React.FC<{t: number}> = ({t}) => {
  const wipe = prog(t, 50.9, 1.2);
  const kp = prog(t, 52.8, 1.0);
  const match = prog(t, 54.8, 1.6);
  const sx = FW / 388, sy = FH / 374;
  const gap = 260;
  const pairs = fpMatch.pairs as [number, number, number, number, boolean][];
  const inl = pairs.filter((p) => p[4]).length;
  return (
    <Center>
      <div style={{position: 'relative', width: FW * 2 + gap, height: FH + 120, direction: 'ltr'}}>
        <div style={{position: 'absolute', left: match > 0 ? 0 : (FW + gap) / 2, top: 40, transition: 'none', ...rise(t, 50.8, 0.6),
          transform: `translateX(${(1 - match) * (FW + gap) / 2 * (match > 0 ? 1 : 0)}px)`}}>
          <Frame w={FW} h={FH} style={{background: '#fff'}}>
            <Pic src="fp.png" style={{objectFit: 'fill'}} />
            <div style={{position: 'absolute', inset: 0, clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`}}><Pic src="fp_clahe.png" style={{objectFit: 'fill'}} /></div>
            {(fpMatch.kp as number[][]).map(([x, y], i) => {
              const p = Math.min(1, Math.max(0, kp * 1.6 - (i / fpMatch.kp.length) * 0.6));
              return <div key={i} style={{position: 'absolute', left: x * sx - 7, top: y * sy - 7, width: 14, height: 14, borderRadius: 7,
                border: `3px solid ${C.yellow}`, opacity: p * (1 - match * 0.7)}} />;
            })}
          </Frame>
          <div style={{textAlign: 'center', marginTop: 14, height: 50}}>
            <div style={{opacity: prog(t, 50.9) * (1 - prog(t, 52.7, 0.3)), position: 'absolute', left: 0, right: 0}}><Chip size={32}>CLAHE</Chip></div>
            <div style={{opacity: prog(t, 52.8), position: 'absolute', left: 0, right: 0}}><Chip size={32}>SIFT keypoints</Chip></div>
          </div>
        </div>
        {match > 0 && (
          <>
            <div style={{position: 'absolute', left: FW + gap, top: 40, opacity: match}}>
              <Frame w={FW} h={FH} style={{background: '#fff'}}><Pic src="fp_gallery.png" style={{objectFit: 'fill'}} /></Frame>
              <div style={{textAlign: 'center', marginTop: 14}}><Label size={28} color={C.muted}>Enrolled print</Label></div>
            </div>
            <svg width={FW * 2 + gap} height={FH + 80} style={{position: 'absolute', left: 0, top: 40, overflow: 'visible'}}>
              {pairs.map(([x1, y1, x2, y2, ok], i) => {
                const p = Math.min(1, Math.max(0, match * 1.5 - (i / pairs.length) * 0.5));
                const ax = x1 * sx, ay = y1 * sy, bx = FW + gap + x2 * sx, by = y2 * sy;
                const fade = ok ? 1 : 1 - prog(t, 56.3, 0.8);
                return <line key={i} x1={ax} y1={ay} x2={ax + (bx - ax) * p} y2={ay + (by - ay) * p}
                  stroke={ok ? C.green : C.red} strokeWidth={ok ? 3.5 : 2} opacity={(ok ? 0.95 : 0.55) * fade} />;
              })}
            </svg>
            <div style={{position: 'absolute', left: 0, right: 0, top: -50, textAlign: 'center', ...rise(t, 54.8, 0.5)}}>
              <Chip size={36}>RANSAC</Chip>
              <Label mono size={30} color={C.green} style={{display: 'inline-block', marginLeft: 22, opacity: prog(t, 56.4)}}>
                {Math.round(inl * prog(t, 56.4, 1.2))} matching points
              </Label>
            </div>
          </>
        )}
      </div>
    </Center>
  );
};

// ---------------------------------------------------------------- 6. fusion and threshold
const Bar: React.FC<{label: string; v: number; p: number; color: string}> = ({label, v, p, color}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 24, direction: 'ltr'}}>
    <Label size={32} style={{width: 220, textAlign: 'right'}}>{label}</Label>
    <div style={{width: 460, height: 44, borderRadius: 22, background: '#2a2a30', overflow: 'hidden'}}>
      <div style={{width: `${v * p * 100}%`, height: '100%', background: color, borderRadius: 22}} />
    </div>
    <Label mono size={32} style={{width: 120}}>{(v * p).toFixed(2)}</Label>
  </div>
);
const Fusion: React.FC<{t: number}> = ({t}) => {
  const merge = prog(t, 59.2, 0.9);
  const fused = prog(t, 60.0, 1.1);
  const thr = 0.47;
  const ok = t > 62.1;
  return (
    <Center>
      <div style={{display: 'flex', alignItems: 'center', gap: 90, direction: 'ltr'}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 40, opacity: 1 - merge * 0.55, transform: `translateX(${-merge * 30}px)`}}>
          <div style={rise(t, 58.1, 0.5)}><Bar label="Face score" v={0.97} p={prog(t, 58.2, 1)} color={C.yellow} /></div>
          <div style={rise(t, 58.4, 0.5)}><Bar label="Finger score" v={1.0} p={prog(t, 58.5, 1)} color={C.blue} /></div>
        </div>
        <div style={{position: 'relative', width: 170, height: 560, ...rise(t, 59.2, 0.6)}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 30, border: `3px solid ${C.line}`, overflow: 'hidden', background: '#202024'}}>
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: `${0.98 * fused * 100}%`, background: ok ? C.green : C.yellow}} />
          </div>
          <div style={{position: 'absolute', left: -40, right: -40, bottom: `${thr * 100}%`, borderTop: `4px dashed ${C.red}`, opacity: prog(t, 60.8)}} />
          <Label size={28} color={C.red} style={{position: 'absolute', right: 230, bottom: `calc(${thr * 100}% + 10px)`, opacity: prog(t, 60.8)}}>Threshold 0.47</Label>
          <div style={{position: 'absolute', top: -70, left: 0, right: 0, textAlign: 'center'}}><Chip size={34}>Fusion</Chip></div>
          <Label mono size={34} style={{position: 'absolute', bottom: -60, left: 0, right: 0, textAlign: 'center'}}>{(0.98 * fused).toFixed(2)}</Label>
        </div>
        <div style={{width: 480, height: 200, display: 'flex', alignItems: 'center'}}>
          {ok && (
            <div style={{...rise(t, 62.15, 0.5), display: 'flex', alignItems: 'center', gap: 18}}>
              <div style={{width: 96, height: 96, borderRadius: 48, background: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Check size={60} /></div>
              <Label size={40} color={C.green}>Authenticated</Label>
            </div>
          )}
        </div>
      </div>
    </Center>
  );
};

// ---------------------------------------------------------------- 7. results
const Big: React.FC<{t: number; at: number; v: number; dec: number; suffix: string; label: string; color: string}> = ({t, at, v, dec, suffix, label, color}) => (
  <div style={{textAlign: 'center', ...rise(t, at, 0.6)}}>
    <div style={{fontFamily: F.mono, fontWeight: 600, fontSize: 170, color, lineHeight: 1}}>{(v * prog(t, at, 1.3)).toFixed(dec)}{suffix}</div>
    <Label size={40} color={C.line} style={{marginTop: 16}}>{label}</Label>
  </div>
);
const Results: React.FC<{t: number}> = ({t}) => {
  const bars = t > 71.8;
  const out = prog(t, 71.5, 0.5);
  const items: [string, number, string, number][] = [['Face only', 92.7, C.yellow, 71.95], ['Fingerprint only', 85.8, C.blue, 73.5], ['Face + Fingerprint', 98.8, C.green, 75.2]];
  return (
    <>
      {out < 1 && (
        <Center>
          <div style={{display: 'flex', gap: 200, opacity: 1 - out, direction: 'ltr'}}>
            <Big t={t} at={64.8} v={92.4} dec={1} suffix="%" label="Accuracy (clean images)" color={C.yellow} />
            {t > 67.7 && <Big t={t} at={67.8} v={0} dec={0} suffix="%" label="FAR (strangers accepted)" color={C.green} />}
          </div>
        </Center>
      )}
      {bars && (
        <Center>
          <div style={{display: 'flex', alignItems: 'flex-end', gap: 110, height: 620, direction: 'ltr'}}>
            {items.map(([name, v, col, at]) => {
              const p = prog(t, at, 1.0);
              const h = ((v - 50) / 50) * 470 * p;
              return (
                <div key={name} style={{textAlign: 'center', opacity: prog(t, at, 0.3)}}>
                  <Label mono size={48} color={col} style={{marginBottom: 14}}>{(50 + (v - 50) * p).toFixed(1)}%</Label>
                  <div style={{width: 230, height: h, background: col, borderRadius: '18px 18px 0 0', margin: '0 auto'}} />
                  <Label size={32} style={{marginTop: 16}}>{name}</Label>
                </div>
              );
            })}
          </div>
        </Center>
      )}
    </>
  );
};

// ---------------------------------------------------------------- 8. noise types and image error
const Noise: React.FC<{t: number}> = ({t}) => {
  const tiles: [string, string, number, string, string, string][] = [
    ['face_gauss.png', 'Gaussian σ=30', 80.3, '881', '18.7 dB', '9.3%'],
    ['face_sp.png', 'Salt & Pepper 10%', 81.85, '1836', '15.5 dB', '5.0%'],
    ['face_speckle.png', 'Speckle 0.3', 83.0, '1733', '15.8 dB', '12.7%'],
  ];
  return (
    <Center>
      <div style={{textAlign: 'center'}}>
        <div style={{display: 'flex', gap: 60, direction: 'ltr', alignItems: 'flex-start'}}>
          <div style={{textAlign: 'center', ...rise(t, 78.5, 0.6)}}>
            <Frame w={300} h={300}><Pic src="face.png" pixel /></Frame>
            <div style={{marginTop: 16}}><Chip size={30} color={C.line}>Original</Chip></div>
          </div>
          {tiles.map(([src, name, at, mse, psnr, err]) => (
            <div key={src} style={{textAlign: 'center', ...rise(t, at, 0.6)}}>
              <Frame w={300} h={300}><Pic src={src} pixel /></Frame>
              <div style={{marginTop: 16}}><Chip size={30}>{name}</Chip></div>
              <div style={{marginTop: 18, ...rise(t, 84.2 + (at - 80.3) * 0.3, 0.6)}}>
                <Label mono size={28} color={C.line}>MSE {mse}</Label>
                <Label mono size={28} color={C.line}>PSNR {psnr}</Label>
                <Label mono size={28} color={C.red}>Error {err}</Label>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Center>
  );
};

// ---------------------------------------------------------------- 9. accuracy drops and recovers
const Recover: React.FC<{t: number}> = ({t}) => {
  const xs = [0, 0.02, 0.05, 0.1, 0.2];
  const noisy = [92.4, 89.1, 87.1, 79.9, 58.9];
  const filt = [92.4, 91.5, 91.25, 90.25, 89.6];
  const CW = 980, CH = 520;
  const X = (x: number) => (x / 0.2) * CW;
  const Y = (v: number) => CH - ((v - 50) / 50) * CH;
  const path = (vs: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'}${X(x)},${Y(vs[i])}`).join(' ');
  const pN = prog(t, 89.8, 3.0);
  const pF = prog(t, 93.8, 2.6);
  const out = prog(t, 98.0, 0.6);
  return (
    <>
      {out < 1 && (
        <Center>
          <div style={{display: 'flex', alignItems: 'center', gap: 90, opacity: 1 - out, direction: 'ltr'}}>
            <div style={{position: 'relative', width: CW, height: CH + 80, ...rise(t, 89.6, 0.6)}}>
              <svg width={CW} height={CH} style={{overflow: 'visible'}}>
                {[60, 70, 80, 90, 100].map((v) => (
                  <g key={v}><line x1={0} x2={CW} y1={Y(v)} y2={Y(v)} stroke={C.grid} strokeWidth={2} />
                    <text x={-16} y={Y(v) + 10} fill={C.muted} fontSize={26} fontFamily="monospace" textAnchor="end">{v}%</text></g>
                ))}
                <path d={path(noisy)} fill="none" stroke={C.red} strokeWidth={8} strokeLinecap="round" strokeDasharray={2000} strokeDashoffset={2000 * (1 - pN)} />
                <path d={path(filt)} fill="none" stroke={C.green} strokeWidth={8} strokeLinecap="round" strokeDasharray={2000} strokeDashoffset={2000 * (1 - pF)} />
                {pN > 0.97 && <circle cx={X(0.2)} cy={Y(58.9)} r={14} fill={C.red} />}
                {pF > 0.97 && <circle cx={X(0.2)} cy={Y(89.6)} r={14} fill={C.green} />}
              </svg>
              <Label mono size={44} color={C.red} style={{position: 'absolute', left: CW - 190, top: Y(58.9) + 20, opacity: prog(t, 92.6)}}>58.9%</Label>
              <Label mono size={44} color={C.green} style={{position: 'absolute', left: CW - 190, top: Y(89.6) - 80, opacity: prog(t, 96.2)}}>89.6%</Label>
              <Label size={28} color={C.muted} style={{position: 'absolute', left: 0, bottom: 0}}>Salt & Pepper noise: 0% → 20%</Label>
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 30}}>
              <div style={{textAlign: 'center', ...rise(t, 90.2, 0.6)}}>
                <Frame w={230} h={230} border={C.red}><Pic src="face_heavy.png" pixel /></Frame>
              </div>
              <div style={{textAlign: 'center', ...rise(t, 93.9, 0.6)}}>
                <Frame w={230} h={230} border={C.green}><Pic src="face_filtered.png" pixel /></Frame>
                <div style={{marginTop: 12}}><Chip size={28}>Median filter</Chip></div>
              </div>
            </div>
          </div>
        </Center>
      )}
      {t > 98.2 && (
        <Center>
          <div style={{textAlign: 'center', ...rise(t, 98.3, 0.7)}}>
            <svg width="260" height="300" viewBox="0 0 260 300">
              <path d="M130 12 L240 52 V140 C240 210 190 260 130 288 C70 260 20 210 20 140 V52 Z" fill="rgba(47,174,102,0.12)" stroke={C.green} strokeWidth="8" strokeLinejoin="round" />
              <path d="M85 150 L118 183 L178 118" fill="none" stroke={C.green} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={200} strokeDashoffset={200 * (1 - prog(t, 98.8, 0.8))} />
            </svg>
            <div style={{display: 'flex', gap: 34, justifyContent: 'center', marginTop: 26, direction: 'ltr'}}>
              <div style={rise(t, 99.6, 0.5)}><Chip size={40} color={C.green} ink="#fff">FAR ≈ 0%</Chip></div>
              <div style={rise(t, 100.4, 0.5)}><Chip size={40}>Not sure → Reject</Chip></div>
            </div>
          </div>
        </Center>
      )}
    </>
  );
};

// ---------------------------------------------------------------- 10. outro
const Outro: React.FC<{t: number}> = ({t}) => {
  const card = t > 110.5;
  const out = prog(t, 110.2, 0.5);
  const url = 'github.com/Bika159/forensic-face-fingerprint-authentication';
  const typed = Math.floor(url.length * prog(t, 113.2, 1.6));
  return (
    <>
      {out < 1 && (
        <Center>
          <div style={{display: 'flex', flexDirection: 'column', gap: 40, alignItems: 'center', opacity: 1 - out, direction: 'rtl'}}>
            <div style={rise(t, 104.2, 0.6)}><Chip size={60} color={C.green} ink="#fff">وش + بصمة = أقوى</Chip></div>
            <div style={{display: 'flex', gap: 40}}>
              <div style={rise(t, 107.2, 0.6)}><Chip size={50} color={C.red} ink="#fff">التشويش بيضعّف ↓</Chip></div>
              <div style={rise(t, 108.8, 0.6)}><Chip size={50}>الفلتر بيرجّع ↑</Chip></div>
            </div>
          </div>
        </Center>
      )}
      {card && (
        <Center>
          <div style={{textAlign: 'center'}}>
            <div style={rise(t, 110.6, 0.7)}>
              <Label size={40} color={C.muted}>AI in Forensic Analysis</Label>
              <Label size={84} style={{margin: '14px 0'}}>Ahmed Ali  ·  Ibrahim Othman</Label>
              <Label size={34} color={C.muted}>Faculty of Artificial Intelligence · Kafrelsheikh University</Label>
            </div>
            <div style={{marginTop: 56, display: 'inline-flex', alignItems: 'center', gap: 18, background: '#fff', borderRadius: 50, padding: '18px 40px',
              direction: 'ltr', ...rise(t, 113.1, 0.5)}}>
              <svg width="40" height="40" viewBox="0 0 16 16"><path fill={C.ink} d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
              <span style={{fontFamily: F.mono, fontWeight: 600, fontSize: 34, color: C.ink}}>{url.slice(0, typed)}<span style={{opacity: Math.floor(t * 2.5) % 2}}>|</span></span>
            </div>
          </div>
        </Center>
      )}
    </>
  );
};

// ---------------------------------------------------------------- main
export const Main: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{background: C.bg, overflow: 'hidden'}}>
      <Grid t={t} />
      <Scene t={t} win={T.hook}><Hook t={t} /></Scene>
      <Scene t={t} win={T.program}><Program t={t} /></Scene>
      <Scene t={t} win={T.data}><Data t={t} /></Scene>
      <Scene t={t} win={T.face}><Face t={t} /></Scene>
      <Scene t={t} win={T.finger}><Finger t={t} /></Scene>
      <Scene t={t} win={T.fusion}><Fusion t={t} /></Scene>
      <Scene t={t} win={T.results}><Results t={t} /></Scene>
      <Scene t={t} win={T.noise}><Noise t={t} /></Scene>
      <Scene t={t} win={T.recover}><Recover t={t} /></Scene>
      <Scene t={t} win={T.outro}><Outro t={t} /></Scene>
      <Vignette />
      <Captions />
      <Audio src={staticFile('vo.wav')} />
    </AbsoluteFill>
  );
};
