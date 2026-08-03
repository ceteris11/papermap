"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Category = "모델" | "방법론" | "데이터셋" | "서베이";

type Paper = {
  id: string;
  shortTitle: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  category: Category;
  abstract: string;
  arxiv: string;
  pdf: string;
  citations: number;
  x: number;
  y: number;
  accent: string;
  custom?: boolean;
};

type Edge = { from: string; to: string };

const INITIAL_PAPERS: Paper[] = [
  {
    id: "attention",
    shortTitle: "Attention is All You Need",
    title: "Attention Is All You Need",
    authors: "Ashish Vaswani 외 7명",
    year: 2017,
    venue: "NeurIPS 2017",
    category: "방법론",
    abstract:
      "순환 구조와 합성곱 없이 attention만으로 구성된 Transformer를 제안한다. 병렬 학습 효율을 높이면서 기계 번역에서 강력한 성능을 달성했고, 이후 대규모 언어 모델의 기반이 되었다.",
    arxiv: "https://arxiv.org/abs/1706.03762",
    pdf: "https://arxiv.org/pdf/1706.03762",
    citations: 148230,
    x: 363,
    y: 270,
    accent: "#5967D8",
  },
  {
    id: "bert",
    shortTitle: "BERT",
    title: "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
    authors: "Jacob Devlin 외 3명",
    year: 2018,
    venue: "NAACL 2019",
    category: "모델",
    abstract:
      "모든 층에서 좌우 문맥을 함께 사용하는 양방향 Transformer 사전학습 방법을 제안한다. 간단한 fine-tuning만으로 다양한 자연어 이해 과제에서 높은 성능을 보였다.",
    arxiv: "https://arxiv.org/abs/1810.04805",
    pdf: "https://arxiv.org/pdf/1810.04805",
    citations: 126410,
    x: 676,
    y: 139,
    accent: "#E0755D",
  },
  {
    id: "gpt3",
    shortTitle: "Language Models are Few-Shot Learners",
    title: "Language Models are Few-Shot Learners",
    authors: "Tom B. Brown 외 30명",
    year: 2020,
    venue: "NeurIPS 2020",
    category: "모델",
    abstract:
      "175B 파라미터 언어 모델 GPT-3를 통해, 별도의 gradient update 없이도 프롬프트 안의 소수 예시만으로 여러 자연어 과제를 수행할 수 있음을 보여준다.",
    arxiv: "https://arxiv.org/abs/2005.14165",
    pdf: "https://arxiv.org/pdf/2005.14165",
    citations: 39260,
    x: 685,
    y: 384,
    accent: "#2E9678",
  },
  {
    id: "vit",
    shortTitle: "An Image is Worth 16×16 Words",
    title: "An Image is Worth 16×16 Words: Transformers for Image Recognition at Scale",
    authors: "Alexey Dosovitskiy 외 11명",
    year: 2020,
    venue: "ICLR 2021",
    category: "모델",
    abstract:
      "이미지를 patch sequence로 나누고 표준 Transformer에 직접 입력하는 Vision Transformer를 제안한다. 대규모 사전학습 시 CNN과 경쟁하는 이미지 인식 성능을 보였다.",
    arxiv: "https://arxiv.org/abs/2010.11929",
    pdf: "https://arxiv.org/pdf/2010.11929",
    citations: 52610,
    x: 371,
    y: 524,
    accent: "#B47CB6",
  },
  {
    id: "seq2seq",
    shortTitle: "Sequence to Sequence Learning",
    title: "Sequence to Sequence Learning with Neural Networks",
    authors: "Ilya Sutskever 외 2명",
    year: 2014,
    venue: "NeurIPS 2014",
    category: "방법론",
    abstract:
      "두 개의 심층 LSTM을 이용해 입력 sequence를 고정 길이 표현으로 변환하고 출력 sequence를 생성하는 end-to-end 학습 방법을 소개한다.",
    arxiv: "https://arxiv.org/abs/1409.3215",
    pdf: "https://arxiv.org/pdf/1409.3215",
    citations: 38220,
    x: 66,
    y: 86,
    accent: "#D4974F",
  },
  {
    id: "neuralmt",
    shortTitle: "Neural Machine Translation",
    title: "Neural Machine Translation by Jointly Learning to Align and Translate",
    authors: "Dzmitry Bahdanau 외 2명",
    year: 2014,
    venue: "ICLR 2015",
    category: "방법론",
    abstract:
      "번역 과정에서 원문의 관련 부분을 동적으로 탐색하는 attention 기반 정렬 방식을 도입해, 고정 길이 표현의 병목을 완화했다.",
    arxiv: "https://arxiv.org/abs/1409.0473",
    pdf: "https://arxiv.org/pdf/1409.0473",
    citations: 31240,
    x: 63,
    y: 300,
    accent: "#5F9AAB",
  },
  {
    id: "elmo",
    shortTitle: "Deep Contextualized Word Representations",
    title: "Deep Contextualized Word Representations",
    authors: "Matthew E. Peters 외 5명",
    year: 2018,
    venue: "NAACL 2018",
    category: "모델",
    abstract:
      "문장 전체를 고려하는 양방향 언어 모델의 내부 상태로 단어 표현을 구성해, 단어의 문맥에 따른 의미와 문법 정보를 함께 포착한다.",
    arxiv: "https://arxiv.org/abs/1802.05365",
    pdf: "https://arxiv.org/pdf/1802.05365",
    citations: 27180,
    x: 372,
    y: 53,
    accent: "#70945A",
  },
  {
    id: "resnet",
    shortTitle: "Deep Residual Learning",
    title: "Deep Residual Learning for Image Recognition",
    authors: "Kaiming He 외 3명",
    year: 2015,
    venue: "CVPR 2016",
    category: "모델",
    abstract:
      "Residual connection을 이용해 매우 깊은 신경망의 최적화를 쉽게 만들었고, 이미지 인식 및 다양한 비전 과제의 표준 backbone이 되었다.",
    arxiv: "https://arxiv.org/abs/1512.03385",
    pdf: "https://arxiv.org/pdf/1512.03385",
    citations: 224650,
    x: 70,
    y: 527,
    accent: "#C36B87",
  },
];

