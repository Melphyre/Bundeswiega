import React, { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '../supabaseClient';
import { BRAND_COLOR, GAME_MODE_META, matchesGameMode, normalizeGameMode, calculateUserModeStats, MASTER_ACHIEVEMENTS_DEFINITIONS, getAchievementMeta } from '../constants';
import AchievementBadge from './AchievementBadge';
import MonthAchievementBadge from './MonthAchievementBadge';
import { MONTHLY_STANDARD_ACHIEVEMENTS } from '../achievements/monthlyStandardWins';
import { getUnlockedTitles, getAllCatalogTitles, PLAYER_TITLES, extractProfileStats } from '../constants/titlesConfig';
import { isTestRoleUser } from '../utils/roleUtils';
import PlayerTitleBadge from './PlayerTitleBadge';
import { PlayerLevelBadge } from './PlayerLevelBadge';
import { calculateLevelFromXp } from '../utils/levelSystem';
import {
  NAME_TAG_COLORS,
  getNameTagOption,
  NAME_GLOW_OPTIONS,
  getNameGlowOption,
  NameBorderPatternId,
  isColorUnlocked,
  parseNameBg,
  NameBgColorId,
  NameBgAnimationId
} from '../constants/nameTagConfig';
import NameBgSelector from './NameBgSelector';
import NameBorderSelector from './NameBorderSelector';
import AvatarFrameSelector from './AvatarFrameSelector';
import {
  hasUnlockedAnyAvatarFrame,
  hasUnlockedAnyColumnTheme,
  hasUnlockedAnyRowTheme,
  hasUnlockedAnyNameBg,
  getUnlockedAvatarFrames,
  getAvatarFrameOption,
  getAvatarFrameClass
} from '../constants/cosmeticsConfig';
import { SurfaceBgSelector } from './SurfaceBgSelector';
import { SurfaceBackgroundLayer, getSurfaceContainerBorderStyle } from './SurfaceBackgroundLayer';
import { buildSurfaceUnlockContextFromProgress, mapLegacySurfaceTheme, parseSurfaceDesign, resolveEffectiveSurfaceDesign } from '../utils/surfaceUnlockUtils';
import { sanitizeSerializedFrame } from '../constants/frameStylesConfig';
import { PlayerNameTag } from './PlayerNameTag';
import { PlayerAvatar } from './PlayerAvatar';
import { QuestList, QuestProgress } from './QuestList';
import { getQuestEventTimestampMs, recordQuestStat } from '../utils/questEvaluator';
import { formatAchievementDate, groundAndDeduplicatePlayerAchievements } from '../utils/achievementGrounding';
import { Friend, PendingFriendRequest } from '../../types';
import { playButtonSound } from './FriendsModal';
import {
  fetchFriendsAndRequests,
  sendFriendRequest as apiSendFriendRequest,
  acceptFriendRequest as apiAcceptFriendRequest,
  rejectFriendRequest as apiRejectFriendRequest,
  removeFriend as apiRemoveFriend
} from '../services/friendService';
import WiegschaftenTab from './WiegschaftenTab';
import { StatsHistoryChartModal } from './StatsHistoryChartModal';
import { PushNotificationPanel } from './PushNotificationPanel';

interface ProfileModalProps {
  showProfileModal: boolean;
  setShowProfileModal: (show: boolean) => void;
  supabaseUser?: any;
  currentUserId?: string;
  isGuest?: boolean;
  darkMode: boolean;
  isAdmin: boolean;
  isTestUser?: boolean;
  profileTab: 'profil' | 'rekorde' | 'wiegschaften' | 'freunde' | 'einstellungen';
  setProfileTab: (tab: 'profil' | 'rekorde' | 'wiegschaften' | 'freunde' | 'einstellungen') => void;
  profileUsername: string;
  setProfileUsername: (u: string) => void;
  handleUsernameChange: () => Promise<void>;
  profileSaveState: Record<string, 'idle' | 'loading' | 'success' | 'error'>;
  setProfileSaveState: React.Dispatch<React.SetStateAction<Record<string, 'idle' | 'loading' | 'success' | 'error'>>>;
  profileSaveMessage: Record<string, string>;
  setProfileSaveMessage: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  profileEmail: string;
  setProfileEmail: (e: string) => void;
  profileNewPw: string;
  setProfileNewPw: (p: string) => void;
  profileNewPwConfirm: string;
  setProfileNewPwConfirm: (p: string) => void;
  privacyState: Record<string, boolean>;
  setPrivacyState: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  handleSavePrivacy: () => Promise<void>;
  profileLoadingSection: string | null;
  profileSaveMessageOld: { section: string; type: 'success' | 'error'; text: string } | null;
  profileStats: {
    gamesPlayed: number;
    totalSchnaepse: number;
    bestAvg: number | null;
    achievementsCount: number;
  };
  myGameData: any[];
  myAchievementsData: any[];
  recordsSubTab: string;
  setRecordsSubTab: (t: string) => void;
  recordsSortBy: 'datum' | 'avg' | 'schnaepse' | 'total';
  setRecordsSortBy: (s: 'datum' | 'avg' | 'schnaepse' | 'total') => void;
  recordsSortDir: 'asc' | 'desc';
  setRecordsSortDir: (d: 'asc' | 'desc') => void;
  friends?: Friend[];
  pendingRequests?: PendingFriendRequest[];
  friendSearchQuery?: string;
  setFriendSearchQuery?: (q: string) => void;
  friendRequestError?: string | null;
  friendRequestSuccess?: string | null;
  handleSendFriendRequest?: () => Promise<void>;
  handleAcceptFriendRequest?: (id: string) => Promise<void>;
  handleRejectFriendRequest?: (id: string) => Promise<void>;
  handleRemoveFriend?: (id: string) => Promise<void>;
  showDeleteProfileModal: boolean;
  setShowDeleteProfileModal: (show: boolean) => void;
  deleteProfileInput: string;
  setDeleteProfileInput: (inp: string) => void;
  deletingProfile: boolean;
  handleDeleteProfile: () => Promise<void>;
  refreshUserData?: () => Promise<void>;
  onSelectPlayer?: (playerName: string) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  showProfileModal,
  setShowProfileModal,
  supabaseUser,
  currentUserId: propCurrentUserId,
  isGuest = false,
  darkMode,
  isAdmin,
  isTestUser = false,
  profileTab,
  setProfileTab,
  profileUsername,
  setProfileUsername,
  handleUsernameChange,
  profileSaveState,
  profileSaveMessage,
  profileEmail,
  setProfileEmail,
  profileNewPw,
  setProfileNewPw,
  profileNewPwConfirm,
  setProfileNewPwConfirm,
  privacyState,
  setPrivacyState,
  handleSavePrivacy,
  profileLoadingSection,
  profileSaveMessageOld,
  profileStats,
  myGameData,
  myAchievementsData,
  recordsSubTab,
  onSelectPlayer,
  setRecordsSubTab,
  recordsSortBy,
  setRecordsSortBy,
  recordsSortDir,
  setRecordsSortDir,
  friends: propFriends,
  pendingRequests: propPendingRequests,
  friendSearchQuery: propFriendSearchQuery,
  setFriendSearchQuery: propSetFriendSearchQuery,
  friendRequestError: propFriendRequestError,
  friendRequestSuccess: propFriendRequestSuccess,
  handleSendFriendRequest: propHandleSendFriendRequest,
  handleAcceptFriendRequest: propHandleAcceptFriendRequest,
  handleRejectFriendRequest: propHandleRejectFriendRequest,
  handleRemoveFriend: propHandleRemoveFriend,
  showDeleteProfileModal,
  setShowDeleteProfileModal,
  deleteProfileInput,
  setDeleteProfileInput,
  deletingProfile,
  handleDeleteProfile,
  refreshUserData,
}) => {
  const effectiveUserId =
    (typeof propCurrentUserId === 'string'
      ? propCurrentUserId
      : (propCurrentUserId as any)?.id) ||
    (typeof supabaseUser === 'string'
      ? supabaseUser
      : supabaseUser?.id) ||
    '';

  const [questProgresses, setQuestProgresses] = useState<QuestProgress[]>([]);
  const [userTitles, setUserTitles] = useState<string[]>([]);
  const [loadingQuests, setLoadingQuests] = useState(false);
  const [showStatsChartModal, setShowStatsChartModal] = useState(false);
  const [isDesignExpanded, setIsDesignExpanded] = useState(false);

  const questLoadInFlightRef = React.useRef<Promise<void> | null>(null);

  const loadQuestProgress = useCallback(async () => {
    if (!effectiveUserId) return;
    if (questLoadInFlightRef.current) {
      return questLoadInFlightRef.current;
    }
    const run = (async () => {
      try {
        setLoadingQuests(true);
        // Quests ausschließlich über den zentralen Backend-Endpoint auswerten (verhindert parallele Race Conditions)
        try {
          const evalRes = await fetch('/api/users/evaluate-quests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: effectiveUserId })
          });
          if (evalRes.ok) {
            const evalJson = await evalRes.json();
            if (evalJson && Number(evalJson.xpGained) > 0 && refreshUserData) {
              await refreshUserData();
            }
          }
        } catch {
          // ignore
        }
        const res = await fetch(`/api/users/profile-data?userId=${encodeURIComponent(effectiveUserId)}`);
        if (res.ok) {
          const data = await res.json();
          const incomingQuests = Array.isArray(data.questProgress) ? data.questProgress : (Array.isArray(data.quests) ? data.quests : []);
          
          // Wenn die API Quests liefert, nutze diese, ansonsten Fallback auf Supabase
          if (incomingQuests.length > 0) {
            setQuestProgresses(incomingQuests);
          } else {
            const { data: qpData } = await supabase.from('user_quest_progress').select('*').eq('user_id', effectiveUserId);
            if (Array.isArray(qpData)) {
              setQuestProgresses(qpData);
            }
          }

          const incomingTitles = Array.isArray(data.userTitles) ? data.userTitles : (Array.isArray(data.titles) ? data.titles : []);
          if (incomingTitles.length > 0) {
            setUserTitles(incomingTitles);
          }
        } else {
          // Fallback direkt auf Supabase
          const { data: qpData } = await supabase.from('user_quest_progress').select('*').eq('user_id', effectiveUserId);
          if (Array.isArray(qpData)) {
            setQuestProgresses(qpData);
          }
        }
      } catch (e) {
        console.warn('Could not load quest progress:', e);
        try {
          const { data: qpData } = await supabase.from('user_quest_progress').select('*').eq('user_id', effectiveUserId);
          if (Array.isArray(qpData)) {
            setQuestProgresses(qpData);
          }
        } catch {
          // ignore
        }
      } finally {
        setLoadingQuests(false);
        questLoadInFlightRef.current = null;
      }
    })();
    questLoadInFlightRef.current = run;
    return run;
  }, [effectiveUserId, refreshUserData]);

  useEffect(() => {
    if (showProfileModal && effectiveUserId) {
      loadQuestProgress();
    } else if (!showProfileModal) {
      setIsDesignExpanded(false);
    }
  }, [showProfileModal, effectiveUserId, loadQuestProgress]);

  useEffect(() => {
    const handleProgressUpdate = () => {
      if (effectiveUserId) {
        loadQuestProgress();
      }
    };
    window.addEventListener('questProgressUpdated', handleProgressUpdate);
    return () => window.removeEventListener('questProgressUpdated', handleProgressUpdate);
  }, [effectiveUserId, loadQuestProgress]);
  const [localFriends, setLocalFriends] = useState<Friend[]>(propFriends || []);
  const [localPendingRequests, setLocalPendingRequests] = useState<PendingFriendRequest[]>(propPendingRequests || []);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [isFriendSearching, setIsFriendSearching] = useState(false);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [myGuildInfo, setMyGuildInfo] = useState<{ name: string; tag?: string } | null>(null);

  useEffect(() => {
    if (propFriends && propFriends.length > 0) setLocalFriends(propFriends);
  }, [propFriends]);

  useEffect(() => {
    if (propPendingRequests && propPendingRequests.length > 0) setLocalPendingRequests(propPendingRequests);
  }, [propPendingRequests]);

  const friends = localFriends;
  const pendingRequests = localPendingRequests;
  const friendSearchQuery = propFriendSearchQuery !== undefined ? propFriendSearchQuery : localSearchQuery;
  const setFriendSearchQuery = propSetFriendSearchQuery || setLocalSearchQuery;
  const friendRequestError = propFriendRequestError !== undefined ? propFriendRequestError : localError;
  const friendRequestSuccess = propFriendRequestSuccess !== undefined ? propFriendRequestSuccess : localSuccess;

  // 1. Daten sicher laden (direkt über die aktive Supabase-Session)
  const reloadFriends = useCallback(async () => {
    setFriendsLoading(true);
    try {
      // Session direkt abfragen – garantiert die vollständige 36-Zeichen-UUID!
      const { data: { session } } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      if (!currentUserId) {
        console.warn('Keine aktive Session gefunden.');
        return;
      }

      const result = await fetchFriendsAndRequests(currentUserId, { viewerIsAdmin: isAdmin });
      setLocalFriends(result.friends);
      setLocalPendingRequests(result.pendingRequests);
    } catch (err) {
      console.error('Fehler beim Laden der Freunde in ProfileModal:', err);
    } finally {
      setFriendsLoading(false);
    }
  }, [isAdmin]);

  const reloadGuildInfo = useCallback(async () => {
    if (!effectiveUserId) {
      setMyGuildInfo(null);
      return;
    }
    try {
      const res = await fetch(`/api/guilds/my-guild?userId=${encodeURIComponent(effectiveUserId)}`);
      if (!res.ok) return;
      const json = await res.json();
      if (json.inGuild && json.guild?.name) {
        setMyGuildInfo({ name: json.guild.name, tag: json.guild.tag });
      } else {
        setMyGuildInfo(null);
      }
    } catch {
      // ignore
    }
  }, [effectiveUserId]);

  // 2. useEffect sauber steuern (verhindert Request-Spam & Infinite Loop)
  useEffect(() => {
    if (showProfileModal && effectiveUserId) {
      reloadFriends();
      reloadGuildInfo();
    }
  }, [showProfileModal, effectiveUserId, profileTab, reloadFriends, reloadGuildInfo]);

  // 3. Freundschaftsanfrage senden
  const onSendFriendRequest = async () => {
    if (propHandleSendFriendRequest) {
      await propHandleSendFriendRequest();
      return;
    }
    const searchQuery = (friendSearchQuery || localSearchQuery).trim();
    if (!searchQuery) {
      setLocalError('Bitte gib einen Benutzernamen oder eine E-Mail ein.');
      return;
    }

    setLocalError(null);
    setLocalSuccess(null);
    setIsFriendSearching(true);

    try {
      // Session direkt abfragen – garantiert die vollständige 36-Zeichen-UUID!
      const { data: { session } } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id;

      if (!currentUserId) {
        setLocalError('Nicht angemeldet. Bitte melde dich erneut an.');
        return;
      }

      const res = await apiSendFriendRequest(currentUserId, searchQuery, { viewerIsAdmin: isAdmin });
      if (res.success) {
        setLocalSuccess(res.message || 'Anfrage gesendet!');
        setFriendSearchQuery('');
        setLocalSearchQuery('');
        await reloadFriends(); // Liste direkt aktualisieren
      } else {
        setLocalError(res.error || 'Anfrage konnte nicht gesendet werden.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'Fehler beim Senden');
    } finally {
      setIsFriendSearching(false);
    }
  };

  const onAcceptFriendRequest = async (id: string) => {
    if (propHandleAcceptFriendRequest) {
      await propHandleAcceptFriendRequest(id);
      await reloadFriends();
      return;
    }
    const res = await apiAcceptFriendRequest(id);
    if (res.success) await reloadFriends();
  };

  const onRejectFriendRequest = async (id: string) => {
    if (propHandleRejectFriendRequest) {
      await propHandleRejectFriendRequest(id);
      await reloadFriends();
      return;
    }
    const res = await apiRejectFriendRequest(id);
    if (res.success) await reloadFriends();
  };

  const onRemoveFriend = async (id: string) => {
    if (propHandleRemoveFriend) {
      await propHandleRemoveFriend(id);
      await reloadFriends();
      return;
    }
    const res = await apiRemoveFriend(id);
    if (res.success) await reloadFriends();
  };

  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);

  const [emailLoading, setEmailLoading] = useState(false);
  const [emailMessage, setEmailMessage] = useState<string | null>(null);

  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  const [selectedTitle, setSelectedTitle] = useState<string>('');
  const [titleLoading, setTitleLoading] = useState(false);
  const [titleMessage, setTitleMessage] = useState<string | null>(null);

  const [selectedNameBgColor, setSelectedNameBgColor] = useState<string>('none');
  const [nameBgLoading, setNameBgLoading] = useState(false);
  const [nameBgMessage, setNameBgMessage] = useState<string | null>(null);

  const [selectedNameGlow, setSelectedNameGlow] = useState<string>('none');
  const [nameGlowLoading, setNameGlowLoading] = useState(false);
  const [nameGlowMessage, setNameGlowMessage] = useState<string | null>(null);

  // Kosmetik-States (Level 5-20 Belohnungen)
  const [selectedAvatarFrame, setSelectedAvatarFrame] = useState<string>('none');
  const [avatarFrameLoading, setAvatarFrameLoading] = useState(false);
  const [avatarFrameMessage, setAvatarFrameMessage] = useState<string | null>(null);

  const [selectedColumnTheme, setSelectedColumnTheme] = useState<string>('none');
  const [columnThemeLoading, setColumnThemeLoading] = useState(false);
  const [columnThemeMessage, setColumnThemeMessage] = useState<string | null>(null);

  const [selectedRowTheme, setSelectedRowTheme] = useState<string>('none');
  const [rowThemeLoading, setRowThemeLoading] = useState(false);
  const [rowThemeMessage, setRowThemeMessage] = useState<string | null>(null);

  // Join table QR states
  const [showJoinQrModal, setShowJoinQrModal] = useState(false);
  const [joinQrValue, setJoinQrValue] = useState('');
  const [joinQrExpiry, setJoinQrExpiry] = useState<number | null>(null);
  const [joinQrRemainingSeconds, setJoinQrRemainingSeconds] = useState<number>(300);

  // Flaschengröße Filter für Standardspiel & Speedwiegen (500ml vs 0,33L)
  const [volumeFilter, setVolumeFilter] = useState<'500ml' | '0,33L'>(() => {
    if (recordsSubTab && (recordsSubTab.includes('0,33') || recordsSubTab.includes('0.33'))) {
      return '0,33L';
    }
    return '500ml';
  });

  const generateJoinQrCode = () => {
    const currentId = effectiveUserId || supabaseUser?.id;
    if (!currentId) return;
    const name = profileUsername || supabaseUser?.user_metadata?.username || supabaseUser?.email || 'Spieler';
    const expires = Date.now() + 5 * 60 * 1000;
    const avatar = supabaseUser?.user_metadata?.avatar_url || '';
    const qrPayload = {
      userId: currentId,
      userName: name,
      imageUrl: avatar || null,
      timestamp: Date.now(),
      expires,
    };
    setJoinQrValue(btoa(JSON.stringify(qrPayload)));
    setJoinQrExpiry(expires);
    setJoinQrRemainingSeconds(300);
    setShowJoinQrModal(true);
  };

  useEffect(() => {
    if (!joinQrExpiry || !showJoinQrModal) return;
    const interval = setInterval(() => {
      const diff = Math.max(0, Math.floor((joinQrExpiry - Date.now()) / 1000));
      setJoinQrRemainingSeconds(diff);
      if (diff <= 0) {
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [joinQrExpiry, showJoinQrModal]);

  useEffect(() => {
    const rawTitle = supabaseUser?.user_metadata?.title;
    if (rawTitle !== undefined) {
      const trimmed = typeof rawTitle === 'string' ? rawTitle.trim() : '';
      setSelectedTitle(trimmed && trimmed !== 'none' && trimmed.toLowerCase() !== 'kein titel' ? trimmed : '');
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_title_${supabaseUser.id}`);
      const trimmed = typeof stored === 'string' ? stored.trim() : '';
      setSelectedTitle(trimmed && trimmed !== 'none' && trimmed.toLowerCase() !== 'kein titel' ? trimmed : '');
    } else {
      setSelectedTitle('');
    }

    const bg = supabaseUser?.user_metadata?.name_bg_color || (profileStats as any)?.name_bg_color;
    if (bg) {
      setSelectedNameBgColor(bg);
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_name_bg_${supabaseUser.id}`);
      if (stored) setSelectedNameBgColor(stored);
    }

    const glow = supabaseUser?.user_metadata?.name_glow || (profileStats as any)?.name_glow;
    if (glow) {
      setSelectedNameGlow(glow);
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_name_glow_${supabaseUser.id}`);
      if (stored) setSelectedNameGlow(stored);
    }

    const frame = supabaseUser?.user_metadata?.avatar_frame || (profileStats as any)?.avatar_frame;
    if (frame) {
      setSelectedAvatarFrame(sanitizeSerializedFrame(frame));
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_avatar_frame_${supabaseUser.id}`);
      if (stored) setSelectedAvatarFrame(sanitizeSerializedFrame(stored));
    }

    const colTheme = supabaseUser?.user_metadata?.ingame_column_theme || (profileStats as any)?.ingame_column_theme;
    if (colTheme) {
      setSelectedColumnTheme(mapLegacySurfaceTheme(colTheme, 'column').key);
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_col_theme_${supabaseUser.id}`);
      if (stored) setSelectedColumnTheme(mapLegacySurfaceTheme(stored, 'column').key);
    }

    const rowTheme = supabaseUser?.user_metadata?.leaderboard_row_theme || (profileStats as any)?.leaderboard_row_theme;
    if (rowTheme) {
      setSelectedRowTheme(mapLegacySurfaceTheme(rowTheme, 'tableRow').key);
    } else if (supabaseUser?.id) {
      const stored = localStorage.getItem(`bundeswiega_user_row_theme_${supabaseUser.id}`);
      if (stored) setSelectedRowTheme(mapLegacySurfaceTheme(stored, 'tableRow').key);
    }
  }, [supabaseUser, showProfileModal, profileStats]);

  if (!showProfileModal) return null;

  const currentAvatarUrl = supabaseUser?.user_metadata?.avatar_url || '';

  const handleTitleChange = async (newTitle: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    const cleanTitle = newTitle.trim();
    setSelectedTitle(cleanTitle);
    setTitleLoading(true);
    setTitleMessage(null);

    try {
      // 1. In Supabase Auth Metadaten speichern (auth.updateUser)
      const { error: authErr } = await supabase.auth.updateUser({
        data: { title: cleanTitle }
      });
      if (authErr) throw authErr;

      // 2. In profiles Tabelle speichern (falls Spalte existiert)
      try {
        await supabase
          .from('profiles')
          .update({ title: cleanTitle, selected_title: cleanTitle })
          .eq('id', userId);
      } catch (dbErr) {
        console.warn('profiles.title update warn:', dbErr);
      }

      // 3. Im localStorage speichern
      try {
        localStorage.setItem(`bundeswiega_user_title_${userId}`, cleanTitle);
      } catch {
        // ignore
      }

      // 4. Backend API aufrufen
      try {
        await fetch('/api/users/update-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, title: cleanTitle })
        });
      } catch {
        // ignore
      }

      setTitleMessage(cleanTitle ? `✅ Titel "${cleanTitle}" erfolgreich ausgerüstet!` : '✅ Titel ausgeschaltet! Es wird kein Titel mehr angezeigt.');
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Titels:', e);
      setTitleMessage(`❌ Fehler: ${e.message || 'Titel konnte nicht gespeichert werden'}`);
    } finally {
      setTitleLoading(false);
    }
  };

  const handleNameBgSave = async (
    newColorId: NameBgColorId,
    newAnimationId: NameBgAnimationId,
    serialized: string
  ) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    setSelectedNameBgColor(serialized);
    setNameBgLoading(true);
    setNameBgMessage(null);

    try {
      // 1. Supabase Auth Metadaten aktualisieren (beinhaltet name_bg_color, bg_color, bg_animation)
      const { error: authErr } = await supabase.auth.updateUser({
        data: {
          name_bg_color: serialized,
          bg_color: newColorId,
          bg_animation: newAnimationId
        }
      });
      if (authErr) console.warn('auth updateUser name_bg_color warn:', authErr);

      // 2. Profiles Tabelle aktualisieren (versuche beide Spalten, mit Fallback auf name_bg_color)
      try {
        const { error: dbErr } = await supabase
          .from('profiles')
          .update({
            name_bg_color: serialized,
            bg_color: newColorId,
            bg_animation: newAnimationId
          })
          .eq('id', userId);

        if (dbErr) {
          // Fallback falls extra Spalten im Schema noch nicht existieren
          await supabase
            .from('profiles')
            .update({ name_bg_color: serialized })
            .eq('id', userId);
        }
      } catch (dbErr) {
        console.warn('profiles.name_bg_color update warn:', dbErr);
      }

      // 3. LocalStorage sichern
      try {
        localStorage.setItem(`bundeswiega_user_name_bg_${userId}`, serialized);
        localStorage.setItem(`bundeswiega_user_bg_color_${userId}`, newColorId);
        localStorage.setItem(`bundeswiega_user_bg_anim_${userId}`, newAnimationId);
      } catch {
        // ignore
      }

      // 4. Quest-Metrik "Erster Schliff" (l5_av_simple) client- & serverseitig aktualisieren
      const isCustomizedBg =
        (newColorId !== 'none' || newAnimationId !== 'none') &&
        serialized !== 'none' &&
        serialized !== 'none:none';
      if (isCustomizedBg) {
        recordQuestStat(userId, 'name_bg_customized_count', 1);
      }

      // 5. Backend API aufrufen
      try {
        const bgRes = await fetch('/api/users/update-name-bg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            name_bg_color: serialized,
            bg_color: newColorId,
            bg_animation: newAnimationId
          })
        });
        if (bgRes.ok) {
          const bgJson = await bgRes.json();
          if (Array.isArray(bgJson?.questProgress) && bgJson.questProgress.length > 0) {
            setQuestProgresses(bgJson.questProgress);
          }
        }
      } catch {
        // ignore
      }

      const opt = getNameTagOption(serialized);
      setNameBgMessage(`✅ Namenshintergrund "${opt.label}" erfolgreich gespeichert!`);
      if (isCustomizedBg) {
        window.dispatchEvent(new Event('questProgressUpdated'));
      }
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Namenshintergrunds:', e);
      setNameBgMessage(`❌ Fehler: ${e.message || 'Konnte Hintergrund nicht speichern'}`);
    } finally {
      setNameBgLoading(false);
    }
  };

  const handleNameBgColorChange = async (newColor: string) => {
    const parsed = parseNameBg(newColor);
    return handleNameBgSave(parsed.colorId, parsed.animationId, newColor);
  };

  const handleNameGlowChange = async (newGlow: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    setSelectedNameGlow(newGlow);
    setNameGlowLoading(true);
    setNameGlowMessage(null);

    try {
      // 1. Supabase Auth Metadaten aktualisieren
      const { error: authErr } = await supabase.auth.updateUser({
        data: { name_glow: newGlow }
      });
      if (authErr) console.warn('auth updateUser name_glow warn:', authErr);

      // 2. Profiles Tabelle aktualisieren
      try {
        await supabase
          .from('profiles')
          .update({ name_glow: newGlow })
          .eq('id', userId);
      } catch (dbErr) {
        console.warn('profiles.name_glow update warn:', dbErr);
      }

      // 3. LocalStorage sichern
      try {
        localStorage.setItem(`bundeswiega_user_name_glow_${userId}`, newGlow);
      } catch {
        // ignore
      }

      // 4. Backend API aufrufen
      try {
        const glowRes = await fetch('/api/users/update-name-glow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, name_glow: newGlow })
        });
        if (glowRes.ok) {
          const glowJson = await glowRes.json();
          if (Array.isArray(glowJson?.questProgress) && glowJson.questProgress.length > 0) {
            setQuestProgresses(glowJson.questProgress);
          }
        }
      } catch {
        // ignore
      }

      const opt = getNameGlowOption(newGlow);
      setNameGlowMessage(
        opt.patternId === 'none'
          ? '✅ Namensschild-Rahmen ausgeschaltet!'
          : `✅ Namensschild-Rahmen "${opt.label}" erfolgreich gespeichert!`
      );
      window.dispatchEvent(new Event('questProgressUpdated'));
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Namensschild-Rahmens:', e);
      setNameGlowMessage(`❌ Fehler: ${e.message || 'Konnte Rahmen nicht speichern'}`);
    } finally {
      setNameGlowLoading(false);
    }
  };

  const handleAvatarFrameChange = async (newFrame: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    setSelectedAvatarFrame(newFrame);
    setAvatarFrameLoading(true);
    setAvatarFrameMessage(null);

    try {
      // 1. Supabase Auth Metadaten
      const { error: authErr } = await supabase.auth.updateUser({
        data: { avatar_frame: newFrame }
      });
      if (authErr) console.warn('auth updateUser avatar_frame warn:', authErr);

      // 2. Profiles Tabelle
      try {
        await supabase
          .from('profiles')
          .update({ avatar_frame: newFrame })
          .eq('id', userId);
      } catch (dbErr) {
        console.warn('profiles.avatar_frame update warn:', dbErr);
      }

      // 3. LocalStorage
      try {
        localStorage.setItem(`bundeswiega_user_avatar_frame_${userId}`, newFrame);
      } catch {}

      // 4. Backend API
      try {
        const cosRes = await fetch('/api/users/update-cosmetics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, avatar_frame: newFrame })
        });
        if (cosRes.ok) {
          const cosJson = await cosRes.json();
          if (Array.isArray(cosJson?.questProgress) && cosJson.questProgress.length > 0) {
            setQuestProgresses(cosJson.questProgress);
          }
        }
      } catch {}

      const opt = getAvatarFrameOption(newFrame);
      setAvatarFrameMessage(newFrame === 'none' ? '✅ Avatar-Rahmen zurückgesetzt (Kein Rahmen).' : `✅ Avatar-Rahmen "${opt.label}" aktiviert!`);
      window.dispatchEvent(new Event('questProgressUpdated'));
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Avatar-Rahmens:', e);
      setAvatarFrameMessage(`❌ Fehler: ${e.message || 'Konnte Rahmen nicht speichern'}`);
    } finally {
      setAvatarFrameLoading(false);
    }
  };

  const handleColumnThemeChange = async (newTheme: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    setSelectedColumnTheme(newTheme);
    setColumnThemeLoading(true);
    setColumnThemeMessage(null);

    try {
      const { error: authErr } = await supabase.auth.updateUser({
        data: { ingame_column_theme: newTheme }
      });
      if (authErr) console.warn('auth updateUser ingame_column_theme warn:', authErr);

      try {
        await supabase
          .from('profiles')
          .update({ ingame_column_theme: newTheme })
          .eq('id', userId);
      } catch (dbErr) {
        console.warn('profiles.ingame_column_theme update warn:', dbErr);
      }

      try {
        localStorage.setItem(`bundeswiega_user_col_theme_${userId}`, newTheme);
      } catch {}

      try {
        await fetch('/api/users/update-cosmetics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, ingame_column_theme: newTheme })
        });
      } catch {}

      const parsedCol = parseSurfaceDesign(newTheme, 'column');
      setColumnThemeMessage(!parsedCol.isActive ? '✅ Standard-Spalte ausgewählt.' : `✅ Spielspalten-Design „${parsedCol.label}“ aktiviert!`);
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Spalten-Designs:', e);
      setColumnThemeMessage(`❌ Fehler: ${e.message || 'Konnte Design nicht speichern'}`);
    } finally {
      setColumnThemeLoading(false);
    }
  };

  const handleRowThemeChange = async (newTheme: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;

    setSelectedRowTheme(newTheme);
    setRowThemeLoading(true);
    setRowThemeMessage(null);

    try {
      const { error: authErr } = await supabase.auth.updateUser({
        data: { leaderboard_row_theme: newTheme }
      });
      if (authErr) console.warn('auth updateUser leaderboard_row_theme warn:', authErr);

      try {
        await supabase
          .from('profiles')
          .update({ leaderboard_row_theme: newTheme })
          .eq('id', userId);
      } catch (dbErr) {
        console.warn('profiles.leaderboard_row_theme update warn:', dbErr);
      }

      try {
        localStorage.setItem(`bundeswiega_user_row_theme_${userId}`, newTheme);
      } catch {}

      try {
        await fetch('/api/users/update-cosmetics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, leaderboard_row_theme: newTheme })
        });
      } catch {}

      const parsedRow = parseSurfaceDesign(newTheme, 'tableRow');
      setRowThemeMessage(!parsedRow.isActive ? '✅ Standard-Ranglistenzeile ausgewählt.' : `✅ Ranglisten-Design „${parsedRow.label}“ aktiviert!`);
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      console.error('Fehler beim Aktualisieren des Ranglisten-Designs:', e);
      setRowThemeMessage(`❌ Fehler: ${e.message || 'Konnte Design nicht speichern'}`);
    } finally {
      setRowThemeLoading(false);
    }
  };

  const handleUpdateAvatar = async (url: string) => {
    const userId = supabaseUser?.id;
    if (!userId) return;
    setAvatarLoading(true);
    setAvatarMessage(null);
    try {
      const { error: authErr } = await supabase.auth.updateUser({
        data: { avatar_url: url.trim() }
      });
      if (authErr) throw authErr;

      await supabase
        .from('profiles')
        .update({ avatar_url: url.trim() })
        .eq('id', userId);

      // Sofort optimistisch die Profilbild-Quest im State auf erledigt setzen, damit kein Reload nötig ist
      if (url.trim() && !url.includes('unknown.svg')) {
        setQuestProgresses(prev => {
          const existing = prev.find(p => p.quest_id === 'l1_profile_pic');
          if (existing) {
            return prev.map(p => p.quest_id === 'l1_profile_pic' ? { ...p, current_progress: 1, is_completed: true } : p);
          }
          return [...prev, { quest_id: 'l1_profile_pic', current_progress: 1, is_completed: true }];
        });
      }

      // Quests einmalig über den zentralen Backend-Endpoint (loadQuestProgress) auswerten
      await loadQuestProgress();

      setAvatarMessage('✅ Profilbild erfolgreich aktualisiert!');
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      setAvatarMessage(`❌ Fehler: ${e.message || 'Konnte Bild nicht speichern'}`);
    } finally {
      setAvatarLoading(false);
    }
  };

  // Datei-Upload direkt in den Supabase Storage (Bucket 'avatars')
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const userId = supabaseUser?.id;
    if (!file || !userId) return;

    if (file.size > 2 * 1024 * 1024) {
      setAvatarMessage('❌ Bild ist zu groß (max. 2 MB erlaubt)');
      return;
    }

    setAvatarLoading(true);
    setAvatarMessage('⏳ Bild wird hochgeladen...');

    try {
      const fileExt = file.name.split('.').pop() || 'jpg';
      const filePath = `${userId}/avatar_${Date.now()}.${fileExt}`;

      // 1. Datei in den Storage-Bucket 'avatars' hochladen
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // 2. Öffentliche HTTPS-URL des Bildes abrufen
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const publicUrl = urlData.publicUrl;

      // 3. Echte URL in auth.users und profiles speichern
      await handleUpdateAvatar(publicUrl);
    } catch (err: any) {
      console.error('Storage Upload Fehler:', err);
      setAvatarMessage(`❌ Upload fehlgeschlagen: ${err.message || 'Speicher-Fehler'}`);
      setAvatarLoading(false);
    } finally {
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  const handleEmailChange = async () => {
    if (!profileEmail.trim() || !supabaseUser) return;
    setEmailLoading(true);
    setEmailMessage(null);
    try {
      const { error } = await supabase.auth.updateUser({
        email: profileEmail.trim()
      });
      if (error) throw error;
      setEmailMessage('✅ Bestätigungs-E-Mail wurde gesendet! Bitte prüfe dein Postfach.');
      if (refreshUserData) await refreshUserData();
    } catch (e: any) {
      setEmailMessage(`❌ Fehler: ${e.message || 'Konnte E-Mail nicht ändern'}`);
    } finally {
      setEmailLoading(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!profileNewPw) {
      setPwMessage('❌ Bitte gib ein neues Passwort ein.');
      return;
    }
    if (profileNewPw.length < 6) {
      setPwMessage('❌ Das Passwort muss mindestens 6 Zeichen lang sein.');
      return;
    }
    if (profileNewPw !== profileNewPwConfirm) {
      setPwMessage('❌ Die Passwörter stimmen nicht überein.');
      return;
    }

    setPwLoading(true);
    setPwMessage(null);
    try {
      const { error } = await supabase.auth.updateUser({
        password: profileNewPw
      });
      if (error) throw error;
      setPwMessage('✅ Passwort erfolgreich geändert!');
      setProfileNewPw('');
      setProfileNewPwConfirm('');
    } catch (e: any) {
      setPwMessage(`❌ Fehler: ${e.message || 'Konnte Passwort nicht ändern'}`);
    } finally {
      setPwLoading(false);
    }
  };

  // Schieberegler für Flaschengröße (500ml vs 0,33L)
  const getActiveCategory = (tab: string) => {
    const l = (tab || '').toLowerCase();
    if (l.includes('standard')) return 'standard';
    if (l.includes('1v1') || l.includes('duell') || l.includes('duel')) return '1v1';
    if (l.includes('speed')) return 'speed';
    if (l.includes('team')) return 'Teamwiegen';
    if (l.includes('turnier')) return 'turnier';
    return 'alle';
  };

  const activeCategory = getActiveCategory(recordsSubTab);

  // Ermittle den effektiven Modus für Filterung & Statistik
  const effectiveGameMode = (() => {
    if (activeCategory === 'standard') {
      return volumeFilter === '0,33L' ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)';
    }
    if (activeCategory === '1v1') {
      return volumeFilter === '0,33L' ? '1v1 (0,33L)' : '1v1 (500ml)';
    }
    if (activeCategory === 'speed') {
      return volumeFilter === '0,33L' ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)';
    }
    if (activeCategory === 'Teamwiegen') {
      return 'Teamwiegen';
    }
    if (activeCategory === 'turnier') {
      return 'Turnierspiel';
    }
    return 'alle';
  })();

  // Modus-Filterung basierend auf aktuellem Reiter & Flaschengröße
  const filteredGames = (myGameData || []).filter(g => {
    if (!g) return false;
    if (effectiveGameMode === 'alle') return true;
    if (activeCategory === 'turnier') {
      const m = String(g.game_mode || g.mode || '').toLowerCase();
      return m.includes('turnier') || Boolean(g.tournament_name);
    }
    return matchesGameMode(g.game_mode, effectiveGameMode);
  });

  // Hilfsfunktionen für Speedwiegen: Score = Abstand (avg) + Zeit in Sekunden
  const isSpeedGame = (g: any): boolean => {
    const mode = String(g.game_mode || g.mode || '').toLowerCase();
    return mode.includes('speed') || g.is_speed_mode === true || (g.time_seconds !== undefined && g.time_seconds !== null && Number(g.time_seconds) > 0);
  };

  const getTimeSec = (g: any): number => {
    if (g.time_seconds !== undefined && g.time_seconds !== null && !isNaN(Number(g.time_seconds))) return Number(g.time_seconds);
    if (g.time !== undefined && g.time !== null && !isNaN(Number(g.time))) return Number(g.time);
    if (g.Time !== undefined && g.Time !== null && !isNaN(Number(g.Time))) return Number(g.Time);
    if (isSpeedGame(g) && g.schnaepse !== undefined && g.schnaepse !== null && !isNaN(Number(g.schnaepse))) return Number(g.schnaepse);
    return 0;
  };

  const getSpeedGesamtabstand = (g: any): number => {
    const avgVal = Number(g.avg) || 0;
    const timeVal = getTimeSec(g);
    const totalRaw = g.total !== undefined && g.total !== null && !isNaN(Number(g.total))
      ? Number(g.total)
      : undefined;

    if (totalRaw !== undefined && totalRaw > 0) {
      if (timeVal > 0 && Math.abs(totalRaw - (avgVal + timeVal)) < 0.1) {
        return avgVal > 0 ? avgVal : Math.max(0, totalRaw - timeVal);
      }
      return totalRaw;
    }
    return avgVal;
  };

  const getGameScore = (g: any): number => {
    const avgVal = Number(g.avg) || 0;
    if (isSpeedGame(g)) {
      const timeVal = getTimeSec(g);
      const levels = (g.levels !== undefined && g.levels !== null && !isNaN(Number(g.levels)) && Number(g.levels) > 0)
        ? Number(g.levels)
        : 1;

      const gesamtabstand = getSpeedGesamtabstand(g);
      return Math.round(((gesamtabstand / levels) + (timeVal / levels)) * 100) / 100;
    }
    if (g.total !== undefined && g.total !== null && !isNaN(Number(g.total)) && Number(g.total) > 0) {
      return Number(g.total);
    }
    const schnapsVal = Number(g.schnaepse !== undefined && g.schnaepse !== null
      ? g.schnaepse
      : (g.schnapse !== undefined && g.schnapse !== null
          ? g.schnapse
          : (g.schnaps !== undefined && g.schnaps !== null ? g.schnaps : 0))) || 0;
    return Math.round((avgVal + schnapsVal) * 100) / 100;
  };

  const sortedGames = [...filteredGames].sort((a, b) => {
    let valA: any, valB: any;
    switch (recordsSortBy) {
      case 'datum':
        valA = new Date(a.date ? a.date.split('.').reverse().join('-') : a.created_at || 0).getTime();
        valB = new Date(b.date ? b.date.split('.').reverse().join('-') : b.created_at || 0).getTime();
        break;
      case 'avg':
        valA = a.avg ?? 999;
        valB = b.avg ?? 999;
        break;
      case 'schnaepse':
        valA = isSpeedGame(a) ? getTimeSec(a) : Number(a.schnaepse ?? a.schnapse ?? a.schnaps ?? 0);
        valB = isSpeedGame(b) ? getTimeSec(b) : Number(b.schnaepse ?? b.schnapse ?? b.schnaps ?? 0);
        break;
      case 'total': {
        valA = getGameScore(a);
        valB = getGameScore(b);
        break;
      }
    }
    return recordsSortDir === 'asc' ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
  });

  // Pro-Spiel-Deduplizierung anhand echter game_results (verhindert Mehrfachzählung historischer Doppel-Einträge)
  const dedupedAchievements = groundAndDeduplicatePlayerAchievements(myAchievementsData || [], myGameData || []);

  const dynamicStats = calculateUserModeStats(
    myGameData,
    dedupedAchievements,
    supabaseUser?.id || '',
    effectiveGameMode
  );

  const formatGameDate = (g: any): string => {
    if (!g) return 'Unbekannt';
    if (g.date && String(g.date).trim()) return String(g.date).trim();
    const rawTs = g.created_at || g.unlocked_at || g.timestamp;
    if (rawTs) {
      const d = new Date(rawTs);
      if (!isNaN(d.getTime())) return d.toLocaleDateString('de-DE');
    }
    return 'Unbekannt';
  };

  const isSpeedModeView = effectiveGameMode.toLowerCase().includes('speed');
  const isStandardModeView = activeCategory === 'standard';

  const nonSpeedGamesForSchnaepse = filteredGames.filter(g => !isSpeedGame(g) && !g.disqualified);
  const schnaepseEntries = nonSpeedGamesForSchnaepse.map(g => ({
    val: Number(g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0) || 0,
    date: formatGameDate(g)
  }));
  const avgSchnaepseVal = schnaepseEntries.length > 0
    ? (schnaepseEntries.reduce((s, e) => s + e.val, 0) / schnaepseEntries.length)
    : null;
  const maxSchnaepseEntry = schnaepseEntries.length > 0
    ? schnaepseEntries.reduce((best, cur) => (cur.val > best.val ? cur : best), schnaepseEntries[0])
    : null;
  const minSchnaepseEntry = schnaepseEntries.length > 0
    ? schnaepseEntries.reduce((best, cur) => (cur.val < best.val ? cur : best), schnaepseEntries[0])
    : null;

  const speedTimeEntries = filteredGames
    .filter(g => isSpeedGame(g) && !g.disqualified)
    .map(g => ({ val: getTimeSec(g), date: formatGameDate(g) }))
    .filter(e => e.val > 0);
  const avgTimeVal = speedTimeEntries.length > 0
    ? speedTimeEntries.reduce((s, e) => s + e.val, 0) / speedTimeEntries.length
    : null;
  const bestTimeEntry = speedTimeEntries.length > 0
    ? speedTimeEntries.reduce((best, cur) => (cur.val < best.val ? cur : best), speedTimeEntries[0])
    : null;

  const getSpeedAvgDist = (g: any): number => {
    const avgVal = Number(g.avg) || 0;
    const levels = (g.levels !== undefined && g.levels !== null && !isNaN(Number(g.levels)) && Number(g.levels) > 0)
      ? Number(g.levels)
      : 1;
    const totalRaw = g.total !== undefined && g.total !== null && !isNaN(Number(g.total))
      ? Number(g.total)
      : undefined;
    if (totalRaw !== undefined && totalRaw > 0) {
      return getSpeedGesamtabstand(g) / levels;
    }
    return avgVal;
  };

  const avgEntries = filteredGames
    .filter(g => !g.disqualified && g.avg !== undefined && g.avg !== null && !isNaN(Number(g.avg)) && Number(g.avg) !== 999)
    .map(g => ({ val: isSpeedGame(g) ? getSpeedAvgDist(g) : Number(g.avg), date: formatGameDate(g) }));
  const bestAvgEntry = avgEntries.length > 0
    ? avgEntries.reduce((best, cur) => (cur.val < best.val ? cur : best), avgEntries[0])
    : null;
  const overallAvgVal = avgEntries.length > 0
    ? avgEntries.reduce((s, e) => s + e.val, 0) / avgEntries.length
    : null;

  // Modus- & Flaschengrößen-genaue Filterung der eigenen Achievements (analog zu den Spielstatistiken)
  const filteredAchievementsForMode = dedupedAchievements.filter((a: any) => {
    if (effectiveGameMode === 'alle') return true;
    const rawId = String(a.achievement_id || a.id || '').trim();
    const meta = getAchievementMeta(rawId, a);
    const resolvedId = (meta.isKnown ? meta.id : rawId).toLowerCase();
    const modeStr = String(a.game_mode || '').trim().toLowerCase();

    if (activeCategory === 'speed') {
      const isSpeedAch = resolvedId.startsWith('speed_') || modeStr.includes('speed');
      if (!isSpeedAch) return false;
      const effectiveItemMode = modeStr ? a.game_mode : 'Speedwiegen (500ml)';
      return matchesGameMode(effectiveItemMode, effectiveGameMode);
    }

    if (activeCategory === 'Teamwiegen') {
      return resolvedId.startsWith('team_') || modeStr.includes('team');
    }

    if (activeCategory === 'turnier') {
      return resolvedId.startsWith('tournament_') || modeStr.includes('turnier') || modeStr.includes('tournament');
    }

    if (activeCategory === '1v1') {
      const isDuelAch =
        resolvedId.startsWith('duel_') ||
        modeStr.includes('1v1') ||
        modeStr.includes('duell') ||
        modeStr.includes('duel');
      if (!isDuelAch) return false;
      const effectiveItemMode = modeStr ? a.game_mode : '1v1 (500ml)';
      return matchesGameMode(effectiveItemMode, effectiveGameMode);
    }

    if (activeCategory === 'standard') {
      if (
        resolvedId.startsWith('speed_') ||
        resolvedId.startsWith('team_') ||
        resolvedId.startsWith('tournament_') ||
        resolvedId.startsWith('duel_')
      ) {
        return false;
      }
      if (
        modeStr &&
        (modeStr.includes('speed') ||
          modeStr.includes('team') ||
          modeStr.includes('turnier') ||
          modeStr.includes('tournament') ||
          modeStr.includes('1v1') ||
          modeStr.includes('duell') ||
          modeStr.includes('duel'))
      ) {
        return false;
      }
      const effectiveItemMode = modeStr ? a.game_mode : 'Standardspiel (500ml)';
      return matchesGameMode(effectiveItemMode, effectiveGameMode);
    }

    return true;
  });

  const totalEntries = filteredGames
    .filter(g => !g.disqualified && Number(g.avg) !== 999)
    .map(g => ({ val: getGameScore(g), date: formatGameDate(g) }))
    .filter(e => !isNaN(e.val) && e.val >= 0);
  const avgTotalVal = totalEntries.length > 0
    ? totalEntries.reduce((s, e) => s + e.val, 0) / totalEntries.length
    : null;
  const bestTotalEntry = totalEntries.length > 0
    ? totalEntries.reduce((best, cur) => (cur.val < best.val ? cur : best), totalEntries[0])
    : null;

  const parseGermanDateMs = (dateStr: string): number => {
    const parts = String(dateStr || '').split('.');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        return new Date(y, m - 1, d).getTime();
      }
    }
    return 0;
  };

  const groupedBadges = (() => {
    const map = new Map<string, {
      key: string;
      icon: string;
      rarity: string;
      title: string;
      description: string;
      count: number;
      dateCounts: Map<string, number>;
    }>();

    dedupedAchievements.forEach((ach: any) => {
      if (!ach) return;
      const rawId = String(ach.achievement_id || ach.id || '').trim();
      const meta = getAchievementMeta(rawId, ach);
      const groupKey = meta.id || rawId || 'unknown_badge';
      const dateStr = formatAchievementDate(ach.date, ach.created_at || ach.unlocked_at || ach.timestamp) || 'Unbekannt';

      let entry = map.get(groupKey);
      if (!entry) {
        entry = {
          key: groupKey,
          icon: meta.icon,
          rarity: meta.rarity,
          title: meta.title,
          description: meta.description,
          count: 0,
          dateCounts: new Map<string, number>()
        };
        map.set(groupKey, entry);
      }
      entry.count += 1;
      entry.dateCounts.set(dateStr, (entry.dateCounts.get(dateStr) || 0) + 1);
    });

    return Array.from(map.values())
      .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.title.localeCompare(b.title, 'de')))
      .map(item => ({
        key: item.key,
        icon: item.icon,
        rarity: item.rarity,
        title: item.title,
        description: item.description,
        count: item.count,
        dates: Array.from(item.dateCounts.entries())
          .map(([date, count]) => ({ date, count }))
          .sort((a, b) => parseGermanDateMs(b.date) - parseGermanDateMs(a.date))
      }));
  })();

  // Zusammengefasste Subtab-Liste
  const modeSubTabs = [
    { key: 'alle', icon: GAME_MODE_META.all.emoji, label: GAME_MODE_META.all.label },
    { key: 'standard', icon: GAME_MODE_META.standard.emoji, label: GAME_MODE_META.standard.label },
    { key: '1v1', icon: GAME_MODE_META.duel.emoji, label: GAME_MODE_META.duel.shortLabel },
    { key: 'speed', icon: GAME_MODE_META.speed.emoji, label: GAME_MODE_META.speed.label },
    { key: 'Teamwiegen', icon: GAME_MODE_META.team.emoji, label: GAME_MODE_META.team.label },
    { key: 'turnier', icon: GAME_MODE_META.tournament.emoji, label: GAME_MODE_META.tournament.label }
  ];

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
      <div className="fixed inset-0 z-[700] flex items-center justify-center p-3 md:p-6 animate-in fade-in">
        <div
          className={`bw-modal-surface rounded-3xl max-w-3xl w-full shadow-2xl flex flex-col max-h-[92dvh] border-2 ${
            darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-gray-900'
          }`}
        >
          {/* Header */}
          <div className="flex items-start sm:items-center justify-between gap-3 p-5 md:p-6 pt-8 md:pt-8 pb-4 border-b border-gray-500/20 flex-shrink-0">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="shrink-0 py-1 px-0.5">
                <PlayerAvatar
                  url={currentAvatarUrl}
                  name={supabaseUser?.user_metadata?.username || 'Avatar'}
                  avatar_frame={selectedAvatarFrame}
                  className="w-11 h-11 border-2 shadow-sm"
                  style={{ borderColor: BRAND_COLOR }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg md:text-xl font-black flex items-center flex-wrap gap-2 pt-2.5">
                  <PlayerNameTag
                    name={supabaseUser?.user_metadata?.username || supabaseUser?.email || 'Mein Profil'}
                    colorKey={selectedNameBgColor}
                    glowKey={selectedNameGlow}
                    className="px-2.5 py-0.5 max-w-full"
                  />
                  {selectedTitle && <PlayerTitleBadge title={selectedTitle} size="md" />}
                  <PlayerLevelBadge level={extractProfileStats(profileStats).level} isGuest={isGuest || !supabaseUser?.id} size="sm" />
                  {isAdmin && <span className={`text-xs px-2 py-0.5 rounded-full border ${darkMode ? 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30' : 'text-amber-700 bg-amber-50 border-amber-300'}`}>👑 Admin</span>}
                  {(!isGuest && !!supabaseUser?.id && (isTestUser || isTestRoleUser(supabaseUser) || isTestRoleUser(profileStats))) && (
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${darkMode ? 'text-cyan-400 bg-cyan-500/10 border-cyan-400/30' : 'text-cyan-700 bg-cyan-50 border-cyan-300'}`}>🧪 Test-Vollzugriff</span>
                  )}
                </h3>
                <p className="text-xs opacity-60 truncate mt-0.5">{supabaseUser?.email}</p>
              </div>
            </div>
            <button
              onClick={() => {
                playButtonSound();
                setShowProfileModal(false);
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-lg"
            >
              ✕
            </button>
          </div>

          {/* Tabs Navigation */}
          <div className={`w-full border-b flex-shrink-0 px-2 py-2 sm:px-4 sm:py-2.5 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-gray-50/80 border-gray-200'
          }`}>
            <div className="flex items-center justify-between md:justify-start gap-1 md:gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5">
              {[
                { key: 'profil' as const, icon: '👤', label: 'Mein Profil', count: undefined, badge: false },
                { key: 'rekorde' as const, icon: '🎮', label: 'Meine Spiele', count: myGameData.length, badge: false },
                { key: 'wiegschaften' as const, icon: '🏰', label: 'Wiegschaften', count: undefined, badge: false },
                {
                  key: 'freunde' as const,
                  icon: '👥',
                  label: 'Freunde',
                  count: friends.length + (pendingRequests.length > 0 ? ` (${pendingRequests.length} neu)` : ''),
                  badge: pendingRequests.length > 0
                },
                { key: 'einstellungen' as const, icon: '⚙️', label: 'Einstellungen', count: undefined, badge: false }
              ].map(tab => {
                const isActive = profileTab === tab.key;
                const fullLabel = `${tab.icon} ${tab.label}${tab.count !== undefined ? (typeof tab.count === 'string' ? ` ${tab.count}` : ` (${tab.count})`) : ''}`;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      playButtonSound();
                      setProfileTab(tab.key);
                    }}
                    title={!isActive ? fullLabel : undefined}
                    className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg transition-all text-xs md:text-sm font-semibold relative group shrink-0 select-none cursor-pointer ${
                      isActive
                        ? (darkMode 
                            ? 'bg-teal-950 text-teal-400 border border-teal-800/60 shadow-md font-bold' 
                            : 'bg-teal-50 text-teal-700 border border-teal-300 shadow-sm font-bold')
                        : (darkMode 
                            ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent' 
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 border border-transparent')
                    }`}
                  >
                    {/* Icon & optionaler Badgedot für mobile Ansicht */}
                    <span className="relative text-base md:text-sm shrink-0 inline-flex items-center justify-center">
                      <span>{tab.icon}</span>
                      {!isActive && tab.badge && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse md:hidden" />
                      )}
                    </span>

                    {/* Text nur anzeigen, wenn Tab aktiv ist ODER auf größeren Bildschirmen */}
                    <span className={`${isActive ? 'inline' : 'hidden md:inline'}`}>
                      {tab.label}
                    </span>

                    {/* Zähler / Count */}
                    {tab.count !== undefined && (
                      <span className={`text-[11px] opacity-75 font-mono ${isActive ? 'inline' : 'hidden md:inline'}`}>
                        {typeof tab.count === 'string' ? tab.count : `(${tab.count})`}
                      </span>
                    )}

                    {/* Optionaler Custom Tooltip für Mobile bei inaktiven Tabs */}
                    {!isActive && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block group-active:block px-2 py-1 bg-slate-950 text-slate-200 text-xs rounded shadow-lg border border-slate-700 whitespace-nowrap z-50 md:hidden pointer-events-none">
                        {tab.label}
                        {tab.count !== undefined && (
                          <span className="ml-1 opacity-70 font-mono">
                            {typeof tab.count === 'string' ? tab.count : `(${tab.count})`}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-40 space-y-6">
            {/* TAB 1: PROFIL */}
            {profileTab === 'profil' && (
              <div className="space-y-6">
                {/* 📱 AN SPIEL PER QR CODE TEILNEHMEN (GANZ OBEN) */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                      <i className="fas fa-qrcode text-[#238183]"></i>
                      <span>Live-Spiel / Turniertisch</span>
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400">
                      Check-in
                    </span>
                  </div>
                  <p className="text-xs opacity-70">
                    Lass deinen QR-Code vom Host oder Spielleiter scannen, um ohne Eintippen direkt mit deinem Profil am Spiel/Tisch teilzunehmen.
                  </p>
                  <button
                    type="button"
                    onClick={generateJoinQrCode}
                    className="w-full py-3.5 px-4 rounded-xl text-white font-black text-xs md:text-sm shadow-md hover:opacity-90 transition-all transform active:scale-98 flex items-center justify-center space-x-2 cursor-pointer"
                    style={{ backgroundColor: BRAND_COLOR }}
                  >
                    <i className="fas fa-qrcode text-base"></i>
                    <span>an Spiel per QR Code teilnehmen</span>
                  </button>
                </div>

                {/* Profilbild */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-4`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-camera text-[#238183]"></i>
                    <span>Profilbild (Avatar)</span>
                  </h4>
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <PlayerAvatar
                      url={currentAvatarUrl}
                      name={profileUsername || 'Avatar'}
                      avatar_frame={selectedAvatarFrame}
                      className="w-20 h-20 border-2 shadow"
                      style={{ borderColor: BRAND_COLOR }}
                    />
                    <div className="flex-1 space-y-2 w-full">
                      <div className="flex flex-wrap gap-2 items-center">
                        <label className="px-4 py-2 rounded-xl text-xs font-bold bg-[#238183] text-white cursor-pointer hover:opacity-90">
                          <span>Bild hochladen</span>
                          <input type="file" accept="image/*" onChange={handleAvatarFileChange} className="hidden" />
                        </label>
                        {currentAvatarUrl && (
                          <button type="button" onClick={() => handleUpdateAvatar('')} className="px-3 py-2 rounded-xl text-xs font-bold border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer">
                            Entfernen
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="url"
                          value={avatarUrlInput}
                          onChange={e => setAvatarUrlInput(e.target.value)}
                          placeholder="Oder Bild-URL einfügen"
                          className={`flex-1 p-2 rounded-xl border text-xs ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                        />
                        <button
                          type="button"
                          onClick={() => { if (avatarUrlInput.trim()) handleUpdateAvatar(avatarUrlInput.trim()); }}
                          disabled={!avatarUrlInput.trim() || avatarLoading}
                          className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-700 text-white hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
                        >
                          URL setzen
                        </button>
                      </div>
                      {avatarMessage && <p className={`text-xs font-bold ${avatarMessage.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>{avatarMessage}</p>}
                    </div>
                  </div>
                </div>

                {/* Aktiver Spielertitel */}
                {(() => {
                  const isUserGuest = isGuest || !supabaseUser?.id;
                  const effectiveIsTestUser = !isUserGuest && Boolean(
                    isTestUser || isTestRoleUser(supabaseUser) || isTestRoleUser(profileStats)
                  );
                  const allCatalogTitles = getAllCatalogTitles();
                  const unlockedTitles = getUnlockedTitles(profileStats, { isTestUser: effectiveIsTestUser });
                  return (
                    <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                          <i className="fas fa-crown text-[#238183]"></i>
                          <span>Aktiver Titel</span>
                        </h4>
                        {selectedTitle && (
                          <PlayerTitleBadge title={selectedTitle} size="md" />
                        )}
                      </div>

                      <p className="text-xs opacity-70">
                        {effectiveIsTestUser
                          ? '🧪 Test-Vollzugriff aktiv: Alle Spielertitel sind sofort auswählbar und ausrüstbar:'
                          : 'Wähle deinen angezeigten Titel. Noch nicht freigeschaltete Titel werden erst sichtbar, wenn du die jeweiligen Spielziele erreicht hast:'}
                      </p>

                      <div className="space-y-2">
                        <select
                          value={selectedTitle || ''}
                          onChange={(e) => handleTitleChange(e.target.value)}
                          disabled={titleLoading}
                          className={`w-full p-3 rounded-xl border-2 font-bold text-sm cursor-pointer transition-all ${
                            darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'
                          }`}
                        >
                          <option value="">🚫 Kein Titel (Titel ausschalten)</option>
                          {unlockedTitles.map((t) => (
                            <option key={t.id} value={t.name}>
                              {t.icon} {t.name} ({t.description})
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center justify-between text-[11px] opacity-60 px-1 pt-1 flex-wrap gap-1">
                          <span>
                            Freigeschaltet: <strong className="text-emerald-500">{unlockedTitles.length}</strong> von {allCatalogTitles.length || PLAYER_TITLES.length} Titeln
                          </span>
                          <span>{titleLoading ? 'Speichere Titel...' : (selectedTitle ? 'Wird in Ranglisten & Profil angezeigt' : 'Kein Titel aktiv')}</span>
                        </div>
                      </div>

                      {titleMessage && (
                        <p className={`text-xs font-bold ${titleMessage.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>
                          {titleMessage}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Sektion: Design & Anpassen (Namenshintergrund-System) - erst ab Level 2 oder Test-Vollzugriff, nicht für Gäste */}
                {(() => {
                  const stats = extractProfileStats(profileStats);
                  const levelInfo = calculateLevelFromXp(stats.xp);
                  const isUserGuest = isGuest || !supabaseUser?.id;
                  const effectiveIsTestUser = !isUserGuest && Boolean(
                    isTestUser || isTestRoleUser(supabaseUser) || isTestRoleUser(profileStats)
                  );
                  const isUnlocked = levelInfo.level >= 2 || effectiveIsTestUser;

                  // Wenn der Nutzer auf Level 1 (ohne Test-Rolle) ist ODER ein Gast-Spieler ist:
                  // Blende den gesamten Block (inkl. Vorschau, Buttons und Banner) VOLLSTÄNDIG aus.
                  if (!isUnlocked || isUserGuest) {
                    return null;
                  }

                  const currentName = profileUsername || supabaseUser?.user_metadata?.username || supabaseUser?.email || 'Spieler';
                  const userUnlockedColors: string[] = (() => {
                    try {
                      const s = localStorage.getItem(`bundeswiega_user_unlocked_colors_${effectiveUserId || supabaseUser?.id}`);
                      return s ? JSON.parse(s) : [];
                    } catch {
                      return [];
                    }
                  })();

                  const userUnlockedPatterns: string[] = (() => {
                    try {
                      const s = localStorage.getItem(`bundeswiega_user_unlocked_patterns_${effectiveUserId || supabaseUser?.id}`);
                      return s ? JSON.parse(s) : [];
                    } catch {
                      return [];
                    }
                  })();

                  const userUnlockedAvatarFrames: string[] = (() => {
                    try {
                      const s = localStorage.getItem(`bundeswiega_user_unlocked_avatar_frames_${effectiveUserId || supabaseUser?.id}`);
                      return s ? JSON.parse(s) : [];
                    } catch {
                      return [];
                    }
                  })();

                  const completedQuestIds = questProgresses.filter(qp => qp.is_completed).map(qp => qp.quest_id);

                  const qpAch50 = questProgresses.find(qp => qp.quest_id === 'l2_50_achievements');
                  const ach50StartMs = qpAch50?.created_at ? getQuestEventTimestampMs({ created_at: qpAch50.created_at }) : null;
                  const totalAchievementsCount = qpAch50
                    ? (qpAch50.is_completed
                        ? 50
                        : Math.max(
                            Number(qpAch50.current_progress || 0),
                            ach50StartMs !== null
                              ? dedupedAchievements.filter((a: any) => {
                                  if (a.unlocked === false || a.is_unlocked === false) return false;
                                  const ts = getQuestEventTimestampMs(a);
                                  return ts !== null && ts >= ach50StartMs;
                                }).length
                              : 0
                          ))
                    : 0;
                  if (qpAch50 && totalAchievementsCount >= 50 && !completedQuestIds.includes('l2_50_achievements')) {
                    completedQuestIds.push('l2_50_achievements');
                  }

                  const qpStdWins = questProgresses.find(qp => qp.quest_id === 'l2_5_wins_standard');
                  const stdWinsStartMs = qpStdWins?.created_at ? getQuestEventTimestampMs({ created_at: qpStdWins.created_at }) : null;
                  const standardWinsCount = qpStdWins
                    ? (qpStdWins.is_completed
                        ? 5
                        : Math.max(
                            Number(qpStdWins.current_progress || 0),
                            stdWinsStartMs !== null
                              ? (myGameData || []).filter((g: any) => {
                                  const norm = matchesGameMode(g.game_mode, 'Standardspiel');
                                  if (!norm || !(g.is_winner || g.rank === 1 || g.won)) return false;
                                  const ts = getQuestEventTimestampMs(g);
                                  return ts !== null && ts >= stdWinsStartMs;
                                }).length
                              : 0
                          ))
                    : 0;
                  if (qpStdWins && standardWinsCount >= 5 && !completedQuestIds.includes('l2_5_wins_standard')) {
                    completedQuestIds.push('l2_5_wins_standard');
                  }

                  const qpPoker = questProgresses.find(qp => qp.quest_id === 'l4_orange_poker_face' || qp.quest_id === 'l4_quest_poker_face');
                  const pokerStartMs = qpPoker?.created_at ? getQuestEventTimestampMs({ created_at: qpPoker.created_at }) : null;
                  const pokerFaceCount = (qpPoker && pokerStartMs !== null)
                    ? dedupedAchievements.filter((a: any) => {
                        if (!((a.achievement_id === 'poker_face' || a.id === 'poker_face') && a.unlocked !== false && a.is_unlocked !== false)) {
                          return false;
                        }
                        const ts = getQuestEventTimestampMs(a);
                        return ts !== null && ts >= pokerStartMs;
                      }).length
                    : 0;
                  const pokerProgressFromQp = qpPoker ? (qpPoker.is_completed ? 5 : Number(qpPoker.current_progress || 0)) : 0;
                  const effectivePokerCount = qpPoker ? Math.max(pokerFaceCount, pokerProgressFromQp) : 0;

                  if (levelInfo.level >= 4 && qpPoker && effectivePokerCount >= 5 && !completedQuestIds.includes('l4_orange_poker_face')) {
                    completedQuestIds.push('l4_orange_poker_face');
                  }

                  const showAvatarFrames = hasUnlockedAnyAvatarFrame(levelInfo.level, effectiveIsTestUser);
                  const showColumnThemes = hasUnlockedAnyColumnTheme(levelInfo.level, effectiveIsTestUser);
                  const showRowThemes = hasUnlockedAnyRowTheme(levelInfo.level, effectiveIsTestUser);
                  const showNameBgs = hasUnlockedAnyNameBg(levelInfo.level, effectiveIsTestUser);
                  const showNameGlow = levelInfo.level >= 3 || effectiveIsTestUser;

                  return (
                    <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} ${isDesignExpanded ? 'space-y-4' : ''}`}>
                      <button
                        type="button"
                        onClick={() => setIsDesignExpanded(prev => !prev)}
                        className="w-full flex items-center justify-between flex-wrap gap-2 text-left cursor-pointer group focus:outline-none"
                        title={isDesignExpanded ? 'Designs & Kosmetik einklappen' : 'Designs & Kosmetik aufklappen'}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-sm shrink-0">
                            <i className="fas fa-palette"></i>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                              <h4 className="font-black text-sm uppercase tracking-wide">
                                Designs & Kosmetik
                              </h4>
                              <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                {effectiveIsTestUser ? '🧪 Test-Vollzugriff (Alle frei)' : `Freigeschaltet (Level ${levelInfo.level})`}
                              </span>
                            </div>
                            <p className="text-xs opacity-60">
                              Personalisiere deinen Namenshintergrund, Avatar-Rahmen, Spielspalten- und Ranglisten-Designs
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-colors shrink-0 ${
                            darkMode
                              ? 'bg-purple-500/15 text-purple-300 group-hover:bg-purple-500/25'
                              : 'bg-purple-100 text-purple-700 group-hover:bg-purple-200'
                          }`}
                        >
                          {isDesignExpanded ? 'Einklappen ▲' : 'Aufklappen ▼'}
                        </span>
                      </button>

                      {isDesignExpanded && (
                      <div className={`space-y-4 pt-4 border-t animate-in fade-in duration-200 ${darkMode ? 'border-slate-700/60' : 'border-gray-200'}`}>
                        {/* Kategorie 1: Namenshintergrund (ab Level 2 oder Test-Vollzugriff sichtbar) - Entkoppeltes Farb- & Animationssystem */}
                        {showNameBgs && (
                          <div className="space-y-2 p-3.5 rounded-xl border border-teal-500/20 bg-teal-500/5">
                            <div className="flex items-center justify-between flex-wrap gap-1">
                              <label className="block text-xs font-bold flex items-center space-x-1.5">
                                <span>🎨 Namenshintergrund & Effekte konfigurieren:</span>
                              </label>
                              {selectedNameBgColor && selectedNameBgColor !== 'none' && (
                                <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                                  Aktiv: {getNameTagOption(selectedNameBgColor).label}
                                </span>
                              )}
                            </div>

                            <NameBgSelector
                              currentValue={selectedNameBgColor}
                              userLevel={levelInfo.level}
                              userId={effectiveUserId || supabaseUser?.id}
                              isTestUser={effectiveIsTestUser}
                              unlockedContext={{
                                completedQuestIds,
                                achievementsCount: totalAchievementsCount,
                                standardWins: standardWinsCount,
                                unlockedColors: userUnlockedColors,
                                unlockedPatterns: userUnlockedPatterns,
                                pokerFaceCount: effectivePokerCount,
                                questProgresses,
                                myGameData,
                                myAchievementsData,
                                userId: effectiveUserId || supabaseUser?.id,
                                isTestUser: effectiveIsTestUser
                              }}
                              playerName={profileUsername || supabaseUser?.user_metadata?.username || supabaseUser?.user_metadata?.display_name || 'Dein Name'}
                              activeGlow={selectedNameGlow}
                              disabled={nameBgLoading}
                              onSave={handleNameBgSave}
                              message={nameBgMessage}
                              darkMode={darkMode}
                            />
                          </div>
                        )}

                        {/* Kategorie 2: Namensschild-Rahmen & Leuchteffekte (ab Level 3 oder Test-Vollzugriff sichtbar) */}
                        {showNameGlow && (
                          <div className="space-y-2 p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/5 animate-in fade-in">
                            <div className="flex items-center justify-between flex-wrap gap-1">
                              <label className={`block text-xs font-black uppercase tracking-wider flex items-center space-x-1.5 ${darkMode ? 'text-purple-400' : 'text-purple-700'}`}>
                                <i className="fas fa-sparkles"></i>
                                <span>✨ Namensschild-Rahmen &amp; Effekte konfigurieren:</span>
                              </label>
                              <span className={`text-[9px] uppercase font-black px-2 py-0.5 rounded-full border ${
                                darkMode
                                  ? 'bg-purple-500/20 text-purple-400 border-purple-500/40'
                                  : 'bg-purple-100 text-purple-700 border-purple-300'
                              }`}>
                                {effectiveIsTestUser && levelInfo.level < 3 ? '🧪 Test-Vollzugriff' : 'Ab Level 3 freigeschaltet'}
                              </span>
                            </div>

                            <NameBorderSelector
                              currentValue={selectedNameGlow}
                              userLevel={levelInfo.level}
                              userId={effectiveUserId || supabaseUser?.id}
                              isTestUser={effectiveIsTestUser}
                              unlockedContext={{
                                completedQuestIds,
                                achievementsCount: totalAchievementsCount,
                                standardWins: standardWinsCount,
                                unlockedColors: userUnlockedColors,
                                questProgresses,
                                myGameData,
                                myAchievementsData,
                                isTestUser: effectiveIsTestUser
                              }}
                              playerName={profileUsername || supabaseUser?.user_metadata?.username || supabaseUser?.user_metadata?.display_name || 'Dein Name'}
                              activeBg={selectedNameBgColor}
                              disabled={nameGlowLoading}
                              onSave={async (_newPattern, _newColor, serialized) => {
                                await handleNameGlowChange(serialized);
                              }}
                              message={nameGlowMessage}
                              darkMode={darkMode}
                            />
                          </div>
                        )}

                        {/* Kategorie 3: Profilbild-Rahmen / Avatar-Rahmen (ab Level 5 oder Test-Vollzugriff sichtbar) */}
                        {showAvatarFrames && (
                          <div className="space-y-3 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 animate-in fade-in">
                            <div className="flex items-center justify-between flex-wrap gap-1">
                              <label className="block text-xs font-black uppercase tracking-wider text-amber-500 dark:text-amber-400 flex items-center space-x-1.5">
                                <i className="fas fa-circle-notch"></i>
                                <span>🖼️ Profilbild-Rahmen (Avatar):</span>
                              </label>
                              <span className="text-[9px] uppercase font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 dark:text-amber-400 border border-amber-500/40">
                                {effectiveIsTestUser && levelInfo.level < 5 ? '🧪 Test-Vollzugriff' : 'Ab Level 5 freigeschaltet'}
                              </span>
                            </div>

                            <p className="text-[11px] opacity-70">
                              Wähle ein Rahmenmuster (Level 5–20 & Quests) und passe die Rahmen-Farbe über die Swatches für alle Profilbild-Rahmen frei an:
                            </p>

                            <AvatarFrameSelector
                              currentValue={selectedAvatarFrame}
                              userLevel={levelInfo.level}
                              userId={effectiveUserId || supabaseUser?.id}
                              isTestUser={effectiveIsTestUser}
                              unlockedContext={{
                                completedQuestIds,
                                questProgresses,
                                unlockedAvatarFrames: userUnlockedAvatarFrames,
                                role: profileStats?.role || supabaseUser?.user_metadata?.role,
                                user_metadata: supabaseUser?.user_metadata,
                                is_guest: isUserGuest,
                                isGuest: isUserGuest,
                                isTestUser: effectiveIsTestUser
                              }}
                              avatarUrl={currentAvatarUrl}
                              playerName={profileUsername || supabaseUser?.user_metadata?.username || 'Spieler'}
                              disabled={avatarFrameLoading}
                              onSave={async (newVal) => {
                                await handleAvatarFrameChange(newVal);
                              }}
                              message={avatarFrameMessage}
                              darkMode={darkMode}
                            />
                          </div>
                        )}

                        {/* Kategorie 4: Spielspalten-Design (ab Level 5 oder Test-Vollzugriff sichtbar) */}
                        {showColumnThemes && (
                          <SurfaceBgSelector
                            target="column"
                            currentValue={selectedColumnTheme}
                            userLevel={levelInfo.level}
                            questProgresses={questProgresses}
                            isTestUser={effectiveIsTestUser}
                            darkMode={darkMode}
                            disabled={columnThemeLoading}
                            onSave={handleColumnThemeChange}
                            message={columnThemeMessage}
                            playerName={currentName}
                          />
                        )}

                        {/* Kategorie 5: Ranglisten-Design (ab Level 7 oder Test-Vollzugriff sichtbar) */}
                        {showRowThemes && (
                          <SurfaceBgSelector
                            target="tableRow"
                            currentValue={selectedRowTheme}
                            userLevel={levelInfo.level}
                            questProgresses={questProgresses}
                            isTestUser={effectiveIsTestUser}
                            darkMode={darkMode}
                            disabled={rowThemeLoading}
                            onSave={handleRowThemeChange}
                            message={rowThemeMessage}
                            playerName={currentName}
                          />
                        )}

                        {/* Live-Vorschau aller aktiven Designs */}
                        <div className={`p-4 rounded-xl border space-y-4 ${
                          darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-white border-gray-200'
                        }`}>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black uppercase tracking-wider opacity-70 flex items-center space-x-1.5">
                              <i className="fas fa-eye text-teal-500"></i>
                              <span>Live-Vorschau deiner Ausrüstung:</span>
                            </span>
                          </div>

                          {/* Avatar + NameTag + Title */}
                          <div className="flex flex-col sm:flex-row items-center gap-4 pt-8 pb-6 px-5 rounded-xl bg-black/5 dark:bg-white/5 overflow-visible">
                            <div className="py-2 px-3 shrink-0 overflow-visible">
                              <PlayerAvatar
                                url={currentAvatarUrl}
                                avatar_frame={selectedAvatarFrame}
                                name={currentName}
                                className="w-12 h-12 border-2 shadow-md flex-shrink-0"
                                style={{ borderColor: BRAND_COLOR }}
                              />
                            </div>
                            <div className="flex items-center justify-center sm:justify-start flex-wrap gap-3 pt-1 overflow-visible">
                              <PlayerNameTag
                                name={currentName}
                                colorKey={selectedNameBgColor}
                                glowKey={selectedNameGlow}
                                className="text-xs px-3 py-1 font-black"
                              />
                              {selectedTitle && (
                                <PlayerTitleBadge title={selectedTitle} size="sm" />
                              )}
                            </div>
                          </div>

                          {/* Vorschau Spielspalte (falls freigeschaltet) */}
                          {showColumnThemes && (() => {
                            const colUnlockCtx = buildSurfaceUnlockContextFromProgress(levelInfo.level, questProgresses, {
                              isTestUser: effectiveIsTestUser,
                              legacyEquippedId: selectedColumnTheme
                            });
                            const colEffective = resolveEffectiveSurfaceDesign('column', selectedColumnTheme, colUnlockCtx);
                            return (
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold opacity-60">Vorschau Spieltabelle-Spalte:</span>
                                <div
                                  className="relative overflow-hidden isolate p-2 rounded-xl text-center max-w-[130px] border border-gray-200 dark:border-slate-700"
                                  style={getSurfaceContainerBorderStyle(colEffective.effectiveKey, 'column', darkMode)}
                                >
                                  <SurfaceBackgroundLayer
                                    designKey={selectedColumnTheme}
                                    surface="column"
                                    darkMode={darkMode}
                                    unlockContext={colUnlockCtx}
                                  />
                                  <div
                                    className={`relative z-10 inline-block ${
                                      colEffective.parsedEffective.animationId === 'matrix'
                                        ? 'bg-black/65 border border-white/10 rounded-lg px-2 py-1 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                                        : colEffective.parsedEffective.isActive
                                        ? darkMode
                                          ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                                          : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                                        : ''
                                    }`}
                                  >
                                    <div className="text-[10px] font-black opacity-90">RUNDE 1</div>
                                    <div className="font-black text-sm my-0.5">250g</div>
                                    <div
                                      className={`text-[9px] font-bold ${
                                        colEffective.parsedEffective.animationId === 'matrix' || darkMode
                                          ? 'text-emerald-300'
                                          : 'text-emerald-700'
                                      }`}
                                    >
                                      🎯 Ziel 250g
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          {/* Vorschau Ranglisten-Zeile (falls freigeschaltet) */}
                          {showRowThemes && (() => {
                            const rowUnlockCtx = buildSurfaceUnlockContextFromProgress(levelInfo.level, questProgresses, {
                              isTestUser: effectiveIsTestUser,
                              legacyEquippedId: selectedRowTheme
                            });
                            const rowEffective = resolveEffectiveSurfaceDesign('tableRow', selectedRowTheme, rowUnlockCtx);
                            return (
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold opacity-60">Vorschau Ranglisten-Eintrag:</span>
                                <div
                                  className="relative overflow-visible isolate p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs font-bold border border-gray-200 dark:border-slate-700"
                                  style={getSurfaceContainerBorderStyle(rowEffective.effectiveKey, 'tableRow', darkMode)}
                                >
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
                                  >
                                    <SurfaceBackgroundLayer
                                      designKey={selectedRowTheme}
                                      surface="tableRow"
                                      darkMode={darkMode}
                                      unlockContext={rowUnlockCtx}
                                    />
                                  </div>
                                  <div className="relative z-10 flex items-center gap-2.5 min-w-0 overflow-visible">
                                    <span className="w-5 h-5 rounded-full bg-amber-400 text-black flex items-center justify-center text-[10px] font-black shadow-[0_1px_6px_rgba(0,0,0,0.85)] shrink-0">#1</span>
                                    <div className="shrink-0 py-0.5 px-0.5 overflow-visible isolate">
                                      <PlayerAvatar
                                        url={currentAvatarUrl}
                                        avatar_frame={selectedAvatarFrame}
                                        name={currentName}
                                        showPodium={false}
                                        className="w-9 h-9 border-2 border-slate-500/50 dark:border-slate-600/70 shadow-sm shrink-0"
                                      />
                                    </div>
                                    <PlayerNameTag
                                      name={currentName}
                                      colorKey={selectedNameBgColor}
                                      glowKey={selectedNameGlow}
                                      className="px-2.5 py-0.5 text-xs max-w-full"
                                    />
                                  </div>
                                  <span
                                    className={`relative z-10 font-mono font-black shrink-0 ${
                                      rowEffective.parsedEffective.animationId === 'matrix'
                                        ? 'text-emerald-300 bg-black/65 border border-white/10 px-2 py-0.5 rounded-lg [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                                        : `${darkMode ? 'text-emerald-300' : 'text-emerald-700'} ${
                                            rowEffective.parsedEffective.isActive
                                              ? darkMode
                                                ? '[text-shadow:0_1px_2px_rgba(0,0,0,0.85)]'
                                                : '[text-shadow:0_1px_2px_rgba(255,255,255,0.85)]'
                                              : ''
                                          }`
                                    }`}
                                  >
                                    1.250 XP
                                  </span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                      )}
                    </div>
                  );
                })()}

                {/* Level & XP Fortschritt */}
                {(() => {
                  const stats = extractProfileStats(profileStats);
                  const currentXp = stats.xp;
                  const levelInfo = calculateLevelFromXp(currentXp);
                  return (
                    <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-4`}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center space-x-3">
                          <PlayerLevelBadge level={levelInfo.level} isGuest={isGuest || !supabaseUser?.id} size="lg" />
                          <div>
                            <h4 className="font-black text-sm uppercase tracking-wide">
                              Level {levelInfo.level}
                            </h4>
                            <p className="text-xs opacity-60">
                              {levelInfo.totalXp.toLocaleString('de-DE')} Gesamt-XP
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-xs font-black text-teal-600 dark:text-teal-400">
                            {levelInfo.currentLevelXp} / {levelInfo.neededForNextLevel} XP
                          </span>
                          <span className="block text-[10px] opacity-60">
                            {levelInfo.level >= 20 ? 'Max-Level erreicht' : `bis Stufe ${levelInfo.level + 1}`}
                          </span>
                        </div>
                      </div>

                      {/* Fortschrittsbalken */}
                      <div className="space-y-1.5">
                        <div className="w-full bg-black/10 dark:bg-white/10 rounded-full h-3.5 p-0.5 overflow-hidden border border-black/5 dark:border-white/5">
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 shadow-sm"
                            style={{ width: `${Math.min(100, Math.max(0, levelInfo.progressPercent))}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] opacity-60 font-semibold px-0.5">
                          <span>Fortschritt: {levelInfo.progressPercent}%</span>
                          <span>Noch {Math.max(0, levelInfo.neededForNextLevel - levelInfo.currentLevelXp)} XP nötig</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 🎯 Level Aufgaben & Quests */}
                {(() => {
                  const stats = extractProfileStats(profileStats);
                  const currentXp = stats.xp;
                  const levelInfo = calculateLevelFromXp(currentXp);
                  const isUserGuest = isGuest || !supabaseUser?.id;
                  const effectiveIsTestUser = !isUserGuest && Boolean(
                    isTestUser || isTestRoleUser(supabaseUser) || isTestRoleUser(profileStats)
                  );
                  return (
                    <QuestList
                      userId={effectiveUserId}
                      userLevel={levelInfo.level}
                      questProgresses={questProgresses}
                      loading={loadingQuests}
                      onQuestUpdated={loadQuestProgress}
                      darkMode={darkMode}
                      isTestUser={effectiveIsTestUser}
                    />
                  );
                })()}
              </div>
            )}

            {/* TAB 2: MEINE REKORDE & STATS */}
            {profileTab === 'rekorde' && (
              <div className="space-y-6">
                {/* Info-Banner zu Gast-Spielen & Kontaktformular */}
                <div
                  id="my-games-info-banner"
                  className={`p-4 rounded-2xl border flex items-start sm:items-center space-x-3.5 shadow-sm ${
                    darkMode
                      ? 'bg-slate-800/80 border-slate-700/80 text-slate-100'
                      : 'bg-gradient-to-r from-teal-50 to-white border-teal-200/80 text-teal-950'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center text-xl flex-shrink-0">
                    🎮
                  </div>
                  <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                    Hier siehst du deine bisherigen Ergebnisse. Hast du bereits Spiele als Gast gespeichert und möchtest sie deinem Konto hinzugefügt bekommen, so wende dich über das Kontaktformular im Hauptmenü (ganz unten) an uns.
                  </p>
                </div>

                {/* Subtabs Modus-Filter & Schieberegler */}
                <div id="records-subtabs-container" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
                    {modeSubTabs.map(sub => {
                      const isSelected = activeCategory === sub.key;
                      return (
                        <button
                          key={sub.key}
                          id={`records-subtab-${sub.key}`}
                          type="button"
                          title={!isSelected ? sub.label : undefined}
                          aria-label={sub.label}
                          onClick={() => {
                            playButtonSound();
                            setRecordsSubTab(sub.key);
                          }}
                          className={`px-3 sm:px-3.5 py-1.5 rounded-xl font-bold text-xs uppercase cursor-pointer transition-all flex-shrink-0 flex items-center gap-1.5 ${
                            isSelected ? 'bg-[#238183] text-white shadow' : 'bg-black/10 dark:bg-white/10 hover:opacity-100 opacity-70'
                          }`}
                        >
                          <span className="text-sm leading-none">{sub.icon}</span>
                          <span className={isSelected ? 'inline' : 'hidden sm:inline'}>{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Schieberegler an der rechten oberen Ecke (500ml vs 0,33L) */}
                  {(activeCategory === 'standard' || activeCategory === '1v1' || activeCategory === 'speed') && (
                    <div id="records-volume-toggle-container" className="flex items-center self-end sm:self-auto gap-2 bg-black/5 dark:bg-white/5 border border-gray-500/20 px-3 py-1.5 rounded-xl shadow-sm">
                      <button
                        type="button"
                        id="records-volume-btn-500ml"
                        onClick={() => {
                          playButtonSound();
                          setVolumeFilter('500ml');
                        }}
                        className={`text-xs font-bold transition-all cursor-pointer ${
                          volumeFilter === '500ml'
                            ? 'text-[#238183] font-black'
                            : 'opacity-60 hover:opacity-100'
                        }`}
                      >
                        500ml
                      </button>

                      {/* Schieberegler Switch: Inaktiv (links) = 500ml, Aktiv (rechts) = 0,33L */}
                      <button
                        type="button"
                        id="records-volume-switch"
                        role="switch"
                        aria-checked={volumeFilter === '0,33L'}
                        aria-label="Flaschengröße umschalten zwischen 500ml und 0,33L"
                        onClick={() => {
                          playButtonSound();
                          setVolumeFilter(prev => prev === '500ml' ? '0,33L' : '500ml');
                        }}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none ${
                          volumeFilter === '0,33L'
                            ? 'bg-[#238183]'
                            : (darkMode ? 'bg-slate-700' : 'bg-gray-300')
                        }`}
                        title={volumeFilter === '0,33L' ? 'Aktiv: 0,33L (Klicken für 500ml)' : 'Inaktiv: 500ml (Klicken für 0,33L)'}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                            volumeFilter === '0,33L' ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        id="records-volume-btn-033l"
                        onClick={() => {
                          playButtonSound();
                          setVolumeFilter('0,33L');
                        }}
                        className={`text-xs font-bold transition-all cursor-pointer ${
                          volumeFilter === '0,33L'
                            ? 'text-[#238183] font-black'
                            : 'opacity-60 hover:opacity-100'
                        }`}
                      >
                        0,33L
                      </button>
                    </div>
                  )}
                </div>

                {/* Statistik-Karten (Case-Insensitive Check für Speedwiegen) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {/* Kachel 1: Spiele absolviert */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-[#238183] tracking-tight">
                      {dynamicStats.gamesPlayed}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[130px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      Spiele absolviert
                    </span>
                  </div>

                  {/* Kachel 2: Ø Schnäpse pro Spiel (+ größte & kleinste Schnapszahl mit Datum) / Ø Zeit + Beste Zeit mit Datum */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-amber-500 tracking-tight">
                      {isSpeedModeView
                        ? `${avgTimeVal !== null ? avgTimeVal.toFixed(1) + 's' : '-'}`
                        : (avgSchnaepseVal !== null ? avgSchnaepseVal.toFixed(1) : '0.0')}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[140px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      {isSpeedModeView ? 'Ø Zeit / Spiel' : 'Ø Schnäpse / Spiel'}
                    </span>
                    {isSpeedModeView ? (
                      bestTimeEntry && (
                        <div className={`mt-1.5 text-[10px] font-semibold space-y-0.5 leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                          <div>Beste: <span className="font-bold text-emerald-400">{bestTimeEntry.val.toFixed(1)}s</span></div>
                          <div>am {bestTimeEntry.date}</div>
                        </div>
                      )
                    ) : (
                      (maxSchnaepseEntry || minSchnaepseEntry) && (
                        <div className={`mt-1.5 text-[10px] font-semibold space-y-0.5 leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                          {maxSchnaepseEntry && (
                            <div>Max: <span className="font-bold text-amber-400">{maxSchnaepseEntry.val}</span> ({maxSchnaepseEntry.date})</div>
                          )}
                          {minSchnaepseEntry && (
                            <div>Min: <span className="font-bold text-emerald-400">{minSchnaepseEntry.val}</span> ({minSchnaepseEntry.date})</div>
                          )}
                        </div>
                      )
                    )}
                  </div>

                  {/* Kachel 3: Bester Abstand (mit Datum) & Ø Abstand aller Spiele */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-emerald-500 tracking-tight">
                      {bestAvgEntry !== null ? `${bestAvgEntry.val.toFixed(2)}g` : '-'}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[140px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      Bester Ø (Abstand)
                    </span>
                    <div className={`mt-1.5 text-[10px] font-semibold space-y-0.5 leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                      {bestAvgEntry && (
                        <div>am {bestAvgEntry.date}</div>
                      )}
                      <div>
                        Ø Alle Spiele: <span className="font-bold text-emerald-400">{overallAvgVal !== null ? `${overallAvgVal.toFixed(2)}g` : '-'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Kachel 4: Errungenschaften (modusspezifisch für Alle, Standardspiel, Speedwiegen & Teamwiegen) */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-purple-500 tracking-tight">
                      {filteredAchievementsForMode.length}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[140px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      {isSpeedModeView
                        ? 'Speed-Achievements'
                        : isStandardModeView
                          ? 'Standard-Achievements'
                          : activeCategory === '1v1'
                            ? '1v1-Achievements'
                            : activeCategory === 'Teamwiegen'
                              ? 'Team-Achievements'
                              : activeCategory === 'turnier'
                                ? 'Turnier-Achievements'
                                : 'Errungenschaften'}
                    </span>
                    {isSpeedModeView && (
                      <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                        im Speedwiegen ({volumeFilter})
                      </div>
                    )}
                    {isStandardModeView && (
                      <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                        im Standardspiel ({volumeFilter})
                      </div>
                    )}
                    {activeCategory === '1v1' && (
                      <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                        im 1v1-Modus ({volumeFilter})
                      </div>
                    )}
                    {activeCategory === 'Teamwiegen' && (
                      <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                        im Teamwiegen-Modus
                      </div>
                    )}
                    {activeCategory === 'turnier' && (
                      <div className={`mt-1.5 text-[10px] font-semibold leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                        im Turnierspiel-Modus
                      </div>
                    )}
                  </div>

                  {/* Kachel 5: Total (durchschnittlich & kleinstes inkl. Datum) */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-cyan-500 tracking-tight">
                      {avgTotalVal !== null ? avgTotalVal.toFixed(2) : '-'}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[140px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      {isSpeedModeView ? 'Ø Score (Total)' : 'Ø Total'}
                    </span>
                    <div className={`mt-1.5 text-[10px] font-semibold space-y-0.5 leading-tight ${darkMode ? 'text-slate-400' : 'text-gray-600'}`}>
                      <div>
                        Kleinstes: <span className="font-bold text-cyan-400">{bestTotalEntry ? bestTotalEntry.val.toFixed(2) : '-'}</span>
                      </div>
                      {bestTotalEntry && (
                        <div>am {bestTotalEntry.date}</div>
                      )}
                    </div>
                  </div>

                  {/* Kachel 6: Freunde & Wiegschaft */}
                  <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex flex-col items-center justify-center text-center transition-all ${
                    darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-gray-50 border-gray-200'
                  }`}>
                    <span className="text-2xl sm:text-3xl font-black text-indigo-500 tracking-tight">
                      {friends.length}
                    </span>
                    <span className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1 leading-tight text-center max-w-[140px] break-words ${
                      darkMode ? 'text-slate-400' : 'text-gray-500'
                    }`}>
                      Freunde
                    </span>
                    <div className={`mt-1.5 text-[10px] font-semibold leading-tight max-w-full px-1 truncate ${darkMode ? 'text-slate-300' : 'text-gray-700'}`} title={myGuildInfo ? `${myGuildInfo.tag ? `[${myGuildInfo.tag}] ` : ''}${myGuildInfo.name}` : 'Keine Wiegschaft'}>
                      🏰 {myGuildInfo ? `${myGuildInfo.tag ? `[${myGuildInfo.tag}] ` : ''}${myGuildInfo.name}` : 'Keine Wiegschaft'}
                    </div>
                  </div>
                </div>

                {/* Grafischer Button unter den Statistik-Karten zum Öffnen des Verlaufs-Diagramms */}
                <button
                  id="records-history-chart-btn"
                  type="button"
                  onClick={() => {
                    playButtonSound();
                    setShowStatsChartModal(true);
                  }}
                  className={`w-full p-3.5 sm:p-4 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group active:scale-[0.99] shadow-sm ${
                    darkMode
                      ? 'bg-gradient-to-r from-slate-900 via-slate-900 to-[#238183]/20 border-[#238183]/40 hover:border-[#2dd4bf]/70 text-white'
                      : 'bg-gradient-to-r from-white via-teal-50/40 to-teal-100/60 border-teal-500/30 hover:border-[#238183] text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#238183]/20 border border-[#238183]/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <svg viewBox="0 0 28 24" className="w-6 h-6" fill="none">
                        <path
                          d="M2 19 L9 12 L15 15 L25 5"
                          stroke="#3b82f6"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M2 21 L9 17 L15 19 L25 12"
                          stroke="#f59e0b"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="9" cy="12" r="2" fill="#3b82f6" />
                        <circle cx="15" cy="15" r="2" fill="#3b82f6" />
                        <circle cx="25" cy="5" r="2.2" fill="#2dd4bf" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="font-black text-xs sm:text-sm uppercase tracking-wide flex items-center gap-2">
                        <span>Ergebnis-Verlauf als Diagramm</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#238183]/20 text-[#2dd4bf] border border-[#238183]/30 font-black">
                          Graph
                        </span>
                      </div>
                      <p className="text-[11px] opacity-65 font-semibold truncate">
                        Entwicklung von Ø Abstand, Schnäpsen, Total & Speed-Zeit vergleichen
                      </p>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-xl bg-[#238183] text-white flex items-center justify-center shrink-0 shadow group-hover:translate-x-0.5 transition-transform">
                    <i className="fas fa-chevron-right text-xs"></i>
                  </span>
                </button>

                {/* Rekorde-Tabelle */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm uppercase">Spielverlauf ({sortedGames.length})</h4>
                    <div className="flex gap-2 text-xs">
                      <select
                        value={recordsSortBy}
                        onChange={e => setRecordsSortBy(e.target.value as any)}
                        className={`p-1.5 rounded-lg border font-bold ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300'}`}
                      >
                        <option value="datum">Datum</option>
                        <option value="avg">Bester Ø (Abstand)</option>
                        <option value="schnaepse">
                          {effectiveGameMode.toLowerCase().includes('speed') ? 'Schnellste Zeit' : 'Schnäpse / Zeit'}
                        </option>
                        <option value="total">
                          {effectiveGameMode.toLowerCase().includes('speed') ? 'Bester Score (Abstand + Zeit)' : 'Bestes Total'}
                        </option>
                      </select>
                      <button
                        onClick={() => setRecordsSortDir(recordsSortDir === 'asc' ? 'desc' : 'asc')}
                        className="px-2 py-1 rounded-lg bg-black/10 dark:bg-white/10 font-bold cursor-pointer"
                      >
                        {recordsSortDir === 'asc' ? '▲' : '▼'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {sortedGames.length === 0 ? (
                      <p className="text-xs opacity-50 text-center py-4">Keine Spiele für diesen Modus gefunden.</p>
                    ) : (
                      sortedGames.map((g, idx) => (
                        <div
                          key={g.id || idx}
                          className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs font-bold transition-all ${
                            darkMode ? 'bg-slate-800/40 border-slate-700/60' : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-black flex items-center gap-1.5 flex-wrap">
                              <span>{g.game_mode || 'Standard'}</span>
                              {g.is_team_player && !g.team_name && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-400 font-semibold">Team</span>
                              )}
                            </div>
                            {g.team_name && (
                              <div className="text-xs text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1 mt-0.5 truncate">
                                <i className="fas fa-users text-[10px]"></i>
                                <span>Team: {g.team_name}</span>
                              </div>
                            )}
                            {g.tournament_name && (
                              <div className="text-xs text-amber-500 dark:text-amber-400 font-semibold flex items-center gap-1 mt-0.5 truncate">
                                <span>🏆</span>
                                <span>Turnier: {g.tournament_name}{g.tournament_table ? ` (${g.tournament_table})` : ''}</span>
                              </div>
                            )}
                            <div className="text-[10px] opacity-50 mt-0.5">
                              {g.date || (g.created_at ? new Date(g.created_at).toLocaleDateString() : 'Unbekannt')}
                            </div>
                          </div>

                          {/* Metriken: Auf breitem Bildschirm einzeilig, bei Platzmangel auf Mobilgeräten sauber umbrechend */}
                          <div className="flex items-center justify-start sm:justify-end gap-1.5 sm:gap-2.5 flex-wrap shrink-0">
                            {(() => {
                              const isSpeed = isSpeedGame(g);
                              const timeVal = getTimeSec(g);
                              const scoreVal = getGameScore(g);
                              const levels = (g.levels !== undefined && g.levels !== null && !isNaN(Number(g.levels)) && Number(g.levels) > 0)
                                ? Number(g.levels)
                                : 1;
                              const avgDist = isSpeed ? (getSpeedGesamtabstand(g) / levels) : (Number(g.avg) || 0);

                              return (
                                <>
                                  <span
                                    className="inline-flex items-center px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-black whitespace-nowrap text-xs"
                                    title="Durchschnittliche Abweichung (Abstand pro Stufe)"
                                  >
                                    Ø {avgDist.toFixed(2)}g
                                  </span>
                                  {isSpeed ? (
                                    <>
                                      <span
                                        className="inline-flex items-center px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold whitespace-nowrap text-xs"
                                        title="Benötigte Zeit"
                                      >
                                        ⏱️ {timeVal > 0 ? `${timeVal.toFixed(1)}s` : '-'}
                                      </span>
                                      {g.levels !== undefined && g.levels !== null && !isNaN(Number(g.levels)) && (
                                        <span
                                          className="inline-flex items-center px-2 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold whitespace-nowrap text-xs"
                                          title="Stufen"
                                        >
                                          {g.levels} Stufen
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span
                                      className="inline-flex items-center px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold whitespace-nowrap text-xs"
                                      title="Schnäpse"
                                    >
                                      🍻 {g.schnaepse ?? g.schnapse ?? g.schnaps ?? 0} Schnäpse
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center px-2 py-1 rounded-lg border font-black whitespace-nowrap text-xs ${
                                      isSpeed
                                        ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30'
                                        : 'text-purple-400 bg-purple-500/10 border-purple-500/20'
                                    }`}
                                    title={
                                      isSpeed
                                        ? `Score beim Speedwiegen (normiert): Ø Abstand (${avgDist.toFixed(1)}g) + Ø Zeit (${(timeVal / levels).toFixed(1)}s) = ${scoreVal.toFixed(2)}`
                                        : `Gesamtwertung (Total: Ø + Schnäpse) = ${scoreVal.toFixed(2)}`
                                    }
                                  >
                                    {isSpeed ? `Score ${scoreVal.toFixed(2)}` : `Total ${scoreVal.toFixed(2)}`}
                                  </span>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Monats-Siege (12x Common, Standardspiel) */}
                {(() => {
                  const unlockedMonthlyIds = new Set<string>(
                    groupedBadges.map((b) => String(b.key || '').trim())
                  );
                  const unlockedCount = MONTHLY_STANDARD_ACHIEVEMENTS.filter((m) =>
                    unlockedMonthlyIds.has(m.id)
                  ).length;
                  return (
                    <div className={`p-3 rounded-xl border space-y-2.5 ${darkMode ? 'bg-slate-800/70 border-slate-700/80' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5 text-[#26A69A]">
                          <i className="fas fa-calendar-check"></i>
                          <span>Monatssiege (Standardspiel)</span>
                        </h4>
                        <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-[#1B7F79]/20 text-[#26A69A] border border-[#26A69A]/35">
                          {unlockedCount} / 12
                        </span>
                      </div>
                      <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 place-items-center">
                        {MONTHLY_STANDARD_ACHIEVEMENTS.map((m) => {
                          const isUnlocked = unlockedMonthlyIds.has(m.id);
                          return (
                            <div
                              key={m.id}
                              className="flex flex-col items-center gap-0.5"
                              title={isUnlocked ? `${m.title} — freigeschaltet` : `${m.title}: ${m.description}`}
                            >
                              <MonthAchievementBadge
                                month={m.month}
                                unlocked={isUnlocked}
                                className="w-10 h-10"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Anzeige aller errungenen Achievements mit Häufigkeit & Datum */}
                <div className="space-y-3 pt-2">
                  <h4 className="font-black text-sm uppercase flex items-center gap-2 text-purple-400">
                    <i className="fas fa-trophy"></i>
                    <span>
                      Errungene Achievements ({groupedBadges.length > 0 ? `${groupedBadges.length} Arten · ${dedupedAchievements.length}×` : 0})
                    </span>
                  </h4>
                  {groupedBadges.length === 0 ? (
                    <p className="text-xs opacity-50 text-center py-2">Noch keine Achievements errungen.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {groupedBadges.map((badge) => (
                        <div
                          key={badge.key}
                          className={`p-3 rounded-xl border flex items-start space-x-3 ${darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-gray-50 border-gray-200'}`}
                        >
                          <div className="shrink-0 mt-0.5 flex items-center justify-center">
                            <AchievementBadge
                              achievementId={badge.key}
                              rarity={badge.rarity}
                              className="w-11 h-11"
                              fallbackEmoji={badge.icon}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-black text-xs truncate">{badge.title}</div>
                              <span className="px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-400 border border-purple-500/30 font-black text-[10px] shrink-0">
                                {badge.count}×
                              </span>
                            </div>
                            <div className="text-[10px] opacity-60 line-clamp-2 mt-0.5">{badge.description}</div>
                            {badge.dates.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {badge.dates.map((d, i) => (
                                  <span
                                    key={`${badge.key}-date-${i}`}
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      darkMode ? 'bg-slate-900/80 text-teal-400 border border-slate-700' : 'bg-white text-teal-700 border border-gray-200'
                                    }`}
                                  >
                                    📅 {d.date} ({d.count}×)
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: WIEGSCHAFTEN */}
            {profileTab === 'wiegschaften' && (
              <WiegschaftenTab
                userId={supabaseUser?.id}
                darkMode={darkMode}
                username={profileUsername || supabaseUser?.user_metadata?.username}
                onRefreshProfile={refreshUserData}
                isAdmin={isAdmin}
                isTestUser={!(isGuest || !supabaseUser?.id) && Boolean(isTestUser || isTestRoleUser(supabaseUser) || isTestRoleUser(profileStats))}
              />
            )}

            {/* TAB 3: FREUNDE */}
            {profileTab === 'freunde' && (
              <div className="space-y-6">
                {/* Freundschaftsanfrage Senden (mit Enter-Key Handling) */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-user-plus text-[#238183]"></i>
                    <span>Freund hinzufügen</span>
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={friendSearchQuery}
                      onChange={e => setFriendSearchQuery(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && friendSearchQuery.trim() && !isFriendSearching) {
                          onSendFriendRequest();
                        }
                      }}
                      placeholder="Benutzername oder E-Mail"
                      className={`flex-1 min-w-0 w-full p-3 rounded-xl border-2 font-bold text-sm ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                    />
                    <button
                      type="button"
                      onClick={onSendFriendRequest}
                      disabled={isFriendSearching || !friendSearchQuery.trim()}
                      className="px-5 py-3 rounded-xl text-white font-black text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-50 shrink-0 whitespace-nowrap"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      {isFriendSearching ? 'Sende...' : 'Anfrage Senden'}
                    </button>
                  </div>
                  {friendRequestError && <p className="text-xs font-bold text-red-500">{friendRequestError}</p>}
                  {friendRequestSuccess && <p className="text-xs font-bold text-emerald-500">{friendRequestSuccess}</p>}
                </div>

                {/* Offene Anfragen */}
                {pendingRequests.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-black text-sm uppercase text-amber-500 flex items-center gap-2">
                      <i className="fas fa-clock"></i>
                      <span>Eingehende Anfragen ({pendingRequests.length})</span>
                    </h4>
                    <div className="space-y-2">
                      {pendingRequests.map(req => (
                        <div key={req.id} className={`p-3 rounded-xl border flex items-center justify-between ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm">{req.requesterName}</span>
                            {isAdmin && req.isTestUser && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-400/40 text-[9px] font-black tracking-wider">
                                [TEST]
                              </span>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => onAcceptFriendRequest(req.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                            >
                              Annehmen
                            </button>
                            <button
                              onClick={() => onRejectFriendRequest(req.id)}
                              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
                            >
                              Ablehnen
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Meine Freunde */}
                <div className="space-y-3">
                  <h4 className="font-black text-sm uppercase flex items-center gap-2">
                    <i className="fas fa-users text-[#238183]"></i>
                    <span>Meine Freunde ({friends.length})</span>
                  </h4>
                  {friends.length === 0 ? (
                    <p className="text-xs opacity-50 py-4 text-center">Du hast noch keine Freunde hinzugefügt.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {friends.map(f => (
                        <div key={f.id} className={`p-3 rounded-xl border flex items-center justify-between ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                          <div className="flex items-center space-x-3 min-w-0">
                            {/* Interaktives Profilbild mit Hover & Klick für Großansicht */}
                            <div
                              onClick={() => {
                                playButtonSound();
                                if (onSelectPlayer) onSelectPlayer(f.name);
                              }}
                              className="relative group cursor-pointer shrink-0"
                              title={`${f.name} - Profilbild vergrößern & Details ansehen`}
                            >
                              <PlayerAvatar
                                url={f.imageUrl}
                                name={f.name}
                                avatar_frame={f.avatar_frame}
                                className="w-10 h-10 border transition-transform duration-200 group-hover:scale-105 group-active:scale-95 shadow-sm"
                              />
                              <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] pointer-events-none">
                                <i className="fas fa-search-plus"></i>
                              </div>
                            </div>

                            <div
                              className="min-w-0 cursor-pointer"
                              onClick={() => {
                                playButtonSound();
                                if (onSelectPlayer) onSelectPlayer(f.name);
                              }}
                              title={`${f.name} - Details anzeigen`}
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-sm hover:underline">{f.name}</span>
                                {isAdmin && f.isTestUser && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-400/40 text-[9px] font-black tracking-wider">
                                    [TEST]
                                  </span>
                                )}
                                <PlayerLevelBadge level={f.level || 1} size="sm" />
                                {f.title && <PlayerTitleBadge title={f.title} size="sm" />}
                              </div>
                              <div className="text-[10px] opacity-60 flex items-center space-x-1.5 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                                <span>Freund</span>
                                <span className="opacity-30">•</span>
                                <span className="text-[#238183] dark:text-[#2dd4bf] hover:underline flex items-center gap-0.5 font-bold">
                                  <i className="fas fa-id-card text-[9px]"></i>
                                  <span>Details</span>
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => onRemoveFriend(f.friendshipId)}
                            className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer shrink-0"
                          >
                            Entfernen
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: EINSTELLUNGEN */}
            {profileTab === 'einstellungen' && (
              <div className="space-y-6">
                {/* Benutzername */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-id-card text-[#238183]"></i>
                    <span>Benutzername ändern</span>
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={profileUsername}
                      onChange={e => setProfileUsername(e.target.value)}
                      placeholder="Dein neuer Benutzername"
                      className={`flex-1 min-w-0 w-full p-3 rounded-xl border-2 font-bold text-sm ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                    />
                    <button
                      type="button"
                      onClick={handleUsernameChange}
                      disabled={profileSaveState.username === 'loading'}
                      className="px-5 py-3 rounded-xl text-white font-black text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-50 shrink-0 whitespace-nowrap"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      {profileSaveState.username === 'loading' ? 'Speichern...' : 'Speichern'}
                    </button>
                  </div>
                  {profileSaveMessage.username && (
                    <p className={`text-xs font-bold ${profileSaveMessage.username.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>{profileSaveMessage.username}</p>
                  )}
                </div>

                {/* E-Mail */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-envelope text-[#238183]"></i>
                    <span>E-Mail-Adresse</span>
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={profileEmail}
                      onChange={e => setProfileEmail(e.target.value)}
                      placeholder="name@beispiel.de"
                      className={`flex-1 min-w-0 w-full p-3 rounded-xl border-2 font-bold text-sm ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                    />
                    <button
                      type="button"
                      onClick={handleEmailChange}
                      disabled={emailLoading || profileEmail === supabaseUser?.email}
                      className="px-4 py-3 rounded-xl text-white font-bold text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-40 shrink-0 whitespace-nowrap"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      {emailLoading ? 'Aktualisieren...' : 'Aktualisieren'}
                    </button>
                  </div>
                  {emailMessage && <p className={`text-xs font-bold ${emailMessage.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>{emailMessage}</p>}
                </div>

                {/* Passwort */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-lock text-[#238183]"></i>
                    <span>Passwort ändern</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="password"
                      value={profileNewPw}
                      onChange={e => setProfileNewPw(e.target.value)}
                      placeholder="Neues Passwort (mind. 6 Zeichen)"
                      className={`p-3 rounded-xl border-2 font-bold text-sm ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                    />
                    <input
                      type="password"
                      value={profileNewPwConfirm}
                      onChange={e => setProfileNewPwConfirm(e.target.value)}
                      placeholder="Passwort wiederholen"
                      className={`p-3 rounded-xl border-2 font-bold text-sm ${darkMode ? 'border-white/20 bg-slate-900 text-white' : 'border-black/20 bg-white text-black'}`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePasswordChange}
                    disabled={pwLoading || !profileNewPw}
                    className="w-full py-3 rounded-xl text-white font-black text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-40"
                    style={{ backgroundColor: BRAND_COLOR }}
                  >
                    {pwLoading ? 'Passwort wird geändert...' : 'Neues Passwort festlegen'}
                  </button>
                  {pwMessage && <p className={`text-xs font-bold ${pwMessage.startsWith('✅') ? 'text-emerald-500' : 'text-red-500'}`}>{pwMessage}</p>}
                </div>

                {/* Push-Benachrichtigungen */}
                <PushNotificationPanel userId={effectiveUserId || null} darkMode={darkMode} />

                {/* Datenschutz */}
                <div className={`p-4 md:p-5 rounded-2xl border ${darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-4`}>
                  <h4 className="font-black text-sm uppercase tracking-wide flex items-center space-x-2">
                    <i className="fas fa-shield-alt text-[#238183]"></i>
                    <span>Sichtbarkeit & Datenschutz</span>
                  </h4>
                  <div className="space-y-2.5">
                    {[
                      { key: 'showRecords', label: 'Meine Ergebnisse in den globalen Rekordlisten anzeigen' },
                      { key: 'showStandardspiel', label: 'Standardspiel-Ergebnisse öffentlich listen' },
                      { key: 'showSpeedwiegen', label: 'Speedwiegen-Ergebnisse öffentlich listen' },
                      { key: 'showTeamwiegen', label: 'Teamwiegen-Ergebnisse öffentlich listen' },
                      { key: 'showAchievements', label: 'Freigeschaltete Errungenschaften öffentlich zeigen' }
                    ].map(item => (
                      <label key={item.key} className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-white/5 cursor-pointer hover:opacity-90">
                        <span className="text-xs font-bold pr-2">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={privacyState[item.key] ?? true}
                          onChange={e => setPrivacyState(prev => ({ ...prev, [item.key]: e.target.checked }))}
                          className="w-5 h-5 accent-[#238183] cursor-pointer rounded"
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSavePrivacy}
                    disabled={profileLoadingSection === 'privacy'}
                    className="w-full py-3 rounded-xl text-white font-black text-xs md:text-sm cursor-pointer shadow hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: BRAND_COLOR }}
                  >
                    {profileLoadingSection === 'privacy' ? 'Speichern...' : 'Datenschutzeinstellungen speichern'}
                  </button>
                  {profileSaveMessageOld?.section === 'privacy' && (
                    <p className={`text-xs font-bold ${profileSaveMessageOld.type === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
                      {profileSaveMessageOld.text}
                    </p>
                  )}
                </div>

                {/* Gefahrenzone */}
                <div className="p-4 md:p-5 rounded-2xl border border-red-500/30 bg-red-500/5 space-y-3">
                  <h4 className="font-black text-sm uppercase tracking-wide text-red-500 flex items-center space-x-2">
                    <i className="fas fa-trash-alt"></i>
                    <span>Gefahrenzone: Account löschen</span>
                  </h4>
                  <p className="text-xs opacity-70">
                    Löscht deinen Benutzeraccount unwiderruflich aus der Datenbank samt aller persönlichen Statistiken.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowDeleteProfileModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs cursor-pointer shadow"
                  >
                    Account unwiderruflich löschen...
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Prominenter Button ganz unten: Zurück ins Hauptmenü */}
          <div className="p-4 md:p-5 border-t border-gray-500/20 flex-shrink-0 flex justify-center bg-black/5 dark:bg-white/5 rounded-b-3xl">
            <button
              type="button"
              onClick={() => {
                playButtonSound();
                setShowProfileModal(false);
              }}
              className="w-full max-w-sm py-3.5 px-6 rounded-2xl text-white font-black text-sm md:text-base cursor-pointer shadow-lg hover:opacity-90 transition-all transform active:scale-95 flex items-center justify-center space-x-2"
              style={{ backgroundColor: BRAND_COLOR }}
            >
              <i className="fas fa-arrow-left"></i>
              <span>Zurück ins Hauptmenü</span>
            </button>
          </div>
        </div>
      </div>

      {/* NEU: Vollständiges Bestätigungs-Modal für "Account löschen" */}
      {showDeleteProfileModal && (
        <div className="fixed inset-0 z-[800] flex items-center justify-center p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/60 backdrop-blur-[1px]" />
          <div className={`bw-modal-surface relative z-10 p-6 rounded-3xl max-w-md w-full border-2 space-y-4 shadow-2xl ${darkMode ? 'bg-slate-900 border-red-500/50 text-white' : 'bg-white border-red-500/50 text-gray-900'}`}>
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center text-xl font-black mx-auto">
                ⚠️
              </div>
              <h3 className="text-xl font-black text-red-500">Account unwiderruflich löschen</h3>
              <p className="text-xs opacity-80 leading-relaxed">
                Diese Aktion löscht deinen Account und **alle** deine gespeicherten Spiele und Statistiken dauerhaft. Das kann nicht rückgängig gemacht werden!
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <label className="text-xs font-bold block text-center opacity-70">
                Tippe <span className="font-mono font-black text-red-500">LÖSCHEN</span> zum Bestätigen:
              </label>
              <input
                type="text"
                value={deleteProfileInput}
                onChange={e => setDeleteProfileInput(e.target.value)}
                placeholder="LÖSCHEN"
                className={`w-full p-3 text-center font-black rounded-xl border-2 text-sm ${darkMode ? 'border-red-500/30 bg-slate-800 text-white' : 'border-red-500/30 bg-gray-50 text-black'}`}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setShowDeleteProfileModal(false);
                  setDeleteProfileInput('');
                }}
                className="flex-1 py-3 rounded-xl font-black text-xs bg-slate-700 text-white hover:bg-slate-600 cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                onClick={handleDeleteProfile}
                disabled={deleteProfileInput !== 'LÖSCHEN' || deletingProfile}
                className="flex-1 py-3 rounded-xl font-black text-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-40 cursor-pointer shadow"
              >
                {deletingProfile ? 'Lösche...' : 'Endgültig Löschen'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📱 QR JOIN CODE MODAL */}
      {showJoinQrModal && (
        <div
          className="fixed inset-0 z-[970] flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowJoinQrModal(false);
          }}
        >
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div
            className={`bw-modal-surface relative z-10 rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-5 border-2 text-center animate-in zoom-in-95 ${
              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-gray-900'
            }`}
          >
            {/* Header */}
            <div className="flex justify-between items-center border-b pb-3 border-gray-500/20">
              <div className="flex items-center space-x-2 text-left">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-sm"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  <i className="fas fa-qrcode"></i>
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-tight">an Spiel per QR Code teilnehmen</h3>
                  <p className="text-[10px] opacity-60">Zeige diesen Code dem Host</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowJoinQrModal(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {/* QR Code Container */}
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className="p-4 rounded-2xl bg-white shadow-xl border-4 border-teal-500/30 flex items-center justify-center">
                {joinQrRemainingSeconds > 0 && joinQrValue ? (
                  <QRCodeSVG value={joinQrValue} size={190} level="M" />
                ) : (
                  <div className="w-[190px] h-[190px] flex flex-col items-center justify-center text-gray-500 space-y-2">
                    <i className="fas fa-clock text-3xl text-amber-500"></i>
                    <span className="text-xs font-bold">QR-Code abgelaufen</span>
                  </div>
                )}
              </div>

              {/* Player info */}
              <div className="flex items-center space-x-2">
                <PlayerAvatar
                  url={currentAvatarUrl}
                  name={profileUsername || 'Avatar'}
                  className="w-6 h-6"
                />
                <PlayerNameTag
                  name={profileUsername || 'Spieler'}
                  colorKey={selectedNameBgColor}
                  className="font-black text-sm px-2.5 py-0.5"
                />
                {selectedTitle && <PlayerTitleBadge title={selectedTitle} size="sm" />}
              </div>

              {/* Expiry status */}
              <p className="text-xs font-semibold opacity-70">
                {joinQrRemainingSeconds > 0 ? (
                  <span>
                    Gültig für noch <strong className="text-teal-500 font-mono font-bold">{Math.floor(joinQrRemainingSeconds / 60)}:{String(joinQrRemainingSeconds % 60).padStart(2, '0')}</strong> Min.
                  </span>
                ) : (
                  <span className="text-amber-500 font-bold">Code ist abgelaufen</span>
                )}
              </p>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={generateJoinQrCode}
                className="w-full py-3 rounded-xl border-2 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center space-x-2 border-teal-500/40 text-teal-600 dark:text-teal-400 hover:bg-teal-500/10"
              >
                <i className="fas fa-sync-alt"></i>
                <span>QR-Code neu generieren</span>
              </button>
              <button
                type="button"
                onClick={() => setShowJoinQrModal(false)}
                className="w-full py-3 rounded-xl text-white font-black text-xs uppercase tracking-wider shadow cursor-pointer active:scale-95 transition-all"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      <StatsHistoryChartModal
        isOpen={showStatsChartModal}
        onClose={() => setShowStatsChartModal(false)}
        games={myGameData}
        initialCategory={activeCategory}
        darkMode={darkMode}
      />
    </>
  );
};

// ZUSÄTZLICH: Default Export zur Vermeidung von Build-Fehlern (TS2613)
export default ProfileModal;