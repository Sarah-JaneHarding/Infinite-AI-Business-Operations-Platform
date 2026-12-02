import { useEffect, useState } from 'react';
import { 
  ArrowLeft,
  BookOpen,
  FileCheck2,
  BrainCircuit, 
  Bot, 
  ClipboardCheck, 
  Cpu, 
  Database, 
  Eraser, 
  DollarSign, 
  Gauge, 
  GitBranch, 
  Globe, 
  Home,
  ListChecks, 
  ScrollText, 
  Search,
  ShieldAlert, 
  Sparkles, 
  Users,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { OpsProvider, useOps, viewLabel, type View } from './ui/store';
import { Icon } from './ui/primitives';
import { DocumentStudio } from './ui/DocumentStudio';
import { AICopilot } from './ui/AICopilot';
import { ErasureView } from './ui/Erasure';
import { ModelHub } from './ui/ModelHub';
import { Board } from './ui/Board';
import { Autonomy } from './ui/Autonomy';
import { Contracts } from './ui/Contracts';
import { CloudAndFinance } from '../legacy/components/CloudAndFinance';
import { EducationEcosystemWebsite } from '../legacy/components/EducationEcosystemWebsite';
import { onNavigate } from './ui/nav';
import { BrainView, ConnectorView, Dept, GuardrailLab, LedgerView, Overview, WarehouseView } from './ui/Views';
import { DEPARTMENTS } from './departments';
import { BRAND } from './brand';
import { BrandView } from './ui/BrandView';
import { CeoCentre } from './ui/CeoCentre';
import { OpenQuestions } from './ui/OpenQuestions';
import { SandboxesView } from './ui/Sandboxes';
import { HandoffsView } from './ui/Handoffs';
import { LearningEngineView } from './ui/LearningEngineView';
import { LivingEcosystemView } from './ui/LivingEcosystemView';
import { GenTeamView } from './ui/GenTeamView';

function Shell() {
  const { view, go, goBack, canGoBack, backTargetLabel, history, p, mode, actor, setActor, llm, setLlm, health, authNeeded, authError, signIn, syncError } = useOps();
  const [navOpen, setNavOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('ops.navOpen');
    if (saved !== null) return saved === 'true';
    return window.innerWidth >= 1024;
  });
  const [deptsOpen, setDeptsOpen] = useState(false);
  const [navQuery, setNavQuery] = useState('');
  const [name, setName] = useState('');
  const [token, setTokenInput] = useState('');

  const toggleNav = (open?: boolean) => {
    setNavOpen((prev) => {
      const next = open !== undefined ? open : !prev;
      try { localStorage.setItem('ops.navOpen', String(next)); } catch {}
      setTimeout(() => window.dispatchEvent(new Event('resize')), 310);
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        toggleNav();
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          goBack();
        }
      }
      if (e.key === 'Escape' && typeof window !== 'undefined' && window.innerWidth < 1024) {
        toggleNav(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goBack]);

  const viewTitle = viewLabel(view);
  const prevView = history.length > 0 ? history[history.length - 1]! : null;
  const qLower = navQuery.trim().toLowerCase();
  const matchesQuery = (label: string) => !qLower || label.toLowerCase().includes(qLower);

  const quickNavValue = view.name === 'dept' ? `dept:${view.id}` : view.name;
  const handleQuickJump = (val: string) => {
    if (!val) return;
    if (val.startsWith('dept:')) {
      go({ name: 'dept', id: val.slice(5) });
      return;
    }
    go({ name: val as Exclude<View['name'], 'dept'> } as View);
  };

  const item = (v: View, label: string, icon: React.ReactNode, on: boolean, badge?: string) => (
    <button
      key={label}
      className={`flex items-center justify-between w-full transition-colors ${on ? 'on font-bold' : ''}`}
      onClick={() => {
        go(v);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          toggleNav(false);
        }
      }}
      aria-current={on ? 'page' : undefined}
    >
      <span className="flex items-center gap-2 truncate">{icon}{label}</span>
      {badge && <span className="mono text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/30 shrink-0">{badge}</span>}
    </button>
  );

  if (authNeeded) return (
    <div className="card mx-auto mt-10 max-w-md space-y-3 p-5">
      <h1 className="text-xl font-bold">Sign in</h1>
      <p className="text-sm" style={{ color: 'var(--muted)' }}>This server requires your access token. Approvals are recorded against the person the token belongs to.</p>
      <input className="input" type="password" autoComplete="off" placeholder="Access token" value={token} onChange={(e) => setTokenInput(e.target.value)} aria-label="Access token" />
      {authError && <p className="text-xs" style={{ color: 'var(--muted)' }}>{authError}</p>}
      <button className="btn primary" disabled={token.trim().length < 20} onClick={() => signIn(token)}>Sign in</button>
    </div>
  );
  if (!p) return <div className="p-8">Starting the platform…</div>;
  const needName = health?.auth !== 'users' && (!actor.name || actor.name === 'Operator');

  return (
    <div className="flex min-h-screen bg-[var(--cream)] overflow-x-hidden relative">
      {/* Mobile/Tablet Backdrop Overlay */}
      <div
        className={`fixed inset-0 z-20 bg-black/70 backdrop-blur-xs transition-opacity duration-300 lg:hidden ${
          navOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => toggleNav(false)}
        aria-hidden="true"
      />

      {/* Dynamic Collapsible Sidebar */}
      <aside
        className={`nav fixed inset-y-0 left-0 z-30 flex flex-col justify-between overflow-y-auto border-r border-indigo-900/40 p-3 transition-all duration-300 ease-in-out lg:static ${
          navOpen
            ? 'w-64 translate-x-0 opacity-100 pointer-events-auto shadow-2xl lg:shadow-none'
            : '-translate-x-full lg:translate-x-0 lg:w-0 lg:min-w-0 lg:max-w-0 lg:p-0 lg:overflow-hidden lg:opacity-0 lg:border-none pointer-events-none'
        }`}
        style={{ background: '#0e0b24' }}
        aria-hidden={!navOpen}
      >
        <div className="w-58 shrink-0 min-w-[14.5rem]">
          {/* Logo & Brand Header with Collapse Button */}
          <div className="mb-4 px-2 pt-2 border-b border-indigo-900/40 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => go({ name: 'ceo' })}>
              <img src={BRAND.assets.logoSmall} alt={BRAND.name} width={34} height={34} className="rounded-lg" />
              <div>
                <div className="text-base font-bold text-white tracking-wide" style={{ fontFamily: 'var(--fd)' }}>
                  INFINITE-AI <span className="text-cyan-400 font-black">OPS</span>
                </div>
                <div className="mono text-[9.5px] tracking-wider" style={{ color: '#9d97cf' }}>
                  {BRAND.tagline}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              onClick={() => toggleNav(false)}
              title="Hide menu (Ctrl+B)"
              aria-label="Hide menu"
            >
              <PanelLeftClose size={17} />
            </button>
          </div>

          {/* Quick Filter for Navigation */}
          <div className="mb-3 relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="search"
              value={navQuery}
              onChange={(e) => setNavQuery(e.target.value)}
              placeholder="Find page or dept…"
              aria-label="Filter navigation menu"
              className="w-full rounded-lg border border-indigo-900/60 bg-[#070517] pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            {navQuery && (
              <button
                type="button"
                aria-label="Clear menu filter"
                onClick={() => setNavQuery('')}
                className="absolute right-2 top-2 text-slate-400 hover:text-white"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Grouped Navigation Items */}
          <div className="space-y-3">
            <div className="space-y-0.5">
              <div className="px-2 pb-0.5 mono text-[9.5px] uppercase tracking-wider text-slate-500">Command &amp; Intelligence</div>
              {matchesQuery('CEO Command Centre') && item({ name: 'ceo' }, 'CEO Command Centre', <Gauge size={16} />, view.name === 'ceo')}
              {matchesQuery('Living Ecosystem') && item({ name: 'ecosystem' }, 'Living Ecosystem', <Sparkles size={16} className="text-emerald-300" />, view.name === 'ecosystem')}
              {matchesQuery('Ecosystem status') && item({ name: 'overview' }, 'Ecosystem status', <Gauge size={16} />, view.name === 'overview')}
              {matchesQuery('Learning Engine Playbook') && item({ name: 'learning' }, 'Learning Engine', <BrainCircuit size={16} className="text-cyan-300" />, view.name === 'learning')}
              {matchesQuery('Infinite Brain') && item({ name: 'brain' }, 'Infinite Brain', <BrainCircuit size={16} className="text-emerald-400" />, view.name === 'brain')}
            </div>

            <div className="space-y-0.5">
              <div className="px-2 pb-0.5 mono text-[9.5px] uppercase tracking-wider text-slate-500">Workspaces &amp; Teams</div>
              {matchesQuery('GenTeam Genspark') && item({ name: 'genteam' }, 'GenTeam & Genspark', <Bot size={16} className="text-violet-300" />, view.name === 'genteam')}
              {matchesQuery('Document Studio Library') && item({ name: 'studio' }, 'Document Studio', <BookOpen size={16} className="text-purple-300" />, view.name === 'studio')}
              {matchesQuery('Data Warehouse Search') && item({ name: 'warehouse' }, 'Data Warehouse', <Database size={16} className="text-cyan-400" />, view.name === 'warehouse')}

              {/* 16 Departments section */}
              <div>
                <button
                  type="button"
                  className={`flex items-center justify-between w-full px-2 py-1.5 rounded-lg text-xs font-medium transition ${deptsOpen || view.name === 'dept' || qLower ? 'text-white' : 'text-[#8f89c4] hover:text-white'}`}
                  onClick={() => setDeptsOpen(!deptsOpen)}
                >
                  <span className="flex items-center gap-2">
                    <Users size={16} className="text-amber-300" />
                    <span>16 Departments</span>
                  </span>
                  {deptsOpen || view.name === 'dept' || qLower ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {(deptsOpen || view.name === 'dept' || Boolean(qLower)) && (
                  <div className="ml-4 pl-2 border-l border-indigo-900/60 space-y-0.5 mt-1">
                    {DEPARTMENTS.filter((d) => matchesQuery(`${d.name} ${d.id} department`)).map((d) =>
                      item({ name: 'dept', id: d.id }, d.name, <Icon name={d.icon} />, view.name === 'dept' && view.id === d.id)
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="px-2 pb-0.5 mono text-[9.5px] uppercase tracking-wider text-slate-500">Governance &amp; Agents</div>
              {matchesQuery('Review Board Approval') && item({ name: 'board' }, 'Review Board', <ClipboardCheck size={16} className="text-amber-300" />, view.name === 'board')}
              {matchesQuery('Autonomous Agents Standing Orders') && item({ name: 'autonomy' }, 'Autonomous Agents', <Bot size={16} className="text-cyan-300" />, view.name === 'autonomy')}
              {matchesQuery('Agent Contracts') && item({ name: 'contracts' }, 'Agent Contracts', <FileCheck2 size={16} className="text-teal-300" />, view.name === 'contracts')}
              {matchesQuery('Agent Sandboxes') && item({ name: 'sandboxes' }, 'Agent Sandboxes', <Cpu size={16} className="text-indigo-300" />, view.name === 'sandboxes')}
              {matchesQuery('Agent Handoffs') && item({ name: 'handoffs' }, 'Agent Handoffs', <GitBranch size={16} className="text-emerald-300" />, view.name === 'handoffs')}
              {matchesQuery('Open Questions') && item({ name: 'oq' }, 'Open Questions', <HelpCircle size={16} className="text-amber-300" />, view.name === 'oq')}
              {matchesQuery('Guardrail Lab POPIA') && item({ name: 'guardrails' }, 'Guardrail Lab', <ShieldAlert size={16} className="text-purple-400" />, view.name === 'guardrails')}
              {matchesQuery('Audit Ledger') && item({ name: 'ledger' }, 'Audit Ledger', <ScrollText size={16} className="text-rose-300" />, view.name === 'ledger')}
              {matchesQuery('Erasure Requests') && item({ name: 'erasure' }, 'Erasure Requests', <Eraser size={16} className="text-rose-300" />, view.name === 'erasure')}
            </div>

            <div className="space-y-0.5">
              <div className="px-2 pb-0.5 mono text-[9.5px] uppercase tracking-wider text-slate-500">Finance, Showcase &amp; System</div>
              {matchesQuery('Cost Finance Calculator') && item({ name: 'cost' }, 'Cost & Finance', <DollarSign size={16} className="text-emerald-400" />, view.name === 'cost')}
              {matchesQuery('Ecosystem Showcase Website') && item({ name: 'showcase' }, 'Ecosystem Showcase', <Globe size={16} className="text-cyan-300" />, view.name === 'showcase')}
              {matchesQuery('Model Hub') && item({ name: 'models' }, 'Model Hub', <Cpu size={16} className="text-violet-300" />, view.name === 'models')}
              {matchesQuery('GitHub Connector') && item({ name: 'connector' }, 'GitHub Connector', <GitBranch size={16} className="text-sky-400" />, view.name === 'connector')}
              {matchesQuery('Brand Kit') && item({ name: 'brand' }, 'Brand Kit', <Sparkles size={16} className="text-cyan-300" />, view.name === 'brand')}
              {matchesQuery('Operations Copilot Tools') && item({ name: 'copilot' }, 'Operations Copilot & Tools', <Sparkles size={16} className="text-violet-400" />, view.name === 'copilot')}
            </div>
          </div>
        </div>

        {/* Sidebar Footer with L0-L4 BRAIN ONLINE Indicator */}
        <div className="w-58 shrink-0 min-w-[14.5rem] mt-6 pt-3 border-t border-indigo-900/40">
          <div className="rounded-lg bg-[#070517] p-2.5 border border-indigo-500/20 text-center">
            <div className="flex items-center justify-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="mono text-[10.5px] font-bold tracking-wider text-emerald-400">
                L0–L4 BRAIN ONLINE
              </span>
            </div>
            <p className="text-[9.5px] text-slate-400 mt-1 font-mono">
              AWS af-south-1 · POPIA §72
            </p>
          </div>
        </div>
      </aside>

      {/* Dynamically adjusting platform content */}
      <div className="min-w-0 flex-1 flex flex-col transition-all duration-300 ease-in-out">
        <header className="sticky top-0 z-10 flex flex-wrap items-center gap-2 sm:gap-3 border-b px-4 py-2 transition-all duration-300 ease-in-out" style={{ background: 'var(--cream)', borderColor: 'var(--line)' }}>
          <button
            type="button"
            className="btn text-xs py-1.5 px-3 flex items-center gap-1.5 transition-colors"
            aria-label={navOpen ? 'Hide navigation menu' : 'Show navigation menu'}
            title={navOpen ? 'Hide menu (Ctrl+B)' : 'Show menu (Ctrl+B)'}
            onClick={() => toggleNav()}
          >
            {navOpen ? <PanelLeftClose size={15} className="text-cyan-400" /> : <PanelLeftOpen size={15} className="text-cyan-400" />}
            <span className="hidden sm:inline font-semibold">{navOpen ? 'Hide Menu' : 'Show Menu'}</span>
          </button>

          <button
            type="button"
            className="btn text-xs py-1.5 px-2.5 flex items-center gap-1.5"
            disabled={!canGoBack}
            onClick={goBack}
            aria-label={`Back to ${backTargetLabel}`}
            title={canGoBack ? `Back to ${backTargetLabel} (Alt+Left)` : 'At CEO Command Centre'}
          >
            <ArrowLeft size={14} className={canGoBack ? 'text-cyan-400' : 'opacity-40'} />
            <span className="font-semibold">Back</span>
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-300 border-l border-slate-700/60 pl-3 min-w-0">
            <button
              type="button"
              onClick={() => go({ name: 'ceo' })}
              className="text-slate-400 hover:text-cyan-300 hidden sm:inline-flex items-center gap-1 transition-colors"
              title="Return to CEO Command Centre"
            >
              <Home size={12} />
              <span>CEO Home</span>
            </button>
            {prevView && prevView.name !== 'ceo' && (
              <>
                <ChevronRight size={12} className="text-slate-500 hidden md:inline" />
                <button
                  type="button"
                  onClick={goBack}
                  className="text-slate-400 hover:text-cyan-300 hidden md:inline truncate max-w-[140px] transition-colors"
                  title={`Return to ${backTargetLabel}`}
                >
                  {viewLabel(prevView)}
                </button>
              </>
            )}
            <ChevronRight size={12} className="text-slate-500 hidden sm:inline" />
            <span className="font-semibold text-cyan-300 truncate max-w-[180px] sm:max-w-none">{viewTitle}</span>
          </div>

          <select
            aria-label="Quick navigate to page"
            className="select !w-auto text-xs !py-1 max-w-[180px]"
            value={quickNavValue}
            onChange={(e) => handleQuickJump(e.target.value)}
          >
            <optgroup label="Core Views">
              <option value="ceo">CEO Command Centre</option>
              <option value="ecosystem">Living Ecosystem</option>
              <option value="overview">Ecosystem Status</option>
              <option value="learning">Learning Engine</option>
              <option value="genteam">GenTeam &amp; Genspark</option>
              <option value="studio">Document Studio</option>
              <option value="warehouse">Data Warehouse</option>
              <option value="board">Review Board</option>
              <option value="autonomy">Autonomous Agents</option>
              <option value="cost">Cost &amp; Finance</option>
              <option value="showcase">Ecosystem Showcase</option>
              <option value="brain">Infinite Brain</option>
              <option value="ledger">Audit Ledger</option>
              <option value="contracts">Agent Contracts</option>
              <option value="sandboxes">Agent Sandboxes</option>
              <option value="handoffs">Agent Handoffs</option>
              <option value="oq">Open Questions</option>
              <option value="guardrails">Guardrail Lab</option>
              <option value="models">Model Hub</option>
              <option value="connector">GitHub Connector</option>
              <option value="brand">Brand Kit</option>
              <option value="erasure">Erasure Requests</option>
              <option value="copilot">Operations Copilot</option>
            </optgroup>
            <optgroup label="16 Departments">
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={`dept:${d.id}`}>{d.name}</option>
              ))}
            </optgroup>
          </select>

          <span className="badge info hidden xl:inline-block"><ListChecks size={11} className="mr-1 inline" />POPIA · learner data refused</span>
          <span className={`badge ${mode === 'server' ? 'ok' : 'draft'} hidden sm:inline-block`}>{mode === 'server' ? 'server storage' : 'browser storage'}</span>
          <label className="ml-auto flex items-center gap-2 text-xs"><input type="checkbox" checked={llm} disabled={!health?.llm} onChange={(e) => setLlm(e.target.checked)} /> AI narrative {health?.llm ? '' : '(not configured)'}</label>
          {!needName && <span className="text-xs hidden sm:inline">Signed in as <b>{actor.name}</b> · {actor.roles[0]}</span>}
        </header>

        {syncError && <div role="alert" className="border-b px-4 py-2 text-sm" style={{ background: '#fdecec', borderColor: 'var(--line)', color: '#9b1c1c' }}>The server did not accept a record, so this view may be ahead of what is saved: {syncError}. Reload to see what is stored.</div>}
        <main className={`mx-auto w-full p-4 transition-all duration-300 ease-in-out ${navOpen ? 'max-w-[1440px]' : 'max-w-[1720px]'}`}>
          {!needName && view.name !== 'showcase' && canGoBack && (
            <nav aria-label="Page navigation bar" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs" style={{ borderColor: 'var(--line)', background: 'rgba(14, 11, 36, 0.55)' }}>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={goBack}
                  className="btn text-xs py-1 px-2.5 flex items-center gap-1.5 border-cyan-500/40"
                >
                  <ArrowLeft size={13} className="text-cyan-400" />
                  <span>Back to {backTargetLabel}</span>
                </button>
                {view.name !== 'ceo' && (
                  <button
                    type="button"
                    onClick={() => go({ name: 'ceo' })}
                    className="btn text-xs py-1 px-2.5 flex items-center gap-1"
                  >
                    <Home size={13} />
                    <span>CEO Home</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {view.name !== 'ecosystem' && (
                  <button type="button" className="btn text-[11px] py-1 px-2" onClick={() => go({ name: 'ecosystem' })}>Living Ecosystem</button>
                )}
                {view.name !== 'warehouse' && (
                  <button type="button" className="btn text-[11px] py-1 px-2" onClick={() => go({ name: 'warehouse' })}>Data Warehouse</button>
                )}
                {view.name !== 'studio' && (
                  <button type="button" className="btn text-[11px] py-1 px-2" onClick={() => go({ name: 'studio' })}>Document Studio</button>
                )}
                {view.name !== 'board' && (
                  <button type="button" className="btn text-[11px] py-1 px-2" onClick={() => go({ name: 'board' })}>Review Board</button>
                )}
                {view.name !== 'learning' && (
                  <button type="button" className="btn text-[11px] py-1 px-2" onClick={() => go({ name: 'learning' })}>Learning Engine</button>
                )}
              </div>
            </nav>
          )}
          {needName ? (
            <div className="card mx-auto mt-10 max-w-md space-y-3 p-5">
              <h1 className="text-xl font-bold">Who is deciding?</h1>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>Approvals are recorded against a named human. Enter your name and role. (Production sign-in is an open question; see docs/OPEN_QUESTIONS.md.)</p>
              <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Your name" />
              <button className="btn primary" disabled={!name.trim()} onClick={() => setActor(name.trim(), 'Founder')}>Continue</button>
            </div>
          ) : view.name === 'ceo' ? <CeoCentre />
          : view.name === 'ecosystem' ? <LivingEcosystemView />
          : view.name === 'learning' ? <LearningEngineView />
          : view.name === 'genteam' ? <GenTeamView />
          : view.name === 'overview' ? <Overview />
            : view.name === 'dept' ? <Dept id={view.id} />
            : view.name === 'studio' ? <DocumentStudio initialArtefactId={view.id} initialDocId={view.docId} />
            : view.name === 'brand' ? <BrandView />
            : view.name === 'copilot' ? <AICopilot />
            : view.name === 'brain' ? <BrainView />
            : view.name === 'ledger' ? <LedgerView />
            : view.name === 'warehouse' ? <WarehouseView />
            : view.name === 'cost' ? <CloudAndFinance />
            : view.name === 'showcase' ? <EducationEcosystemWebsite onSwitchToOps={() => go({ name: 'ceo' })} />
            : view.name === 'connector' ? <ConnectorView />
            : view.name === 'erasure' ? <ErasureView />
            : view.name === 'models' ? <ModelHub />
            : view.name === 'board' ? <Board />
            : view.name === 'autonomy' ? <Autonomy />
            : view.name === 'sandboxes' ? <SandboxesView />
            : view.name === 'handoffs' ? <HandoffsView />
            : view.name === 'oq' || view.name === 'questions' ? <OpenQuestions />
            : view.name === 'contracts' ? <Contracts />
            : <GuardrailLab />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return <OpsProvider><Shell /></OpsProvider>;
}
