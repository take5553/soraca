// トップページ（/）。ログインなしで開ける
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  type LucideIcon,
  MonitorSmartphone,
  Pointer,
  TextAlignCenter,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AppMark } from "./AppMark";
import { defaultKeys, KeyCombo } from "./keys";
import { LegalLinks, OPERATOR } from "./LegalPage";
import "./LandingPage.css";

const features: {
  icon: LucideIcon;
  title: string;
  body: string;
  learned?: boolean; // アイコンを暗記済みの色で塗る
  keys?: boolean; // PC だけキー操作を添える
}[] = [
  {
    icon: TextAlignCenter,
    title: "カードが主役",
    body: "カードには枠も影もつけず、文字だけを大きく置きます。複数行の文章も中央にそろえて表示します。",
  },
  {
    icon: Pointer,
    title: "タップするだけで進む",
    body: "表、裏、次のカードの表と、カードに触れるたびに進みます。「戻る」を押すと、来た道をそのまま逆にたどれます。",
  },
  {
    icon: Check,
    title: "覚えたら「暗記済み」",
    body: "押すたびにオンとオフが切り替わり、すぐに保存されます。何枚目まで進んだかは記録しないので、途中でやめても気になりません。",
    learned: true,
  },
  {
    icon: MonitorSmartphone,
    title: "PC でもスマホでも",
    body: "Windows・Mac・スマホで、同じフォント、同じ見た目です。PC ではキーボードでも操作できます。",
    keys: true,
  },
];

const examples: { tag: string; front: string; back: string; long?: boolean }[] =
  [
    { tag: "英単語", front: "ephemeral", back: "つかの間の、はかない" },
    {
      tag: "資格試験の用語",
      front: "完全仮想化",
      back: "ハイパーバイザーが仮想ハードウェアをエミュレートし、ゲスト OS を変更せずに動かす方式",
    },
    {
      tag: "複数行の文章",
      front: "次の英文を訳す\nI wish I had known\nit earlier.",
      back: "もっと早く知っていれば\nよかった。",
      long: true,
    },
  ];

const steps = [
  {
    title: "デッキを作る",
    body: "「英単語 TOEIC 800」「LPIC 305」のように、覚えたいことごとにデッキを分けます。",
  },
  {
    title: "カードを書く",
    body: "表に問い、裏に答えを書きます。学習中に気づいた直しも、鉛筆のボタンからその場でできます。",
  },
  {
    title: "めくる",
    body: "カードをタップして進めます。覚えたものに「暗記済み」をつけると、どこまで覚えたかが一覧で分かります。",
  },
];

