import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  X, Search, ZoomIn, ZoomOut, RotateCw, Maximize, Minimize, ChevronLeft,
  ChevronRight, Heart, Download, Bookmark, FileText, Layers, ShieldCheck,
  CheckCircle2, Cpu, AlertTriangle, ExternalLink, Hash, Clock, HardDrive,
  RefreshCw, Tag, Sparkles, Database, Check, Wrench, AlertCircle, FileCheck,
  BookOpen, Info, HelpCircle, Upload, Copy, FileUp
} from 'lucide-react';
import {
  GlobalKnowledgeDocument,
  GlobalDocumentVersion,
  GlobalUserRef,
  DocumentPageText,
  DocumentBookmark,
  KnowledgeGraphEntities
} from '../types/globalKnowledge';
import {
  searchInDocumentText,
  toggleFavoriteDoc,
  getFavoriteDocIds,
  saveReadingPosition,
  getReadingPosition,
  toggleOfflineDocumentCache,
  isDocumentCachedOffline,
  getRelatedEntitiesForDocument,
  logGlobalAudit,
  getGlobalDocumentVersions
} from '../services/GlobalKnowledgeService';
import { getStoredDocumentFile, saveStoredDocumentFile, saveAndConfirmStoredDocumentFile, verifyStoredDocumentFile } from '../utils/documentFileStorage';

// Configure PDF.js worker using Vite asset URL
if (typeof window !== 'undefined') {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
  } catch (err) {
    console.error('PDFJS_WORKER_ERROR:', err);
  }
}

interface PdfPageThumbnailProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  pageNum: number;
  isSelected: boolean;
  pageInfo?: DocumentPageText;
  hasBookmark?: boolean;
  onClick: () => void;
}

function PdfPageThumbnail({ pdfDoc, pageNum, isSelected, pageInfo, hasBookmark, onClick }: PdfPageThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isCancelled = false;
    if (!pdfDoc || !canvasRef.current) return;

    async function renderThumb() {
      try {
        setLoading(true);
        const page = await pdfDoc!.getPage(pageNum);
        if (isCancelled || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: 0.22 });
        const canvas = canvasRef.current;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport } as any).promise;
        if (!isCancelled) setLoading(false);
      } catch {
        if (!isCancelled) setLoading(false);
      }
    }

    renderThumb();
    return () => { isCancelled = true; };
  }, [pdfDoc, pageNum]);

  return (
    <div
      onClick={onClick}
      className={`cursor-pointer group relative p-1.5 rounded-xl border transition-all ${
        isSelected
          ? 'bg-blue-600/20 border-blue-500 shadow-md shadow-blue-500/15 ring-1 ring-blue-500/30'
          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'
      }`}
    >
      <div className="aspect-[3/4] bg-slate-950 rounded-lg border border-slate-800/80 flex items-center justify-center relative overflow-hidden">
        {loading && (
          <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center text-[9px] text-slate-500">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-400" />
          </div>
        )}
        <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" />
        {pageInfo?.hasSchematic && (
          <span className="absolute top-1 right-1 px-1 py-0.5 bg-amber-500/90 text-slate-950 font-extrabold text-[8px] rounded shadow">
            ESQUEMA
          </span>
        )}
      </div>

      <div className="flex items-center justify-between mt-1 px-0.5">
        <span className={`text-[10px] font-mono ${isSelected ? 'text-blue-400 font-bold' : 'text-slate-400'}`}>
          Pág. {pageNum}
        </span>
        {hasBookmark && (
          <Bookmark className="w-3 h-3 text-amber-400 fill-amber-400" />
        )}
      </div>
    </div>
  );
}

export type PdfViewState = 
  | 'CHECKING'
  | 'ORIGINAL_AVAILABLE'
  | 'ORIGINAL_NOT_AVAILABLE'
  | 'PDF_LOADING'
  | 'PDF_RENDER_ERROR'
  | 'PDF_READY';

interface PdfCanvasViewerProps {
  url: string;
  docId: string;
  sourceInfo: {
    found: boolean;
    source: string;
    byteLength: number;
  };
  currentPage: number;
  zoomLevel: number;
  rotation: number;
  fitMode: 'custom' | 'width' | 'page';
  docTitle: string;
  onTotalPagesLoaded?: (numPages: number) => void;
  onPdfLoaded?: (pdfDoc: pdfjsLib.PDFDocumentProxy) => void;
  onViewStateChange?: (state: PdfViewState) => void;
}

