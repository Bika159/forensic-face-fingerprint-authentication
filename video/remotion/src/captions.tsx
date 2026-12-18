import React from 'react';
import {useCurrentFrame} from 'remotion';
import {C, F, FPS} from './theme';

// Corrected script text; times come from Whisper (vo.json, slowed voice).
// [y]..[/y] = English term / key word (yellow), [g]..[/g] = good (green), [r]..[/r] = bad (red)
export const CAPS: [number, number, string][] = [
  [0.0, 2.16, 'تخيّل جريمة حصلت بالليل'],
  [2.16, 6.3, 'والدليل الوحيد: صورة من [y]كاميرا مراقبة[/y]، وبصمة على كوباية'],
  [6.5, 10.24, 'بس الصورة [r]مشوشة[/r]، والبصمة ممسوح نصها!'],
  [10.24, 12.44, 'هل الكمبيوتر يقدر يقولك [y]مين[/y] ده؟'],
  [12.44, 14.3, 'وهل نقدر [y]نثق[/y] في كلامه؟'],
  [14.64, 18.46, 'ده بالظبط مشروعنا في مادة [y]AI in Forensic Analysis[/y]'],
  [18.46, 21.3, 'برنامج بتدّيله صورة وش وصورة بصمة'],
  [21.52, 24.5, 'فيرد عليك: [g]Authenticated[/g] ومعاها اسم الشخص'],
  [24.5, 26.28, 'أو [r]Not Authenticated[/r]'],
  [26.28, 30.18, 'وبعدين حطينا [y]Noise[/y] على الصور، وقسنا البرنامج بيغلط قد إيه'],
  [30.18, 32.6, 'استخدمنا [y]Datasets[/y] حقيقية'],
  [32.8, 37.58, 'وشوش من [y]AT&T[/y]، وبصمات من مسابقة [y]FVC2002[/y]'],
  [37.58, 43.26, 'يعني 40 شخص: [g]30 متسجلين[/g] في السيستم، و[r]10 غُرَبا[/r] لازم يترفضوا'],
  [43.26, 45.66, 'الوش بنتعرف عليه بطريقة [y]Fisherfaces[/y]'],
  [45.66, 47.56, 'الـ [y]PCA[/y] بتضغط الصورة'],
  [47.56, 50.74, 'والـ [y]LDA[/y] بتطلّع اللي بيفرّق بين كل شخص والتاني'],
  [50.74, 52.7, 'والبصمة بنوضّحها بالـ [y]CLAHE[/y]'],
  [52.7, 54.68, 'والـ [y]SIFT[/y] بتطلّع نقط مميزة'],
  [54.68, 58.04, 'والـ [y]RANSAC[/y] بتتأكد إن النقط دي ماشية مع بعض فعلًا'],
  [58.04, 60.72, 'وفي الآخر بنجمع الدرجتين بالـ [y]Fusion[/y]'],
  [60.72, 64.2, 'لو الدرجة عدّت الحد، يبقى [g]Authenticated[/g]'],
  [64.72, 67.74, 'والنتيجة؟ [y]92.4%[/y] صح'],
  [67.74, 71.9, 'ونسبة الـ [y]FAR[/y] صفر، يعني [g]ولا غريب واحد[/g] اتقبل!'],
  [71.9, 75.16, 'الوش لوحده [y]92.7%[/y]، والبصمة [y]85.8%[/y]'],
  [75.16, 78.4, 'لكن الاتنين مع بعض: [g]98.8%[/g]'],
  [78.4, 80.26, 'طيب، والتشويش؟'],
  [80.26, 83.96, 'جربنا [y]Gaussian[/y] و [y]Salt & Pepper[/y] و [y]Speckle[/y]'],
  [83.96, 89.56, 'وقسنا الـ [y]Error[/y] على الصورة بالـ [y]MSE[/y] والـ [y]PSNR[/y]، وعلى قرار البرنامج'],
  [89.56, 93.68, 'مع التشويش الجامد الدقة وقعت لـ [r]58.9%[/r]'],
  [93.68, 98.18, 'لكن بـ [y]Median filter[/y] بسيط رجعت لـ [g]89.6%[/g]'],
  [98.18, 100.98, 'والأهم: السيستم لما بيشك [y]بيرفض[/y]'],
  [100.98, 104.08, 'يقول مش متأكد، أحسن ما [r]يتهم حد بريء[/r]'],
  [104.08, 107.08, 'يعني الوش والبصمة مع بعض [g]أقوى[/g]'],
  [107.08, 110.6, 'والتشويش بيضعّف، والفلتر بيرجّع'],
  [110.6, 113.08, 'المشروع ده عمله [y]أحمد علي[/y] و [y]إبراهيم عثمان[/y]'],
  [113.08, 116.6, 'والكود كله على [y]GitHub[/y]. شكرًا!'],
];

type Tok = {text: string; kind: '' | 'y' | 'g' | 'r'};
const parse = (s: string): Tok[] => {
  const out: Tok[] = [];
  const re = /\[(y|g|r)\](.+?)\[\/\1\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const plain = (txt: string) => txt.split(/\s+/).filter(Boolean).forEach((w) => {
    if (/^[،.!?؟:]+$/.test(w) && out.length) out[out.length - 1].text += w;
    else if (/^[،.!?؟:]/.test(w) && out.length) { out[out.length - 1].text += w[0]; out.push({text: w.slice(1), kind: ''}); }
    else out.push({text: w, kind: ''});
  });
  while ((m = re.exec(s))) {
    plain(s.slice(last, m.index));
    out.push({text: m[2], kind: m[1] as Tok['kind']});
    last = m.index + m[0].length;
  }
  plain(s.slice(last));
  return out;
};

const BG = {y: C.yellow, g: C.green, r: C.red} as const;

export const Captions: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const cur = CAPS.find(([a, b]) => t >= a && t < b + 0.15);
  if (!cur) return null;
  const [a, b, s] = cur;
  const toks = parse(s);
  const total = toks.reduce((n, k) => n + k.text.length + 1, 0);
  const span = Math.max(0.4, (b - a) * 0.8);
  let acc = 0;
  const outP = Math.min(1, Math.max(0, (b + 0.15 - t) / 0.15));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 56, display: 'flex', justifyContent: 'center', opacity: outP}}>
      <div style={{direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px 14px',
        maxWidth: 1500, padding: '16px 34px', borderRadius: 22, background: 'rgba(10,10,12,0.72)',
        fontFamily: F.display, fontWeight: 700, fontSize: 46, lineHeight: 1.35, color: '#fff'}}>
        {toks.map((k, i) => {
          const start = a + (acc / total) * span;
          acc += k.text.length + 1;
          const p = Math.min(1, Math.max(0, (t - start) / 0.22));
          const hl = k.kind !== '';
          return (
            <span key={i} style={{
              display: 'inline-block', opacity: p, transform: `translateY(${(1 - p) * 12}px)`, filter: `blur(${(1 - p) * 6}px)`,
              direction: /[A-Za-z0-9]/.test(k.text) && !/[\u0600-\u06FF]/.test(k.text) ? 'ltr' : 'rtl',
              background: hl ? BG[k.kind as 'y'] : 'transparent', color: hl && k.kind === 'y' ? C.ink : '#fff',
              padding: hl ? '0 14px' : 0, borderRadius: 10,
            }}>{k.text}</span>
          );
        })}
      </div>
    </div>
  );
};
