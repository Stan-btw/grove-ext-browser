import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@grove/ui';
import { Input } from '@grove/ui';
import { Label } from '../../ui/label';
import type { KeychainEntry, VaultStatus } from '../../ui/browserBridge';

export function BrowserPasswordsSection() {
  const [entries, setEntries] = useState<KeychainEntry[]>([]);
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const [newHost, setNewHost] = useState('');
  const [newAccount, setNewAccount] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, vStatus] = await Promise.all([
        window.grove.browser?.keychainList?.(),
        window.grove.browser?.keychainStatus?.(),
      ]);
      setEntries(Array.isArray(list) ? list : []);
      setVaultStatus(vStatus ?? null);
    } catch (err) {
      setStatus({
        kind: 'error',
        text:
          typeof err === 'string'
            ? err
            : err instanceof Error
              ? err.message
              : 'Impossible de lire le coffre de mots de passe.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUnlock = async () => {
    setUnlocking(true);
    setStatus(null);
    try {
      const next = await window.grove.browser?.keychainUnlock?.();
      if (next) setVaultStatus(next);
    } catch (err) {
      setStatus({
        kind: 'error',
        text: typeof err === 'string' ? err : 'Authentification Touch ID refusée.',
      });
    } finally {
      setUnlocking(false);
    }
  };

  const handleLock = async () => {
    const next = await window.grove.browser?.keychainLock?.();
    if (next) setVaultStatus(next);
    setRevealed({});
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHost.trim() || !newAccount.trim() || !newPassword) return;
    setSaving(true);
    setStatus(null);
    try {
      await window.grove.browser?.keychainSave?.(
        newHost.trim(),
        newAccount.trim(),
        newPassword
      );
      setNewHost('');
      setNewAccount('');
      setNewPassword('');
      await loadData();
      setStatus({
        kind: 'success',
        text: 'Identifiant enregistré dans le coffre chiffré Grove.',
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        text:
          typeof err === 'string'
            ? err
            : err instanceof Error
              ? err.message
              : "Erreur lors de l'enregistrement.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setStatus(null);
    try {
      const text = await file.text();
      const result = await window.grove.browser?.keychainImportCsv?.(text);
      await loadData();
      if (result) {
        const parts = [`${result.imported} importé(s)`];
        if (result.updated > 0) parts.push(`${result.updated} mis à jour`);
        if (result.skipped > 0) parts.push(`${result.skipped} ignoré(s)`);
        setStatus({
          kind: 'success',
          text: `Import CSV terminé : ${parts.join(', ')}.`,
        });
      }
    } catch (err) {
      setStatus({
        kind: 'error',
        text: typeof err === 'string' ? err : "Impossible d'importer ce fichier CSV.",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleCopyPassword = async (entry: KeychainEntry) => {
    setStatus(null);
    try {
      const pwd = await window.grove.browser?.keychainGetPassword?.(
        entry.server,
        entry.account
      );
      if (!pwd) {
        setStatus({ kind: 'error', text: 'Mot de passe introuvable dans le coffre.' });
        return;
      }
      await navigator.clipboard.writeText(pwd);
      const key = `${entry.server}:${entry.account}`;
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
      const vStatus = await window.grove.browser?.keychainStatus?.();
      if (vStatus) setVaultStatus(vStatus);
    } catch (err) {
      setStatus({
        kind: 'error',
        text: typeof err === 'string' ? err : 'Authentification refusée.',
      });
    }
  };

  const handleToggleReveal = async (entry: KeychainEntry) => {
    const key = `${entry.server}:${entry.account}`;
    if (revealed[key]) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    setStatus(null);
    try {
      const pwd = await window.grove.browser?.keychainGetPassword?.(
        entry.server,
        entry.account
      );
      if (pwd) {
        setRevealed((prev) => ({ ...prev, [key]: pwd }));
      }
      const vStatus = await window.grove.browser?.keychainStatus?.();
      if (vStatus) setVaultStatus(vStatus);
    } catch (err) {
      setStatus({
        kind: 'error',
        text: typeof err === 'string' ? err : 'Authentification refusée.',
      });
    }
  };

  const handleDelete = async (entry: KeychainEntry) => {
    if (
      !window.confirm(
        `Supprimer l'identifiant « ${entry.account} » pour ${entry.server} du coffre Grove ?`
      )
    ) {
      return;
    }
    setStatus(null);
    try {
      await window.grove.browser?.keychainDelete?.(entry.server, entry.account);
      await loadData();
    } catch (err) {
      setStatus({
        kind: 'error',
        text: typeof err === 'string' ? err : 'Impossible de supprimer cet identifiant.',
      });
    }
  };

  const q = filter.trim().toLowerCase();
  const visible = q
    ? entries.filter(
        (e) =>
          e.server.toLowerCase().includes(q) ||
          e.account.toLowerCase().includes(q) ||
          e.label.toLowerCase().includes(q)
      )
    : entries;

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-150">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Mots de passe</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Coffre-fort local chiffré (AES-256-GCM) protégé par Touch ID — déverrouillé 5 min par
            session.
          </p>
        </div>
        {vaultStatus && (
          <div className="shrink-0">
            {vaultStatus.unlocked ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5"
                onClick={() => void handleLock()}
              >
                <Lock size={12} />
                Verrouiller
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 text-xs gap-1.5"
                disabled={unlocking}
                onClick={() => void handleUnlock()}
              >
                <Fingerprint size={13} />
                {unlocking
                  ? 'Touch ID…'
                  : vaultStatus.touch_id_available
                    ? 'Déverrouiller avec Touch ID'
                    : 'Déverrouiller'}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Import CSV from Apple Passwords / Safari / Chrome / Bitwarden */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card/60 px-4 py-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-medium text-foreground">
            Importer depuis Apple Mots de passe, Chrome ou Bitwarden
          </p>
          <p className="text-[11px] text-muted-foreground">
            Dans l’app Apple Mots de passe : Fichier → Exporter tous les mots de passe… (.csv)
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => void handleImportCsv(e)}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 text-xs gap-1.5 shrink-0"
          disabled={importing}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={12} />
          {importing ? 'Import…' : 'Importer CSV'}
        </Button>
      </div>

      {status && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
            status.kind === 'error'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
              : 'border-border bg-muted/50 text-foreground'
          }`}
        >
          {status.kind === 'error' ? (
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
          ) : (
            <Check size={14} className="mt-0.5 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Add Credential Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-xl border border-border bg-card p-5 space-y-3.5 shadow-xs"
      >
        <Label className="text-xs font-semibold text-foreground">Ajouter un identifiant</Label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Input
            value={newHost}
            onChange={(e) => setNewHost(e.target.value)}
            placeholder="Site (ex. github.com)"
            className="h-8 text-xs"
          />
          <Input
            value={newAccount}
            onChange={(e) => setNewAccount(e.target.value)}
            placeholder="Identifiant ou email"
            className="h-8 text-xs"
          />
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mot de passe"
            className="h-8 text-xs"
          />
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            className="h-8 text-xs gap-1.5"
            disabled={saving || !newHost.trim() || !newAccount.trim() || !newPassword}
          >
            <Plus size={13} />
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </form>

      {/* Saved Credentials List */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-semibold text-foreground">
            Identifiants enregistrés ({entries.length})
          </Label>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                size={12}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filtrer…"
                className="h-7 w-44 pl-7 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-muted-foreground"
              disabled={loading}
              onClick={() => void loadData()}
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-muted-foreground py-2">Chargement du coffre…</p>
        ) : visible.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            {entries.length === 0
              ? 'Aucun identifiant enregistré. Importez un CSV Apple Mots de passe ou ajoutez-en un ci-dessus.'
              : 'Aucun résultat pour ce filtre.'}
          </p>
        ) : (
          <div className="divide-y divide-border/60 rounded-lg border border-border overflow-hidden">
            {visible.map((entry) => {
              const rowKey = `${entry.server}:${entry.account}`;
              const isCopied = copiedKey === rowKey;
              const revealedPwd = revealed[rowKey];
              return (
                <div
                  key={rowKey}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-background/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                      <KeyRound size={13} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">
                        {entry.server}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {entry.account}
                      </p>
                      {revealedPwd && (
                        <p className="text-[11px] font-mono text-foreground mt-0.5 select-all truncate">
                          {revealedPwd}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title={revealedPwd ? 'Masquer' : 'Afficher (Touch ID)'}
                      onClick={() => void handleToggleReveal(entry)}
                    >
                      {revealedPwd ? <EyeOff size={12} /> : <Eye size={12} />}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => void handleCopyPassword(entry)}
                    >
                      {isCopied ? <Check size={12} /> : <Copy size={12} />}
                      {isCopied ? 'Copié' : 'Copier'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      title="Supprimer du coffre"
                      onClick={() => void handleDelete(entry)}
                    >
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