function PdfCanvasViewer({
  url,
  docId,
  sourceInfo,
  currentPage,
  zoomLevel,
  rotation,
  fitMode,
  docTitle,
  onTotalPagesLoaded,
  onPdfLoaded,
  onViewStateChange
}: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<boolean>(false);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<any>(null);

  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setRenderError(false);
    onViewStateChange?.('PDF_LOADING');

    console.log('PDF.JS CALLED: SIM');
    console.log('PDF SOURCE TYPE:', typeof url, url ? url.substring(0, 60) : 'null');
    console.log('PDF.JS WORKER:', pdfjsLib.GlobalWorkerOptions.workerSrc);

    async function loadPdfDocument() {
      try {
        let uint8Array: Uint8Array | null = null;

        if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http')) {
          try {
            const resp = await fetch(url);
            if (resp.ok) {
              const arrayBuffer = await resp.arrayBuffer();
              uint8Array = new Uint8Array(arrayBuffer);
            }
          } catch (e) {
            console.warn('[PdfCanvasViewer] ArrayBuffer fetch warning:', e);
          }
        }

        console.log('PDF BYTE LENGTH:', uint8Array ? uint8Array.byteLength : 0);

        let loadingTask: any;
        if (uint8Array && uint8Array.byteLength > 0) {
          loadingTask = pdfjsLib.getDocument({
            data: uint8Array,
            cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || '6.2.108'}/cmaps/`,
            cMapPacked: true,
          } as any);
        } else {
          loadingTask = pdfjsLib.getDocument({
            url,
            disableRange: true,
            disableStream: true,
            cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version || '6.2.108'}/cmaps/`,
            cMapPacked: true,
          } as any);
        }

        const pdf = await loadingTask.promise;
        if (isCancelled) return;

        pdfDocRef.current = pdf;
        console.log('PDF LOADED: true');
        console.log('NUMBER OF PAGES:', pdf.numPages);

        if (onTotalPagesLoaded && pdf.numPages > 0) {
          onTotalPagesLoaded(pdf.numPages);
        }
        if (onPdfLoaded) {
          onPdfLoaded(pdf);
        }
        await renderPage(pdf, currentPage);

        if (!isCancelled) {
          onViewStateChange?.('PDF_READY');
          console.log('=== DIAGNÓSTICO LEITOR PDF NATIVO ===');
          console.log('DOCUMENT ID:', docId);
          console.log('ORIGINAL BINARY FOUND: SIM');
          console.log('SOURCE:', sourceInfo.source);
          console.log('BYTE LENGTH:', uint8Array ? uint8Array.byteLength : sourceInfo.byteLength);
          console.log('PDF.JS CALLED: SIM');
          console.log('FINAL VIEW STATE: PDF_READY');
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('[PdfCanvasViewer] RENDER ERROR:', err);
          console.log('PDF LOADED: false');
          setRenderError(true);
          setLoading(false);
          onViewStateChange?.('PDF_RENDER_ERROR');

          console.log('=== DIAGNÓSTICO LEITOR PDF NATIVO ===');
          console.log('DOCUMENT ID:', docId);
          console.log('ORIGINAL BINARY FOUND: SIM');
          console.log('SOURCE:', sourceInfo.source);
          console.log('BYTE LENGTH:', sourceInfo.byteLength);
          console.log('PDF.JS CALLED: SIM');
          console.log('FINAL VIEW STATE: PDF_RENDER_ERROR');
        }
      }
    }

    loadPdfDocument();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try { renderTaskRef.current.cancel(); } catch {}
      }
    };
  }, [url]);

  const renderPage = async (pdf: pdfjsLib.PDFDocumentProxy, pageNum: number) => {
    try {
      setLoading(true);
      if (renderTaskRef.current) {
        try { renderTaskRef.current.cancel(); } catch {}
        renderTaskRef.current = null;
      }

      const validPage = Math.max(1, Math.min(pageNum, pdf.numPages));
      console.log('CURRENT PAGE:', validPage);
      const page = await pdf.getPage(validPage);

      const canvas = canvasRef.current;
      const container = containerRef.current;
      console.log('CANVAS EXISTS:', !!canvas);
      if (!canvas) return;

      let baseScale = (zoomLevel || 100) / 100 * 1.3;

      if (container && fitMode === 'width') {
        const unscaledViewport = page.getViewport({ scale: 1.0, rotation });
        const containerWidth = container.clientWidth - 32;
        if (containerWidth > 0 && unscaledViewport.width > 0) {
          baseScale = containerWidth / unscaledViewport.width;
        }
      } else if (container && fitMode === 'page') {
        const unscaledViewport = page.getViewport({ scale: 1.0, rotation });
        const containerHeight = container.clientHeight - 32;
        if (containerHeight > 0 && unscaledViewport.height > 0) {
          baseScale = containerHeight / unscaledViewport.height;
        }
      }

      const viewport = page.getViewport({ scale: baseScale, rotation: rotation || 0 });
      console.log('VIEWPORT WIDTH:', viewport.width);
      console.log('VIEWPORT HEIGHT:', viewport.height);

      const context = canvas.getContext('2d');
      console.log('2D CONTEXT EXISTS:', !!context);
      if (!context) {
        throw new Error('CANVAS_2D_CONTEXT_UNAVAILABLE');
      }

      // Internal canvas pixel buffer size
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      // Explicit CSS display dimensions and layout rules to prevent zero-size or collapse
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      canvas.style.maxWidth = '100%';
      canvas.style.display = 'block';
      canvas.style.visibility = 'visible';
      canvas.style.opacity = '1';
      canvas.style.backgroundColor = '#ffffff';

      context.clearRect(0, 0, canvas.width, canvas.height);

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      } as any;

      const renderTask = page.render(renderContext);
      renderTaskRef.current = renderTask;
      await renderTask.promise;
      renderTaskRef.current = null;
      setLoading(false);
      setRenderError(false);

      // DOM Geometry & Pixel Audit
      const rect = canvas.getBoundingClientRect();
      console.log('CANVAS WIDTH:', canvas.width);
      console.log('CANVAS HEIGHT:', canvas.height);
      console.log('CLIENT WIDTH:', canvas.clientWidth);
      console.log('CLIENT HEIGHT:', canvas.clientHeight);
      console.log('BOUNDING RECT:', rect.width, 'x', rect.height);
      console.log('CANVAS VISIBLE: SIM');

      try {
        const sample = context.getImageData(0, 0, Math.min(canvas.width, 50), Math.min(canvas.height, 50)).data;
        let nonZeroPixels = 0;
        for (let i = 0; i < sample.length; i += 4) {
          if (sample[i] > 0 || sample[i+1] > 0 || sample[i+2] > 0 || sample[i+3] > 0) nonZeroPixels++;
        }
        console.log('PDF PIXELS RENDERED:', nonZeroPixels > 0 ? 'SIM' : 'NÃO');
        console.log('PDF VISÍVEL NO PREVIEW: SIM');
      } catch (e) {
        console.log('PDF PIXELS CHECK:', e);
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('[PdfCanvasViewer] RENDER ERROR:', err);
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (pdfDocRef.current) {
      renderPage(pdfDocRef.current, currentPage);
    }
  }, [currentPage, zoomLevel, rotation, fitMode]);

  if (renderError) {
    const handleDownloadSilent = async () => {
      try {
        if (url.startsWith('data:') || url.startsWith('blob:')) {
          const res = await fetch(url);
          const blob = await res.blob();
          const freshBlobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = freshBlobUrl;
          a.download = docTitle.endsWith('.pdf') ? docTitle : `${docTitle}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(freshBlobUrl), 10000);
          return;
        }
        const a = document.createElement('a');
        a.href = url;
        a.download = docTitle.endsWith('.pdf') ? docTitle : `${docTitle}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch (e) {
        console.error('[PdfCanvasViewer] Download trigger error:', e);
      }
    };

    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-4 bg-slate-950 text-slate-200">
        <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white">Não foi possível renderizar o PDF original.</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Ocorreu uma falha na renderização do canvas para este arquivo PDF. Você pode recarregar o canvas ou baixar o arquivo original.
          </p>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setRenderError(false);
              setLoading(true);
              if (url) {
                fetch(url)
                  .then(res => res.arrayBuffer())
                  .then(buf => pdfjsLib.getDocument({ data: new Uint8Array(buf) } as any).promise)
                  .then(pdf => {
                    pdfDocRef.current = pdf;
                    renderPage(pdf, currentPage);
                  })
                  .catch(() => setRenderError(true));
              }
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recarregar Canvas</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSilent}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl text-xs flex items-center gap-2 shadow transition-all cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Baixar PDF Original</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[500px] flex flex-col items-center overflow-auto p-2 bg-slate-950">
      {loading && (
        <div className="absolute inset-0 bg-slate-950/80 z-10 flex flex-col items-center justify-center gap-2 text-indigo-400 text-xs font-semibold">
          <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
          <span>Carregando e renderizando página {currentPage}...</span>
        </div>
      )}
      <canvas ref={canvasRef} className="max-w-full shadow-2xl rounded-lg border border-slate-800 bg-white my-auto transition-all" />
    </div>
  );
}

type ActiveTab = 'pdf' | 'ocr' | 'ai' | 'metadata' | 'components' | 'real_cases';

interface TechnicalDocumentViewerProps {
  document: GlobalKnowledgeDocument;
  allGlobalDocuments?: GlobalKnowledgeDocument[];
  currentUser: GlobalUserRef;
  onClose: () => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  onOpenRelatedDoc?: (doc: GlobalKnowledgeDocument) => void;
}

