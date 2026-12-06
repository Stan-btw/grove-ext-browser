import React, { useEffect, useState } from 'react';
import { Check, Fingerprint, KeyRound, Lock, Plus, Settings } from 'lucide-react';
import type { KeychainEntry, VaultStatus } from '../../ui/browserBridge';

interface KeychainPopoverProps {
  host: string;
  onClose: () => void;
  onOpenPreferences: () => void;
  onShowHud?: (msg: string) => void;
}

export function KeychainPopover({
  host,
  onClose,
  onOpenPreferences,
  onShowHud,
}: KeychainPopoverProps) {
  const [entries, setEntries] = useState<KeychainEntry[]>([]);
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      window.grove.browser?.keychainList?.(host).catch(() => []),
      window.grove.browser?.keychainStatus?.().catch(() => null),
    ])
      .then(([list, status]) => {
        if (!active) return;
        setEntries(Array.isArray(list) ? list : []);
        setVaultStatus(status ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [host]);

  const handleAutofill = async (entry: KeychainEntry) => {
    setBusy(entry.account);
    setFeedback(null);
    try {
      const filled = await window.grove.browser?.keychainAutofillActive?.(
        entry.server,
        entry.account
      );
      if (filled) {
        onShowHud?.(`Identifiants remplis (${entry.account})`);
        onClose();
      } else {
        setFeedback('Aucun champ de connexion détecté sur cette page.');
      }
    } catch (err) {
      setFeedback(typeof err === 'string' ? err : 'Remplissage impossible.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveFromPage = async () => {
    setBusy('save');
    setFeedback(null);
    try {
      const saved = await window.grove.browser?.keychainSaveFromActive?.();
      if (saved) {
        onShowHud?.(`Enregistré dans le coffre (${saved.account})`);
        onClose();
      }
    } catch (err) {
      setFeedback(
        typeof err === 'string'
          ? err
          : 'Saisissez votre identifiant et mot de passe dans la page avant de sauvegarder.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleLock = async () => {
    const next = await window.grove.browser?.keychainLock?.();
    if (next) setVaultStatus(next);
  };

  const needsTouchId = vaultStatus ? !vaultStatus.unlocked && vaultStatus.touch_id_available : false;

  return (
    <div
      className="absolute right-0 top-full mt-1.5 z-50 w-76 rounded-xl border border-border/80 bg-popover/95 p-3 text-popover-foreground shadow-2xl backdrop-blur-md space-y-2.5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <KeyRound size={13} className="text-muted-foreground shrink-0" />
          <span className="text-xs font-semibold truncate">{host}</span>
        </div>
        {vaultStatus?.unlocked ? (
          <button
            type="button"
            onClick={() => void handleLock()}
            title="Verrouiller le coffre"
            className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
          >
            <Lock size={10} />
            <span>Verrouiller</span>
          </button>
        ) : vaultStatus?.touch_id_available ? (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Fingerprint size={11} />
            <span>Touch ID</span>
          </span>
        ) : null}
      </div>

      {loading ? (
        <p className="text-[11px] text-muted-foreground py-1">Recherche des identifiants…</p>
      ) : entries.length === 0 ? (
        <p className="text-[11px] text-muted-foreground py-1">
          Aucun identifiant enregistré pour ce site.
        </p>
      ) : (
        <div className="space-y-1 max-h-48 overflow-y-auto">
          {entries.map((entry) => (
            <button
              key={`${entry.server}:${entry.account}`}
              type="button"
              disabled={busy !== null}
              onClick={() => void handleAutofill(entry)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/50 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent cursor-pointer disabled:opacity-40"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{entry.account}</p>
                {entry.server !== host && (
                  <p className="truncate text-[10px] text-muted-foreground">{entry.server}</p>
                )}
              </div>
              <span className="flex items-center gap-1 shrink-0 text-[10px] text-muted-foreground">
                {busy === entry.account ? (
                  '…'
                ) : (
                  <>
                    {needsTouchId && <Fingerprint size={11} />}
                    <span>Remplir</span>
                  </>
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] text-muted-foreground">
          {feedback}
        </p>
      )}

      <div className="pt-1.5 border-t border-border/60 flex flex-col gap-1">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleSaveFromPage()}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-accent cursor-pointer disabled:opacity-40"
        >
          {busy === 'save' ? <Check size={12} /> : <Plus size={12} />}
          <span>Enregistrer le formulaire actuel</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPreferences();
          }}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
        >
          <Settings size={12} />
          <span>Gérer / Importer des mots de passe…</span>
        </button>
      </div>
    </div>
  );
}
