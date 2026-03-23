// src/pages/CreateDocument.jsx
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, Printer, Save, Loader2, Wand2, CheckCircle,
  Zap, AlertTriangle, XCircle, ChevronDown, FileText,
  Bold, Italic, Underline, AlignLeft, AlignCenter,
  AlignRight, AlignJustify, List, ListOrdered, Table,
  Image as ImageIcon, Minus, Plus, Type, Maximize2,
  ZoomIn, ZoomOut, Eye, Edit3, LayoutTemplate,
  Strikethrough, Indent, Outdent, Highlighter, Eraser
} from 'lucide-react';

import { saveDocument, updateDocument } from '../services/firebase/firestore';
import AdministrativeOrder from '../templates/AdministrativeOrder';
import SpecialOrder from '../templates/SpecialOrder';
import OfficialLetter from '../templates/OfficialLetter';
import Memorandum from '../templates/Memorandum';
import { Editor } from '@tinymce/tinymce-react';
import { useAuth } from '../context/AuthContext';
import daLogo from '../assets/images/da-logo.png';

// ─── Smart Snippets ──────────────────────────────────────────────────────────
const SNIPPETS = {
  AO: [
    "All circulars, orders, and issuances inconsistent herewith are hereby repealed.",
    "This Order shall take effect immediately upon signing.",
    "Done this ___ day of ____, YYYY."
  ],
  SO: [
    "In the exigency of service and in support of [Opening Statement]...",
    "The primary objective of this designation/authority is to...",
    "The following personnel are hereby authorized to...",
    "They shall perform the following duties and responsibilities:",
    "All traveling expenses and per diems shall be chargeable against...",
    "This Order shall take effect immediately and shall remain in force until revoked in writing.",
    "Issued this _____ day of (MonthYYYY)."
  ],
  MEMO: [
    "In line with the directives of...",
    "The primary purpose of this memorandum is to...",
    "You are hereby instructed to...",
    "All reports must be submitted on or before...",
    "Please be guided accordingly."
  ],
  LETTER: [
    "The Department of Agriculture-MIMAROPA respectfully invites...",
    "Here are the details of the activity:",
    "This initiative is in line with the national priority programs...",
    "We cordially request your confirmation on or before..."
  ]
};

// ─── Paper Sizes ─────────────────────────────────────────────────────────────
const PAPER_SIZES = {
  A4: { name: 'A4 (8.27" × 11.69")', width: '8.27in', height: '11.69in', pageName: 'A4' },
  Folio: { name: 'Folio (8.5" × 13")', width: '8.5in', height: '13in', pageName: '216mm 330mm' }
};

// ─── Max body height per page for auto-paging ────────────────────────────────
const getMaxBodyHeight = (paperSize, docType, isFirstPage) => {
  const PX_PER_IN = 96;
  const paperHeightIn = paperSize === 'Folio' ? 13 : 11.69;
  const paperHeightPx = paperHeightIn * PX_PER_IN;
  const marginsPx = 2 * PX_PER_IN;
  const headerPx = 115;
  const footerPx = 65;
  const metadataPx = (isFirstPage && ['AO', 'SO', 'MEMO', 'LETTER'].includes(docType)) ? 155 : 0;
  const signaturePx = 120;
  return paperHeightPx - marginsPx - headerPx - footerPx - metadataPx - signaturePx;
};