export function LandingPage() {
  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-inner lp-header-inner">
          <Logo />
          <div className="lp-header-actions">
            <nav className="lp-nav" aria-label="ページ内">
              <a href="#features">特長</a>
              <a href="#examples">使いみち</a>
              <a href="#howto">使い方</a>
            </nav>
            <StartButton arrow={false} />
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-inner lp-hero-inner">
            <div>
              <p className="lp-eyebrow">シンプルな暗記カードの Web アプリ</p>
              <h1 className="lp-title">
                カードだけを、
                <br />
                静かにめくる。
              </h1>
              <p className="lp-lead">
                表をタップすると答えが出ます。もう一度タップすると次のカードです。覚えたカードには「暗記済み」をつけておきます。暗記カードに必要なことだけに絞りました。
              </p>
              <div className="lp-hero-actions">
                <StartButton />
                <Link className="btn lp-btn" to="/guest">
                  ゲストで試す
                </Link>
                <a className="btn lp-btn" href="#howto">
                  使い方を見る
                </a>
              </div>
              <p className="lp-note">
                Windows・Mac・スマホのブラウザで使えます。ゲストはログインなしでサンプルのデッキを試せます（データはタブを閉じると消えます）。
              </p>
            </div>
            <HeroMock />
          </div>
        </section>

        <Section
          id="features"
          tone="panel"
          title={<>覚えることに、{spBreak}集中できるように。</>}
          lead="画面に出るものを少なくしています。ボタンは 2 つだけで、色がつくのは進み具合と「暗記済み」のときだけです。"
        >
          <ul className="lp-features">
            {features.map(({ icon: Icon, title, body, learned, keys }) => (
              <li key={title} className="lp-feature">
                <span className={`lp-feature-icon${learned ? " on" : ""}`}>
                  <Icon />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p className="lp-feature-text">{body}</p>
                  {keys && (
                    <p className="lp-keys wide-only">
                      <KeyCombo combo={defaultKeys.forward} /> 進む{" "}
                      <KeyCombo combo={defaultKeys.backward} /> 戻る
                      <br />
                      <KeyCombo combo={defaultKeys.toggleLearned} /> 暗記済み
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="examples"
          tone="bg"
          title={<>英単語だけでは、{spBreak}ありません。</>}
          lead="カードの中身は自由に書けます。資格試験の用語も、長めの文章も、同じように読みやすく表示されるはずです。"
        >
          <ul className="lp-examples">
            {examples.map((e) => (
              <li key={e.tag} className="lp-example">
                <div className={`lp-example-front${e.long ? " long" : ""}`}>
                  <span className="lp-tag">{e.tag}</span>
                  <p className="lp-example-question">{e.front}</p>
                </div>
                <div className="lp-example-back">
                  <span className="lp-example-label">裏</span>
                  <p className="lp-example-answer">{e.back}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="howto" tone="panel" title="使い方は、3 つだけです。">
          <ol className="lp-steps">
            {steps.map((s, i) => (
              <li key={s.title} className="lp-step">
                <span className="lp-step-num">{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p className="lp-step-text">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <section className="lp-cta">
          <div className="lp-inner">
            <h2>まずは、{spBreak}1 枚書いてみてください。</h2>
            <p className="lp-cta-lead">
              ブラウザで開けば、すぐに使いはじめられます。
            </p>
            <StartButton />
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-inner lp-footer-inner">
          <span>Soraca</span>
          <LegalLinks />
          <small>© 2026 HAI Technology（運営者：{OPERATOR}）</small>
        </div>
      </footer>
    </div>
  );
}

// スマホでだけ改行する
const spBreak = <br className="lp-sp-br" />;

function Logo() {
  return (
    <span className="lp-logo">
      <AppMark size={28} />
      Soraca
    </span>
  );
}

// ログインしていなければ /decks から /login へ移る
function StartButton({ arrow = true }: { arrow?: boolean }) {
  return (
    <Link className="btn primary lp-btn" to="/decks">
      はじめる
      {arrow && <ArrowRight />}
    </Link>
  );
}

// 帯ごとに背景を panel（白）と bg（薄い灰）で交互にする
function Section({
  id,
  tone,
  title,
  lead,
  children,
}: {
  id: string;
  tone: "panel" | "bg";
  title: ReactNode;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`lp-section ${tone}`}>
      <div className="lp-inner">
        <h2>{title}</h2>
        {lead && <p className="lp-section-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

// 学習画面の見本（飾り）。PC は画面とスマホを重ね、スマホはスマホだけを出す
function HeroMock() {
  return (
    <div className="lp-mock" aria-hidden="true">
      <div className="lp-mock-window">
        <div className="lp-mock-chrome" />
        <MockStudy
          back="中断"
          deck="LPIC 305"
          pct={37}
          hint={
            <>
              クリックで答えを表示 <KeyCombo combo={defaultKeys.forward} />
            </>
          }
          face="完全仮想化"
          backKey
        />
      </div>
      <div className="lp-mock-phone">
        <MockStudy
          deck="英単語 TOEIC 800"
          pos="12 / 40"
          pct={30}
          showPct
          hint="タップで次へ"
          face={"つかの間の、\nはかない"}
          learned
        />
      </div>
    </div>
  );
}

function MockStudy({
  back,
  deck,
  pos,
  pct,
  showPct,
  hint,
  face,
  backKey,
  learned,
}: {
  back?: string;
  deck: string;
  pos?: string;
  pct: number;
  showPct?: boolean;
  hint: ReactNode;
  face: string;
  backKey?: boolean;
  learned?: boolean;
}) {
  return (
    <div className="lp-mock-study">
      <div className="lp-mock-bar">
        <span>
          <ArrowLeft size={12} />
          {back}
        </span>
        <strong>{deck}</strong>
        <span>{pos}</span>
      </div>
      <div className="lp-mock-progress">
        <span className="lp-mock-track">
          <span className="lp-mock-fill" style={{ width: `${pct}%` }} />
        </span>
        {showPct && <small>{pct}%</small>}
      </div>
      <p className="lp-mock-hint">{hint}</p>
      <p className="lp-mock-face">{face}</p>
      <div className="lp-mock-actions">
        <span className="lp-mock-pill">
          <ChevronLeft size={10} />
          戻る{backKey && <KeyCombo combo={defaultKeys.backward} />}
        </span>
        {learned && (
          <span className="lp-mock-pill on">
            <Check size={10} />
            暗記済み
          </span>
        )}
      </div>
    </div>
  );
}
