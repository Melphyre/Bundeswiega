import React, { useState, useEffect, useCallback } from 'react';
import { BRAND_COLOR } from '../constants';
import {
  getPushStatus,
  subscribeUserToPush,
  unsubscribeUserFromPush,
  sendTestPushNotification,
  PushStatus
} from '../services/pushService';

interface PushNotificationPanelProps {
  userId: string | null;
  darkMode: boolean;
  compact?: boolean;
}

export const PushNotificationPanel: React.FC<PushNotificationPanelProps> = ({
  userId,
  darkMode,
  compact = false
}) => {
  const [status, setStatus] = useState<PushStatus>({
    supported: true,
    permission: 'default',
    subscribed: false,
    endpoint: null
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const refreshStatus = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getPushStatus();
      setStatus(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus, userId]);

  const handleEnable = async () => {
    setActionLoading(true);
    setFeedback(null);
    try {
      const sub = await subscribeUserToPush(userId);
      if (!sub) {
        setFeedback({
          type: 'error',
          text: 'Berechtigung wurde nicht erteilt. Bitte erlaube Benachrichtigungen in den Browser-Einstellungen.'
        });
      } else {
        setFeedback({
          type: 'success',
          text: userId
            ? '✅ Push-Benachrichtigungen aktiviert und mit deinem Account verknüpft!'
            : '✅ Push-Benachrichtigungen für dieses Gerät (Gastmodus) aktiviert!'
        });
      }
      await refreshStatus();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Push-Benachrichtigungen konnten nicht aktiviert werden.'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDisable = async () => {
    setActionLoading(true);
    setFeedback(null);
    try {
      await unsubscribeUserFromPush();
      setFeedback({
        type: 'success',
        text: 'Push-Benachrichtigungen auf diesem Gerät deaktiviert.'
      });
      await refreshStatus();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Konnte Push-Benachrichtigungen nicht deaktivieren.'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleTest = async () => {
    setTestLoading(true);
    setFeedback(null);
    try {
      await sendTestPushNotification(userId);
      setFeedback({
        type: 'success',
        text: '✅ Test-Benachrichtigung gesendet!'
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Test-Benachrichtigung fehlgeschlagen.'
      });
    } finally {
      setTestLoading(false);
    }
  };

  const renderBadge = () => {
    if (!status.supported) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gray-500/20 text-gray-500">
          Nicht unterstützt
        </span>
      );
    }
    if (status.permission === 'denied') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-red-500/20 text-red-500">
          Blockiert
        </span>
      );
    }
    if (status.subscribed) {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-500">
          Aktiviert
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-500">
        Deaktiviert
      </span>
    );
  };

  return (
    <div
      className={`${compact ? '' : 'p-4 md:p-5 rounded-2xl border'} ${
        compact
          ? ''
          : darkMode
          ? 'bg-slate-800/60 border-slate-700'
          : 'bg-gray-50 border-gray-200'
      } space-y-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
          <i className="fas fa-bell text-[#238183]"></i>
          <span>Push-Benachrichtigungen</span>
        </h4>
        {!loading && renderBadge()}
      </div>

      <p className="text-xs opacity-75 leading-relaxed">
        Erhalte Benachrichtigungen auf diesem Gerät, wenn:
      </p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-semibold opacity-85">
        <li className="flex items-center space-x-2">
          <i className="fas fa-play-circle text-[#238183] text-[11px]"></i>
          <span>Ein Freund ein Spiel startet</span>
        </li>
        <li className="flex items-center space-x-2">
          <i className="fas fa-user-plus text-[#238183] text-[11px]"></i>
          <span>Neue Freundschaftsanfrage</span>
        </li>
        <li className="flex items-center space-x-2">
          <i className="fas fa-shield-alt text-[#238183] text-[11px]"></i>
          <span>Neue Wiegeschaft-Einladung</span>
        </li>
        <li className="flex items-center space-x-2">
          <i className="fas fa-trophy text-[#238183] text-[11px]"></i>
          <span>Zu einem Turnier hinzugefügt</span>
        </li>
      </ul>

      {!loading && status.supported && (
        <div className="text-[11px] opacity-65">
          {userId
            ? 'Status: Wird mit deinem Account verknüpft gespeichert.'
            : 'Status: Gastmodus (Abo wird für dieses Gerät ohne Account gespeichert und bei Anmeldung verknüpft).'}
        </div>
      )}

      {!loading && !status.supported && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs font-bold">
          Dieser Browser unterstützt keine Web-Push-Benachrichtigungen. Auf iOS bitte die App zuerst zum Home-Bildschirm hinzufügen.
        </div>
      )}

      {!loading && status.supported && status.permission === 'denied' && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold">
          Benachrichtigungen wurden im Browser blockiert. Bitte erlaube Benachrichtigungen in den Website-Einstellungen deines Browsers.
        </div>
      )}

      {!loading && status.supported && status.permission !== 'denied' && (
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          {!status.subscribed ? (
            <button
              type="button"
              onClick={handleEnable}
              disabled={actionLoading}
              className="flex-1 py-3 px-4 rounded-xl text-white font-black text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-50 flex items-center justify-center space-x-2"
              style={{ backgroundColor: BRAND_COLOR }}
            >
              <i className={`fas ${actionLoading ? 'fa-spinner animate-spin' : 'fa-bell'}`}></i>
              <span>{actionLoading ? 'Wird aktiviert...' : 'Benachrichtigungen aktivieren'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleTest}
                disabled={testLoading || actionLoading}
                className="flex-1 py-2.5 px-4 rounded-xl text-white font-bold text-xs cursor-pointer shadow hover:opacity-90 disabled:opacity-50 flex items-center justify-center space-x-1.5"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                <i className={`fas ${testLoading ? 'fa-spinner animate-spin' : 'fa-paper-plane'}`}></i>
                <span>{testLoading ? 'Sende...' : 'Test-Push senden'}</span>
              </button>
              <button
                type="button"
                onClick={handleDisable}
                disabled={actionLoading || testLoading}
                className="py-2.5 px-4 rounded-xl bg-red-500/10 text-red-500 border border-red-500/30 font-bold text-xs cursor-pointer hover:bg-red-500/20 disabled:opacity-50 flex items-center justify-center space-x-1.5"
              >
                <i className="fas fa-bell-slash"></i>
                <span>{actionLoading ? 'Wird deaktiviert...' : 'Deaktivieren'}</span>
              </button>
            </>
          )}
        </div>
      )}

      {feedback && (
        <p className={`text-xs font-bold ${feedback.type === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
          {feedback.text}
        </p>
      )}
    </div>
  );
};

export default PushNotificationPanel;
