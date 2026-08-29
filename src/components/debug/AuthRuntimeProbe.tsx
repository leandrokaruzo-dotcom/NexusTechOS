import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useApp } from '../../contexts/AppContext';
import { useIdentity } from '../../core/identity';
import { auth } from '../../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { authTrace, WriteRecord, ResolverOutputRecord } from '../../utils/authTrace';

export const AUTH_RUNTIME_PROBE_ENABLED = false;

export default function AuthRuntimeProbe() {
  if (!AUTH_RUNTIME_PROBE_ENABLED) {
    return null;
  }

  const { isAuthenticated, session } = useAuth();
  const { viewMode, activeCompanyId, userRole, loggedEmployeeId, authProfile } = useApp();
  const identity = useIdentity();

  const [minimized, setMinimized] = useState(false);
  const [copied, setCopied] = useState(false);

  const [traceLogs, setTraceLogs] = useState<string[]>([]);
  const [lastLoginClick, setLastLoginClick] = useState<string>('Nenhum');
  const [lastFirebaseAuth, setLastFirebaseAuth] = useState<string>('Nenhum');
  const [lastAuthStateChange, setLastAuthStateChange] = useState<string>('Nenhum');
  const [lastProfileResolved, setLastProfileResolved] = useState<string>('Nenhum');
  const [lastViewModeChange, setLastViewModeChange] = useState<string>('Nenhum');
  const [lastCompanyChange, setLastCompanyChange] = useState<string>('Nenhum');

  const [roleHistory, setRoleHistory] = useState<WriteRecord[]>([]);
  const [employeeHistory, setEmployeeHistory] = useState<WriteRecord[]>([]);
  const [resolverOutput, setResolverOutput] = useState<ResolverOutputRecord | null>(null);

  useEffect(() => {
    const syncTrace = () => {
      setRoleHistory([...authTrace.getRoleHistory()]);
      setEmployeeHistory([...authTrace.getEmployeeHistory()]);
      setResolverOutput(authTrace.getResolverOutput());
    };

    syncTrace();
    const unsubTrace = authTrace.subscribe(syncTrace);
    window.addEventListener('auth_trace_updated', syncTrace);

    return () => {
      unsubTrace();
      window.removeEventListener('auth_trace_updated', syncTrace);
    };
  }, []);

  const firebaseUserEmail = auth?.currentUser?.email || 'null';
  const firebaseUid = auth?.currentUser?.uid || 'null';

  const isAuth = Boolean(isAuthenticated);
  const sessActive = Boolean(session?.active);
  const sessAuth = Boolean(session?.authenticated);

  const isCurrentlyAuth = Boolean(auth?.currentUser && isAuth);
  const uiDisplayName = isCurrentlyAuth ? (authProfile?.name || 'Usuário Autenticado') : '(Nenhum - Tela de Login)';

  let currentComponent = 'LOGIN';
  if (isAuth && sessActive && sessAuth) {
    currentComponent = viewMode === 'platform_core' ? 'PLATFORM' : 'TENANT';
  }

  // Listen to window custom events or auth changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setLastFirebaseAuth(`${u.email} (uid: ${u.uid}) às ${new Date().toLocaleTimeString()}`);
      } else {
        setLastFirebaseAuth(`Desconectado às ${new Date().toLocaleTimeString()}`);
      }
      setLastAuthStateChange(`Alterado às ${new Date().toLocaleTimeString()}`);
    });

    const handleLoginClick = (e: any) => {
      setLastLoginClick(`Clique login ${e?.detail?.email || ''} às ${new Date().toLocaleTimeString()}`);
    };

    const handleProfileResolved = (e: any) => {
      if (e?.detail) {
        const d = e.detail;
        setLastProfileResolved(`${d.email || ''}\nisSuperAdmin=${d.isSuperAdmin}\ncompanyId=${d.companyId}\nrole=${d.role}`);
      }
    };

    const handleProbeEvent = (e: any) => {
      if (e?.type === 'probe_event' && e?.detail) {
        const { event, email, timestamp, details, errorName, errorCode, errorMessage } = e.detail;
        const timeStr = new Date(timestamp || Date.now()).toLocaleTimeString();
        let logText = `[${event}] ${email || ''} (${timeStr})`;
        if (details) logText += ` - ${details}`;
        if (errorCode || errorMessage) logText += ` | Error: ${errorCode || errorName || 'ERR'}: ${errorMessage}`;

        setTraceLogs((prev) => [logText, ...prev].slice(0, 15));
      }
    };

    window.addEventListener('probe_login_click', handleLoginClick);
    window.addEventListener('probe_profile_resolved', handleProfileResolved);
    window.addEventListener('probe_event', handleProbeEvent);

    return () => {
      unsub();
      window.removeEventListener('probe_login_click', handleLoginClick);
      window.removeEventListener('probe_profile_resolved', handleProfileResolved);
      window.removeEventListener('probe_event', handleProbeEvent);
    };
  }, []);

  useEffect(() => {
    setLastViewModeChange(`${viewMode} às ${new Date().toLocaleTimeString()}`);
  }, [viewMode]);

  useEffect(() => {
    setLastCompanyChange(`${activeCompanyId} às ${new Date().toLocaleTimeString()}`);
  }, [activeCompanyId]);

  const blockingConditions = [];
  if (!isAuth) blockingConditions.push('isAuthenticated = false');
  if (!sessActive) blockingConditions.push('session.active = false');
  if (!sessAuth) blockingConditions.push('session.authenticated = false');

  const getDiagnosticsText = () => {
    const roleHistoryText = roleHistory.map(r => `#${r.id} [${r.timestamp}] ${r.prevValue} -> ${r.newValue}\n  arquivo: ${r.file}\n  função: ${r.func}\n  linha: ${r.line}`).join('\n') || 'Nenhuma escrita';
    const empHistoryText = employeeHistory.map(r => `#${r.id} [${r.timestamp}] ${r.prevValue || 'null'} -> ${r.newValue || 'null'}\n  arquivo: ${r.file}\n  função: ${r.func}\n  linha: ${r.line}`).join('\n') || 'Nenhuma escrita';
    const isCurrentlyAuth = Boolean(auth?.currentUser && isAuth);
    const freshResolverText = isCurrentlyAuth && resolverOutput 
      ? `role = ${resolverOutput.role}\naccessRole = ${resolverOutput.accessRole}\nloggedEmployeeId = ${resolverOutput.loggedEmployeeId}\nuid = ${resolverOutput.uid}\nemail = ${resolverOutput.email}`
      : 'resolver = null / not resolved';

    const lastResolutionText = resolverOutput 
      ? `LAST SUCCESSFUL RESOLUTION (${resolverOutput.timestamp}):\n  email = ${resolverOutput.email}\n  role = ${resolverOutput.role}\n  uid = ${resolverOutput.uid}`
      : 'Nenhum histórico anterior';

    const uiDisplayName = isCurrentlyAuth ? (authProfile?.name || 'Usuário Autenticado') : '(Nenhum - Tela de Login)';

    const uiSourceTraceText = `=== UI IDENTITY SOURCE TRACE ===
HEADER: displayName = ${uiDisplayName}, role = ${isCurrentlyAuth ? userRole?.toUpperCase() : 'N/A'}, source = ${isCurrentlyAuth ? (authProfile ? 'authProfile (Canonical)' : 'identity.user') : 'None (Unauthenticated)'}
SESSION CARD: displayName = ${uiDisplayName}, role = ${isCurrentlyAuth ? (userRole === 'admin' ? 'Administrador' : (authProfile?.cargo || userRole)) : 'N/A'}, source = ${isCurrentlyAuth ? (authProfile ? 'authProfile (Canonical)' : 'identity.user') : 'None (Unauthenticated)'}
DASHBOARD: component = ${currentComponent}, role used = ${isCurrentlyAuth ? userRole : 'N/A'}, source = ${isCurrentlyAuth ? (authProfile ? 'authProfile (Canonical)' : 'identity.user') : 'None (Unauthenticated)'}
AUTH CONTEXT: displayName = ${uiDisplayName}, role = ${isCurrentlyAuth ? userRole : 'N/A'}
FRESH RESOLVER: ${isCurrentlyAuth ? (authProfile?.name || 'Resolved') : 'null / not resolved'}`;

    return `=== DIAGNÓSTICO LOGIN RUNTIME ===
FIREBASE USER: ${firebaseUserEmail}
FIREBASE UID: ${firebaseUid}
IS AUTHENTICATED: ${isAuth}
SESSION ACTIVE: ${sessActive}
SESSION AUTHENTICATED: ${sessAuth}
VIEW MODE: ${viewMode}
ACTIVE COMPANY: ${activeCompanyId}
USER ROLE: ${userRole}
EMPLOYEE: ${loggedEmployeeId}
CURRENT COMPONENT: ${currentComponent}

${currentComponent === 'LOGIN' ? `BLOQUEIOS ATIVOS (${blockingConditions.length}):\n` + blockingConditions.join('\n') + '\n' : ''}
${uiSourceTraceText}

CURRENT FRESH RESOLVER:
${freshResolverText}

${lastResolutionText}

ROLE WRITE HISTORY:
${roleHistoryText}

EMPLOYEE ID WRITE HISTORY:
${empHistoryText}

TRACE LOGS DE EXECUÇÃO:
${traceLogs.join('\n') || 'Nenhum trace log'}

EVENTOS DE RENDER:
LAST LOGIN CLICK: ${lastLoginClick}
LAST FIREBASE AUTH: ${lastFirebaseAuth}
LAST AUTH STATE CHANGE: ${lastAuthStateChange}
LAST PROFILE RESOLVED: ${lastProfileResolved}
LAST VIEWMODE CHANGE: ${lastViewModeChange}
LAST COMPANY CHANGE: ${lastCompanyChange}
Timestamp: ${new Date().toISOString()}
=================================`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getDiagnosticsText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed bottom-3 right-3 z-[999999] bg-slate-900/95 text-slate-100 border border-slate-700 rounded-lg shadow-2xl p-3 max-w-sm w-80 text-xs font-mono backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-slate-700 pb-2 mb-2 font-bold text-amber-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          AUTH RUNTIME PROBE
        </span>
        <div className="flex gap-1">
          <button
            onClick={() => setMinimized(!minimized)}
            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
          >
            {minimized ? 'Expandir' : 'Minimizar'}
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="space-y-1.5 overflow-y-auto max-h-96 pr-1">
          <div className="bg-slate-950 p-2 rounded border border-slate-800 space-y-1">
            <div><span className="text-slate-400">FIREBASE USER:</span> <span className="text-emerald-300 font-semibold">{firebaseUserEmail}</span></div>
            <div><span className="text-slate-400">FIREBASE UID:</span> <span className="text-slate-300">{firebaseUid}</span></div>
            <div><span className="text-slate-400">IS AUTHENTICATED:</span> <span className={isAuth ? 'text-emerald-400' : 'text-rose-400'}>{String(isAuth)}</span></div>
            <div><span className="text-slate-400">SESSION ACTIVE:</span> <span className={sessActive ? 'text-emerald-400' : 'text-rose-400'}>{String(sessActive)}</span></div>
            <div><span className="text-slate-400">SESSION AUTHENTICATED:</span> <span className={sessAuth ? 'text-emerald-400' : 'text-rose-400'}>{String(sessAuth)}</span></div>
            <div><span className="text-slate-400">VIEW MODE:</span> <span className="text-indigo-300">{viewMode}</span></div>
            <div><span className="text-slate-400">ACTIVE COMPANY:</span> <span className="text-amber-300">{activeCompanyId}</span></div>
            <div><span className="text-slate-400">USER ROLE:</span> <span className="text-slate-300">{userRole}</span></div>
            <div><span className="text-slate-400">EMPLOYEE:</span> <span className="text-slate-300">{loggedEmployeeId || 'null'}</span></div>
            <div><span className="text-slate-400">CURRENT COMPONENT:</span> <span className="text-amber-400 font-bold px-1 py-0.5 bg-amber-950/60 rounded border border-amber-800/50">{currentComponent}</span></div>
          </div>

          {/* UI IDENTITY SOURCE TRACE */}
          <div className="bg-slate-950 p-2 rounded border border-cyan-900/60 space-y-1 text-[10px]">
            <div className="text-cyan-400 font-semibold border-b border-cyan-900/50 pb-0.5 mb-1">UI IDENTITY SOURCE TRACE</div>
            <div><span className="text-slate-400">HEADER:</span> <span className="text-white font-bold">{isCurrentlyAuth ? (authProfile?.name || 'Usuário Autenticado') : '(Nenhum - Tela de Login)'}</span> ({isCurrentlyAuth ? userRole : 'N/A'})</div>
            <div><span className="text-slate-400">SESSION CARD:</span> <span className="text-white font-bold">{isCurrentlyAuth ? (authProfile?.name || 'Usuário Autenticado') : '(Nenhum - Tela de Login)'}</span> ({isCurrentlyAuth ? (userRole === 'admin' ? 'Administrador' : userRole) : 'N/A'})</div>
            <div><span className="text-slate-400">DASHBOARD:</span> <span className="text-amber-300">{currentComponent}</span> (Role: {isCurrentlyAuth ? userRole : 'N/A'})</div>
            <div><span className="text-slate-400">AUTH CONTEXT:</span> <span className="text-emerald-300">{isCurrentlyAuth ? (authProfile?.name || 'Usuário Autenticado') : 'null'}</span></div>
            <div><span className="text-slate-400">RESOLVER:</span> <span className="text-indigo-300">{isCurrentlyAuth ? (authProfile?.name || 'Resolved') : 'resolver = null / not resolved'}</span></div>
          </div>

          {/* RESOLVER OUTPUT PANEL */}
          <div className="bg-slate-950 p-2 rounded border border-indigo-900/60 space-y-1 text-[11px]">
            <div className="text-indigo-400 font-semibold border-b border-indigo-900/50 pb-0.5 mb-1 text-[10px]">
              {isCurrentlyAuth ? 'FRESH RESOLVER OUTPUT (ACTIVE)' : 'RESOLVER STATUS (UNAUTHENTICATED)'}
            </div>
            {isCurrentlyAuth && resolverOutput ? (
              <div className="space-y-0.5 text-indigo-200 text-[10px]">
                <div><span className="text-slate-400">TIME:</span> {resolverOutput.timestamp}</div>
                <div><span className="text-slate-400">EMAIL:</span> {resolverOutput.email}</div>
                <div><span className="text-slate-400">ROLE:</span> <span className="text-amber-300 font-bold">{resolverOutput.role}</span></div>
                <div><span className="text-slate-400">ACCESS ROLE:</span> {resolverOutput.accessRole || 'n/a'}</div>
                <div><span className="text-slate-400">LOGGED EMPLOYEE ID:</span> <span className="text-emerald-300 font-bold">{resolverOutput.loggedEmployeeId}</span></div>
                <div><span className="text-slate-400">AUTH UID:</span> {resolverOutput.uid}</div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-amber-400 font-bold text-[10px]">resolver = null / not resolved</div>
                {resolverOutput && (
                  <div className="text-slate-500 text-[9px] pt-1 border-t border-slate-800">
                    LAST SUCCESSFUL RESOLUTION ({resolverOutput.timestamp}):
                    <div>email = {resolverOutput.email}</div>
                    <div>role = {resolverOutput.role}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ROLE WRITE HISTORY */}
          <div className="bg-slate-950 p-2 rounded border border-amber-900/60 space-y-1 text-[11px]">
            <div className="text-amber-400 font-semibold border-b border-amber-900/50 pb-0.5 mb-1 text-[10px]">ROLE WRITE HISTORY</div>
            {roleHistory.length === 0 ? (
              <div className="text-slate-500 italic text-[10px]">Nenhuma escrita de role gravada</div>
            ) : (
              roleHistory.slice(0, 5).map((rec) => (
                <div key={rec.id} className="border-b border-slate-900 pb-1 mb-1 text-[10px]">
                  <div className="text-amber-300 font-bold">#{rec.id} [{rec.timestamp}]</div>
                  <div><span className="text-rose-400">{rec.prevValue}</span> &rarr; <span className="text-emerald-400 font-bold">{rec.newValue}</span></div>
                  <div className="text-slate-400">arquivo: {rec.file}</div>
                  <div className="text-slate-400">função: {rec.func}</div>
                  <div className="text-slate-400">linha: {rec.line}</div>
                </div>
              ))
            )}
          </div>

          {/* EMPLOYEE ID WRITE HISTORY */}
          <div className="bg-slate-950 p-2 rounded border border-emerald-900/60 space-y-1 text-[11px]">
            <div className="text-emerald-400 font-semibold border-b border-emerald-900/50 pb-0.5 mb-1 text-[10px]">EMPLOYEE ID WRITE HISTORY</div>
            {employeeHistory.length === 0 ? (
              <div className="text-slate-500 italic text-[10px]">Nenhuma escrita de employeeId gravada</div>
            ) : (
              employeeHistory.slice(0, 5).map((rec) => (
                <div key={rec.id} className="border-b border-slate-900 pb-1 mb-1 text-[10px]">
                  <div className="text-emerald-300 font-bold">#{rec.id} [{rec.timestamp}]</div>
                  <div><span className="text-rose-400">{rec.prevValue || 'null'}</span> &rarr; <span className="text-emerald-400 font-bold">{rec.newValue || 'null'}</span></div>
                  <div className="text-slate-400">arquivo: {rec.file}</div>
                  <div className="text-slate-400">função: {rec.func}</div>
                  <div className="text-slate-400">linha: {rec.line}</div>
                </div>
              ))
            )}
          </div>

          {currentComponent === 'LOGIN' && blockingConditions.length > 0 && (
            <div className="bg-rose-950/80 border border-rose-800/80 p-2 rounded text-[11px] text-rose-200">
              <div className="font-semibold text-rose-400 mb-0.5">CONDIÇÕES BLOQUEANDO:</div>
              {blockingConditions.map((cond, idx) => (
                <div key={idx}>• {cond}</div>
              ))}
            </div>
          )}

          <div className="bg-slate-950 p-2 rounded border border-slate-800 space-y-1 text-[11px]">
            <div className="text-slate-400 font-semibold border-b border-slate-800 pb-0.5 mb-1 text-[10px]">TRACE D3 LOGS (FLUXO REAL)</div>
            {traceLogs.length === 0 ? (
              <div className="text-slate-500 italic">Nenhum evento de trace até o momento</div>
            ) : (
              traceLogs.map((log, idx) => (
                <div key={idx} className="text-amber-200/90 font-mono text-[10px] break-all border-b border-slate-900/50 pb-0.5">{log}</div>
              ))
            )}
          </div>

          <div className="bg-slate-950 p-2 rounded border border-slate-800 space-y-1 text-[11px]">
            <div className="text-slate-400 font-semibold border-b border-slate-800 pb-0.5 mb-1 text-[10px]">ÚLTIMOS EVENTOS</div>
            <div><span className="text-slate-500">LOGIN CLICK:</span> {lastLoginClick}</div>
            <div><span className="text-slate-500">FIREBASE AUTH:</span> {lastFirebaseAuth}</div>
            <div><span className="text-slate-500">AUTH STATE:</span> {lastAuthStateChange}</div>
            <div className="whitespace-pre-wrap"><span className="text-slate-500">PROFILE RESOLVED:</span> {lastProfileResolved}</div>
            <div><span className="text-slate-500">VIEWMODE:</span> {lastViewModeChange}</div>
            <div><span className="text-slate-500">COMPANY:</span> {lastCompanyChange}</div>
          </div>

          <button
            onClick={handleCopy}
            className="w-full mt-2 py-1.5 px-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold rounded shadow transition-colors text-center"
          >
            {copied ? '✓ DIAGNÓSTICO COPIADO!' : 'COPIAR DIAGNÓSTICO'}
          </button>
        </div>
      )}
    </div>
  );
}
