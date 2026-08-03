"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Category = "모델" | "방법론" | "데이터셋" | "서베이";

type Project = {
  id: string;
  name: string;
  color: string;
};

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
  projectId: string;
  custom?: boolean;
};

type Edge = { from: string; to: string };

type PaperDraft = {
  arxiv: string;
  title: string;
  authors: string;
  venue: string;
  year: string;
  pdf: string;
  abstract: string;
  note: string;
  projectId: string;
};

const INITIAL_PROJECTS: Project[] = [
  { id: "foundation", name: "Foundation Models", color: "#5967D8" },
  { id: "vision", name: "Vision Models", color: "#B47CB6" },
];

const EMPTY_DRAFT: PaperDraft = {
  arxiv: "",
  title: "",
  authors: "",
  venue: "",
  year: "",
  pdf: "",
  abstract: "",
  note: "",
  projectId: "foundation",
};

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
    projectId: "foundation",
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
    projectId: "foundation",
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
    projectId: "foundation",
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
    projectId: "vision",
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
    projectId: "foundation",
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
    projectId: "foundation",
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
    projectId: "foundation",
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
    projectId: "vision",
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

function CitationEdge({ edge, papers, selectedId }: { edge: Edge; papers: Paper[]; selectedId: string }) {
  const from = papers.find((paper) => paper.id === edge.from);
  const to = papers.find((paper) => paper.id === edge.to);
  if (!from || !to) return null;

  const fromCenterX = from.x + 91;
  const fromCenterY = from.y + 52;
  const toCenterX = to.x + 91;
  const toCenterY = to.y + 52;
  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;
  const centerDistance = Math.sqrt(dx * dx + dy * dy);
  const unitX = dx / centerDistance;
  const unitY = dy / centerDistance;
  const boundaryDistance = Math.min(
    Math.abs(unitX) > 0.001 ? 91 / Math.abs(unitX) : Number.POSITIVE_INFINITY,
    Math.abs(unitY) > 0.001 ? 52 / Math.abs(unitY) : Number.POSITIVE_INFINITY,
  );
  const startOffset = boundaryDistance + 3;
  const endOffset = boundaryDistance + 11;
  const x1 = fromCenterX + unitX * startOffset;
  const y1 = fromCenterY + unitY * startOffset;
  const length = Math.max(16, centerDistance - startOffset - endOffset);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const active = edge.from === selectedId || edge.to === selectedId;

  return (
    <div
      className={`citation-edge ${active ? "is-active" : ""}`}
      role="img"
      aria-label={`${from.shortTitle}에서 ${to.shortTitle} 방향. ${to.shortTitle}이 ${from.shortTitle}을 인용함.`}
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
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [scopeId, setScopeId] = useState("foundation");
  const [selectedId, setSelectedId] = useState("attention");
  const [activeView, setActiveView] = useState<"graph" | "library">("graph");
  const [category, setCategory] = useState<(typeof categories)[number]>("전체");
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(true);
  const [detailOpen, setDetailOpen] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [draft, setDraft] = useState<PaperDraft>(EMPTY_DRAFT);
  const [arxivStatus, setArxivStatus] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  const [arxivMessage, setArxivMessage] = useState("");
  const [zoom, setZoom] = useState(1);
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      const storedNotes = window.localStorage.getItem("papermap-notes");
      const storedPapers = window.localStorage.getItem("papermap-custom-papers");
      const storedProjects = window.localStorage.getItem("papermap-projects");
      const storedAssignments = window.localStorage.getItem("papermap-project-assignments");
      if (storedNotes) setNotes(JSON.parse(storedNotes));
      if (storedProjects) setProjects(JSON.parse(storedProjects));
      const assignments: Record<string, string> = storedAssignments ? JSON.parse(storedAssignments) : {};
      const initialPapers = INITIAL_PAPERS.map((paper) => ({ ...paper, projectId: assignments[paper.id] ?? paper.projectId }));
      const customPapers = storedPapers
        ? (JSON.parse(storedPapers) as Paper[]).map((paper) => ({ ...paper, projectId: assignments[paper.id] ?? paper.projectId ?? "foundation" }))
        : [];
      setPapers([...initialPapers, ...customPapers]);
    } catch {
      // Local storage is optional; the prototype still works without it.
    }
  }, []);

  useEffect(() => {
    if (!modalOpen || !/arxiv\.org\/(abs|pdf)\//i.test(draft.arxiv)) return;
    const timer = window.setTimeout(() => void importArxiv(draft.arxiv), 550);
    return () => window.clearTimeout(timer);
  }, [draft.arxiv, modalOpen]);

  const selected = papers.find((paper) => paper.id === selectedId) ?? papers[0];
  const currentProject = projects.find((project) => project.id === scopeId);
  const scopedPapers = scopeId === "all" ? papers : papers.filter((paper) => paper.projectId === scopeId);
  const relatedIds = new Set(
    EDGES.filter((edge) => edge.from === selectedId || edge.to === selectedId).flatMap((edge) => [edge.from, edge.to]),
  );

  const visiblePapers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return scopedPapers.filter((paper) => {
      const matchesCategory = category === "전체" || paper.category === category;
      const matchesQuery = !normalized || `${paper.title} ${paper.authors} ${paper.venue}`.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [scopedPapers, category, query]);

  const visibleIds = new Set(visiblePapers.map((paper) => paper.id));
  const scopedEdges = EDGES.filter((edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to));

  function selectPaper(id: string) {
    setSelectedId(id);
    setDetailOpen(true);
  }

  function changeScope(nextScope: string) {
    setScopeId(nextScope);
    setProjectMenuOpen(false);
    const firstPaper = nextScope === "all" ? papers[0] : papers.find((paper) => paper.projectId === nextScope);
    if (firstPaper) setSelectedId(firstPaper.id);
    setDetailOpen(Boolean(firstPaper));
  }

  function openPaperModal() {
    const targetProject = scopeId === "all" ? projects[0]?.id ?? "foundation" : scopeId;
    setDraft({ ...EMPTY_DRAFT, projectId: targetProject });
    setArxivStatus("idle");
    setArxivMessage("");
    setModalOpen(true);
  }

  function updateDraft(field: keyof PaperDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "arxiv") {
      setArxivStatus("idle");
      setArxivMessage("");
    }
  }

  async function importArxiv(rawUrl: string) {
    if (!/arxiv\.org\/(abs|pdf)\//i.test(rawUrl)) {
      setArxivStatus("error");
      setArxivMessage("arXiv abstract 주소를 입력해주세요.");
      return null;
    }

    setArxivStatus("loading");
    setArxivMessage("arXiv에서 논문 정보를 읽고 있어요…");
    try {
      const response = await fetch(`/api/arxiv?url=${encodeURIComponent(rawUrl)}`);
      const data = await response.json() as Partial<PaperDraft> & { error?: string };
      if (!response.ok) throw new Error(data.error || "논문 정보를 찾지 못했습니다.");
      setDraft((current) => ({
        ...current,
        title: data.title ?? current.title,
        authors: data.authors ?? current.authors,
        venue: data.venue ?? current.venue,
        year: String(data.year ?? current.year),
        pdf: data.pdf ?? current.pdf,
        abstract: data.abstract ?? current.abstract,
      }));
      setArxivStatus("loaded");
      setArxivMessage("제목, 저자, 초록과 PDF 링크를 불러왔습니다.");
      return data;
    } catch (error) {
      setArxivStatus("error");
      setArxivMessage(error instanceof Error ? error.message : "arXiv 정보를 불러오지 못했습니다.");
      return null;
    }
  }

  function updateNote(value: string) {
    setSaved(false);
    const next = { ...notes, [selected.id]: value };
    setNotes(next);
    window.localStorage.setItem("papermap-notes", JSON.stringify(next));
    window.setTimeout(() => setSaved(true), 350);
  }

  async function addPaper(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let paperData = { ...draft };
    if (!paperData.title.trim() && paperData.arxiv) {
      const imported = await importArxiv(paperData.arxiv);
      if (!imported) return;
      paperData = { ...paperData, ...imported, year: String(imported.year ?? paperData.year) };
    }
    if (!paperData.title.trim()) {
      setArxivStatus("error");
      setArxivMessage("arXiv 주소를 넣거나 논문 제목을 입력해주세요.");
      return;
    }

    const projectId = paperData.projectId || projects[0]?.id || "foundation";
    const projectPaperCount = papers.filter((paper) => paper.projectId === projectId).length;
    const positionIndex = projectPaperCount % 8;
    const positions = [
      { x: 365, y: 270 }, { x: 675, y: 120 }, { x: 675, y: 370 }, { x: 365, y: 515 },
      { x: 65, y: 95 }, { x: 65, y: 305 }, { x: 370, y: 55 }, { x: 70, y: 525 },
    ];
    const title = paperData.title.trim();
    const customPapers = papers.filter((paper) => paper.custom);
    const paper: Paper = {
      id: `custom-${Date.now()}`,
      shortTitle: title,
      title,
      authors: paperData.authors || "저자 미입력",
      year: Number(paperData.year) || new Date().getFullYear(),
      venue: paperData.venue || "arXiv preprint",
      category: "모델",
      abstract: paperData.abstract || "아직 abstract가 입력되지 않았습니다.",
      arxiv: paperData.arxiv || "#",
      pdf: paperData.pdf || "#",
      citations: 0,
      x: positions[positionIndex].x,
      y: positions[positionIndex].y,
      accent: "#5967D8",
      projectId,
      custom: true,
    };
    const nextCustom = [...customPapers, paper];
    setPapers([...INITIAL_PAPERS, ...nextCustom]);
    window.localStorage.setItem("papermap-custom-papers", JSON.stringify(nextCustom));
    const initialNote = paperData.note;
    if (initialNote) {
      const nextNotes = { ...notes, [paper.id]: initialNote };
      setNotes(nextNotes);
      window.localStorage.setItem("papermap-notes", JSON.stringify(nextNotes));
    }
    setSelectedId(paper.id);
    setScopeId(projectId);
    setDetailOpen(true);
    setModalOpen(false);
    setToast("arXiv 논문이 프로젝트에 추가되었습니다");
    window.setTimeout(() => setToast(""), 2600);
  }

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("projectName") || "").trim();
    if (!name) return;
    const colors = ["#5967D8", "#2E9678", "#E0755D", "#B47CB6", "#D4974F"];
    const project: Project = { id: `project-${Date.now()}`, name, color: colors[projects.length % colors.length] };
    const nextProjects = [...projects, project];
    setProjects(nextProjects);
    window.localStorage.setItem("papermap-projects", JSON.stringify(nextProjects));
    setProjectModalOpen(false);
    setScopeId(project.id);
    setActiveView("graph");
    setDetailOpen(false);
    setToast(`${name} 프로젝트를 만들었습니다`);
    window.setTimeout(() => setToast(""), 2200);
  }

  function movePaper(projectId: string) {
    const nextPapers = papers.map((paper) => paper.id === selected.id ? { ...paper, projectId } : paper);
    setPapers(nextPapers);
    const assignments = Object.fromEntries(nextPapers.map((paper) => [paper.id, paper.projectId]));
    window.localStorage.setItem("papermap-project-assignments", JSON.stringify(assignments));
    window.localStorage.setItem("papermap-custom-papers", JSON.stringify(nextPapers.filter((paper) => paper.custom)));
    if (scopeId !== "all") setScopeId(projectId);
    setToast("논문을 다른 프로젝트로 옮겼습니다");
    window.setTimeout(() => setToast(""), 2000);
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
        <button className="brand-mark" aria-label="Papermap 홈" onClick={() => { changeScope(projects[0]?.id ?? "foundation"); setActiveView("graph"); }}>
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
          <button className={scopeId === "all" ? "scope-active" : ""} onClick={() => { changeScope("all"); setActiveView("graph"); }} aria-label="전체 논문 그래프" title="전체 논문 그래프">
            <span className="nav-glyph all-glyph" />
          </button>
        </nav>
        <button className="avatar" aria-label="프로필">SW</button>
      </aside>

      <section className="app-main">
        <header className="topbar">
          <div className="project-heading project-switcher">
            <span className="eyebrow">MY RESEARCH MAP</span>
            <button className="project-title" onClick={() => setProjectMenuOpen((open) => !open)} aria-expanded={projectMenuOpen}>
              {scopeId === "all" ? "All papers" : currentProject?.name ?? "Project"} <span aria-hidden>⌄</span>
            </button>
            {projectMenuOpen && (
              <div className="project-menu">
                <span className="menu-label">LIBRARY</span>
                <button className={scopeId === "all" ? "active" : ""} onClick={() => changeScope("all")}>
                  <i className="all-project-dot">∞</i><span><strong>All papers</strong><small>{papers.length} papers</small></span><b>{scopeId === "all" ? "✓" : ""}</b>
                </button>
                <span className="menu-label project-list-label">PROJECTS</span>
                {projects.map((project) => (
                  <button key={project.id} className={scopeId === project.id ? "active" : ""} onClick={() => changeScope(project.id)}>
                    <i style={{ background: project.color }} /><span><strong>{project.name}</strong><small>{papers.filter((paper) => paper.projectId === project.id).length} papers</small></span><b>{scopeId === project.id ? "✓" : ""}</b>
                  </button>
                ))}
                <button className="new-project-button" onClick={() => { setProjectMenuOpen(false); setProjectModalOpen(true); }}><i>＋</i><span><strong>새 프로젝트</strong><small>연구 주제별로 분류하기</small></span></button>
              </div>
            )}
          </div>
          <label className="search-box">
            <span aria-hidden>⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="논문, 저자, venue 검색" aria-label="논문 검색" />
            <kbd>⌘ K</kbd>
          </label>
          <button className="add-button" onClick={openPaperModal}><span>＋</span> 논문 추가</button>
        </header>

        <div className={`workspace ${detailOpen ? "with-detail" : ""}`}>
          <section className="content-pane">
            <div className="content-header">
              <div>
                <h1>{scopeId === "all" ? activeView === "graph" ? "All papers · Citation map" : "All papers" : activeView === "graph" ? "Citation map" : "Project papers"}</h1>
                <p>{scopeId === "all" ? activeView === "graph" ? "모든 프로젝트를 가로질러 논문이 인용되는 방향을 탐색하세요." : "모든 프로젝트의 논문을 한곳에서 검색하고 관리하세요." : activeView === "graph" ? `${currentProject?.name ?? "이 프로젝트"} 안에서 아이디어가 이어지는 흐름을 탐색하세요.` : `${currentProject?.name ?? "이 프로젝트"}에 모아둔 논문을 한눈에 확인하세요.`}</p>
              </div>
              <div className="map-stats">
                <span>{scopedPapers.length} papers</span>
                <i />
                <span>{scopedEdges.length} citations</span>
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
                <div className="citation-legend" aria-label="인용 화살표 방향 설명">
                  <span><i /> CITATION DIRECTION</span>
                  <strong>Attention <b>→</b> BERT</strong>
                  <small>BERT가 Attention을 인용</small>
                </div>
                <div className="graph-stage" style={{ transform: `scale(${zoom})` }}>
                  <div className="era-label era-one">FOUNDATIONS · 2014–2016</div>
                  <div className="era-label era-two">TRANSFORMERS · 2017–2018</div>
                  <div className="era-label era-three">SCALE · 2019–2021</div>
                  {scopedEdges.map((edge) => <CitationEdge key={`${edge.from}-${edge.to}`} edge={edge} papers={scopedPapers} selectedId={selectedId} />)}
                  {scopedPapers.map((paper) => {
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
                        <span className="node-meta">{paper.year} · {scopeId === "all" ? projects.find((project) => project.id === paper.projectId)?.name ?? "미분류" : paper.category}</span>
                      </button>
                    );
                  })}
                  {!scopedPapers.length && (
                    <div className="empty-project">
                      <span>＋</span>
                      <h3>첫 논문을 추가해보세요</h3>
                      <p>arXiv 주소 하나면 논문 정보가 자동으로 채워집니다.</p>
                      <button onClick={openPaperModal}>논문 추가</button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="library-list">
                <div className="library-labels"><span>논문</span><span>프로젝트</span><span>Venue</span><span>연도</span><span>인용</span></div>
                {visiblePapers.map((paper) => (
                  <button key={paper.id} className={`library-row ${paper.id === selectedId ? "active" : ""}`} onClick={() => selectPaper(paper.id)}>
                    <span className="paper-identity"><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span><strong>{paper.shortTitle}</strong><small>{paper.authors}</small></span></span>
                    <span className="project-cell"><i style={{ background: projects.find((project) => project.id === paper.projectId)?.color }} />{projects.find((project) => project.id === paper.projectId)?.name ?? "미분류"}</span>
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

              <label className="project-assignment">
                <span><small>PROJECT</small><strong>이 논문이 속한 프로젝트</strong></span>
                <select value={selected.projectId} onChange={(event) => movePaper(event.target.value)} aria-label="논문 프로젝트 이동">
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>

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
            <div className="modal-heading"><div><span className="eyebrow">ADD TO PROJECT</span><h2>새 논문 추가</h2><p>arXiv 주소를 붙여 넣으면 논문 정보가 자동으로 채워집니다.</p></div><button type="button" onClick={() => setModalOpen(false)} aria-label="닫기">×</button></div>
            <div className="arxiv-import-box">
              <div className="arxiv-mark">arXiv</div>
              <label><span>ARXIV URL</span><input value={draft.arxiv} onChange={(event) => updateDraft("arxiv", event.target.value)} autoFocus placeholder="https://arxiv.org/abs/1706.03762" /></label>
              <button type="button" onClick={() => void importArxiv(draft.arxiv)} disabled={arxivStatus === "loading"}>{arxivStatus === "loading" ? "불러오는 중" : "정보 불러오기"}</button>
            </div>
            {arxivMessage && <div className={`import-status ${arxivStatus}`}><i>{arxivStatus === "loaded" ? "✓" : arxivStatus === "error" ? "!" : "·"}</i>{arxivMessage}</div>}
            <div className="form-grid">
              <label className="full-field"><span>논문 제목 *</span><input value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} placeholder="arXiv에서 자동으로 불러오거나 직접 입력하세요" /></label>
              <label><span>저자</span><input value={draft.authors} onChange={(event) => updateDraft("authors", event.target.value)} placeholder="Patrick Lewis 외 5명" /></label>
              <label><span>프로젝트</span><select value={draft.projectId} onChange={(event) => updateDraft("projectId", event.target.value)}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
              <label><span>Venue</span><input value={draft.venue} onChange={(event) => updateDraft("venue", event.target.value)} placeholder="arXiv preprint" /></label>
              <label><span>발표 연도</span><input value={draft.year} onChange={(event) => updateDraft("year", event.target.value)} type="number" min="1900" max="2100" placeholder="2020" /></label>
              <label className="full-field"><span>PDF 링크</span><input value={draft.pdf} onChange={(event) => updateDraft("pdf", event.target.value)} type="url" placeholder="https://arxiv.org/pdf/..." /></label>
              <label className="full-field"><span>Abstract</span><textarea value={draft.abstract} onChange={(event) => updateDraft("abstract", event.target.value)} rows={4} placeholder="논문의 abstract 또는 나만의 짧은 요약" /></label>
              <label className="full-field"><span>첫 메모</span><textarea value={draft.note} onChange={(event) => updateDraft("note", event.target.value)} rows={3} placeholder="왜 읽었는지, 어떤 점이 중요한지 기록하세요." /></label>
            </div>
            <div className="modal-actions"><button type="button" onClick={() => setModalOpen(false)}>취소</button><button type="submit" disabled={arxivStatus === "loading"}>{arxivStatus === "loading" ? "정보 확인 중…" : "프로젝트에 추가"}</button></div>
          </form>
        </div>
      )}

      {projectModalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setProjectModalOpen(false); }}>
          <form className="project-modal" onSubmit={createProject}>
            <div className="modal-heading"><div><span className="eyebrow">NEW RESEARCH SPACE</span><h2>새 프로젝트</h2><p>연구 주제나 읽기 목표별로 논문을 나눠 관리하세요.</p></div><button type="button" onClick={() => setProjectModalOpen(false)} aria-label="닫기">×</button></div>
            <label><span>프로젝트 이름</span><input name="projectName" required autoFocus placeholder="예: Retrieval-Augmented Generation" /></label>
            <div className="project-preview"><i /><span><strong>새 citation map</strong><small>논문을 추가하면 관계가 이곳에 나타납니다.</small></span></div>
            <div className="modal-actions"><button type="button" onClick={() => setProjectModalOpen(false)}>취소</button><button type="submit">프로젝트 만들기</button></div>
          </form>
        </div>
      )}

      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </main>
  );
}