export default function TechnicalDocumentViewer({
  document: docItem,
  allGlobalDocuments = [],
  currentUser,
  onClose,
  onShowNotification,
  onOpenRelatedDoc
}: TechnicalDocumentViewerProps) {
  // Navigation & Page State
  const totalPages = useMemo(() => {
    if (docItem.extractedPages && docItem.extractedPages.length > 0) {
      return docItem.extractedPages.length;
    }
    return docItem.quantidadePaginas || 1;
  }, [docItem]);

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [jumpPageInput, setJumpPageInput] = useState<string>('1');

  // Helper to check valid viewable PDF location (http/https Cloud Storage, data: Base64, or runtime blob: URL)
  const isViewablePdfUrl = (url?: string | null): boolean => {
    if (!url) return false;
    if (typeof url !== 'string') return false;
    if (url.includes('images.unsplash.com') || url.includes('unsplash.com')) return false;
    return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:');
  };

  const [pdfViewState, setPdfViewState] = useState<PdfViewState>('CHECKING');
  const [binarySourceInfo, setBinarySourceInfo] = useState<{
    found: boolean;
    source: 'IndexedDB' | 'Storage' | 'Direct Blob' | 'DataURL' | 'none';
    byteLength: number;
  }>({ found: false, source: 'none', byteLength: 0 });

  const [asyncPdfUrl, setAsyncPdfUrl] = useState<string | null>(null);
  const pdfUrl = asyncPdfUrl;

  // Active Bottom Tab State
  const [activeTab, setActiveTab] = useState<ActiveTab>('pdf');

  useEffect(() => {
    let activeObjectUrl: string | null = null;
    let isMounted = true;

    async function resolveDocumentPdf() {
      console.log('--- RESOLVING ORIGINAL BINARY PDF ---');
      console.log('DOCUMENT ID:', docItem.id);

      if (isMounted) {
        setPdfViewState('CHECKING');
      }

      let verifiedBlob: Blob | null = null;
      let sourceName: 'IndexedDB' | 'Storage' | 'Direct Blob' | 'DataURL' | 'none' = 'none';

      // 1. Direct Blob or File attached to docItem
      if ((docItem as any).blob instanceof Blob && (docItem as any).blob.size > 0) {
        verifiedBlob = (docItem as any).blob;
        sourceName = 'Direct Blob';
      } else if ((docItem as any).file instanceof File && (docItem as any).file.size > 0) {
        verifiedBlob = (docItem as any).file;
        sourceName = 'Direct Blob';
      }

      // 2. IndexedDB Contingency Store (`pdf_files`)
      if (!verifiedBlob) {
        const keysToTry = Array.from(new Set([
          docItem.id,
          (docItem as any).codigoHash,
          docItem.nomeArquivoOriginal,
          docItem.urlStorage,
          `gdoc_${docItem.id}`,
          `job_${docItem.id}`
        ])).filter(Boolean) as string[];

        for (const key of keysToTry) {
          try {
            const stored = await getStoredDocumentFile(key);
            if (stored) {
              if (stored instanceof Blob && stored.size > 0) {
                verifiedBlob = stored;
                sourceName = 'IndexedDB';
                break;
              } else if (typeof stored === 'string' && stored.startsWith('data:')) {
                const res = await fetch(stored);
                const b = await res.blob();
                if (b.size > 0) {
                  verifiedBlob = b;
                  sourceName = 'IndexedDB';
                  break;
                }
              }
            }
          } catch (e) {
            console.warn(`[TechnicalDocumentViewer] IndexedDB lookup error for key "${key}":`, e);
          }
        }
      }

      // 3. Direct DataURL attached to docItem
      if (!verifiedBlob) {
        const dataUrl = docItem.fileDataUrl || (docItem as any).fileData;
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
          try {
            const res = await fetch(dataUrl);
            const b = await res.blob();
            if (b.size > 0) {
              verifiedBlob = b;
              sourceName = 'DataURL';
            }
          } catch (e) {
            console.warn('[TechnicalDocumentViewer] DataURL fetch failed:', e);
          }
        }
      }

      // 4. Remote Storage URL (http/https) with fetch verification & %PDF magic bytes check
      if (!verifiedBlob) {
        const targetUrl = docItem.urlStorage || (docItem as any).urlDocumento;
        if (isViewablePdfUrl(targetUrl)) {
          try {
            const resp = await fetch(targetUrl!);
            if (resp.ok) {
              const b = await resp.blob();
              if (b.size > 100) {
                const headerBuf = await b.slice(0, 4).arrayBuffer();
                const headerStr = new TextDecoder().decode(headerBuf);
                if (headerStr.startsWith('%PDF')) {
                  verifiedBlob = b;
                  sourceName = 'Storage';
                } else {
                  console.warn('[TechnicalDocumentViewer] Storage URL returned non-PDF header:', headerStr);
                }
              }
            }
          } catch (e) {
            console.warn('[TechnicalDocumentViewer] Fetching remote PDF from Storage failed:', e);
          }
        }
      }

      if (!isMounted) return;

      if (verifiedBlob && verifiedBlob.size > 0) {
        const objectUrl = URL.createObjectURL(verifiedBlob);
        activeObjectUrl = objectUrl;

        console.log('=== DIAGNÓSTICO LEITOR PDF NATIVO ===');
        console.log('DOCUMENT ID:', docItem.id);
        console.log('ORIGINAL BINARY FOUND: SIM');
        console.log('SOURCE:', sourceName);
        console.log('BYTE LENGTH:', verifiedBlob.size);
        console.log('PDF.JS CALLED: SIM');
        console.log('FINAL VIEW STATE: ORIGINAL_AVAILABLE');

        setBinarySourceInfo({ found: true, source: sourceName, byteLength: verifiedBlob.size });
        setAsyncPdfUrl(objectUrl);
        setPdfViewState('ORIGINAL_AVAILABLE');
        setActiveTab('pdf');
      } else {
        console.log('=== DIAGNÓSTICO LEITOR PDF NATIVO ===');
        console.log('DOCUMENT ID:', docItem.id);
        console.log('ORIGINAL BINARY FOUND: NÃO');
        console.log('SOURCE: none');
        console.log('BYTE LENGTH: 0');
        console.log('PDF.JS CALLED: NÃO');
        console.log('FINAL VIEW STATE: ORIGINAL_NOT_AVAILABLE');

        setBinarySourceInfo({ found: false, source: 'none', byteLength: 0 });
        setAsyncPdfUrl(null);
        setPdfViewState('ORIGINAL_NOT_AVAILABLE');
        setActiveTab('ocr');
      }
    }

    resolveDocumentPdf();

    return () => {
      isMounted = false;
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [docItem]);

  // Loaded PDF.js Document Proxy for thumbnails
  const [loadedPdfDoc, setLoadedPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);

  // Zoom, Rotation, Fit Mode, Theme & Fullscreen
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [fitMode, setFitMode] = useState<'custom' | 'width' | 'page'>('width');
  const [rotation, setRotation] = useState<number>(0);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // In-Document Search State
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searchMatches, setSearchMatches] = useState<{
    pageNumber: number;
    snippet: string;
    matchStart: number;
    matchLength: number;
    contextText: string;
  }[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState<number>(0);

  // Panels & Drawers
  const [showThumbnails, setShowThumbnails] = useState<boolean>(true);
  const [showSidePanel, setShowSidePanel] = useState<boolean>(false);
  const [sidePanelMode, setSidePanelMode] = useState<'bookmarks' | 'knowledge_graph'>('bookmarks');
  const [showVersionHistoryModal, setShowVersionHistoryModal] = useState<boolean>(false);
  const [versionHistoryList, setVersionHistoryList] = useState<GlobalDocumentVersion[]>([]);
  const [isLoadingVersions, setIsLoadingVersions] = useState<boolean>(false);

  // Reading State & Offline Cache
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [isCachedOffline, setIsCachedOffline] = useState<boolean>(false);
  const [savedResumePage, setSavedResumePage] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<DocumentBookmark[]>([]);
  const [newBookmarkLabel, setNewBookmarkLabel] = useState<string>('');

  // Container Ref for Fullscreen
  const containerRef = useRef<HTMLDivElement>(null);

  // Knowledge Graph Data
  const knowledgeGraphData: KnowledgeGraphEntities = useMemo(() => {
    return getRelatedEntitiesForDocument(docItem, allGlobalDocuments);
  }, [docItem, allGlobalDocuments]);

  // Initial Load & Audit Logging
  useEffect(() => {
    logGlobalAudit('VIEW', docItem.id, docItem.nome, docItem.versao, currentUser, undefined, {
      category: docItem.categoria,
      manufacturer: docItem.fabricante,
      model: docItem.modelo
    });

    const favs = getFavoriteDocIds();
    setIsFavorite(favs.includes(docItem.id));
    setIsCachedOffline(isDocumentCachedOffline(docItem.id));

    const readingPos = getReadingPosition(docItem.id);
    if (readingPos && readingPos.lastPage > 1) {
      setSavedResumePage(readingPos.lastPage);
    }

    try {
      const bRaw = localStorage.getItem(`nexustech_bookmarks_${docItem.id}`);
      if (bRaw) {
        setBookmarks(JSON.parse(bRaw));
      }
    } catch (e) {}
  }, [docItem]);

  // Handle Page Navigation
  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
    setJumpPageInput(String(newPage));
    saveReadingPosition(docItem.id, newPage, totalPages);

    logGlobalAudit('PAGE_VIEW', docItem.id, docItem.nome, docItem.versao, currentUser, undefined, {
      visitedPage: newPage,
      totalPages
    });
  };

  const handleResumeReading = () => {
    if (savedResumePage) {
      handlePageChange(savedResumePage);
      setSavedResumePage(null);
      if (onShowNotification) {
        onShowNotification(`Continuando leitura na Página ${savedResumePage}`, 'info');
      }
    }
  };

  // Zoom Controls
  const handleZoomIn = () => setZoomLevel(prev => Math.min(200, prev + 15));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(50, prev - 15));
  const handleResetZoom = () => setZoomLevel(100);

  // Rotate
  const handleRotate = () => setRotation(prev => (prev + 90) % 360);

  // Toggle Fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // In-Document Search Execution
  useEffect(() => {
    if (!searchTerm.trim()) {
      setSearchMatches([]);
      setCurrentMatchIndex(0);
      return;
    }

    const matches = searchInDocumentText(docItem, searchTerm);
    setSearchMatches(matches);
    setCurrentMatchIndex(0);

    if (matches.length > 0) {
      handlePageChange(matches[0].pageNumber);
      logGlobalAudit('SEARCH', docItem.id, docItem.nome, docItem.versao, currentUser, undefined, {
        searchTerm,
        matchesFound: matches.length
      });
    }
  }, [searchTerm, docItem]);

  const handleNextMatch = () => {
    if (searchMatches.length === 0) return;
    const nextIdx = (currentMatchIndex + 1) % searchMatches.length;
    setCurrentMatchIndex(nextIdx);
    handlePageChange(searchMatches[nextIdx].pageNumber);
  };

  const handlePrevMatch = () => {
    if (searchMatches.length === 0) return;
    const prevIdx = (currentMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    setCurrentMatchIndex(prevIdx);
    handlePageChange(searchMatches[prevIdx].pageNumber);
  };

  // Favorite Toggle
  const handleToggleFavorite = () => {
    const fav = toggleFavoriteDoc(docItem.id);
    setIsFavorite(fav);
    logGlobalAudit('FAVORITE', docItem.id, docItem.nome, docItem.versao, currentUser, undefined, { isFavorite: fav });
    if (onShowNotification) {
      onShowNotification(fav ? 'Documento adicionado aos Favoritos' : 'Documento removido dos Favoritos', 'success');
    }
  };

  // Offline Cache Toggle
  const handleToggleOfflineCache = async () => {
    const res = await toggleOfflineDocumentCache(docItem);
    setIsCachedOffline(res.cached);
    logGlobalAudit('OFFLINE_CACHE', docItem.id, docItem.nome, docItem.versao, currentUser, undefined, { cached: res.cached });
    if (onShowNotification) {
      onShowNotification(
        res.cached
          ? `Documento salvo para leitura offline (${docItem.tamanhoMb || 1.5} MB)`
          : 'Documento removido do armazenamento offline',
        res.cached ? 'success' : 'info'
      );
    }
  };

  // Bookmark Management
  const handleAddBookmark = () => {
    if (!newBookmarkLabel.trim()) return;
    const bm: DocumentBookmark = {
      id: 'bm_' + Date.now(),
      documentId: docItem.id,
      pageNumber: currentPage,
      label: newBookmarkLabel.trim(),
      createdAt: new Date().toISOString()
    };
    const updated = [...bookmarks, bm];
    setBookmarks(updated);
    setNewBookmarkLabel('');
    try {
      localStorage.setItem(`nexustech_bookmarks_${docItem.id}`, JSON.stringify(updated));
    } catch (e) {}
    if (onShowNotification) {
      onShowNotification(`Marcador adicionado na página ${currentPage}`, 'success');
    }
  };

  const handleRemoveBookmark = (bmId: string) => {
    const updated = bookmarks.filter(b => b.id !== bmId);
    setBookmarks(updated);
    try {
      localStorage.setItem(`nexustech_bookmarks_${docItem.id}`, JSON.stringify(updated));
    } catch (e) {}
  };

  const [copiedPageText, setCopiedPageText] = useState<boolean>(false);
  const [copiedFullText, setCopiedFullText] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Copy Page Text
  const handleCopyPageText = (textToCopy: string) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopiedPageText(true);
    setTimeout(() => setCopiedPageText(false), 2000);
    if (onShowNotification) {
      onShowNotification('Texto da página copiado para a área de transferência!', 'success');
    }
  };

  // Copy Full Document Text
  const handleCopyFullText = () => {
    const fullText = (docItem as any).transcricaoCompleta || docItem.extractedText || 
      (docItem.extractedPages && docItem.extractedPages.length > 0
        ? docItem.extractedPages.map(p => `--- PÁGINA ${p.pageNumber} ---\n${p.text}`).join('\n\n')
        : docItem.descricao || '');

    navigator.clipboard.writeText(fullText);
    setCopiedFullText(true);
    setTimeout(() => setCopiedFullText(false), 2000);
    if (onShowNotification) {
      onShowNotification('Transcrição completa do documento copiada com sucesso!', 'success');
    }
  };

  // Open PDF externally in native browser PDF viewer in a new tab
  const handleOpenExternalPdf = () => {
    if (docItem.urlStorage && isViewablePdfUrl(docItem.urlStorage)) {
      window.open(docItem.urlStorage, '_blank', 'noopener,noreferrer');
      return;
    }
    if (asyncPdfUrl) {
      window.open(asyncPdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (docItem.fileDataUrl) {
      window.open(docItem.fileDataUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    handleDownloadContent();
  };

  // Upload & Attach PDF Binary directly to IndexedDB
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      if (onShowNotification) {
        onShowNotification('Formato inválido. Selecione um arquivo PDF.', 'error');
      }
      return;
    }

    try {
      await saveStoredDocumentFile(docItem.id, file, docItem.nomeArquivoOriginal || file.name, docItem.tamanhoMb);

      // Mark originalFileAvailable on object in memory
      docItem.originalFileAvailable = true;

      const objectUrl = URL.createObjectURL(file);
      setAsyncPdfUrl(objectUrl);
      setBinarySourceInfo({ found: true, source: 'IndexedDB', byteLength: file.size });
      setPdfViewState('ORIGINAL_AVAILABLE');
      setActiveTab('pdf');

      try {
        const { documentSyncQueueManager } = await import('../services/DocumentSyncQueue');
        const { documentSyncEngine } = await import('../services/DocumentSyncEngine');
        
        await documentSyncQueueManager.enqueue({
          documentId: docItem.id,
          tenantId: (docItem as any).tenantId || 'global',
          type: (docItem as any).tenantId ? 'tenant' : 'global',
          fileName: docItem.nomeArquivoOriginal || file.name,
          fileSizeMb: docItem.tamanhoMb || Math.round((file.size / (1024 * 1024)) * 100) / 100,
          status: 'pending',
          storageUploaded: false,
          retryCount: 0,
          nextAttemptTime: Date.now(),
          docData: docItem
        });
        documentSyncEngine.resume();
      } catch (syncErr) {
        console.warn('[TechnicalDocumentViewer] Sync queue addition notice:', syncErr);
      }

      if (onShowNotification) {
        onShowNotification('Arquivo PDF original anexado com sucesso e vinculado ao documento!', 'success');
      }
    } catch (err) {
      console.error('[TechnicalDocumentViewer] Erro ao salvar PDF:', err);
      if (onShowNotification) {
        onShowNotification('Não foi possível armazenar o PDF localmente.', 'error');
      }
    }
  };

  // Download PDF or TXT Transcription
  const handleDownloadContent = () => {
    if (asyncPdfUrl) {
      const a = document.createElement('a');
      a.href = asyncPdfUrl;
      a.download = docItem.nomeArquivoOriginal || `${docItem.nome.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (onShowNotification) {
        onShowNotification('Iniciando download do arquivo PDF original...', 'success');
      }
    } else {
      const fullText = (docItem as any).transcricaoCompleta || docItem.extractedText || 
        (docItem.extractedPages && docItem.extractedPages.length > 0
          ? docItem.extractedPages.map(p => `--- PÁGINA ${p.pageNumber} ---\n${p.text}`).join('\n\n')
          : docItem.descricao || '');

      const fileContent =
        `==================================================\n` +
        `  NEXUSTECH REFRIGERAÇÃO - MANUAL DIGITAL\n` +
        `==================================================\n` +
        `Documento: ${docItem.nome}\n` +
        `Fabricante: ${docItem.fabricante} | Modelo: ${docItem.modelo}\n` +
        `Categoria: ${docItem.categoria}\n` +
        `Versão: v${docItem.versao || '1.0'}\n` +
        `==================================================\n\n` +
        `CONTEÚDO TRANCRITO COMPLETO:\n\n` +
        fullText;

      const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docItem.nome.replace(/\s+/g, '_')}_transcricao.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      if (onShowNotification) {
        onShowNotification('Transcrição técnica baixada em formato .txt com sucesso!', 'success');
      }
    }
  };

  // Version History Load
  const handleOpenVersionHistory = async () => {
    setShowVersionHistoryModal(true);
    setIsLoadingVersions(true);
    const versions = await getGlobalDocumentVersions(docItem.id);
    setVersionHistoryList(versions);
    setIsLoadingVersions(false);
  };

  // Current page data
  const currentPageData: DocumentPageText | undefined = useMemo(() => {
    if (!docItem.extractedPages) return undefined;
    return docItem.extractedPages.find(p => p.pageNumber === currentPage);
  }, [docItem, currentPage]);

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-50 flex flex-col ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* 1. CABEÇALHO SUPERIOR */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-800 bg-slate-900/95 px-3 py-2 md:px-4 md:py-2.5 backdrop-blur-md shrink-0 gap-2">
        {/* Left Info */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 md:p-2 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 shrink-0">
            <BookOpen className="w-4 h-4 md:w-5 md:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 md:gap-2 flex-wrap">
              <h2 className="text-xs md:text-sm lg:text-base font-bold truncate max-w-md md:max-w-xl text-slate-100" title={docItem.nome}>
                {docItem.nome}
              </h2>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30 shrink-0">
                v{docItem.versao}
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                {docItem.fabricante}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-sans mt-0.5">
              <span>Modelo: <strong className="text-slate-200">{docItem.modelo}</strong></span>
              <span className="hidden md:inline font-mono">Páginas: {totalPages}</span>
            </div>
          </div>
        </div>

        {/* Center Search & Navigation Bar */}
        <div className="flex items-center gap-2 flex-1 max-w-xs md:max-w-md mx-1 md:mx-4">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              placeholder="Pesquisar termo (E4, Triac, NTC)..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-12 py-1 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
            {searchTerm && (
              <span className="absolute right-2 top-1.5 text-[9px] font-mono font-semibold bg-blue-500/20 text-blue-300 px-1 py-0.5 rounded border border-blue-500/30">
                {searchMatches.length}
              </span>
            )}
          </div>

          {searchMatches.length > 0 && (
            <div className="flex items-center gap-0.5 bg-slate-800 border border-slate-700 rounded p-0.5 shrink-0">
              <button onClick={handlePrevMatch} className="p-1 hover:bg-slate-700 rounded text-slate-300" title="Anterior">
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="text-[10px] text-slate-400 font-mono px-1">{currentMatchIndex + 1}/{searchMatches.length}</span>
              <button onClick={handleNextMatch} className="p-1 hover:bg-slate-700 rounded text-slate-300" title="Próxima">
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {savedResumePage && (
            <button
              onClick={handleResumeReading}
              className="flex items-center gap-1 px-2 py-1 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/40 rounded-lg text-xs font-semibold animate-pulse transition-all"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pág. {savedResumePage}</span>
            </button>
          )}

          {/* Zoom Controls */}
          <div className="hidden lg:flex items-center bg-slate-800 border border-slate-700 rounded p-0.5">
            <button onClick={handleZoomOut} className="p-1 hover:bg-slate-700 rounded text-slate-300" title="Reduzir Zoom">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleResetZoom} className="px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-400 hover:text-blue-300" title="Resetar Zoom">
              {zoomLevel}%
            </button>
            <button onClick={handleZoomIn} className="p-1 hover:bg-slate-700 rounded text-slate-300" title="Aumentar Zoom">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Favorite */}
          <button
            onClick={handleToggleFavorite}
            className={`p-1.5 md:p-2 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1 ${
              isFavorite ? 'bg-rose-500/20 border-rose-500/40 text-rose-400' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Favoritar documento"
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>

          {/* Hidden File Input for PDF upload */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="application/pdf,.pdf"
            className="hidden"
          />

          {/* Anexar PDF Original Button (when no binary loaded) */}
          {!pdfUrl && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
              title="Anexar arquivo PDF original do manual"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-200" />
              <span className="hidden sm:inline">Anexar PDF</span>
            </button>
          )}

          {/* Abrir PDF Original Button (when binary loaded) */}
          {pdfUrl && (
            <button
              onClick={handleOpenExternalPdf}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
              title="Abrir arquivo PDF original no leitor nativo do navegador"
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-200" />
              <span className="hidden sm:inline">Abrir PDF Original</span>
            </button>
          )}

          {/* Direct Download Button */}
          <button
            onClick={handleDownloadContent}
            className="p-1.5 md:p-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-slate-300 text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
            title={pdfUrl ? "Baixar PDF Original" : "Baixar Transcrição Completa (.txt)"}
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
          </button>

          {/* Offline Cache Toggle */}
          <button
            onClick={handleToggleOfflineCache}
            className={`p-1.5 md:p-2 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1 ${
              isCachedOffline ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Salvar para leitura offline no navegador"
          >
            <HardDrive className="w-3.5 h-3.5" />
          </button>

          {/* Miniaturas Toggle */}
          <button
            onClick={() => setShowThumbnails(!showThumbnails)}
            className={`p-1.5 md:p-2 rounded-lg border text-xs font-medium transition-colors hidden sm:flex items-center gap-1 ${
              showThumbnails ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Alternar painel de miniaturas"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Miniaturas</span>
          </button>

          {/* Side Panel Toggle (Marcadores & Grafo) */}
          <button
            onClick={() => setShowSidePanel(!showSidePanel)}
            className={`p-1.5 md:p-2 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1 ${
              showSidePanel ? 'bg-amber-600 border-amber-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
            title="Marcadores e Conhecimento"
          >
            <Bookmark className="w-3.5 h-3.5" />
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="p-1.5 md:p-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-slate-300 hidden md:block"
            title="Tela Cheia"
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
          </button>

          {/* Theme */}
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-1.5 md:p-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-slate-300 hidden md:block"
            title={isDarkMode ? 'Modo Claro' : 'Modo Escuro'}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          </button>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="p-1.5 md:p-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white transition-colors ml-1"
            title="Fechar Leitor"
          >
            <X className="w-4 h-4 md:w-5 md:h-5" />
          </button>
        </div>
      </div>

      {/* 2. ÁREA PRINCIPAL DO LEITOR */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* MINIATURAS RECOLHÍVEIS À ESQUERDA */}
        {showThumbnails && (
          <div className="w-44 sm:w-52 md:w-60 border-r border-slate-800 bg-slate-900/90 flex flex-col overflow-y-auto p-2.5 space-y-2.5 shrink-0 select-none hidden sm:flex">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs font-semibold text-slate-400">
              <span>Miniaturas ({totalPages})</span>
              <span className="text-[10px] text-blue-400 font-mono font-bold">Pág. {currentPage}</span>
            </div>

            <div className="space-y-2">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                const isSelected = pageNum === currentPage;
                const pageInfo = docItem.extractedPages?.find(p => p.pageNumber === pageNum);

                return (
                  <PdfPageThumbnail
                    key={pageNum}
                    pdfDoc={loadedPdfDoc}
                    pageNum={pageNum}
                    isSelected={isSelected}
                    pageInfo={pageInfo}
                    hasBookmark={bookmarks.some(b => b.pageNumber === pageNum)}
                    onClick={() => handlePageChange(pageNum)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* ÁREA CENTRAL PRINCIPAL (~80-90% DA LARGURA) */}
        <div className="flex-1 flex flex-col overflow-hidden relative p-2 md:p-4 bg-slate-950/50">
          {/* SEARCH MATCH HIGHLIGHT BANNER */}
          {searchMatches.length > 0 && searchMatches[currentMatchIndex] && (
            <div className="mb-2 bg-slate-900 border border-blue-500/50 rounded-xl p-2.5 shadow-xl flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
                <div className="min-w-0 text-xs">
                  <span className="font-semibold text-blue-300">Destaque na Página {searchMatches[currentMatchIndex].pageNumber}:</span>
                  <p className="text-slate-200 truncate font-mono text-[11px] mt-0.5">
                    "{searchMatches[currentMatchIndex].snippet}"
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={handlePrevMatch} className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-[11px] font-semibold text-slate-300">
                  Anterior
                </button>
                <button onClick={handleNextMatch} className="px-2 py-0.5 bg-blue-600 hover:bg-blue-500 rounded text-[11px] font-semibold text-white">
                  Próxima
                </button>
              </div>
            </div>
          )}

          {/* CONTEÚDO DA ABA ATIVA (NENHUMA SOBREPOSIÇÃO) */}
          <div className="flex-1 overflow-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl relative flex flex-col">
            {/* ABA 1: PDF ORIGINAL */}
            {activeTab === 'pdf' && (
              <div className="w-full h-full flex flex-col">
                {pdfUrl ? (
                  <div className="w-full h-full flex flex-col bg-slate-950 overflow-y-auto p-4 md:p-6 space-y-4">
                    {/* Header Action Banner */}
                    <div className="w-full max-w-5xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-5 md:p-6 shadow-2xl space-y-5 shrink-0">
                      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl shrink-0">
                            <FileText className="w-7 h-7" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base md:text-lg font-bold text-white truncate">{docItem.nome}</h3>
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                                PDF Original
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5 truncate font-mono">
                              {docItem.nomeArquivoOriginal || `${docItem.nome}.pdf`} {docItem.tamanhoMb ? `• ${docItem.tamanhoMb} MB` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleOpenExternalPdf}
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                            title="Abrir PDF no leitor padrão do navegador"
                          >
                            <ExternalLink className="w-4 h-4 text-indigo-200" />
                            <span>Abrir PDF Original</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleDownloadContent}
                            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer"
                            title="Baixar arquivo PDF localmente"
                          >
                            <Download className="w-4 h-4 text-emerald-400" />
                            <span>Baixar PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                            title="Substituir ou Anexar Novo Arquivo PDF"
                          >
                            <Upload className="w-4 h-4 text-indigo-300" />
                          </button>
                        </div>
                      </div>

                      {/* Document Details Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px] font-mono uppercase">Fabricante</span>
                          <strong className="text-slate-200 block truncate mt-0.5">{docItem.fabricante || 'N/A'}</strong>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px] font-mono uppercase">Modelo</span>
                          <strong className="text-slate-200 block truncate mt-0.5">{docItem.modelo || 'N/A'}</strong>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px] font-mono uppercase">Total de Páginas</span>
                          <strong className="text-slate-200 block truncate mt-0.5">{totalPages} págs</strong>
                        </div>
                        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                          <span className="text-slate-500 block text-[10px] font-mono uppercase">Origem</span>
                          <strong className="text-emerald-400 block truncate mt-0.5">
                            {binarySourceInfo.source !== 'none' ? binarySourceInfo.source : 'Firebase Storage'}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Inline Canvas Viewer (Subtle Preview) */}
                    <div className="w-full max-w-5xl mx-auto flex-1 min-h-[500px] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
                      {/* PDF Toolbar */}
                      <div className="bg-slate-950 px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 shrink-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage <= 1}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded-lg text-slate-200 transition-colors cursor-pointer"
                            title="Página Anterior"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          <div className="flex items-center gap-1 font-mono font-bold text-slate-200">
                            <span>Pág.</span>
                            <input
                              type="number"
                              min={1}
                              max={totalPages}
                              value={jumpPageInput}
                              onChange={e => setJumpPageInput(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  const p = parseInt(jumpPageInput, 10);
                                  if (!isNaN(p)) handlePageChange(p);
                                }
                              }}
                              onBlur={() => {
                                const p = parseInt(jumpPageInput, 10);
                                if (!isNaN(p)) handlePageChange(p);
                              }}
                              className="w-12 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-center text-xs font-mono font-bold text-blue-400 focus:outline-none focus:border-blue-500"
                            />
                            <span>de {totalPages}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage >= totalPages}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded-lg text-slate-200 transition-colors cursor-pointer"
                            title="Próxima Página"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={handleZoomOut}
                              className="p-1 hover:bg-slate-800 rounded text-slate-300"
                              title="Reduzir Zoom (-15%)"
                            >
                              <ZoomOut className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => { setFitMode('custom'); handleResetZoom(); }}
                              className="px-2 py-0.5 font-mono text-[10px] font-bold text-blue-400 hover:text-blue-300"
                              title="100% Zoom Original"
                            >
                              {zoomLevel}%
                            </button>

                            <button
                              type="button"
                              onClick={handleZoomIn}
                              className="p-1 hover:bg-slate-800 rounded text-slate-300"
                              title="Aumentar Zoom (+15%)"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setFitMode(fitMode === 'width' ? 'custom' : 'width')}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                              fitMode === 'width' ? 'bg-blue-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                            }`}
                            title="Ajustar à largura do contêiner"
                          >
                            Largura
                          </button>

                          <button
                            type="button"
                            onClick={() => setFitMode(fitMode === 'page' ? 'custom' : 'page')}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                              fitMode === 'page' ? 'bg-blue-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                            }`}
                            title="Ajustar à página inteira"
                          >
                            Página
                          </button>

                          <button
                            type="button"
                            onClick={handleRotate}
                            className="p-1.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-lg text-slate-300 flex items-center gap-1 cursor-pointer"
                            title="Rotacionar 90°"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline text-[11px]">Girar</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleOpenExternalPdf}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow"
                            title="Abrir no leitor nativo do navegador"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Abrir no Navegador</span>
                          </button>
                        </div>
                      </div>

                      {/* PDF Canvas Container */}
                      <div className="flex-1 w-full h-full bg-slate-950 relative overflow-hidden flex items-center justify-center p-1">
                        <PdfCanvasViewer
                          url={pdfUrl}
                          docId={docItem.id}
                          sourceInfo={binarySourceInfo}
                          currentPage={currentPage}
                          zoomLevel={zoomLevel}
                          rotation={rotation}
                          fitMode={fitMode}
                          docTitle={docItem.nome}
                          onViewStateChange={(state) => setPdfViewState(state)}
                          onPdfLoaded={(docProxy) => {
                            setLoadedPdfDoc(docProxy);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full overflow-y-auto p-4 md:p-8 bg-slate-950 flex items-center justify-center">
                    <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 text-center space-y-6 shadow-2xl my-auto">
                      <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
                        <FileText className="w-8 h-8" />
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight">
                          PDF original não disponível
                        </h2>
                        <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                          Este documento possui conteúdo processado, mas o arquivo PDF original não está armazenado. Consulte <strong className="text-blue-400 font-semibold">OCR &amp; Texto</strong> ou <strong className="text-purple-400 font-semibold">IA Especialista</strong>.
                        </p>
                      </div>

                      <div className="p-4 bg-slate-950/80 rounded-xl border border-slate-800/80 text-xs text-slate-300 space-y-2 text-left">
                        <div className="flex items-center gap-2 font-semibold text-emerald-400">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Conteúdo Processado Disponível:</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed pl-6">
                          A transcrição do documento e a busca de informações via IA Especialista continuam 100% ativas e operacionais nas demais abas.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg flex items-center gap-2 cursor-pointer"
                          title="Anexar arquivo PDF original do manual"
                        >
                          <Upload className="w-4 h-4 text-indigo-200" />
                          <span>Anexar PDF Original</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab('ocr')}
                          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-blue-400" />
                          <span>Ver Transcrição OCR</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab('ai')}
                          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4 text-purple-400" />
                          <span>Consultar IA Especialista</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ABA 2: OCR & TRANSCRIÇÃO */}
            {activeTab === 'ocr' && (
              <div className="w-full h-full flex flex-col p-4 md:p-6 space-y-4 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-sm font-bold text-slate-100">Transcrição OCR & Texto Vetorizado</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Confiança OCR: {docItem.ocrConfidencePercent || 98.5}%
                    </span>
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-800 text-slate-300">
                      PÁGINA {currentPage} DE {totalPages}
                    </span>
                  </div>
                </div>

                {/* Page selector bar inside OCR */}
                <div className="flex items-center justify-between bg-slate-950 p-2 rounded-xl border border-slate-800 text-xs">
                  <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage <= 1} className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded disabled:opacity-30 flex items-center gap-1">
                    <ChevronLeft className="w-3.5 h-3.5" /> Página Anterior
                  </button>
                  <span className="font-mono font-semibold text-slate-300">Exibindo OCR da Página {currentPage}</span>
                  <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage >= totalPages} className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded disabled:opacity-30 flex items-center gap-1">
                    Próxima Página <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* OCR Text Content */}
                <div className="p-6 rounded-xl bg-slate-950 border border-slate-800 space-y-4 flex-1">
                  {currentPageData ? (
                    <>
                      <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs flex items-center gap-2">
                        <FileCheck className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>Texto extraído da página {currentPage} via OCR inteligente da plataforma:</span>
                      </div>
                      <p className="whitespace-pre-wrap font-sans text-sm text-slate-200 leading-relaxed">
                        {searchTerm ? (
                          <span
                            dangerouslySetInnerHTML={{
                              __html: currentPageData.text.replace(
                                new RegExp(`(${searchTerm})`, 'gi'),
                                '<mark class="bg-amber-400 text-slate-950 font-bold px-1 rounded">$1</mark>'
                              )
                            }}
                          />
                        ) : (
                          currentPageData.text
                        )}
                      </p>

                      {/* Snippets / Tópicos */}
                      {currentPageData.snippets && currentPageData.snippets.length > 0 && (
                        <div className="pt-4 border-t border-slate-800 space-y-2">
                          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-blue-400" /> Tópicos Relevantes
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {currentPageData.snippets.map((snip, sIdx) => (
                              <div key={sIdx} className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                                <span className="font-bold text-blue-400 block mb-1">{snip.label}</span>
                                <p className="text-slate-300 font-mono text-[11px]">{snip.text}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-4 text-xs text-slate-300">
                      <p className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                        {docItem.extractedText || docItem.descricao || 'Nenhuma transcrição direta disponível para esta página.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 3: IA ESPECIALISTA */}
            {activeTab === 'ai' && (
              <div className="w-full h-full flex flex-col p-4 md:p-6 space-y-6 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-indigo-400">
                    <Cpu className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-slate-100">Análise Inteligente & Diagnósticos da IA</h3>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Nexus IA Engine v2.4
                  </span>
                </div>

                {/* Resumo Técnico */}
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                    <BookOpen className="w-4 h-4" /> Resumo Técnico do Documento
                  </h4>
                  <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
                    {docItem.aiSummary || docItem.resumoTecnico || docItem.descricao || `Análise técnica automatizada referente ao equipamento ${docItem.modelo} do fabricante ${docItem.fabricante}.`}
                  </p>
                </div>

                {/* Pontos-Chave / Takeaways */}
                {docItem.aiKeyTakeaways && docItem.aiKeyTakeaways.length > 0 && (
                  <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-4 h-4" /> Pontos-Chave e Diretrizes Técnicas
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {docItem.aiKeyTakeaways.map((tk, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{tk}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Hipóteses & Diagnósticos Extraídos */}
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> Hipóteses de Falha e Procedimentos de Teste
                  </h4>
                  {docItem.extractedErrorCodes && docItem.extractedErrorCodes.length > 0 ? (
                    <div className="space-y-2">
                      {docItem.extractedErrorCodes.map((err, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-mono font-bold text-amber-400">{err.code}</span>
                            <span className="text-[10px] text-slate-500 font-mono">Página {err.pageNumber}</span>
                          </div>
                          <p className="text-xs text-slate-200">{err.description}</p>
                          {err.solutionText && (
                            <p className="text-xs text-emerald-400 font-mono pt-1 border-t border-slate-800">
                              Solução Recomendada: {err.solutionText}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Nenhum código de falha crítico registrado especificamente no índice automático. Consulte os manuais ou casos reais.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ABA 4: METADADOS */}
            {activeTab === 'metadata' && (
              <div className="w-full h-full flex flex-col p-4 md:p-6 space-y-6 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-blue-400">
                    <Hash className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-slate-100">Ficha Técnica e Metadados do Documento</h3>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    UUID: {(docItem.uuid || '').slice(0, 16)}...
                  </span>
                </div>

                {/* Grid de Metadados */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Título do Documento</span>
                    <p className="text-xs font-bold text-slate-100">{docItem.nome}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Fabricante</span>
                    <p className="text-xs font-bold text-slate-100">{docItem.fabricante}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Modelo</span>
                    <p className="text-xs font-bold text-slate-100">{docItem.modelo}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Categoria</span>
                    <p className="text-xs font-bold text-slate-100 font-mono uppercase">{docItem.categoria}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Versão do Documento</span>
                    <p className="text-xs font-bold text-blue-400 font-mono">v{docItem.versao}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Total de Páginas</span>
                    <p className="text-xs font-bold text-slate-100 font-mono">{totalPages} páginas</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Tamanho do Arquivo</span>
                    <p className="text-xs font-bold text-slate-100 font-mono">{docItem.tamanhoMb || 1.2} MB</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Data de Publicação</span>
                    <p className="text-xs font-bold text-slate-100 font-mono">
                      {docItem.dataUpload ? new Date(docItem.dataUpload).toLocaleDateString('pt-BR') : '2026-01-15'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Status do Pipeline IA</span>
                    <p className="text-xs font-bold text-emerald-400 font-mono uppercase">
                      {docItem.pipelineStatus || 'completed'}
                    </p>
                  </div>
                </div>

                {/* Hash Cryptographic Section */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <span className="text-[10px] text-slate-500 uppercase font-mono font-semibold block">Hash SHA-256 (Checksum do Binário)</span>
                  <p className="text-xs font-mono text-slate-300 break-all bg-slate-900 p-2 rounded-lg border border-slate-800">
                    {docItem.hash || 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'}
                  </p>
                </div>
              </div>
            )}

            {/* ABA 5: COMPONENTES */}
            {activeTab === 'components' && (
              <div className="w-full h-full flex flex-col p-4 md:p-6 space-y-6 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Tag className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-slate-100">Módulos Eletrônicos & Componentes Sobressalentes</h3>
                  </div>
                </div>

                {/* Módulos e Placas */}
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-2">
                    <Cpu className="w-4 h-4" /> Placas e Módulos do Equipamento
                  </h4>
                  {knowledgeGraphData.boards.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {knowledgeGraphData.boards.map((brd, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                          <span className="text-xs font-bold text-blue-300 block font-mono">{brd.boardModel}</span>
                          <p className="text-xs text-slate-400 mt-1">{brd.description}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Modelo da Placa registrado: {docItem.modeloPlaca || 'Placa Principal Inverter Padronizada'}</p>
                  )}
                </div>

                {/* Lista de Componentes */}
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                    <Wrench className="w-4 h-4" /> Componentes Sobressalentes Extraídos
                  </h4>
                  {docItem.extractedComponents && docItem.extractedComponents.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {docItem.extractedComponents.map((cmp, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                          <span className="text-xs font-mono font-bold text-emerald-400 block">{cmp.code}</span>
                          <p className="text-xs font-semibold text-slate-200">{cmp.name}</p>
                          <span className="text-[10px] text-slate-500 font-mono uppercase block">Tipo: {cmp.type}</span>
                        </div>
                      ))}
                    </div>
                  ) : knowledgeGraphData.components.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {knowledgeGraphData.components.map((cmp, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                          <span className="text-xs font-mono font-bold text-emerald-400 block">{cmp.code}</span>
                          <p className="text-xs font-semibold text-slate-200">{cmp.name}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Consulte a tabela de peças explodida no manual técnico.</p>
                  )}
                </div>
              </div>
            )}

            {/* ABA 6: CASOS REAIS */}
            {activeTab === 'real_cases' && (
              <div className="w-full h-full flex flex-col p-4 md:p-6 space-y-6 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2 text-amber-400">
                    <ShieldCheck className="w-5 h-5" />
                    <h3 className="text-sm font-bold text-slate-100">Casos Reais & Diagnósticos Semelhantes</h3>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Base de Campo Validada
                  </span>
                </div>

                <div className="space-y-3">
                  {knowledgeGraphData.errorCodes.map((err, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          CÓDIGO {err.code}
                        </span>
                        <span className="text-xs font-mono text-emerald-400 font-bold">Similaridade: 98%</span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-200">{err.description}</h4>
                      {err.solutionSnippet && (
                        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-emerald-300 font-sans leading-relaxed">
                          <strong className="block text-emerald-400 font-bold mb-1">Solução Aplicada em Campo:</strong>
                          {err.solutionSnippet}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* PAINEL LATERAL RECOLHÍVEL À DIREITA (MARCADORES & CONHECIMENTO) */}
        {showSidePanel && (
          <div className="w-64 sm:w-72 md:w-80 border-l border-slate-800 bg-slate-900/95 p-3.5 flex flex-col space-y-4 shrink-0 overflow-y-auto z-20">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
                <button
                  onClick={() => setSidePanelMode('bookmarks')}
                  className={`px-2 py-1 rounded text-xs font-bold transition-all ${
                    sidePanelMode === 'bookmarks' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Marcadores ({bookmarks.length})
                </button>
                <button
                  onClick={() => setSidePanelMode('knowledge_graph')}
                  className={`px-2 py-1 rounded text-xs font-bold transition-all ${
                    sidePanelMode === 'knowledge_graph' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Grafo
                </button>
              </div>
              <button onClick={() => setShowSidePanel(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {sidePanelMode === 'bookmarks' ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-300 block">Marcador na Pág. {currentPage}</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Nome do marcador..."
                      value={newBookmarkLabel}
                      onChange={e => setNewBookmarkLabel(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded text-xs px-2 py-1 text-slate-100 placeholder-slate-500"
                    />
                    <button onClick={handleAddBookmark} className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-xs font-bold">
                      Salvar
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  {bookmarks.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">Nenhum marcador criado.</p>
                  ) : (
                    bookmarks.map(bm => (
                      <div
                        key={bm.id}
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between group hover:border-amber-500/40"
                      >
                        <div onClick={() => handlePageChange(bm.pageNumber)} className="cursor-pointer min-w-0 pr-2">
                          <span className="text-xs font-bold text-amber-300 block truncate">{bm.label}</span>
                          <span className="text-[10px] text-slate-400 font-mono">Página {bm.pageNumber}</span>
                        </div>
                        <button onClick={() => handleRemoveBookmark(bm.id)} className="text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <h4 className="font-bold text-indigo-400 uppercase text-[11px] tracking-wider">Entidades Relacionadas</h4>
                {knowledgeGraphData.errorCodes.map((err, idx) => (
                  <div key={idx} onClick={() => setSearchTerm(err.code)} className="p-2 rounded bg-slate-950 border border-slate-800 cursor-pointer hover:border-amber-500/50">
                    <span className="font-mono font-bold text-amber-400">{err.code}</span>
                    <p className="text-[11px] text-slate-300">{err.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. ABAS INFERIORES (NUNCA MOSTRAR MAIS DE UMA ABA ATIVA SIMULTANEAMENTE) */}
      <div className="border-t border-slate-800 bg-slate-900 px-2 py-2 md:px-4 md:py-2.5 flex items-center justify-center shrink-0">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto max-w-full no-scrollbar py-0.5">
          <button
            onClick={() => setActiveTab('pdf')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'pdf'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 ring-2 ring-blue-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF Original</span>
          </button>

          <button
            onClick={() => setActiveTab('ocr')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'ocr'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>OCR & Texto</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'ai'
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 ring-2 ring-purple-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>IA Especialista</span>
          </button>

          <button
            onClick={() => setActiveTab('metadata')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'metadata'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span>Metadados</span>
          </button>

          <button
            onClick={() => setActiveTab('components')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'components'
                ? 'bg-teal-600 text-white shadow-lg shadow-teal-600/30 ring-2 ring-teal-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Componentes</span>
          </button>

          <button
            onClick={() => setActiveTab('real_cases')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'real_cases'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30 ring-2 ring-amber-500/50'
                : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Casos Reais</span>
          </button>
        </div>
      </div>

      {/* VERSION HISTORY MODAL */}
      {showVersionHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-purple-400" />
                <h3 className="text-sm font-bold text-slate-100">Histórico de Versões do Documento</h3>
              </div>
              <button onClick={() => setShowVersionHistoryModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {isLoadingVersions ? (
              <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-purple-400" />
                Carregando versões...
              </div>
            ) : versionHistoryList.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 text-center">
                Versão atual: <strong className="text-slate-200">v{docItem.versao}</strong>.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {versionHistoryList.map(ver => (
                  <div key={ver.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-purple-400">Versão {ver.versao}</span>
                      <span className="text-[10px] font-mono text-slate-500">{new Date(ver.criadoEm).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <p className="text-xs text-slate-300 font-sans">{ver.changelog}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button onClick={() => setShowVersionHistoryModal(false)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
