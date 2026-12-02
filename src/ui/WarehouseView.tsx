import React, { useState, useMemo } from 'react';
import { 
  Database, 
  Search, 
  Download, 
  ExternalLink, 
  Eye, 
  FileText, 
  FileSpreadsheet, 
  FileCode, 
  BookOpen, 
  Filter, 
  Layers, 
  X, 
  CheckCircle2, 
  FolderOpen, 
  ChevronRight, 
  Clock, 
  HardDrive,
  RefreshCw,
  Building2,
  FileCheck
} from 'lucide-react';
import { useOps } from './store';
import { Badge, Card, download, downloadDoc, FORMAT_LABEL, statusTone } from './primitives';
import { listDocuments, loadOriginal, exportFile, type DocRecord, type FileKind } from '../core/documents';
import { sourceOf, type DocSource } from '../library/sourceOf';
import type { ArtefactFormat, Doc, Block } from '../core/types';

export function WarehouseView() {
  const { p, tick, mode, go } = useOps();
  void tick;

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | DocSource | 'artefact'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | FileKind | 'docx' | 'xlsx' | 'pdf'>('all');
  const [selectedDept, setSelectedDept] = useState<'all' | string>('all');
  const [previewItem, setPreviewItem] = useState<{
    id: string;
    title: string;
    name?: string;
    doc?: Doc;
    kind?: string;
    source: string;
    dept?: string;
    at: string;
    isArtefact?: boolean;
    artefactId?: string;
  } | null>(null);

  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  // Collections statistics
  const collections = p?.warehouse.collections() ?? {};
  const totalRecords = Object.values(collections).reduce((a, b) => a + b, 0);

  // Load all documents from warehouse
  const allDocs = useMemo(() => {
    if (!p) return [];
    return listDocuments(p.warehouse);
  }, [p, tick]);

  // Load all artefacts from warehouse
  const allArtefacts = useMemo(() => {
    if (!p) return [];
    return p.artefacts();
  }, [p, tick]);

  // Departments list for filtering
  const departments = useMemo(() => {
    const set = new Set<string>();
    allDocs.forEach((d) => { if (d.dept) set.add(d.dept); });
    allArtefacts.forEach((a) => { if (a.dept) set.add(a.dept); });
    return Array.from(set).sort();
  }, [allDocs, allArtefacts]);

  // Combined searchable documents & artefacts
  const unifiedItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      name?: string;
      doc?: Doc;
      kind: string;
      source: 'library' | 'business-plan' | 'ecosystem' | 'artefact' | 'other';
      dept?: string;
      at: string;
      status?: string;
      size?: number;
      isArtefact: boolean;
      artefactId?: string;
      docRecordId?: string;
    }> = [];

    // Add documents
    allDocs.forEach((d) => {
      const src = sourceOf(d);
      items.push({
        id: d.id,
        title: d.title || d.name || 'Untitled Document',
        name: d.name,
        doc: d.doc,
        kind: d.kind || 'document',
        source: src,
        dept: d.dept,
        at: d.at,
        size: d.size,
        isArtefact: false,
        docRecordId: d.id,
      });
    });

    // Add artefacts
    allArtefacts.forEach((a) => {
      items.push({
        id: a.id,
        title: a.title,
        doc: a.doc,
        kind: a.formats[0] || 'markdown',
        source: 'artefact',
        dept: a.dept,
        at: a.at,
        status: a.status,
        isArtefact: true,
        artefactId: a.id,
      });
    });

    return items;
  }, [allDocs, allArtefacts]);

  // Filtered documents
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      // Source filter
      if (sourceFilter !== 'all') {
        if (item.source !== sourceFilter) return false;
      }

      // Format filter
      if (formatFilter !== 'all') {
        if (formatFilter === 'docx' && !item.kind.includes('docx') && !item.name?.endsWith('.docx')) return false;
        if (formatFilter === 'xlsx' && !item.kind.includes('xlsx') && !item.name?.endsWith('.xlsx')) return false;
        if (formatFilter === 'pdf' && !item.kind.includes('pdf') && !item.name?.endsWith('.pdf')) return false;
        if (!['docx', 'xlsx', 'pdf'].includes(formatFilter) && item.kind !== formatFilter) return false;
      }

      // Department filter
      if (selectedDept !== 'all' && item.dept !== selectedDept) return false;

      // Query search
      if (!q) return true;
      const titleMatch = item.title.toLowerCase().includes(q);
      const nameMatch = item.name?.toLowerCase().includes(q);
      const idMatch = item.id.toLowerCase().includes(q);
      const deptMatch = item.dept?.toLowerCase().includes(q);
      const statusMatch = item.status?.toLowerCase().includes(q);
      return titleMatch || nameMatch || idMatch || deptMatch || statusMatch;
    });
  }, [unifiedItems, search, sourceFilter, formatFilter, selectedDept]);

  // Handle downloading
  const handleDownload = async (item: typeof unifiedItems[0], format?: ArtefactFormat) => {
    setDownloadMsg(null);
    try {
      if (format && item.doc) {
        await downloadDoc(item.doc, format);
        setDownloadMsg(`Downloaded "${item.title}" as .${format}`);
        return;
      }

      // If document chunked original exists
      if (!item.isArtefact && p) {
        const origBytes = loadOriginal(p.warehouse, item.id);
        if (origBytes) {
          download(item.name || `${item.title}.${item.kind || 'bin'}`, origBytes, 'application/octet-stream');
          setDownloadMsg(`Downloaded original file "${item.name || item.title}"`);
          return;
        }
      }

      // If Doc exists, download default format
      if (item.doc) {
        const fmt: ArtefactFormat = (item.kind === 'xlsx' ? 'xlsx' : item.kind === 'docx' ? 'docx' : 'md');
        await downloadDoc(item.doc, fmt);
        setDownloadMsg(`Exported "${item.title}" as .${fmt}`);
        return;
      }

      setDownloadMsg(`Could not download original bytes for ${item.id}.`);
    } catch (e) {
      setDownloadMsg(`Download error: ${(e as Error).message}`);
    }
  };

  // Handle open in platform
  const handleOpenInPlatform = (item: typeof unifiedItems[0]) => {
    if (item.isArtefact && item.artefactId) {
      go({ name: 'studio', id: item.artefactId });
    } else if (item.docRecordId) {
      go({ name: 'studio', docId: item.docRecordId });
    }
  };

  const getFormatBadgeTone = (kind: string) => {
    if (kind === 'docx' || kind.includes('word')) return 'info';
    if (kind === 'xlsx' || kind.includes('sheet') || kind.includes('excel')) return 'ok';
    if (kind === 'pdf') return 'bad';
    if (kind === 'markdown' || kind === 'md') return 'review';
    return '';
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-indigo-900/40 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="text-cyan-400" size={24} />
            <h1 className="text-2xl font-bold text-white tracking-wide">Data Warehouse Explorer</h1>
            <span className="mono text-xs px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30">
              L3 Append-Only Warehouse
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1 max-w-3xl">
            Search, access, preview, and download all verified operational documents, policies, business planning artefacts, and audit logs. Storage mode: <b className="text-cyan-300">{mode === 'server' ? 'Server JSON-Lines (/data/warehouse)' : 'Browser Local Storage'}</b>.
          </p>
        </div>

        {/* Global Warehouse Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            className="btn text-xs py-1.5 px-3 flex items-center gap-1.5 bg-[#0D1836] border-indigo-700/60 hover:border-cyan-400"
            onClick={() => download('infinite-ai-warehouse.jsonl', p!.warehouse.exportJsonl(), 'application/x-ndjson')}
            title="Download complete JSONL warehouse backup"
          >
            <Download size={14} className="text-cyan-400" />
            <span>Full Backup (.jsonl)</span>
          </button>
        </div>
      </div>

      {downloadMsg && (
        <div className="p-3 rounded-lg bg-cyan-950/40 border border-cyan-500/40 text-cyan-300 text-xs flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>{downloadMsg}</span>
          </div>
          <button onClick={() => setDownloadMsg(null)} className="text-cyan-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="panel p-4 bg-[#091024] border border-indigo-900/40 space-y-3">
        {/* Search Input */}
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input pl-10 pr-10 text-xs py-2 w-full bg-[#050917] border-slate-700 text-white placeholder-slate-400"
            placeholder="Search documents by title, file name, department, status, or document ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          {/* Source Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1 flex items-center gap-1">
              <Filter size={12} /> Source:
            </span>
            {[
              { id: 'all' as const, label: `All (${unifiedItems.length})` },
              { id: 'library' as const, label: 'Document Library' },
              { id: 'business-plan' as const, label: 'Business Plan Package' },
              { id: 'ecosystem' as const, label: 'Ecosystem' },
              { id: 'artefact' as const, label: `Artefacts (${allArtefacts.length})` },
            ].map((chip) => (
              <button
                key={chip.id}
                onClick={() => setSourceFilter(chip.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  sourceFilter === chip.id
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-[#060D1E] text-slate-300 border border-slate-700 hover:border-slate-500 hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Format & Department Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input text-[11px] py-1 px-2.5 bg-[#060D1E] border-slate-700 text-slate-200"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as any)}
              aria-label="Filter by format"
            >
              <option value="all">All File Formats</option>
              <option value="docx">Word (.docx)</option>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="markdown">Markdown (.md)</option>
              <option value="pdf">PDF Documents</option>
              <option value="csv">CSV Spreadsheets</option>
              <option value="json">JSON Data</option>
              <option value="html">HTML Web Pages</option>
            </select>

            {departments.length > 0 && (
              <select
                className="input text-[11px] py-1 px-2.5 bg-[#060D1E] border-slate-700 text-slate-200"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                aria-label="Filter by department"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>Dept: {d}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Search Results Summary */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-mono">
        <span>Found <b>{filteredItems.length}</b> document{filteredItems.length === 1 ? '' : 's'} matching criteria</span>
        <span>Warehouse Storage: {totalRecords} Total Records</span>
      </div>

      {/* Documents Results List */}
      <div className="space-y-2.5">
        {!filteredItems.length ? (
          <div className="card p-8 text-center space-y-2 bg-[#091024]">
            <FolderOpen size={32} className="mx-auto text-slate-500 mb-1" />
            <h3 className="font-bold text-white text-base">No Documents Found</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              No warehouse files match your search query "{search}". Try clearing the filters or search for another keyword.
            </p>
            <button
              onClick={() => { setSearch(''); setSourceFilter('all'); setFormatFilter('all'); setSelectedDept('all'); }}
              className="btn text-xs py-1 px-3 mt-2"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="card p-3.5 bg-[#080E21] hover:bg-[#0A122B] border border-slate-800 hover:border-indigo-500/40 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 group"
            >
              {/* Document Info */}
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold uppercase ${
                    item.source === 'business-plan' ? 'bg-amber-950 text-amber-300 border border-amber-500/30' :
                    item.source === 'library' ? 'bg-indigo-950 text-indigo-300 border border-indigo-500/30' :
                    item.source === 'ecosystem' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/30' :
                    'bg-purple-950 text-purple-300 border border-purple-500/30'
                  }`}>
                    {item.source}
                  </span>

                  <Badge tone={getFormatBadgeTone(item.kind)}>
                    {item.kind.toUpperCase()}
                  </Badge>

                  {item.status && (
                    <Badge tone={statusTone(item.status)}>
                      {item.status}
                    </Badge>
                  )}

                  {item.dept && (
                    <span className="mono text-[10.5px] text-slate-400">
                      Dept: <b className="text-slate-300">{item.dept}</b>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors truncate">
                    {item.title}
                  </h4>
                  {item.name && item.name !== item.title && (
                    <span className="mono text-[11px] text-slate-500 hidden sm:inline truncate">
                      ({item.name})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                  <span>ID: <span className="text-slate-300">{item.id}</span></span>
                  <span>•</span>
                  <span>Recorded: {item.at.slice(0, 16).replace('T', ' ')}</span>
                  {item.size && (
                    <>
                      <span>•</span>
                      <span>{(item.size / 1024).toFixed(1)} KB</span>
                    </>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* Quick Preview Button */}
                <button
                  onClick={() => setPreviewItem({
                    id: item.id,
                    title: item.title,
                    name: item.name,
                    doc: item.doc,
                    kind: item.kind,
                    source: item.source,
                    dept: item.dept,
                    at: item.at,
                    isArtefact: item.isArtefact,
                    artefactId: item.artefactId
                  })}
                  className="btn text-xs py-1 px-2.5 bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-200"
                  title="Quick preview document content"
                >
                  <Eye size={13} className="text-cyan-400" />
                  <span>Preview</span>
                </button>

                {/* Open in Platform Button */}
                <button
                  onClick={() => handleOpenInPlatform(item)}
                  className="btn primary text-xs py-1 px-2.5 flex items-center gap-1.5"
                  title="Open this document inside Document Studio workspace"
                >
                  <BookOpen size={13} />
                  <span>Open in Platform</span>
                </button>

                {/* Download Menu */}
                <div className="relative group/dl inline-block">
                  <button
                    onClick={() => handleDownload(item)}
                    className="btn text-xs py-1 px-2.5 bg-slate-900 border-slate-700 hover:border-cyan-400 text-slate-200 flex items-center gap-1"
                    title="Download document"
                  >
                    <Download size={13} className="text-emerald-400" />
                    <span>Download</span>
                  </button>

                  {/* Multi-format export dropdown for Doc records */}
                  {item.doc && (
                    <div className="absolute right-0 top-full mt-1 w-44 bg-[#0B142B] border border-slate-700 rounded-lg shadow-2xl py-1 z-30 hidden group-hover/dl:block">
                      <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800">
                        Export As Format:
                      </div>
                      <button
                        onClick={() => handleDownload(item, 'docx')}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <FileText size={12} className="text-blue-400" /> Word (.docx)
                      </button>
                      <button
                        onClick={() => handleDownload(item, 'xlsx')}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <FileSpreadsheet size={12} className="text-emerald-400" /> Excel (.xlsx)
                      </button>
                      <button
                        onClick={() => handleDownload(item, 'md')}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <FileCode size={12} className="text-purple-400" /> Markdown (.md)
                      </button>
                      <button
                        onClick={() => handleDownload(item, 'html')}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <ExternalLink size={12} className="text-cyan-400" /> HTML (.html)
                      </button>
                      <button
                        onClick={() => handleDownload(item, 'json')}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <FileCode size={12} className="text-amber-400" /> JSON (.json)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Warehouse Collections Breakdown */}
      <Card title={
        <div className="flex items-center gap-2">
          <HardDrive size={16} className="text-cyan-400" />
          <span>Warehouse Collections Register ({Object.keys(collections).length} Collections)</span>
        </div>
      }>
        <div className="overflow-x-auto">
          <table className="t text-xs">
            <thead>
              <tr>
                <th>Collection Name</th>
                <th>Record Count</th>
                <th>Description &amp; Purpose</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(collections).map(([colName, count]) => (
                <tr key={colName}>
                  <td className="mono font-bold text-cyan-300">{colName}</td>
                  <td className="mono font-bold text-white">{count.toLocaleString()}</td>
                  <td className="text-slate-400">
                    {colName === 'documents' ? 'Verified operational policies, curricula & library records' :
                     colName === 'artefact_versions' ? 'Immutable version records of agent outputs & human edits' :
                     colName === 'ledger' ? 'Cryptographic SHA-256 hash-chained audit ledger' :
                     colName === 'brain' ? 'De-identified L0-L4 organizational memory facts' :
                     colName === 'document_chunks' ? 'Base64 chunked original file storage binaries' :
                     colName === 'tombstones' ? 'POPIA Section 72 permanent de-identification tombstones' :
                     'Append-only platform transaction records'}
                  </td>
                </tr>
              ))}
              {!Object.keys(collections).length && (
                <tr><td colSpan={3} className="text-slate-400">Empty warehouse.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Quick Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-4xl max-h-[85vh] bg-[#091024] border border-cyan-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-indigo-900/60 bg-[#060B18]">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-white">{previewItem.title}</h3>
                  <Badge tone={getFormatBadgeTone(previewItem.kind || '')}>
                    {(previewItem.kind || 'doc').toUpperCase()}
                  </Badge>
                </div>
                <div className="mono text-[11px] text-slate-400">
                  ID: {previewItem.id} · Source: {previewItem.source} {previewItem.dept ? `· Dept: ${previewItem.dept}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="btn text-xs py-1 px-2.5 flex items-center gap-1"
                >
                  ← Back to Explorer
                </button>
                <button
                  onClick={() => handleOpenInPlatform({
                    ...previewItem,
                    kind: previewItem.kind || 'doc',
                    source: previewItem.source as any,
                    isArtefact: Boolean(previewItem.isArtefact),
                    artefactId: previewItem.artefactId,
                    docRecordId: previewItem.id
                  })}
                  className="btn primary text-xs py-1 px-3 flex items-center gap-1.5"
                >
                  <BookOpen size={13} />
                  <span>Open in Studio</span>
                </button>
                <button
                  onClick={() => setPreviewItem(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                  aria-label="Close preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs text-slate-200">
              {previewItem.doc ? (
                <div className="space-y-3 font-sans">
                  {previewItem.doc.blocks.map((block, idx) => (
                    <div key={idx} className="space-y-1">
                      {block.type === 'h' && (
                        <h4 className={`font-bold text-white ${block.level === 1 ? 'text-lg text-cyan-300' : block.level === 2 ? 'text-base text-white' : 'text-sm text-slate-200'} mt-3`}>
                          {block.text}
                        </h4>
                      )}
                      {block.type === 'p' && (
                        <p className="text-slate-300 leading-relaxed">{block.text}</p>
                      )}
                      {block.type === 'ul' && (block.items?.length ?? 0) > 0 && (
                        <ul className="list-disc pl-5 space-y-1 text-slate-300">
                          {block.items!.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      )}
                      {block.type === 'ol' && (block.items?.length ?? 0) > 0 && (
                        <ol className="list-decimal pl-5 space-y-1 text-slate-300">
                          {block.items!.map((item, i) => <li key={i}>{item}</li>)}
                        </ol>
                      )}
                      {block.type === 'table' && block.headers && block.rows && (
                        <div className="overflow-x-auto my-2">
                          <table className="t text-xs">
                            <thead>
                              <tr>{block.headers.map((h, i) => <th key={i}>{h}</th>)}</tr>
                            </thead>
                            <tbody>
                              {block.rows.map((r, ri) => (
                                <tr key={ri}>{r.map((c, ci) => <td key={ci}>{c}</td>)}</tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {block.type === 'callout' && (
                        <div className="p-3 rounded-lg bg-indigo-950/40 border border-indigo-500/40 text-indigo-200 my-2">
                          {block.text}
                        </div>
                      )}
                      {block.type === 'checklist' && (block.checks?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 my-2">
                          {block.checks!.map((chk, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <input type="checkbox" checked={chk.done} readOnly className="accent-cyan-400" />
                              <span className={chk.done ? 'line-through text-slate-500' : 'text-slate-200'}>{chk.label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <FileText size={32} className="mx-auto text-slate-500" />
                  <p className="font-semibold text-slate-200">Binary or Uploaded Document</p>
                  <p className="text-slate-400">
                    This file is stored in its original upload format ({previewItem.kind || 'binary'}). You can download the file or open it in the platform.
                  </p>
                  <button
                    onClick={() => handleDownload({
                      id: previewItem.id,
                      title: previewItem.title,
                      name: previewItem.name,
                      kind: previewItem.kind || 'bin',
                      source: previewItem.source as any,
                      at: previewItem.at,
                      isArtefact: Boolean(previewItem.isArtefact)
                    })}
                    className="btn primary text-xs py-1.5 px-3 mt-2"
                  >
                    <Download size={13} className="mr-1 inline" /> Download File
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
