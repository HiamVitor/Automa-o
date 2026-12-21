import React, { useRef, useState } from 'react';
import {
  UserPlus,
  Users,
  Shield,
  Pencil,
  Trash2,
  X,
  Download,
  Upload,
  HardDrive,
  Server,
  RefreshCw,
  RotateCcw,
  Trash,
} from 'lucide-react';
import { hashAdminPassword, isHashedPassword } from '../utils/crypto';
import {
  getApiBaseUrl,
  getApiBaseUrlOverride,
  setApiBaseUrlOverride,
  testApiConnection,
} from '../utils/api';
import { PERMISSION_TAB_OPTIONS } from '../data/defaultTravelData';
import type { AdminUser, TabId, TrashItem } from '../types';

interface AdministradorTabProps {
  adminsList: AdminUser[];
  currentAdmin: AdminUser | null;
  trashItems: TrashItem[];
  onRestoreTrashItem: (trashId: string) => void;
  onDeleteTrashItem: (trashId: string) => void;
  onEmptyTrash: () => void;
  onSaveAdmins: (nextAdmins: AdminUser[], updatedCurrent?: AdminUser) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const AdministradorTab: React.FC<AdministradorTabProps> = ({
  adminsList,
  currentAdmin,
  trashItems,
  onRestoreTrashItem,
  onDeleteTrashItem,
  onEmptyTrash,
  onSaveAdmins,
  onExportBackup,
  onImportBackup,
  onRequestConfirm,
  onNotify,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [vip, setVip] = useState(false);
  const [restrictTabs, setRestrictTabs] = useState(false);
  const [allowedTabs, setAllowedTabs] = useState<TabId[]>([]);
  const [apiUrlInput, setApiUrlInput] = useState(() => getApiBaseUrlOverride() || getApiBaseUrl());
  const [testingApi, setTestingApi] = useState(false);
  const [activeApiBase, setActiveApiBase] = useState(() => getApiBaseUrl());

  const isVip = Boolean(currentAdmin && currentAdmin.vip === true);

  const openAdd = () => {
    if (!isVip) {
      onNotify('Acesso negado! Apenas administradores VIP.', 'error');
      return;
    }
    setEditingId(null);
    setNome('');
    setLogin('');
    setSenha('');
    setVip(false);
    setRestrictTabs(false);
    setAllowedTabs(['automacao', 'tv', 'compras', 'tarefas', 'viagens']);
    setModalMode('add');
  };

  const openEdit = (adm: AdminUser) => {
    if (!isVip) {
      onNotify('Acesso negado! Apenas administradores VIP.', 'error');
      return;
    }
    setEditingId(adm.id);
    setNome(adm.nome);
    setLogin(adm.login);
    setSenha('');
    setVip(adm.vip);
    const hasCustom = Array.isArray(adm.allowedTabs);
    setRestrictTabs(hasCustom);
    setAllowedTabs(
      hasCustom
        ? adm.allowedTabs!
        : PERMISSION_TAB_OPTIONS.map((t) => t.id)
    );
    setModalMode('edit');
  };

  const toggleAllowedTab = (tabId: TabId) => {
    setAllowedTabs((prev) =>
      prev.includes(tabId) ? prev.filter((id) => id !== tabId) : [...prev, tabId]
    );
  };

  const handleDelete = (id: number) => {
    if (!isVip) return;
    onRequestConfirm('Deseja realmente remover este administrador?', () => {
      onSaveAdmins(adminsList.filter((a) => a.id !== id));
      onNotify('Administrador removido.', 'info');
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVip) return;

    const trimmedPass = senha.trim();

    const computedAllowedTabs = !vip && restrictTabs ? allowedTabs : undefined;

    if (modalMode === 'add') {
      const hashed = await hashAdminPassword(trimmedPass);
      const novo: AdminUser = {
        id: Date.now(),
        nome: nome.trim(),
        login: login.trim(),
        senha: hashed,
        vip,
        ...(computedAllowedTabs !== undefined ? { allowedTabs: computedAllowedTabs } : {}),
      };
      onSaveAdmins([...adminsList, novo]);
      onNotify('Morador / Administrador cadastrado!', 'success');
    } else if (modalMode === 'edit' && editingId !== null) {
      const existing = adminsList.find((a) => a.id === editingId);
      const finalPass = trimmedPass
        ? await hashAdminPassword(trimmedPass)
        : existing
          ? isHashedPassword(existing.senha)
            ? existing.senha
            : await hashAdminPassword(existing.senha)
          : '';

      let updatedSelf: AdminUser | undefined;
      const updated = adminsList.map((a) => {
        if (a.id !== editingId) return a;
        const edited: AdminUser = {
          ...a,
          nome: nome.trim(),
          login: login.trim(),
          senha: finalPass,
          vip,
        };
        if (computedAllowedTabs !== undefined) {
          edited.allowedTabs = computedAllowedTabs;
        } else {
          delete edited.allowedTabs;
        }
        if (currentAdmin && currentAdmin.id === a.id) {
          updatedSelf = edited;
        }
        return edited;
      });
      onSaveAdmins(updated, updatedSelf);
      onNotify('Permissões e dados atualizados!', 'success');
    }

    setModalMode(null);
  };

  return (
    <section className="space-y-6 sm:space-y-8">
      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap justify-between items-center gap-4">
        <div className="min-w-0">
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-blue-400 font-bold">
            Painel de Controlo
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Administração do Sistema
          </h2>
        </div>

        {isVip && (
          <button
            type="button"
            onClick={openAdd}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg shadow-blue-600/20 flex items-center space-x-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Adicionar Administrador</span>
          </button>
        )}
      </header>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-5 sm:space-y-6">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <Users className="w-5 h-5 text-blue-400" />
          <span>Administradores Registados</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {adminsList.map((adm) => (
            <div
              key={adm.id}
              className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                  <Shield className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>{adm.nome}</span>
                  <span
                    className={`text-[11px] font-semibold uppercase ${
                      adm.vip ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    · {adm.vip ? 'VIP' : 'Normal'}
                  </span>
                  {isHashedPassword(adm.senha) && (
                    <span className="text-[10px] rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 font-semibold">
                      Hash SHA-256
                    </span>
                  )}
                </h4>
                <p className="text-xs text-slate-400">
                  Login: <span className="text-slate-200">{adm.login}</span>
                </p>
                {!adm.vip && Array.isArray(adm.allowedTabs) && (
                  <p className="text-[11px] text-cyan-300/90">
                    Abas liberadas: {adm.allowedTabs.length === 0 ? 'Apenas Início' : adm.allowedTabs.length}
                  </p>
                )}
              </div>

              {isVip && (
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(adm)}
                    className="text-amber-400 hover:text-amber-300 p-2 text-xs cursor-pointer"
                    title="Editar"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(adm.id)}
                    className="text-rose-400 hover:text-rose-300 p-2 text-xs cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* LIXEIRA E RECUPERAÇÃO DE ITENS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Trash className="w-5 h-5 text-rose-400 shrink-0" />
              <span>Lixeira ({trashItems.length})</span>
            </h3>
            <p className="text-xs text-slate-400">
              Itens excluídos em Compras, Tarefas, Contas, Senhas, TV, Recados, Viagens ou Datas ficam guardados aqui para recuperação.
            </p>
          </div>
          {trashItems.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onRequestConfirm(
                  'Deseja esvaziar a Lixeira permanentemente? Esta ação não poderá ser desfeita.',
                  onEmptyTrash
                )
              }
              className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
            >
              Esvaziar lixeira
            </button>
          )}
        </div>

        {trashItems.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-4 text-xs text-slate-500 text-center">
            A lixeira está vazia.
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {trashItems.map((entry) => (
              <div
                key={entry.id}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                      {entry.entityLabel}
                    </span>
                    <span className="text-slate-500 text-[10px]">{entry.deletedAt}</span>
                  </div>
                  <p className="text-sm font-semibold text-white truncate mt-0.5">
                    {entry.itemName}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestoreTrashItem(entry.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrashItem(entry.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer"
                    title="Excluir definitivamente"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* BACKUP LOCAL (JSON) */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>Backup dos Dados (JSON)</span>
          </h3>
          <p className="text-xs text-slate-400 max-w-xl">
            Exporte uma cópia completa de filmes, séries, animes, compras, tarefas, saúde, contas e dispositivos para restaurar quando precisar — ideal enquanto estiver em Modo Local.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                onNotify('Arquivo de backup muito grande (máximo 5 MB).', 'error');
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                const content = typeof reader.result === 'string' ? reader.result : '';
                if (!content) {
                  onNotify('Não foi possível ler o arquivo selecionado.', 'error');
                  return;
                }
                onRequestConfirm(
                  'Restaurar este backup substituirá os dados atuais deste dispositivo. Deseja continuar?',
                  () => onImportBackup(content)
                );
              };
              reader.onerror = () => {
                onNotify('Erro ao abrir o arquivo de backup.', 'error');
              };
              reader.readAsText(file);
            }}
          />
          <button
            type="button"
            onClick={onExportBackup}
            className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar backup</span>
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Importar backup</span>
          </button>
        </div>
      </div>

      {/* SERVIDOR DA API (GITHUB / ACESSO EXTERNO) */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Server className="w-5 h-5 text-indigo-400 shrink-0" />
              <span>Servidor da API (GitHub / Acesso Externo)</span>
            </h3>
            <p className="text-xs text-slate-400 max-w-2xl">
              Quando este app estiver hospedado como site estático (ex.: GitHub Pages), informe a URL HTTPS do servidor publicado aqui para manter funcionando a busca de Filmes/Séries/Animes e os webhooks da Automação. Deixe vazio para usar o mesmo servidor.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 shrink-0 max-w-full truncate">
            Ativo: {activeApiBase || 'mesmo servidor'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            disabled={!isVip}
            placeholder="https://seu-app-publicado.run.app"
            className="flex-1 bg-slate-950 border border-slate-800 disabled:opacity-60 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-indigo-500"
          />
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isVip && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const saved = setApiBaseUrlOverride(apiUrlInput);
                    if (!saved.ok) {
                      onNotify(
                        'Informe uma URL válida começando com https:// (ou deixe vazio para o servidor local).',
                        'error'
                      );
                      return;
                    }
                    setActiveApiBase(getApiBaseUrl());
                    setApiUrlInput(saved.value || getApiBaseUrl());
                    onNotify(
                      saved.value
                        ? `Servidor da API definido para ${saved.value}`
                        : 'Usando o mesmo servidor da página.',
                      'success'
                    );
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap"
                >
                  Salvar URL
                </button>
                {getApiBaseUrlOverride() && (
                  <button
                    type="button"
                    onClick={() => {
                      setApiBaseUrlOverride('');
                      const fallback = getApiBaseUrl();
                      setActiveApiBase(fallback);
                      setApiUrlInput(fallback);
                      onNotify('Configuração resetada para o padrão.', 'info');
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Usar padrão
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              disabled={testingApi}
              onClick={async () => {
                setTestingApi(true);
                try {
                  const res = await testApiConnection(apiUrlInput);
                  onNotify(res.message, res.ok ? 'success' : 'error');
                } finally {
                  setTestingApi(false);
                }
              }}
              className="bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-cyan-400 border border-slate-700 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${testingApi ? 'animate-spin' : ''}`} />
              <span>{testingApi ? 'Testando...' : 'Testar conexão'}</span>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Dica: no servidor aqui do AI Studio, adicione a origem do seu GitHub Pages (ex.:{' '}
          <code className="text-slate-300">https://seuusuario.github.io</code>) na variável{' '}
          <code className="text-slate-300">ALLOWED_ORIGINS</code> nos Secrets.
        </p>
      </div>

      {/* MODAL CADASTRO / EDIÇÃO DE ADMIN */}
      {modalMode && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {modalMode === 'add' ? (
                  <>
                    <Shield className="w-5 h-5 text-blue-400" />
                    <span>Novo Administrador</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-5 h-5 text-amber-400" />
                    <span>Editar Administrador</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Nome / Identificação
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Administrador"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Login / Utilizador
                </label>
                <input
                  type="text"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Ex: admin"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  {modalMode === 'add'
                    ? 'Senha de Acesso (protegida por hash)'
                    : 'Nova Senha (deixe vazio para manter a atual)'}
                </label>
                <input
                  type="password"
                  required={modalMode === 'add'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder={modalMode === 'edit' ? 'Manter senha atual' : '••••••••'}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <label className="flex items-center space-x-3 bg-slate-950 border border-slate-800/80 p-3.5 rounded-xl cursor-pointer select-none hover:border-slate-700 transition">
                <input
                  type="checkbox"
                  checked={vip}
                  onChange={(e) => setVip(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-bold text-white block">
                    Definir como Administrador VIP
                  </span>
                  <span className="text-slate-400">
                    Acesso total a todas as abas e gestão de moradores.
                  </span>
                </div>
              </label>

              {!vip && (
                <div className="bg-slate-950 border border-slate-800/80 p-3.5 rounded-xl space-y-3">
                  <label className="flex items-center space-x-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={restrictTabs}
                      onChange={(e) => setRestrictTabs(e.target.checked)}
                      className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-white block">
                        Limitar abas permitidas para este morador
                      </span>
                      <span className="text-slate-400">
                        Escolha exatamente quais áreas este login pode ver.
                      </span>
                    </div>
                  </label>

                  {restrictTabs && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {PERMISSION_TAB_OPTIONS.map((opt) => {
                        const checked = allowedTabs.includes(opt.id);
                        return (
                          <label
                            key={opt.id}
                            className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                              checked
                                ? 'bg-cyan-500/10 border-cyan-500/30 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAllowedTab(opt.id)}
                              className="w-3.5 h-3.5 mt-0.5 accent-cyan-500 cursor-pointer shrink-0"
                            />
                            <span className="min-w-0">
                              <span className="font-semibold block leading-tight">{opt.label}</span>
                              <span className="text-[10px] text-slate-500 block">{opt.description}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`${
                    modalMode === 'add'
                      ? 'bg-blue-600 hover:bg-blue-500 shadow-blue-600/20'
                      : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
                  } text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition shadow-lg cursor-pointer`}
                >
                  {modalMode === 'add' ? 'Cadastrar Admin' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