// ─── Ribbon Button ───────────────────────────────────────────────────────────
const RibbonBtn = ({ icon: Icon, label, onClick, active, danger, disabled, title }) => (
  <button
    type="button"
    title={title || label}
    onClick={onClick}
    disabled={disabled}
    className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold tracking-wide transition-all min-w-[44px] active:scale-95 disabled:opacity-40
      ${active ? 'bg-[#1E5631]/15 text-[#1E5631] ring-1 ring-[#1E5631]/30'
        : danger ? 'text-red-500 hover:bg-red-50'
          : 'text-[#444] hover:bg-slate-100 hover:text-[#1E5631]'}`}
  >
    <Icon size={15} strokeWidth={2.2} />
    {label && <span className="leading-none">{label}</span>}
  </button>
);

// ─── Ribbon Divider ──────────────────────────────────────────────────────────
const RibbonDivider = () => <div className="w-px h-8 bg-slate-200 mx-1 self-center" />;

// ─── Ribbon Group ────────────────────────────────────────────────────────────
const RibbonGroup = ({ label, children }) => (
  <div className="flex flex-col items-center">
    <div className="flex items-center gap-0.5">{children}</div>
    <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-widest mt-1">{label}</span>
  </div>
);

// ─── Main Component ──────────────────────────────────────────────────────────
const CreateDocument = () => {
  const printComponentRef = useRef(null);
  const editorRefs = useRef({});
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, isAdmin } = useAuth();

  const incomingType = location.state?.defaultType || 'AO';
  const incomingData = location.state?.editData || null;

  // ── State ──────────────────────────────────────────────────────────────────
  const [docType, setDocType] = useState(incomingType);
  const [paperSize, setPaperSize] = useState(incomingData?.paperSize || 'A4');
  const [docId, setDocId] = useState(incomingData?.id || null);
  const [docStatus, setDocStatus] = useState(incomingData?.status || 'Draft');
  const [isSaving, setIsSaving] = useState(false);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
  const [activeTab, setActiveTab] = useState('Home'); // Ribbon tabs
  const [showSnippets, setShowSnippets] = useState(false);
  const [zoom, setZoom] = useState(120); // percent (increased for better default visualization)
  const [wordCount, setWordCount] = useState(0);
  const [activeEditorIdx, setActiveEditorIdx] = useState(0);
  const [showPreviewModal, setShowPreviewModal] = useState(false); // Modal preview state

  // Toast
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast(p => ({ ...p, show: false })), 4000);
  };

  const defaultContent = {
    AO: `<p></p>`,
    SO: `<p><strong>1. LEGAL/ADMINISTRATIVE BASIS</strong></p><p>In the exigency of the service and in support of...</p><p><br></p><p><strong>2. PURPOSE AND OBJECTIVE</strong></p><p>The primary objective of this authority/designation is to...</p><p><br></p><p><strong>3. AUTHORIZED PERSONNEL</strong></p><p>The following personnel are hereby authorized to...</p><p><br></p><p><strong>4. DUTIES AND RESPONSIBILITIES</strong></p><p>They shall perform the following duties and responsibilities:</p><p><br></p><p><strong>5. FUNDING</strong></p><p>All traveling expenses and per diems shall be chargeable against...</p><p><br></p><p><strong>6. EFFECTIVITY</strong></p><p>This Order shall take effect immediately and shall remain in force until revoked in writing.</p>`,
    MEMO: `<p><strong>1. OPENING CONTEXT</strong></p><p>In line with the directives of...</p><p><br></p><p><strong>2. PURPOSE OR OBJECTIVE</strong></p><p>The primary purpose of this memorandum is to...</p><p><br></p><p><strong>3. DIRECTIVES / INSTRUCTIONS</strong></p><p>Please be informed that...</p><p><br></p><p><strong>4. TIMELINE / ACTIONS EXPECTED</strong></p><p>All compliance reports must be submitted on or before...</p><p><br></p><p>Please be guided accordingly.</p>`,
    LETTER: `<p>State the purpose of the letter and identify DA-MIMAROPA as the inviting/requesting party.</p><p><br></p><p>Here are the details of the activity:</p><ul><li><strong>Date:</strong> </li><li><strong>Time:</strong> </li><li><strong>Venue:</strong> </li><li><strong>Participants:</strong> </li></ul><p><br></p><p>Explain the importance of the activity and link it to the DA programs and priorities.</p>`
  };

  const [formData, setFormData] = useState({
    documentNumber: '',
    seriesYear: new Date().getFullYear(),
    subject: '',
    contentSections: [defaultContent[incomingType] || '<p></p>'],
    status: 'draft',
    approvals: {},
    issueMonthYear: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date()),
    memoAddresseeType: 'FOR',
    memoToName: 'ALL DA-MIMAROPA EMPLOYEES',
    memoToTitle: '',
    dateLine: new Intl.DateTimeFormat('en-US', { month: 'long', day: '2-digit', year: 'numeric' }).format(new Date()),
    addresseeName: 'HON. JUAN DELA CRUZ',
    addresseeTitle: 'Mayor',
    addresseeOffice: 'Local Government Unit of Calapan City',
    addresseeLocation: 'Oriental Mindoro, MIMAROPA Region',
    thruName: '',
    thruTitle: '',
    salutation: 'Dear Mayor Dela Cruz:',
    complimentaryClose: 'Sincerely,',
    enclosure: '',
    signatoryName: 'ATTY. CHRISTOPHER R. BAÑAS',
    signatoryTitle: 'Regional Executive Director',
    reviewerInitials: 'Chiefs Initials',
    reviewerDesignation: 'Division Chief'
  });

  // ── Load edit data ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (incomingData) {
      let mergedSections = incomingData.contentSections || [];
      if (mergedSections.length > 1) {
        mergedSections = [mergedSections.join('<p><br></p>')];
      }
      setFormData(prev => ({ ...prev, ...incomingData, contentSections: mergedSections }));
      setDocId(incomingData.id);
    }
  }, [incomingData]);

  // ── Word count ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const allHtml = formData.contentSections.join(' ');
    const text = allHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    setWordCount(text ? text.split(' ').length : 0);
  }, [formData.contentSections]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // ── Update continuous content ─────────────────────────────────────────────────
  const handleEditorChange = (newContent) => {
    setFormData(prev => ({ ...prev, contentSections: [newContent] }));
  };

  // ── Exec editor command ────────────────────────────────────────────────────
  const execCmd = (cmd, value = null) => {
    const ed = editorRefs.current[0];
    if (ed) {
      ed.focus();
      ed.execCommand(cmd, false, value);
    }
  };

  const insertSnippet = (text) => {
    const ed = editorRefs.current[0];
    if (ed) {
      ed.focus();
      ed.insertContent(text);
    }
  };

  // ── AI Grammar Check ───────────────────────────────────────────────────────
  const handleAIGrammarCheck = async () => {
    const fullBodyText = formData.contentSections.join(' ');
    if (!fullBodyText.trim()) return;
    setIsCheckingGrammar(true);
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) { showToast("Missing API Key!", "error"); return; }
      const aiPrompt = `You are an expert editor for the Philippine Department of Agriculture.
Fix the grammar, punctuation, and spelling. Make it highly professional and formal for official government documents.
IMPORTANT: Preserve all HTML formatting tags exactly. Do NOT change the meaning. ONLY return corrected HTML. No markdown wrapping.
Text: ${fullBodyText}`;
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: aiPrompt }] }] })
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "API failed.");
      if (data.candidates?.length > 0) {
        let corrected = data.candidates[0].content.parts[0].text.trim()
          .replace(/^```(?:html)?\s*/i, '').replace(/\s*```$/i, '').trim();
        const updated = [...formData.contentSections];
        updated[0] = corrected;
        setFormData(prev => ({ ...prev, contentSections: updated }));
        showToast("AI grammar check complete!", "success");
      }
    } catch (err) {
      showToast(err.message || "AI check failed.", "error");
    } finally {
      setIsCheckingGrammar(false);
    }
  };

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setIsSaving(true);
    const typeMap = { AO: 'Administrative Order', SO: 'Special Order', MEMO: 'Memorandum', LETTER: 'Official Letter' };
    const payload = {
      ...formData, type: typeMap[docType], number: formData.documentNumber || '-',
      year: formData.seriesYear, status: docStatus, paperSize
    };
    const result = docId
      ? await updateDocument(docId, payload)
      : await saveDocument(payload);
    if (result.success) {
      if (!docId) setDocId(result.id);
      showToast(docId ? "Changes saved!" : "Document saved!", "success");
    } else {
      showToast("Save error: " + result.error, "error");
    }
    setIsSaving(false);
  };

  // ── Print ──────────────────────────────────────────────────────────────────
  const currentPaper = PAPER_SIZES[paperSize];
  const handlePrint = useReactToPrint({
    contentRef: printComponentRef,
    content: () => printComponentRef.current,
    documentTitle: `DA-MIMAROPA_${docType}_${formData.documentNumber || 'Draft'}`,
    pageStyle: `
      @page { size: ${currentPaper.pageName}; margin: 0mm !important; }
      @media print {
        html, body { width: ${currentPaper.width} !important; margin: 0 !important; padding: 0 !important;
          background-color: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .page-break-after { display: block; page-break-after: always; }
      }
    `
  });

  // ── Ribbon tabs ────────────────────────────────────────────────────────────
  const ribbonTabs = ['Home', 'Insert', 'Document', 'Review'];

  const docTypeLabel = { AO: 'Administrative Order', SO: 'Special Order', MEMO: 'Memorandum', LETTER: 'Official Letter' };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="h-screen w-screen flex flex-col bg-[#f0f0f0] overflow-hidden font-sans">

      {/* ── TOAST ── */}
      {toast.show && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[200] px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 min-w-[280px] border animate-in fade-in slide-in-from-top-4 duration-300
          ${toast.type === 'success'
            ? 'bg-emerald-50/95 backdrop-blur-md border-emerald-200 text-emerald-800'
            : 'bg-red-50/95 backdrop-blur-md border-red-200 text-red-800'}`}>
          {toast.type === 'success'
            ? <CheckCircle size={22} className="text-emerald-600 shrink-0" />
            : <AlertTriangle size={22} className="text-red-600 shrink-0" />}
          <div className="flex flex-col">
            <span className="font-black text-[9px] uppercase tracking-widest opacity-60">
              {toast.type === 'success' ? 'Success' : 'Attention'}
            </span>
            <span className="font-bold text-sm">{toast.message}</span>
          </div>
          <button onClick={() => setToast(p => ({ ...p, show: false }))}
            className="ml-auto p-1 hover:bg-black/5 rounded-full transition-colors">
            <XCircle size={16} className="opacity-40 hover:opacity-80" />
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
           TITLE BAR (like MS Word's title bar)
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-[#1E5631] px-4 py-2 flex items-center justify-between no-print shrink-0">

        {/* Left Side: Back to Dashboard */}
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-white/70 hover:text-white text-xs font-semibold px-3 py-1.5 rounded-lg hover:bg-white/10 transition-all">
            <ArrowLeft size={13} />
            Dashboard
          </button>
        </div>

        {/* Right Side: Document Status, Title, Logo */}
        <div className="flex items-center gap-3">
          {docStatus === 'Draft' && (
            <span className="text-[10px] bg-amber-400/20 text-amber-200 border border-amber-300/30 rounded-full px-2 py-0.5 font-bold">Draft</span>
          )}
          {docStatus === 'Pending Review' && (
            <span className="text-[10px] bg-blue-400/20 text-blue-200 border border-blue-300/30 rounded-full px-2 py-0.5 font-bold">Pending Review</span>
          )}
          {docStatus === 'Approved' && (
            <span className="text-[10px] bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 rounded-full px-2 py-0.5 font-bold">Approved</span>
          )}

          <span className="text-white/70 text-xs font-semibold mr-2">
            {formData.documentNumber ? `${docTypeLabel[docType]} No. ${formData.documentNumber}` : `New ${docTypeLabel[docType]}`}
          </span>
          <span className="text-white/40 text-xs">—</span>
          <span className="text-white/90 font-bold text-sm tracking-wide ml-2 mb-0.5">DA-MIMAROPA Communication System</span>
          <img src={daLogo} alt="DA Logo" className="h-6 w-6 object-contain opacity-90" />
        </div>

      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           RIBBON TAB BAR
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-[#f3f3f3] border-b border-slate-300 flex items-end px-4 gap-0.5 no-print shrink-0">
        {ribbonTabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-[11px] font-bold tracking-wide rounded-t-md transition-all border-t border-x
              ${activeTab === tab
                ? 'bg-white text-[#1E5631] border-slate-300 -mb-px z-10'
                : 'bg-transparent text-slate-500 border-transparent hover:text-slate-700 hover:bg-white/50'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           RIBBON CONTENT PANEL
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="bg-white border-b border-slate-200 shadow-sm no-print shrink-0 px-3 py-2">

        {/* ── HOME TAB ── */}
        {activeTab === 'Home' && (
          <div className="flex items-start gap-2 flex-wrap">



            {/* Font */}
            <RibbonGroup label="Font">
              <div className="flex flex-col gap-1 mx-1">
                <div className="flex items-center gap-1">
                  <select onChange={(e) => execCmd('FontName', e.target.value)}
                    className="border border-slate-200 rounded px-1 text-[10px] font-bold text-slate-700 bg-white h-[20px] outline-none cursor-pointer w-[120px]">
                    <option value="">Font Family</option>
                    <option value="Times New Roman, Times, serif">Times New Roman</option>
                    <option value="Arial, Helvetica, sans-serif">Arial</option>
                    <option value="Cambria, Georgia, serif">Cambria</option>
                  </select>
                  <select onChange={(e) => execCmd('FontSize', e.target.value)}
                    className="border border-slate-200 rounded px-1 text-[10px] font-bold text-slate-700 bg-white h-[20px] outline-none cursor-pointer w-[50px]">
                    <option value="">Size</option>
                    <option value="8pt">8pt</option>
                    <option value="10pt">10pt</option>
                    <option value="11pt">11pt</option>
                    <option value="12pt">12pt</option>
                    <option value="14pt">14pt</option>
                    <option value="16pt">16pt</option>
                  </select>
                </div>
                <div className="flex items-center">
                  <RibbonBtn icon={Bold} label="" onClick={() => execCmd('Bold')} title="Bold (Ctrl+B)" />
                  <RibbonBtn icon={Italic} label="" onClick={() => execCmd('Italic')} title="Italic (Ctrl+I)" />
                  <RibbonBtn icon={Underline} label="" onClick={() => execCmd('Underline')} title="Underline (Ctrl+U)" />
                  <RibbonBtn icon={Strikethrough} label="" onClick={() => execCmd('Strikethrough')} title="Strikethrough" />
                  <div className="w-px h-4 bg-slate-200 mx-1" />
                  <RibbonBtn icon={Highlighter} label="" onClick={() => execCmd('HiliteColor', '#ffff00')} title="Highlight Text" />
                  <RibbonBtn icon={Eraser} label="" onClick={() => execCmd('RemoveFormat')} title="Clear Formatting" />
                </div>
              </div>
            </RibbonGroup>
            <RibbonDivider />

            {/* Paragraph */}
            <RibbonGroup label="Paragraph">
              <div className="flex flex-col gap-1 px-1">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Spacing:</span>
                  <select onChange={(e) => execCmd('LineHeight', e.target.value)}
                    className="border border-slate-200 rounded px-1 text-[10px] font-bold text-slate-700 bg-white h-[20px] outline-none cursor-pointer w-[60px]">
                    <option value="">Default</option>
                    <option value="0">0</option>
                    <option value="0.5">0.5</option>
                    <option value="1">1.0</option>
                    <option value="1.15">1.15</option>
                    <option value="1.5">1.5</option>
                    <option value="2.0">2.0</option>
                    <option value="2.5">2.5</option>
                    <option value="3.0">3.0</option>
                  </select>
                </div>
                <div className="flex">
                  <RibbonBtn icon={AlignLeft} label="" onClick={() => execCmd('JustifyLeft')} title="Align Left" />
                  <RibbonBtn icon={AlignCenter} label="" onClick={() => execCmd('JustifyCenter')} title="Center" />
                  <RibbonBtn icon={AlignRight} label="" onClick={() => execCmd('JustifyRight')} title="Align Right" />
                  <RibbonBtn icon={AlignJustify} label="" onClick={() => execCmd('JustifyFull')} title="Justify" />
                </div>
              </div>
            </RibbonGroup>
            <RibbonDivider />

            {/* Lists & Indent */}
            <RibbonGroup label="Lists & Indent">
              <div className="flex">
                <RibbonBtn icon={List} label="Bullets" onClick={() => execCmd('InsertUnorderedList')} title="Bullet List" />
                <RibbonBtn icon={ListOrdered} label="Numbered" onClick={() => execCmd('InsertOrderedList')} title="Numbered List" />
                <div className="w-px h-6 bg-slate-200 mx-1 self-center" />
                <RibbonBtn icon={Outdent} label="Outdent" onClick={() => execCmd('Outdent')} title="Decrease Indent" />
                <RibbonBtn icon={Indent} label="Indent" onClick={() => execCmd('Indent')} title="Increase Indent" />
              </div>
            </RibbonGroup>
            <RibbonDivider />

            {/* AI Tools */}
            <RibbonGroup label="AI Tools">
              <RibbonBtn
                icon={isCheckingGrammar ? Loader2 : Wand2}
                label={isCheckingGrammar ? "Checking..." : "AI Grammar"}
                onClick={handleAIGrammarCheck}
                disabled={isCheckingGrammar}
                active title="AI Grammar & Style Check"
              />
            </RibbonGroup>

            {/* Snippets toggle */}
            <RibbonDivider />
            <RibbonGroup label="Snippets">
              <RibbonBtn icon={Zap} label="Snippets" onClick={() => setShowSnippets(p => !p)} active={showSnippets} title="Quick Insert Snippets" />
            </RibbonGroup>
          </div>
        )}

        {/* ── INSERT TAB ── */}
        {activeTab === 'Insert' && (
          <div className="flex items-start gap-2">
            <RibbonGroup label="Tables">
              <RibbonBtn icon={Table} label="Table" onClick={() => execCmd('mceInsertTable', { rows: 3, columns: 3 })} title="Insert Table" />
            </RibbonGroup>
            <RibbonDivider />
            <RibbonGroup label="Text">
              <RibbonBtn icon={Minus} label="H. Rule" onClick={() => execCmd('InsertHorizontalRule')} title="Insert Horizontal Rule" />
            </RibbonGroup>
          </div>
        )}


        {/* ── DOCUMENT TAB ── */}
        {activeTab === 'Document' && (
          <div className="flex items-center gap-4 py-1 flex-wrap">
            {/* Document Type */}
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Document Type</span>
              <select value={docType} onChange={e => setDocType(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white cursor-pointer">
                <option value="AO">Administrative Order</option>
                <option value="SO">Special Order</option>
                <option value="MEMO">Memorandum</option>
                <option value="LETTER">Official Letter</option>
              </select>
            </div>

            {/* Paper Size */}
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Paper Size</span>
              <select value={paperSize} onChange={e => setPaperSize(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white cursor-pointer">
                <option value="A4">A4 (Standard)</option>
                <option value="Folio">Folio (Long)</option>
              </select>
            </div>

            {/* Status */}
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Processing Status</span>
              <select value={docStatus} onChange={e => setDocStatus(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white cursor-pointer">
                <option value="Draft">Draft</option>
                <option value="Pending Review">Pending Review</option>
                {isAdmin && <option value="Approved">Release (Final)</option>}
              </select>
            </div>

            {/* Signatory */}
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Signatory Name</span>
              <input type="text" name="signatoryName" value={formData.signatoryName} onChange={handleChange}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white w-52 uppercase" />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Signatory Title</span>
              <input type="text" name="signatoryTitle" value={formData.signatoryTitle} onChange={handleChange}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white w-48" />
            </div>
          </div>
        )}

        {/* ── REVIEW TAB ── */}
        {activeTab === 'Review' && (
          <div className="flex items-start gap-4 py-1 flex-wrap">
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Reviewer Initials</span>
              <input type="text" name="reviewerInitials" value={formData.reviewerInitials} onChange={handleChange}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white w-40 uppercase" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Reviewer Role</span>
              <input type="text" name="reviewerDesignation" value={formData.reviewerDesignation} onChange={handleChange}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631]/20 focus:border-[#1E5631] outline-none bg-white w-44" />
            </div>
            <div className="flex flex-col gap-1 ml-4">
              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">AI Grammar Check</span>
              <button onClick={handleAIGrammarCheck} disabled={isCheckingGrammar}
                className="flex items-center gap-2 border border-[#1E5631] bg-[#1E5631] text-white rounded-lg px-4 py-1.5 text-xs font-bold hover:bg-[#153a21] transition-all disabled:opacity-50 active:scale-95">
                {isCheckingGrammar ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                {isCheckingGrammar ? 'Checking...' : 'AI Grammar'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── SNIPPETS BAR (contextual, below ribbon) ── */}
      {showSnippets && (
        <div className="bg-amber-50/80 border-b border-amber-100 px-4 py-2 flex items-center gap-2 flex-wrap no-print shrink-0">
          <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-1 mr-2">
            <Zap size={10} className="fill-amber-400 text-amber-400" /> Quick Inserts
          </span>
          {SNIPPETS[docType]?.map((snip, idx) => (
            <button key={idx} onClick={() => insertSnippet(snip)}
              className="bg-white border border-amber-200 hover:border-amber-400 text-amber-800 hover:bg-amber-100 px-3 py-1 rounded-lg text-[10px] font-semibold transition-all active:scale-95 shadow-sm">
              {snip.length > 30 ? snip.substring(0, 30) + '…' : snip}
            </button>
          ))}
        </div>
      )}

      {/* The separate horizontal metadata strip has been removed. Metadata is now integrated into the document canvas below. */}

      {/* ══════════════════════════════════════════════════════════════════════
           DOCUMENT CANVAS (the main editing area — like Word's page view)
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#e8e8e8]" style={{ backgroundImage: 'radial-gradient(circle, #c8c8c8 1px, transparent 1px)', backgroundSize: '24px 24px' }}>

        {/* Zoom control strip */}
        <div className="sticky top-0 z-30 no-print flex items-center justify-end gap-2 px-6 py-1.5 bg-[#d0d0d0]/80 backdrop-blur-sm border-b border-[#bbb]">
          <span className="text-[10px] font-bold text-slate-500 mr-2 uppercase tracking-wider">View</span>
          <button onClick={() => setZoom(p => Math.max(p - 10, 40))}
            className="p-1 rounded hover:bg-slate-300/60 text-slate-500 transition-colors"><ZoomOut size={13} /></button>
          <span className="text-[11px] font-black text-slate-600 w-10 text-center">{zoom}%</span>
          <button onClick={() => setZoom(p => Math.min(p + 10, 200))}
            className="p-1 rounded hover:bg-slate-300/60 text-slate-500 transition-colors"><ZoomIn size={13} /></button>
          <button onClick={() => setZoom(100)}
            className="text-[9px] font-black text-slate-500 px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 uppercase tracking-wide ml-1 transition-colors">Reset</button>
        </div>

        {/* Continuous Canvas Paper */}
        <div className="py-8 flex flex-col items-center gap-6" style={{ zoom: `${zoom}%` }}>

          {/* ── INSTRUCTIONAL BANNER ── */}
          <div className="no-print bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex gap-3 shadow-sm" style={{ width: currentPaper.width }}>
            <div className="text-emerald-500 mt-0.5"><Zap size={20} className="fill-emerald-200" /></div>
            <div>
              <h4 className="text-sm font-bold text-emerald-900 mb-1">Seamless Typing Mode</h4>
              <p className="text-xs text-emerald-700 leading-snug">
                You are typing in a continuous document flow. There is no need to add pages manually! Type as much as you need, and the system will automatically slice your text onto physical <strong>{paperSize}</strong> pages with correct DA Letterheads and Footers when you click Print or Save.
              </p>
            </div>
          </div>

          <div className="relative group">
            {/* ── TinyMCE Editor (Continuous Canvas) ── */}
            <div className="no-print bg-white border border-slate-300 shadow-[0_4px_20px_rgba(0,0,0,0.15)] overflow-hidden"
              style={{ width: currentPaper.width }}>

              {/* Simulated Paper Top (Document Metadata) */}
              <div className="bg-white px-[1in] pt-[0.8in] pb-4 border-b border-dashed border-slate-200">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between">
                  <span>📄 Document Header Properties</span>
                  <span className="bg-[#1E5631]/10 text-[#1E5631] px-2 py-0.5 rounded">{docTypeLabel[docType]}</span>
                </div>

                {/* Metadata integrated directly into the top of the paper */}
                <div className="flex flex-col gap-4">
                  {/* AO / SO / MEMO Fields */}
                  {docType !== 'LETTER' && (
                    <div className="flex gap-4">
                      <div className="flex flex-col gap-1 w-32">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Number</span>
                        <input type="text" name="documentNumber" value={formData.documentNumber} onChange={handleChange} placeholder="00-00-00"
                          className="w-full border border-slate-200 rounded p-2 text-sm font-black text-slate-700 uppercase focus:ring-2 focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="flex flex-col gap-1 w-24">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Series</span>
                        <input type="number" name="seriesYear" value={formData.seriesYear} onChange={handleChange}
                          className="w-full border border-slate-200 rounded p-2 text-sm font-black text-slate-700 focus:ring-2 focus:ring-[#1E5631] outline-none" />
                      </div>
                    </div>
                  )}

                  {docType === 'MEMO' && (
                    <div className="flex gap-4">
                      <div className="flex flex-col gap-1 w-32">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Routing</span>
                        <select name="memoAddresseeType" value={formData.memoAddresseeType} onChange={handleChange}
                          className="w-full border border-slate-200 rounded p-2 text-sm font-black text-slate-700 bg-white focus:ring-2 focus:ring-[#1E5631] outline-none cursor-pointer">
                          <option value="FOR">FOR</option>
                          <option value="TO">TO</option>
                          <option value="THROUGH">THROUGH</option>
                          <option value="ATTENTION">ATTENTION</option>
                        </select>
                      </div>
                      <div className="flex flex-col gap-1 flex-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Addressee Name / Group</span>
                        <input type="text" name="memoToName" value={formData.memoToName} onChange={handleChange} placeholder="e.g. ALL DA-MIMAROPA EMPLOYEES"
                          className="w-full border border-slate-200 rounded p-2 text-sm font-black text-slate-700 uppercase focus:ring-2 focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="flex flex-col gap-1 w-40">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</span>
                        <input type="text" name="dateLine" value={formData.dateLine} onChange={handleChange}
                          className="w-full border border-slate-200 rounded p-2 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-[#1E5631] outline-none" />
                      </div>
                    </div>
                  )}

                  {(docType === 'AO' || docType === 'SO' || docType === 'MEMO') && (
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Subject</span>
                      <input type="text" name="subject" value={formData.subject} onChange={handleChange} placeholder="ENTER DOCUMENT SUBJECT..."
                        className="w-full bg-slate-50 border border-slate-200 rounded p-2 text-sm font-bold text-slate-800 uppercase focus:ring-2 focus:ring-[#1E5631] focus:bg-white outline-none" />
                    </div>
                  )}

                  {docType === 'LETTER' && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Addressee Name</span>
                        <input type="text" name="addresseeName" value={formData.addresseeName} onChange={handleChange}
                          className="border border-slate-200 rounded p-2 text-sm font-bold uppercase focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Title / Designation</span>
                        <input type="text" name="addresseeTitle" value={formData.addresseeTitle} onChange={handleChange}
                          className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Office / LGU</span>
                        <input type="text" name="addresseeOffice" value={formData.addresseeOffice} onChange={handleChange}
                          className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Location / Province</span>
                        <input type="text" name="addresseeLocation" value={formData.addresseeLocation} onChange={handleChange}
                          className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                      </div>
                      <div className="grid grid-cols-2 gap-4 col-span-2">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</span>
                          <input type="text" name="dateLine" value={formData.dateLine} onChange={handleChange}
                            className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Thru (optional)</span>
                          <input type="text" name="thruName" value={formData.thruName} onChange={handleChange} placeholder="Leave blank if none"
                            className="border border-slate-200 rounded p-2 text-sm font-bold uppercase focus:ring-[#1E5631] outline-none" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Salutation</span>
                          <input type="text" name="salutation" value={formData.salutation} onChange={handleChange}
                            className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Closing</span>
                          <input type="text" name="complimentaryClose" value={formData.complimentaryClose} onChange={handleChange}
                            className="border border-slate-200 rounded p-2 text-sm font-bold focus:ring-[#1E5631] outline-none" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Toolbar Context Label */}
              <div className="flex items-center gap-2 px-6 py-1.5 bg-[#1E5631]/5 border-b border-[#1E5631]/10">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#1E5631] flex items-center gap-2">
                  <Edit3 size={11} /> Document Body Content
                </span>
              </div>

              <Editor
                apiKey="3eaylba29tb3fzrsl4p0zhh45n0s46lk87m54oumiaa3otx6"
                value={formData.contentSections[0] || ''}
                onEditorChange={(newContent) => handleEditorChange(newContent)}
                init={{
                  height: "auto",
                  min_height: 800,
                  autoresize_bottom_margin: 50,
                  menubar: false,
                  toolbar: false,
                  statusbar: false,
                  plugins: ['lists', 'advlist', 'autolink', 'table', 'pagebreak', 'wordcount', 'autoresize'],
                  font_size_formats: '8pt 9pt 10pt 11pt 12pt 14pt 16pt 18pt 24pt 36pt',
                  font_family_formats: 'Times New Roman=times new roman,times,serif; Arial=arial,helvetica,sans-serif; Courier New=courier new,courier,monospace; Georgia=georgia,palatino,serif; Cambria=cambria,georgia,serif; Tahoma=tahoma,arial,helvetica,sans-serif; Verdana=verdana,geneva,sans-serif',
                  line_height_formats: '0 0.5 1 1.15 1.5 2.0 2.5 3.0',
                  content_style: `
                      body {
                        font-family: 'Times New Roman', Times, serif;
                        font-size: 11pt; color: #000; background: #fff;
                        padding: 0.1in 1in 0.5in 1.25in;
                        margin: 0;
                        line-height: 1.15;
                      }
                      /* Clean up TinyMCE border to blend with our custom form header */
                      .mce-panel { border: 0 !important; }
                      p { text-align: justify; line-height: 1.15; margin: 0; }
                      li { text-align: justify; line-height: 1.15; }
                      /* Visual Page Break Indicator */
                      .mce-pagebreak {
                          display: block;
                          border: 0;
                          border-top: 1px dashed #ccc;
                          margin: 20px 0;
                          page-break-before: always;
                      }
                    `,
                  placeholder: `Start typing your continuous document here...`,
                  setup: (ed) => { editorRefs.current[0] = ed; }
                }}
              />
            </div>

            {/* The old collapsible live preview has been replaced by the Preview Modal */}
          </div>
        </div>
      </div>

      {/* ── Hidden print-only template ── */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0, pointerEvents: 'none' }} aria-hidden="true">
        {docType === 'AO' && <AdministrativeOrder ref={printComponentRef} data={{ ...formData, paperSize }} />}
        {docType === 'SO' && <SpecialOrder ref={printComponentRef} data={{ ...formData, paperSize }} />}
        {docType === 'MEMO' && <Memorandum ref={printComponentRef} data={{ ...formData, paperSize }} />}
        {docType === 'LETTER' && <OfficialLetter ref={printComponentRef} data={{ ...formData, paperSize }} />}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           STATUS BAR (like Word's bottom bar)
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="no-print bg-[#1E5631] text-white/70 px-6 py-1.5 flex items-center justify-between text-[10px] font-semibold shrink-0">
        <div className="flex items-center gap-6">
          <span>📝 {wordCount} Words</span>
          <span>📋 {docTypeLabel[docType]}</span>
          <span>📐 {paperSize === 'A4' ? 'A4 (8.27" × 11.69")' : 'Folio (8.5" × 13")'}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider
            ${docStatus === 'Approved' ? 'bg-emerald-400/20 text-emerald-200'
              : docStatus === 'Pending Review' ? 'bg-blue-400/20 text-blue-200'
                : 'bg-amber-400/20 text-amber-200'}`}>
            {docStatus}
          </span>
          <button onClick={() => setShowPreviewModal(true)}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-lg transition-all text-[10px] font-bold">
            <Eye size={11} /> Preview
          </button>
          <button onClick={handleSave} disabled={isSaving}
            className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-lg transition-all text-[10px] font-bold disabled:opacity-50">
            {isSaving ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button onClick={handlePrint}
            className="flex items-center gap-1.5 bg-white text-[#1E5631] hover:bg-emerald-50 px-3 py-1 rounded-lg transition-all text-[10px] font-black">
            <Printer size={11} /> Print
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           PREVIEW MODAL (Full Screen Overlay)
      ══════════════════════════════════════════════════════════════════════ */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-sm flex flex-col no-print animate-in fade-in duration-200">

          {/* Modal Header */}
          <div className="bg-[#1E5631] text-white px-6 py-3 flex items-center justify-between shadow-md shrink-0">
            <div className="flex items-center gap-3">
              <Eye size={18} className="opacity-80" />
              <span className="font-bold tracking-wide">Document Print Preview</span>
              <span className="bg-white/10 px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase opacity-80">{docTypeLabel[docType]}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={handlePrint} className="flex items-center gap-2 bg-white text-[#1E5631] px-4 py-1.5 rounded font-black text-sm hover:scale-105 transition-all">
                <Printer size={16} /> Print Document
              </button>
              <button autoFocus onClick={() => setShowPreviewModal(false)} className="flex items-center justify-center p-1.5 bg-white/10 text-white hover:bg-red-500/80 rounded transition-all group">
                <XCircle size={18} className="group-hover:scale-110 transition-transform" />
              </button>
            </div>
          </div>

          {/* Modal Body / Preview Canvas */}
          <div className="flex-1 overflow-auto p-8 custom-scrollbar flex justify-center bg-[#2a2a2a] relative">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 text-slate-400 text-xs font-bold uppercase tracking-widest bg-black/40 px-3 py-1 rounded-full backdrop-blur">
              Simulated Page Boundaries
            </div>
            {/* Actual simulated preview centered */}
            <div className="bg-white shadow-2xl transition-transform mt-8 scale-[0.85] origin-top h-fit" style={{ width: currentPaper.width }}>
              {docType === 'AO' && <AdministrativeOrder data={{ ...formData, paperSize }} />}
              {docType === 'SO' && <SpecialOrder data={{ ...formData, paperSize }} />}
              {docType === 'MEMO' && <Memorandum data={{ ...formData, paperSize }} />}
              {docType === 'LETTER' && <OfficialLetter data={{ ...formData, paperSize }} />}
            </div>
          </div>

        </div>
      )}

    </div>
  );
};

export default CreateDocument;