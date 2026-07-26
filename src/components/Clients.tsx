import React, { useState, useEffect } from 'react';
import { Client, Receipt, TechnicalVisit } from '../types';
import { initAuth, googleSignIn, logout } from '../firebase';
import NavigationModal from './NavigationModal';
import { formatBRPhone } from '../utils';

// Import subcomponents
import { ClientsHeader, ClientsSearch } from './clients/ClientsFilters';
import ClientsForm from './clients/ClientsForm';
import ClientsTable from './clients/ClientsTable';
import ClientsDeleteModal from './clients/ClientsDeleteModal';
import ClientsHistoryModal from './clients/ClientsHistoryModal';
import ClientsImportModal from './clients/ClientsImportModal';

const normalizeString = (str: string) => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

interface ClientsProps {
  clients: Client[];
  onAddClient: (client: Omit<Client, 'id' | 'createdAt'>) => void;
  onUpdateClient: (client: Client) => void;
  onDeleteClient: (id: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  receipts?: Receipt[];
  visits?: TechnicalVisit[];
}

export default function Clients({
  clients,
  onAddClient,
  onUpdateClient,
  onDeleteClient,
  onShowNotification,
  receipts = [],
  visits = [],
}: ClientsProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [clientToDelete, setClientToDelete] = useState<string | null>(null);

  // Client History Modal State
  const [selectedHistoryClient, setSelectedHistoryClient] = useState<Client | null>(null);

  // Navigation Modal State
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalClientName, setNavModalClientName] = useState('');
  const [navModalAddress, setNavModalAddress] = useState('');