const EDGES: Edge[] = [
  { from: "seq2seq", to: "attention" },
  { from: "neuralmt", to: "attention" },
  { from: "attention", to: "bert" },
  { from: "attention", to: "gpt3" },
  { from: "attention", to: "vit" },
  { from: "elmo", to: "bert" },
  { from: "bert", to: "gpt3" },
  { from: "resnet", to: "vit" },
];

const categories: Array<"전체" | Category> = ["전체", "모델", "방법론", "데이터셋", "서베이"];

function initials(title: string) {
  return title
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function formatCitations(value: number) {
  if (!value) return "인용 정보 없음";
  return `${new Intl.NumberFormat("ko-KR").format(value)}회 인용`;
}

function CitationEdge({ edge, papers, selectedId }: { edge: Edge; papers: Paper[]; selectedId: string }) {
  const from = papers.find((paper) => paper.id === edge.from);
  const to = papers.find((paper) => paper.id === edge.to);
  if (!from || !to) return null;

  const x1 = from.x + 91;
  const y1 = from.y + 52;
  const x2 = to.x + 91;
  const y2 = to.y + 52;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const active = edge.from === selectedId || edge.to === selectedId;

  return (
    <div
      className={`citation-edge ${active ? "is-active" : ""}`}
      style={{
        left: `${x1}px`,
        top: `${y1}px`,
        width: `${length.toFixed(3)}px`,
        transform: `rotate(${angle.toFixed(3)}deg)`,
      }}
    />
  );
}

export default function Home() {
  const [papers, setPapers] = useState<Paper[]>(INITIAL_PAPERS);
  const [selectedId, setSelectedId] = useState("attention");
  const [activeView, setActiveView] = useState<"graph" | "library">("graph");
  const [category, setCategory] = useState<(typeof categories)[number]>("전체");
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(true);
  const [detailOpen, setDetailOpen] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const storedNotes = window.localStorage.getItem("papermap-notes");
      const storedPapers = window.localStorage.getItem("papermap-custom-papers");
      if (storedNotes) setNotes(JSON.parse(storedNotes));
      if (storedPapers) setPapers([...INITIAL_PAPERS, ...JSON.parse(storedPapers)]);
    } catch {
      // Local storage is optional; the prototype still works without it.
    }
  }, []);

  const selected = papers.find((paper) => paper.id === selectedId) ?? papers[0];
  const relatedIds = new Set(
    EDGES.filter((edge) => edge.from === selectedId || edge.to === selectedId).flatMap((edge) => [edge.from, edge.to]),
  );

  const visiblePapers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return papers.filter((paper) => {
      const matchesCategory = category === "전체" || paper.category === category;
      const matchesQuery = !normalized || `${paper.title} ${paper.authors} ${paper.venue}`.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [papers, category, query]);

  function selectPaper(id: string) {
    setSelectedId(id);
    setDetailOpen(true);
  }

  function updateNote(value: string) {
    setSaved(false);
    const next = { ...notes, [selected.id]: value };
    setNotes(next);
    window.localStorage.setItem("papermap-notes", JSON.stringify(next));
    window.setTimeout(() => setSaved(true), 350);
  }

  function addPaper(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") || "제목 없는 논문");
    const customPapers = papers.filter((paper) => paper.custom);
    const paper: Paper = {
      id: `custom-${Date.now()}`,
      shortTitle: title,
      title,
      authors: String(form.get("authors") || "저자 미입력"),
      year: Number(form.get("year")) || new Date().getFullYear(),
      venue: String(form.get("venue") || "Venue 미입력"),
      category: "모델",
      abstract: String(form.get("abstract") || "아직 abstract가 입력되지 않았습니다."),
      arxiv: String(form.get("arxiv") || "#"),
      pdf: String(form.get("pdf") || "#"),
      citations: 0,
      x: 655,
      y: 545,
      accent: "#5967D8",
      custom: true,
    };
    const nextCustom = [...customPapers, paper];
    setPapers([...INITIAL_PAPERS, ...nextCustom]);
    window.localStorage.setItem("papermap-custom-papers", JSON.stringify(nextCustom));
    const initialNote = String(form.get("note") || "");
    if (initialNote) {
      const nextNotes = { ...notes, [paper.id]: initialNote };
      setNotes(nextNotes);
      window.localStorage.setItem("papermap-notes", JSON.stringify(nextNotes));
    }
    setSelectedId(paper.id);
    setDetailOpen(true);
    setModalOpen(false);
    setToast("새 논문이 맵에 추가되었습니다");
    window.setTimeout(() => setToast(""), 2600);
  }

  const citedBy = EDGES.filter((edge) => edge.from === selected.id)
    .map((edge) => papers.find((paper) => paper.id === edge.to))
    .filter(Boolean) as Paper[];
  const references = EDGES.filter((edge) => edge.to === selected.id)
    .map((edge) => papers.find((paper) => paper.id === edge.from))
    .filter(Boolean) as Paper[];

  return (
    <main className="app-shell">
      <aside className="rail" aria-label="주요 메뉴">
        <button className="brand-mark" aria-label="Papermap 홈" onClick={() => setActiveView("graph")}>
          <span />
          <span />
          <span />
        </button>
        <nav className="rail-nav">
          <button className={activeView === "graph" ? "active" : ""} onClick={() => setActiveView("graph")} aria-label="인용 그래프" title="인용 그래프">
            <span className="nav-glyph graph-glyph" />
          </button>
          <button className={activeView === "library" ? "active" : ""} onClick={() => setActiveView("library")} aria-label="논문 목록" title="논문 목록">
            <span className="nav-glyph list-glyph" />
          </button>
        </nav>
        <button className="avatar" aria-label="프로필">SW</button>
      </aside>

      <section className="app-main">
        <header className="topbar">
          <div className="project-heading">
            <span className="eyebrow">MY RESEARCH MAP</span>
            <button className="project-title">Foundation Models <span aria-hidden>⌄</span></button>
          </div>
          <label className="search-box">
            <span aria-hidden>⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="논문, 저자, venue 검색" aria-label="논문 검색" />
            <kbd>⌘ K</kbd>
          </label>
          <button className="add-button" onClick={() => setModalOpen(true)}><span>＋</span> 논문 추가</button>
        </header>

        <div className={`workspace ${detailOpen ? "with-detail" : ""}`}>
          <section className="content-pane">
            <div className="content-header">
              <div>
                <h1>{activeView === "graph" ? "Citation map" : "Paper library"}</h1>
                <p>{activeView === "graph" ? "읽은 논문의 아이디어가 어디서 와서 어디로 이어지는지 탐색하세요." : "모든 논문을 한눈에 훑고 원하는 항목을 선택하세요."}</p>
              </div>
              <div className="map-stats">
                <span>{papers.length} papers</span>
                <i />
                <span>{EDGES.length} citations</span>
              </div>
            </div>

            <div className="filter-row" aria-label="논문 유형 필터">
              {categories.map((item) => (
                <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>
              ))}
              <span className="filter-spacer" />
              <span className="result-count">{visiblePapers.length}개 표시 중</span>
            </div>

            {activeView === "graph" ? (
              <div className="graph-viewport">
                <div className="graph-toolbar" aria-label="그래프 확대 축소">
                  <button onClick={() => setZoom((value) => Math.min(1.2, value + 0.1))} aria-label="확대">＋</button>
                  <span>{Math.round(zoom * 100)}%</span>
                  <button onClick={() => setZoom((value) => Math.max(0.7, value - 0.1))} aria-label="축소">−</button>
                  <button onClick={() => setZoom(1)} aria-label="크기 초기화">↗</button>
                </div>
                <div className="graph-stage" style={{ transform: `scale(${zoom})` }}>
                  <div className="era-label era-one">FOUNDATIONS · 2014–2016</div>
                  <div className="era-label era-two">TRANSFORMERS · 2017–2018</div>
                  <div className="era-label era-three">SCALE · 2019–2021</div>
                  {EDGES.map((edge) => <CitationEdge key={`${edge.from}-${edge.to}`} edge={edge} papers={papers} selectedId={selectedId} />)}
                  {papers.map((paper) => {
                    const isVisible = visiblePapers.some((item) => item.id === paper.id);
                    const isRelated = relatedIds.has(paper.id);
                    return (
                      <button
                        key={paper.id}
                        className={`paper-node ${paper.id === selectedId ? "is-selected" : ""} ${isRelated ? "is-related" : ""} ${!isVisible ? "is-hidden" : ""}`}
                        style={{ left: paper.x, top: paper.y, "--node-accent": paper.accent } as React.CSSProperties}
                        onClick={() => selectPaper(paper.id)}
                        aria-pressed={paper.id === selectedId}
                      >
                        <span className="node-topline"><i /> {paper.venue}</span>
                        <strong>{paper.shortTitle}</strong>
                        <span className="node-meta">{paper.year} · {paper.category}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="library-list">
                <div className="library-labels"><span>논문</span><span>Venue</span><span>연도</span><span>인용</span></div>
                {visiblePapers.map((paper) => (
                  <button key={paper.id} className={`library-row ${paper.id === selectedId ? "active" : ""}`} onClick={() => selectPaper(paper.id)}>
                    <span className="paper-identity"><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span><strong>{paper.shortTitle}</strong><small>{paper.authors}</small></span></span>
                    <span className="venue-cell">{paper.venue}</span>
                    <span>{paper.year}</span>
                    <span>{paper.citations ? `${Math.round(paper.citations / 1000)}k` : "—"}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {detailOpen && selected && (
            <aside className="detail-panel" aria-label="선택한 논문 상세">
              <div className="detail-topline">
                <span className="status-pill"><i /> 읽음</span>
                <button className="close-detail" onClick={() => setDetailOpen(false)} aria-label="상세 패널 닫기">×</button>
              </div>
              <span className="venue-badge">{selected.venue}</span>
              <h2>{selected.title}</h2>
              <p className="authors">{selected.authors}</p>
              <div className="paper-facts">
                <span><small>발표 연도</small><strong>{selected.year}</strong></span>
                <span><small>Citations</small><strong>{selected.citations ? new Intl.NumberFormat("en", { notation: "compact" }).format(selected.citations) : "—"}</strong></span>
                <span><small>Type</small><strong>{selected.category}</strong></span>
              </div>

              <section className="detail-section">
                <div className="section-heading"><h3>Abstract</h3><button title="Abstract 복사" onClick={() => { navigator.clipboard?.writeText(selected.abstract); setToast("Abstract를 복사했습니다"); window.setTimeout(() => setToast(""), 1800); }}>복사</button></div>
                <p>{selected.abstract}</p>
              </section>

              <section className="detail-section link-section">
                <h3>Links</h3>
                <div className="paper-links">
                  <a href={selected.arxiv} target="_blank" rel="noreferrer"><span>arXiv</span><small>초록 페이지</small><b>↗</b></a>
                  <a href={selected.pdf} target="_blank" rel="noreferrer"><span>PDF</span><small>원문 열기</small><b>↗</b></a>
                </div>
              </section>

              <section className="detail-section note-section">
                <div className="section-heading"><h3>My notes</h3><span className={`save-state ${saved ? "saved" : ""}`}><i /> {saved ? "저장됨" : "저장 중"}</span></div>
                <textarea
                  value={notes[selected.id] ?? ""}
                  onChange={(event) => updateNote(event.target.value)}
                  placeholder="핵심 아이디어, 다시 볼 내용, 내 연구와의 연결점을 기록하세요…"
                  aria-label={`${selected.title} 메모`}
                />
                <p className="local-note">이 기기의 브라우저에 자동 저장됩니다.</p>
              </section>

              <section className="detail-section relationship-section">
                <h3>Connections</h3>
                <div className="connection-group">
                  <span>이 논문을 발전시킨 논문 · {citedBy.length}</span>
                  {citedBy.slice(0, 3).map((paper) => <button key={paper.id} onClick={() => selectPaper(paper.id)}><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span>{paper.shortTitle}<small>{paper.year} · {paper.venue}</small></span><b>›</b></button>)}
                  {!citedBy.length && <p>맵에 연결된 후속 논문이 없습니다.</p>}
                </div>
                <div className="connection-group">
                  <span>이 논문이 참고한 논문 · {references.length}</span>
                  {references.slice(0, 3).map((paper) => <button key={paper.id} onClick={() => selectPaper(paper.id)}><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span>{paper.shortTitle}<small>{paper.year} · {paper.venue}</small></span><b>›</b></button>)}
                </div>
              </section>
            </aside>
          )}
        </div>
      </section>

      {!detailOpen && <button className="reopen-detail" onClick={() => setDetailOpen(true)}>선택 논문 열기 <span>›</span></button>}

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setModalOpen(false); }}>
          <form className="paper-modal" onSubmit={addPaper}>
            <div className="modal-heading"><div><span className="eyebrow">ADD TO MAP</span><h2>새 논문 추가</h2><p>먼저 기본 정보를 기록하고, citation 관계는 맵에서 이어보세요.</p></div><button type="button" onClick={() => setModalOpen(false)} aria-label="닫기">×</button></div>
            <label className="full-field"><span>논문 제목 *</span><input name="title" required autoFocus placeholder="예: Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" /></label>
            <div className="form-grid">
              <label><span>저자</span><input name="authors" placeholder="Patrick Lewis 외 5명" /></label>
              <label><span>Venue</span><input name="venue" placeholder="NeurIPS 2020" /></label>
              <label><span>발표 연도</span><input name="year" type="number" min="1900" max="2100" placeholder="2020" /></label>
              <label><span>arXiv 링크</span><input name="arxiv" type="url" placeholder="https://arxiv.org/abs/..." /></label>
              <label className="full-field"><span>PDF 링크</span><input name="pdf" type="url" placeholder="https://arxiv.org/pdf/..." /></label>
              <label className="full-field"><span>Abstract</span><textarea name="abstract" rows={3} placeholder="논문의 abstract 또는 나만의 짧은 요약" /></label>
              <label className="full-field"><span>첫 메모</span><textarea name="note" rows={3} placeholder="왜 읽었는지, 어떤 점이 중요한지 기록하세요." /></label>
            </div>
            <div className="modal-actions"><button type="button" onClick={() => setModalOpen(false)}>취소</button><button type="submit">맵에 추가</button></div>
          </form>
        </div>
      )}

      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </main>
  );
}
