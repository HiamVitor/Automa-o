import React, { useEffect, useState } from 'react';
import {
  Plus,
  Key,
  ExternalLink,
  Copy,
  Pencil,
  Trash2,
  X,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { decryptVaultSecret, encryptVaultSecret } from '../utils/crypto';
import type { AdminUser, PersonalCredential } from '../types';

interface SenhasPessoaisTabProps {
  senhasPessoaisList: PersonalCredential[];
  currentAdmin: AdminUser | null;
  onSaveSenhasPessoais: (next: PersonalCredential[]) => void;
  onCopy: (text: string) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const SenhasPessoaisTab: React.FC<SenhasPessoaisTabProps> = ({
  senhasPessoaisList,
  currentAdmin,
  onSaveSenhasPessoais,
  onCopy,
  onRequestConfirm,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [servico, setServico] = useState('');
  const [url, setUrl] = useState('');
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [decryptedMap, setDecryptedMap] = useState<Record<number, string>>({});
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});

  const minhasSenhas = currentAdmin
    ? senhasPessoaisList.filter((item) => item.userLogin === currentAdmin.login)
    : [];

  useEffect(() => {
    let active = true;
    const scope = currentAdmin?.login || 'default';
    Promise.all(
      minhasSenhas.map(async (item) => {
        const plain = await decryptVaultSecret(item.senha, scope);
        return [item.id, plain] as const;
      })
    ).then((pairs) => {
      if (!active) return;
      const map: Record<number, string> = {};
      for (const [id, plain] of pairs) {
        map[id] = plain;
      }
      setDecryptedMap(map);
    });
    return () => {
      active = false;
    };
  }, [senhasPessoaisList, currentAdmin]);

  const openAdd = () => {
    if (!currentAdmin) {
      onNotify('Efetue login primeiro.', 'error');
      return;
    }
    setEditingId(null);
    setServico('');
    setUrl('');
    setLogin('');
    setSenha('');
    setModalOpen(true);
  };

  const openEdit = async (item: PersonalCredential) => {
    const scope = currentAdmin?.login || 'default';
    const plain = decryptedMap[item.id] ?? (await decryptVaultSecret(item.senha, scope));
    setEditingId(item.id);
    setServico(item.servico);
    setUrl(item.url || '');
    setLogin(item.login);
    setSenha(plain);
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    onRequestConfirm('Deseja realmente remover esta credencial?', () => {
      onSaveSenhasPessoais(senhasPessoaisList.filter((p) => p.id !== id));
      onNotify('Credencial removida.', 'info');
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin) return;

    const encryptedPass = await encryptVaultSecret(
      senha.trim(),
      currentAdmin.login
    );

    if (editingId !== null) {
      const updated = senhasPessoaisList.map((p) =>
        p.id === editingId && p.userLogin === currentAdmin.login
          ? {
              ...p,
              servico: servico.trim(),
              url: url.trim(),
              login: login.trim(),
              senha: encryptedPass,
            }
          : p
      );
      onSaveSenhasPessoais(updated);
      onNotify('Credencial criptografada e atualizada com sucesso!', 'success');
    } else {
      const nova: PersonalCredential = {
        id: Date.now(),
        userLogin: currentAdmin.login,
        servico: servico.trim(),
        url: url.trim(),
        login: login.trim(),
        senha: encryptedPass,
      };
      onSaveSenhasPessoais([...senhasPessoaisList, nova]);
      onNotify('Credencial adicionada ao cofre criptografado!', 'success');
    }

    setModalOpen(false);
  };

  const toggleReveal = (id: number) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="space-y-6 sm:space-y-8">
      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap justify-between items-center gap-4">
        <div className="min-w-0">
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-purple-400 font-bold inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Cofre Pessoal Criptografado</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Senhas e Contas Pessoais
          </h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="bg-purple-600 hover:bg-purple-500 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl transition shadow-lg shadow-purple-600/20 flex items-center space-x-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar Credencial</span>
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
        {!currentAdmin ? (
          <div className="col-span-full bg-slate-900/60 border border-slate-800 p-8 rounded-2xl text-center text-slate-400">
            <p className="text-white">
              Faça login com a sua conta para ver as suas senhas pessoais.
            </p>
          </div>
        ) : minhasSenhas.length === 0 ? (
          <div className="col-span-full bg-slate-900/60 border border-slate-800 p-8 rounded-2xl text-center text-slate-400">
            <p className="text-white">Nenhuma credencial pessoal encontrada.</p>
          </div>
        ) : (
          minhasSenhas.map((item) => {
            const plainPass = decryptedMap[item.id] ?? '••••••••';
            const isRevealed = Boolean(revealedIds[item.id]);
            return (
              <div
                key={item.id}
                className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4"
              >
                <div className="flex justify-between items-start border-b border-slate-800 pb-3 gap-2">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Key className="w-4 h-4 text-purple-400 shrink-0" />
                      <span className="truncate">{item.servico}</span>
                    </h3>
                    {item.url && /^https?:\/\//i.test(item.url) && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-400 hover:underline inline-flex items-center gap-1 mt-1 truncate max-w-full"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.url}</span>
                      </a>
                    )}
                  </div>
                  <div className="flex items-center space-x-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void openEdit(item)}
                      className="text-amber-400 hover:text-amber-300 p-2 text-xs cursor-pointer"
                      title="Editar"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="text-rose-400 hover:text-rose-300 p-2 text-xs cursor-pointer"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2 text-xs">
                  <div className="bg-slate-900 p-2.5 rounded-lg flex justify-between items-center gap-2 border border-slate-800">
                    <span className="text-slate-400 truncate">
                      Login: <strong className="text-white">{item.login}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy(item.login)}
                      className="text-slate-400 hover:text-purple-400 shrink-0 cursor-pointer"
                      title="Copiar"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="bg-slate-900 p-2.5 rounded-lg flex justify-between items-center gap-2 border border-slate-800">
                    <span className="text-slate-400 truncate">
                      Senha:{' '}
                      <strong className="text-white font-mono">
                        {isRevealed ? plainPass : '••••••••'}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleReveal(item.id)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        title={isRevealed ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {isRevealed ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopy(plainPass)}
                        className="text-slate-400 hover:text-purple-400 cursor-pointer"
                        title="Copiar senha"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL ADICIONAR / EDITAR SENHA PESSOAL */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {editingId !== null ? (
                  <>
                    <Pencil className="w-5 h-5 text-amber-400" />
                    <span>Editar Credencial Pessoal</span>
                  </>
                ) : (
                  <>
                    <Key className="w-5 h-5 text-purple-400" />
                    <span>Nova Credencial Pessoal</span>
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Serviço / Site / App
                </label>
                <input
                  type="text"
                  required
                  value={servico}
                  onChange={(e) => setServico(e.target.value)}
                  placeholder="Ex: GitHub, Banco, E-mail..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  URL (Link Opcional)
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://exemplo.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Utilizador / Login / E-mail
                </label>
                <input
                  type="text"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Ex: utilizador"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Senha (será criptografada na nuvem)
                </label>
                <input
                  type="text"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite ou gere a senha"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition shadow-lg shadow-purple-600/20 cursor-pointer"
                >
                  Salvar Credencial
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