  // Google Contacts States
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleContacts, setGoogleContacts] = useState<{ name: string; phone: string; email: string; address: string; document: string }[]>([]);
  const [isFetchingGoogle, setIsFetchingGoogle] = useState(false);

  // Listen to Google Auth on mount and session changes
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        // Automatically fetch contacts when authenticated
        handleLoadGoogleContacts(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setGoogleContacts([]);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLoadGoogleContacts = async (token: string) => {
    setIsFetchingGoogle(true);
    try {
      let connectionsParsed: any[] = [];
      try {
        const res = await fetch('https://people.googleapis.com/v1/people/me/connections?personFields=names,phoneNumbers,emailAddresses&pageSize=1000', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 401) {
          console.warn('Google Access Token has expired.');
          await logout();
          setGoogleUser(null);
          setGoogleToken(null);
          setGoogleContacts([]);
          onShowNotification('Sua sessão do Google expirou por segurança. Por favor, conecte novamente.', 'error');
          return [];
        }
        if (res.ok) {
          const data = await res.json();
          const connections = data.connections || [];
          connectionsParsed = connections.map((conn: any) => {
            const name = conn.names?.[0]?.displayName || '';
            const phoneRaw = conn.phoneNumbers?.[0]?.value || '';
            const email = conn.emailAddresses?.[0]?.value || '';
            return {
              name,
              phone: formatBRPhone(phoneRaw),
              email,
              address: '',
              document: ''
            };
          }).filter((c: any) => c.name);
        } else {
          console.warn('Erro ao carregar conexões da API Google:', res.statusText);
        }
      } catch (e) {
        console.error('Falha ao buscar conexões:', e);
      }

      let otherParsed: any[] = [];
      try {
        const resOther = await fetch('https://people.googleapis.com/v1/otherContacts?readMask=names,phoneNumbers,emailAddresses&pageSize=1000', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resOther.status === 401) {
          console.warn('Google Access Token has expired.');
          await logout();
          setGoogleUser(null);
          setGoogleToken(null);
          setGoogleContacts([]);
          onShowNotification('Sua sessão do Google expirou por segurança. Por favor, conecte novamente.', 'error');
          return [];
        }
        if (resOther.ok) {
          const data = await resOther.json();
          const otherContacts = data.otherContacts || [];
          otherParsed = otherContacts.map((conn: any) => {
            const name = conn.names?.[0]?.displayName || '';
            const phoneRaw = conn.phoneNumbers?.[0]?.value || '';
            const email = conn.emailAddresses?.[0]?.value || '';
            return {
              name,
              phone: formatBRPhone(phoneRaw),
              email,
              address: '',
              document: ''
            };
          }).filter((c: any) => c.name);
        } else {
          console.warn('Erro ao carregar outros contatos da API Google:', resOther.statusText);
        }
      } catch (e) {
        console.error('Falha ao buscar outros contatos:', e);
      }

      // Merge and De-duplicate by name and normalized phone or email
      const mergedMap = new Map<string, any>();
      [...connectionsParsed, ...otherParsed].forEach((c) => {
        const key = `${c.name.toLowerCase().trim()}_${(c.phone || '').replace(/\D/g, '')}_${(c.email || '').toLowerCase().trim()}`;
        if (!mergedMap.has(key)) {
          mergedMap.set(key, c);
        }
      });

      const parsed = Array.from(mergedMap.values());
      setGoogleContacts(parsed);
      return parsed;
    } catch (err: any) {
      console.error(err);
      return [];
    } finally {
      setIsFetchingGoogle(false);
    }
  };

  const handleGoogleConnect = async () => {
    const isIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (isIframe) {
      onShowNotification('Limitação de iframe: Por favor, clique no ícone "Abrir em Nova Aba" (canto superior direito) para fazer login com o Google!', 'error');
      return;
    }
    setIsFetchingGoogle(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        const fetched = await handleLoadGoogleContacts(res.accessToken);
        onShowNotification(`Conta Google conectada! ${fetched.length} contatos sincronizados.`, 'success');
      }
    } catch (err: any) {
      console.error(err);
      if (err?.code === 'auth/unauthorized-domain' || (err?.message && err.message.includes('unauthorized-domain'))) {
        onShowNotification('Domínio não autorizado no Firebase! Por favor, adicione este link atual nas configurações do seu Firebase Console (Authentication -> Configurações -> Domínios Autorizados).', 'error');
      } else if (err?.code === 'auth/popup-blocked' || (err?.message && err.message.includes('popup-closed-by-user'))) {
        onShowNotification('O pop-up de login do Google foi bloqueado pelo navegador ou fechado antes de concluir.', 'error');
      } else {
        onShowNotification(`Falha ao conectar com o Google: ${err?.message || 'Tente novamente.'}`, 'error');
      }
    } finally {
      setIsFetchingGoogle(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    try {
      await logout();
      setGoogleUser(null);
      setGoogleToken(null);
      setGoogleContacts([]);
      onShowNotification('Conta Google desconectada.', 'success');
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleOpenNavigation = (clientName: string, address: string) => {
    setNavModalClientName(clientName);
    setNavModalAddress(address);
    setNavModalOpen(true);
  };

  // Import modal toggle
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const handleOpenCreate = () => {
    setEditingClient(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (client: Client) => {
    setEditingClient(client);
    setIsFormOpen(true);
  };

  const filteredClients = clients.filter(c => {
    const q = normalizeString(searchTerm);
    return (
      normalizeString(c.name).includes(q) ||
      c.document.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Header and top controls */}
      <ClientsHeader
        isFormOpen={isFormOpen}
        onOpenCreate={handleOpenCreate}
        onOpenImport={() => setIsImportModalOpen(true)}
      />

      {/* Form Editor */}
      {isFormOpen && (
        <ClientsForm
          editingClient={editingClient}
          onAddClient={onAddClient}
          onUpdateClient={onUpdateClient}
          onCancel={() => setIsFormOpen(false)}
          onShowNotification={onShowNotification}
          googleUser={googleUser}
          googleToken={googleToken}
          googleContacts={googleContacts}
          isFetchingGoogle={isFetchingGoogle}
          onGoogleConnect={handleGoogleConnect}
          onGoogleDisconnect={handleGoogleDisconnect}
        />
      )}

      {/* Filter and listings */}
      {!isFormOpen && (
        <div className="space-y-4">
          <ClientsSearch
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
          />

          <ClientsTable
            clients={filteredClients}
            onOpenEdit={handleOpenEdit}
            onDelete={setClientToDelete}
            onOpenHistory={setSelectedHistoryClient}
            onOpenNavigation={handleOpenNavigation}
          />
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      <ClientsDeleteModal
        isOpen={clientToDelete !== null}
        onClose={() => setClientToDelete(null)}
        onConfirm={() => {
          if (clientToDelete) {
            onDeleteClient(clientToDelete);
            onShowNotification('Cliente excluído do sistema.', 'success');
            setClientToDelete(null);
          }
        }}
      />

      {/* Import Contacts Modal */}
      <ClientsImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onAddClient={onAddClient}
        onShowNotification={onShowNotification}
        googleUser={googleUser}
        googleToken={googleToken}
        googleContacts={googleContacts}
        isFetchingGoogle={isFetchingGoogle}
        onGoogleConnect={handleGoogleConnect}
        onGoogleDisconnect={handleGoogleDisconnect}
        onLoadGoogleContacts={handleLoadGoogleContacts}
      />

      {/* History Modal */}
      <ClientsHistoryModal
        client={selectedHistoryClient}
        receipts={receipts}
        visits={visits}
        onClose={() => setSelectedHistoryClient(null)}
      />

      {/* Navigation Modal */}
      <NavigationModal
        isOpen={navModalOpen}
        onClose={() => setNavModalOpen(false)}
        clientName={navModalClientName}
        address={navModalAddress}
      />
    </div>
  );
}
