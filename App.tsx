import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { supabase, isSupabaseConfigured, DEFAULT_AVATAR_URL } from './supabaseClient';
import { User, Session } from '@supabase/supabase-js';
import { QRCodeCanvas as QRCode } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';
import QRScannerModal from './src/components/QRScannerModal';
import { GameState, Player, Round, Team, Achievement, ParsedRecord, Friend, PendingFriendRequest, Friendship, FriendshipJoined, RoundHistoryData } from './types';
import { calculateAverageDistance, calculateCompetitionRanks, calculateTeamCompetitionRanks, getRoundSummary, getTargetRange, SPECIAL_NUMBERS, TOGETHER_ACHIEVEMENT_IDS, checkTournamentAchievements } from './utils';

import {
  MASTER_ACHIEVEMENTS_DEFINITIONS,
  getAchievementMeta,
  getTeamAlternatingPlayerSequence,
  checkAchievements,
  checkSpeedAchievements,
  checkTeamAchievements,
  computeStandardRanksPerRound
} from './src/achievementsData';

import {
  LOGO_URL,
  INSTAGRAM_URL,
  BRAND_COLOR,
  GOLD_COLOR,
  DARK_GRAY,
  TOURNAMENT_TABLE_COLORS,
  SHOW_OPTIONS_BUTTON,
  PLAYER_COLORS,
  KLASSISCH_TARGETS,
  KLASSISCH_CAN_START_WEIGHT,
  KLASSISCH_OFFSETS,
  getKlassischTargetsForStartWeight,
  formatTableName,
  extractCustomName,
  shuffleArray,
  distributePlayers,
  getPlayerColor,
  parseRecords,
  GAME_MODES,
  GAME_MODE_META,
  normalizeGameMode,
  matchesGameMode,
  calculateUserModeStats
} from './src/constants';

import PlayerBadges from './src/components/PlayerBadges';
import ExpandableDates from './src/components/ExpandableDates';
import VerticalText from './src/components/VerticalText';
import AchievementBadge from './src/components/AchievementBadge';
import MonthAchievementBadge from './src/components/MonthAchievementBadge';
import {
  MONTHLY_STANDARD_ACHIEVEMENTS,
  isMonthlyStandardWinAchievementId,
} from './src/achievements/monthlyStandardWins';
import { PlayerUserIcon, ShotGlassIcon, AverageDiameterIcon, TotalSigmaIcon } from './src/components/MetricIcons';
import GameTable from './src/components/GameTable';
import { useScale, ScaleTarget } from './src/scale/useScale';
import { ScaleSettingsToggle } from './src/components/ScaleSettingsToggle';
import { ScaleBar } from './src/components/ScaleBar';
import { SpeedWeighingBoard, SpeedStageRow } from './src/components/speed/SpeedWeighingBoard';
import { useAdminDebug } from './src/hooks/useAdminDebug';
import {
  WeightWarning,
  evaluateRoundWeights,
  shouldIgnoreScaleDrop,
  getWeightWarningReasonLabel,
} from './src/utils/weightPlausibility';

import AdminAchievementsModal from './src/components/AdminAchievementsModal';
import ProfileModal from './src/components/ProfileModal';
import PlayerDetailsModal from './src/components/PlayerDetailsModal';
import FriendsModal from './src/components/FriendsModal';
import NameAutocompleteInput, { NameSuggestionItem } from './src/components/NameAutocompleteInput';
import AuthModal from './src/components/AuthModal';
import PlayerTitleBadge from './src/components/PlayerTitleBadge';
import PlayerLevelBadge from './src/components/PlayerLevelBadge';
import { WelcomeModal } from './src/components/WelcomeModal';
import { LevelUpModal } from './src/components/LevelUpModal';
import { ShareModal } from './src/components/ShareModal';
import { StartPlayerDrawModal } from './src/components/StartPlayerDrawModal';
import { AdminTitlesModal } from './src/components/AdminTitlesModal';
import { ScaleLoaderLogo } from './src/components/ScaleLoaderLogo';
import { calculateLevelFromXp, calculateGameXp, getTitleForLevel, xpForLevel } from './src/utils/levelSystem';
import {
  ACHIEVEMENT_DUPLICATE_WINDOW_MS,
  areAchievementAndGameModesCompatible,
  formatAchievementDate,
  getAchievementTimestampMs,
  groundAndDeduplicatePlayerAchievements,
  resolveCanonicalAchievementId
} from './src/utils/achievementGrounding';
import TitleUnlockToast from './src/components/TitleUnlockToast';
import { getUnlockedTitles, PlayerTitle } from './src/constants/titlesConfig';
import { isTestRoleUser, isAdminRoleUser } from './src/utils/roleUtils';
import { PlayerNameTag } from './src/components/PlayerNameTag';
import { PlayerAvatar } from './src/components/PlayerAvatar';
import { StandardPodiumProvider } from './src/contexts/StandardPodiumContext';
import { computeStandardPodiumMap } from './src/utils/standardPodium';
import { LeaderboardCard } from './src/components/LeaderboardCard';
import {
  recordQuestStat,
  consumePendingQuestIncrements,
  clearAllPendingQuestIncrements,
  recordDailyLoginClient,
  recordDailyXpClient,
  recordTop3OutcomeClient,
  getBerlinTimeParts
} from './src/utils/questEvaluator';
import { getAvatarFrameClass } from './src/constants/cosmeticsConfig';
import { mapLegacySurfaceTheme } from './src/utils/surfaceUnlockUtils';
import { sanitizeSerializedFrame } from './src/constants/frameStylesConfig';
import { GuildsLeaderboardView } from './src/components/GuildsLeaderboardView';
import {
  fetchFriendsAndRequests,
  sendFriendRequest as apiSendFriendRequest,
  acceptFriendRequest as apiAcceptFriendRequest,
  rejectFriendRequest as apiRejectFriendRequest,
  removeFriend as apiRemoveFriend
} from './src/services/friendService';
import { LiveGamesModal } from './src/components/LiveGamesModal';
import { DuelModeModal } from './src/components/DuelModeModal';
import { SpectatorView } from './src/components/SpectatorView';
import { LiveSpectatorPresence } from './src/components/LiveSpectatorPresence';
import {
  useLiveEmojiReactions,
  LiveEmojiOverlay,
  InGameEmojiToggle,
  getStoredEmojisEnabled,
  setStoredEmojisEnabled
} from './src/components/LiveEmojiReactions';
import {
  createActiveGame,
  updateActiveGame,
  finishActiveGame,
  abortActiveGame,
  cleanupFinishedActiveGames,
  adminClearAllActiveGames,
  fetchFriendsActiveGames,
  fetchResumableActiveGames,
  ActiveGame,
  ResumableGameSummary
} from './src/services/activeGamesService';
import { ResumeGameModal } from './src/components/ResumeGameModal';
import { syncExistingPushSubscription } from './src/services/pushService';
import { PushNotificationPanel } from './src/components/PushNotificationPanel';

import { WorldOfWiegenInfoModal } from './src/components/WorldOfWiegenInfoModal';
import { WorldOfWiegenQuestlogModal } from './src/components/WorldOfWiegenQuestlogModal';
import { WorldOfWiegenNotificationBanner } from './src/components/WorldOfWiegenNotificationBanner';
import { WorldOfWiegenMinigamesModal } from './src/components/WorldOfWiegenMinigamesModal';
import { AdminWorldOfWiegenView } from './src/components/AdminWorldOfWiegenView';
import {
  ActiveQuest,
  ActiveEffect,
  WorldOfWiegenPool,
  EffectDefinition,
  WorldOfWiegenDebugOverrides
} from './src/types/worldOfWiegen';
import {
  selectEligibleQuest,
  evaluateQuestAtRoundEnd,
  getQuestById,
  createQuestInstance,
  isWorldOfWiegenQuestTriggered,
  WORLD_OF_WIEGEN_QUESTS
} from './src/constants/worldOfWiegenQuests';
import {
  selectRewardEffect,
  getEffectByCode
} from './src/constants/worldOfWiegenEffects';
import { SeasonalBackgroundCanvas } from './src/components/SeasonalBackgroundCanvas';
import { SkyBackgroundCanvas } from './src/components/SkyBackgroundCanvas';
import { OceanEdgeBackdrop } from './src/backdrop/OceanEdgeBackdrop';
import { SolsticeBonfireBackdrop } from './src/backdrop/SolsticeBonfireBackdrop';
import { BranchOverlayBackdrop } from './src/backdrop/BranchOverlayBackdrop';
import { OktoberfestBackdrop } from './src/backdrop/OktoberfestBackdrop';
import {
  StarWarsDayBackdrop,
  type StarWarsEffectMode,
} from './src/backdrop/StarWarsDayBackdrop';
import type {
  OverrideMode,
  SeasonSelection,
  SpecialThemeId,
} from './src/backdrop/seasonAndSolstice';
import { AdminSeasonalControl } from './src/components/AdminSeasonalControl';
import { resolveSeasonalState } from './src/utils/seasonalResolver';
import {
  AppThemePreference,
  resolveSkyCycleState,
} from './src/utils/skyCycle';
import {
  AuroraOverride,
  AutumnGaleOverride,
  BloodMoonOverride,
  BonfireOverride,
  ChristmasTreesOverride,
  OceanEdgeOverride,
  RainOverride,
  SeasonalThemeOverride,
  ShootingStarsOverride,
  SnowGroundOverride,
} from './src/types/seasonal';

export const BUTTON_SOUND_URL = "https://mrmtucopoztvjlis.public.blob.vercel-storage.com/click-on-mouse.wav";
export const WOW_SOUND_URL = "https://mrmtucopoztvjlis.public.blob.vercel-storage.com/Wow%21%5B1%5D.mp3";

export const BUTTON_CLICK_VOLUME = 0.25;

const buttonAudio = typeof window !== 'undefined' ? new Audio(BUTTON_SOUND_URL) : null;
if (buttonAudio) {
  buttonAudio.preload = 'auto';
  buttonAudio.volume = BUTTON_CLICK_VOLUME;
}

const wowAudio = typeof window !== 'undefined' ? new Audio(WOW_SOUND_URL) : null;
if (wowAudio) wowAudio.preload = 'auto';

export const playGlobalClickSound = () => {
  if (!buttonAudio) return;
  buttonAudio.volume = BUTTON_CLICK_VOLUME;
  buttonAudio.currentTime = 0;
  buttonAudio.play().catch(() => {});
};

export const playWorldOfWiegenSound = () => {
  if (!wowAudio) return;
  wowAudio.currentTime = 0;
  wowAudio.play().catch(() => {});
};

declare const html2canvas: any;

const App: React.FC = () => {
  // Globaler Click-Listener für alle Buttons in der gesamten App
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, [role="button"]')) {
        playGlobalClickSound();
      }
    };
    window.addEventListener('click', handleGlobalClick, true);
    return () => window.removeEventListener('click', handleGlobalClick, true);
  }, []);

  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);
  const [profileRole, setProfileRole] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(true);

  const isSignedIn = !!supabaseUser;
  const user = supabaseUser;
  const effectiveUserRoleSource = supabaseUser ? { ...supabaseUser, profileRole } : null;
  const isAdmin = isSignedIn && isAdminRoleUser(effectiveUserRoleSource);
  const isTestUser = isSignedIn && isTestRoleUser(effectiveUserRoleSource);
  const hasAdminPanelAccess = isAdmin || isTestUser;
  const adminDebug = useAdminDebug({ isAdmin, authLoading });

  // Auth Modal States
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authEmailOrUsername, setAuthEmailOrUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authSubmitLoading, setAuthSubmitLoading] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setAuthLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      accessTokenRef.current = session?.access_token ?? null;
      setSupabaseSession(session);
      setSupabaseUser(session?.user ?? null);
      setAuthLoading(false);
    }).catch(err => {
      console.warn('Supabase getSession warning:', err);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        accessTokenRef.current = session?.access_token ?? null;
        setSupabaseSession(session);
        setSupabaseUser(session?.user ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Täglichen Login-Tag (Europe/Berlin) für Level-7-Quest "Kirschblütenregen" erfassen
  useEffect(() => {
    const uid = supabaseUser?.id;
    if (!uid) return;
    const todayBerlin = getBerlinTimeParts(Date.now()).dateKey;
    const pingKey = `bundeswiega_last_login_ping_v2_${uid}`;
    try {
      if (localStorage.getItem(pingKey) === todayBerlin) return;
    } catch {}
    recordDailyLoginClient(uid);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (supabaseSession?.access_token) {
      headers.Authorization = `Bearer ${supabaseSession.access_token}`;
    }
    fetch('/api/users/record-login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ userId: uid })
    })
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        if (json?.success) {
          try {
            localStorage.setItem(pingKey, todayBerlin);
          } catch {}
          window.dispatchEvent(new Event('questProgressUpdated'));
        }
      })
      .catch(() => {});
  }, [supabaseUser?.id, supabaseSession?.access_token]);

  const handleSignIn = async () => {
    setAuthSubmitLoading(true);
    setAuthError(null);

    let emailToUse = authEmailOrUsername.trim();

    // Prüfen ob Username oder E-Mail eingegeben wurde
    if (!emailToUse.includes('@')) {
      try {
        const res = await fetch(
          `/api/users/find-by-username?username=${encodeURIComponent(emailToUse)}`
        );
        const json = await res.json();
        if (!json.email) {
          setAuthError('Kein Account mit diesem Benutzernamen gefunden.');
          setAuthSubmitLoading(false);
          return;
        }
        emailToUse = json.email;
      } catch (e) {
        setAuthError('Fehler beim Suchen des Benutzernamens.');
        setAuthSubmitLoading(false);
        return;
      }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password: authPassword
    });
    if (error) setAuthError('Benutzername/E-Mail oder Passwort falsch.');
    else setShowAuthModal(false);
    setAuthSubmitLoading(false);
  };

  const handleSignUp = async () => {
    setAuthSubmitLoading(true);
    setAuthError(null);

    if (!authUsername.trim()) {
      setAuthError('Bitte einen Benutzernamen eingeben.');
      setAuthSubmitLoading(false);
      return;
    }

    if (authUsername.trim().length < 3) {
      setAuthError('Benutzername muss mindestens 3 Zeichen lang sein.');
      setAuthSubmitLoading(false);
      return;
    }

    // Prüfen ob Username bereits vergeben (case-insensitive)
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('username')
      .ilike('username', authUsername.trim())
      .limit(1);

    if (existingProfile && existingProfile.length > 0) {
      setAuthError(
        `Der Benutzername "${authUsername.trim()}" ist bereits vergeben. ` +
        `Bitte wähle einen anderen Namen (z.B. "${authUsername.trim()}123").`
      );
      setAuthSubmitLoading(false);
      return;
    }

    // Registrierung durchführen
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: authEmailOrUsername.trim(),
      password: authPassword,
      options: {
        data: {
          username: authUsername.trim(),
          role: 'user'
        }
      }
    });

    if (error) {
      setAuthError(error.message);
    } else {
      setAuthError(null);
      if (signUpData?.session) {
        setShowAuthModal(false);
      } else {
        setAuthSuccess('Registrierung erfolgreich! Falls erforderlich, bestätige bitte den Link in deinem E-Mail-Postfach.');
      }
    }
    setAuthSubmitLoading(false);
  };

  const handleForgotPassword = async () => {
    setAuthSubmitLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    const emailToUse = authEmailOrUsername.trim();
    if (!emailToUse) {
      setAuthError('Bitte gib deine E-Mail-Adresse ein.');
      setAuthSubmitLoading(false);
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(emailToUse, {
      redirectTo: window.location.origin || 'https://bundeswiega.vercel.app'
    });
    if (error) setAuthError(error.message);
    else setAuthSuccess('Reset-Link wurde gesendet! Prüfe dein E-Mail Postfach.');
    setAuthSubmitLoading(false);
  };

  const handleSignOut = async () => {
    try {
      if (isSupabaseConfigured()) {
        await supabase.auth.signOut();
      }
    } catch (err) {
      console.warn('SignOut warning:', err);
    }
    setSupabaseUser(null);
    setSupabaseSession(null);
    setShowProfileModal(false);
    window.location.reload();
  };
  
  // QR Join Table States
  const [showJoinTableModal, setShowJoinTableModal] = useState(false);
  const [qrCodeValue, setQrCodeValue] = useState('');
  const [qrExpiry, setQrExpiry] = useState<number | null>(null);

  // PWA Install-Prompt States & Handlers
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  // Detect iOS
  const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

  // Detect Android
  const isAndroid = typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent);

  // Detect ob bereits als PWA installiert
  const isStandalone = typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches
    || (window.navigator as any).standalone === true
  );

  // beforeinstallprompt Event abfangen (Android Chrome) & App-Install Status
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler as EventListener);

    // Prüfen ob bereits installiert
    const appInstalledHandler = () => {
      setIsAppInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', appInstalledHandler);

    if (isStandalone) setIsAppInstalled(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler as EventListener);
      window.removeEventListener('appinstalled', appInstalledHandler);
    };
  }, [isStandalone]);

  // Android: nativen Install-Dialog auslösen
  const handleInstallAndroid = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsAppInstalled(true);
        setDeferredPrompt(null);
        setShowInstallModal(false);
      }
    } else {
      // Falls kein Prompt verfügbar – Anleitung zeigen
      setShowInstallModal(true);
    }
  };

  // QR Scanner & Player Account Link States
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [scanningForPlayerId, setScanningForPlayerId] = useState<string | null>(null);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [playerAccountLinks, setPlayerAccountLinks] = useState<Record<string, { userId: string; userName: string; imageUrl?: string | null }>>({});
  const [teamMemberAccountLinks, setTeamMemberAccountLinks] = useState<Record<string, { userId: string; userName: string; imageUrl?: string | null }>>({});
  const [clerkUsers, setClerkUsers] = useState<Array<{ id: string; name: string; username?: string; email?: string; role?: string; level?: number; xp?: number; imageUrl?: string; title?: string }>>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState<string | null>(null);
  const [accountResultsSaved, setAccountResultsSaved] = useState<string[]>([]);
  const accessTokenRef = useRef<string | null>(null);
  const [autoSaveErrors, setAutoSaveErrors] = useState<Array<{
    userId: string;
    playerName: string;
    status: number;
    message: string;
    avg: number;
    schnaepse: number;
    gameMode: string;
    extraFields: Record<string, any>;
    achievementsPayload: any[];
    pendingIncrements: Record<string, any>;
    savedDate?: string;
    savedTotal?: number;
  }>>([]);
  const [autoSaveRetrying, setAutoSaveRetrying] = useState(false);
  const [userTitle, setUserTitle] = useState<string>('');
  const [userNameBgColor, setUserNameBgColor] = useState<string>('none');
  const [userNameGlow, setUserNameGlow] = useState<string>('none');
  const [userAvatarFrame, setUserAvatarFrame] = useState<string>('none');
  const [userColumnTheme, setUserColumnTheme] = useState<string>('none');
  const [userRowTheme, setUserRowTheme] = useState<string>('none');
  const [userLevel, setUserLevel] = useState<number>(1);
  const [userXp, setUserXp] = useState<number>(0);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [levelUpData, setLevelUpData] = useState<{ newLevel: number; unlockedTitle?: string }>({ newLevel: 1 });
  const [showAdminTitlesModal, setShowAdminTitlesModal] = useState(false);
  const [roundPlayerXp, setRoundPlayerXp] = useState<Record<string, { xpEarned: number; newLevel: number; newXp: number; levelUp?: boolean; xpBreakdown?: any }>>({});
  const [unlockedTitleToast, setUnlockedTitleToast] = useState<PlayerTitle | null>(null);
  const [qrSuccessToast, setQrSuccessToast] = useState<string | null>(null);

  // Hilfsfunktion: Prüft, ob ein Titel tatsächlich vergeben und aktiv ist
  const isValidTitle = (t?: string | null): boolean => {
    if (!t || typeof t !== 'string') return false;
    const trimmed = t.trim().toLowerCase();
    return !!trimmed && trimmed !== 'none' && trimmed !== 'kein titel' && trimmed !== 'kein_titel' && trimmed !== 'keiner' && trimmed !== 'null' && trimmed !== 'undefined';
  };

  // Titel-Lookup für Spieleranzeigen im gesamten System (liefert undefined wenn nicht belegt oder ausgeschaltet)
  const getPlayerTitle = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    if (playerObj?.title && isValidTitle(playerObj.title)) return playerObj.title.trim();
    if (!playerNameOrId) return undefined;
    const target = playerNameOrId.trim().toLowerCase();

    // 0. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if (foundInPlayers?.title && isValidTitle(foundInPlayers.title)) return foundInPlayers.title.trim();

    // 1. Eingeloggter Benutzer
    const currentName = (supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    const currentId = supabaseUser?.id;
    if ((currentName && currentName === target) || (currentId && currentId === playerNameOrId)) {
      if (isValidTitle(userTitle)) return userTitle.trim();
      const metaTitle = supabaseUser?.user_metadata?.title;
      if (isValidTitle(metaTitle)) return metaTitle.trim();
      return undefined;
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = playerAccountLinks[playerNameOrId];
    if (directLinked) {
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if (match?.title && isValidTitle(match.title)) return match.title.trim();
      try {
        const stored = localStorage.getItem(`bundeswiega_user_title_${directLinked.userId}`);
        if (stored && isValidTitle(stored)) return stored.trim();
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as Array<{ userId: string; userName: string }>).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      const match = clerkUsers.find(u => u.id === linked.userId);
      if (match?.title && isValidTitle(match.title)) return match.title.trim();
      try {
        const stored = localStorage.getItem(`bundeswiega_user_title_${linked.userId}`);
        if (stored && isValidTitle(stored)) return stored.trim();
      } catch {}
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if (matchUser?.title && isValidTitle(matchUser.title)) return matchUser.title.trim();

    // 3.5. Freunde-Liste
    const matchFriend = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    if (matchFriend?.title && isValidTitle(matchFriend.title)) return matchFriend.title.trim();

    // 4. LocalStorage Fallback (falls lokal abgespeichert)
    try {
      const stored = localStorage.getItem(`bundeswiega_user_title_${playerNameOrId}`) || localStorage.getItem(`bundeswiega_user_title_${target}`);
      if (stored && isValidTitle(stored)) return stored.trim();
    } catch {}

    return undefined;
  };

  // Namenshintergrund-Lookup für Spieleranzeigen im gesamten System
  const getPlayerNameBgColor = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    if (playerObj?.name_bg_color && playerObj.name_bg_color !== 'none') return playerObj.name_bg_color;
    if (!playerNameOrId) return undefined;
    const target = playerNameOrId.trim().toLowerCase();

    // 0. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if (foundInPlayers?.name_bg_color && foundInPlayers.name_bg_color !== 'none') return foundInPlayers.name_bg_color;

    // 1. Eingeloggter Benutzer
    const currentName = (profileUsername || supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    const currentId = supabaseUser?.id;
    if ((currentName && currentName === target) || (currentId && currentId === playerNameOrId)) {
      const userBg = (userNameBgColor && userNameBgColor !== 'none' ? userNameBgColor : undefined) || supabaseUser?.user_metadata?.name_bg_color;
      if (userBg && userBg !== 'none') return userBg;
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = (playerAccountLinks as any)[playerNameOrId];
    if (directLinked) {
      if (directLinked.name_bg_color && directLinked.name_bg_color !== 'none') return directLinked.name_bg_color;
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if ((match as any)?.name_bg_color && (match as any).name_bg_color !== 'none') return (match as any).name_bg_color;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_name_bg_${directLinked.userId}`);
        if (stored && stored !== 'none') return stored;
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as Array<{ userId: string; userName: string; name_bg_color?: string }>).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      if (linked.name_bg_color && linked.name_bg_color !== 'none') return linked.name_bg_color;
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.name_bg_color && (match as any).name_bg_color !== 'none') return (match as any).name_bg_color;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_name_bg_${linked.userId}`);
        if (stored && stored !== 'none') return stored;
      } catch {}
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.name_bg_color && (matchUser as any).name_bg_color !== 'none') return (matchUser as any).name_bg_color;

    // 3.5. Freunde-Liste
    const matchFriend = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    if (matchFriend?.name_bg_color && matchFriend.name_bg_color !== 'none') return matchFriend.name_bg_color;

    // 4. LocalStorage Fallback
    try {
      const stored = localStorage.getItem(`bundeswiega_user_name_bg_${playerNameOrId}`) || localStorage.getItem(`bundeswiega_user_name_bg_${target}`);
      if (stored && stored !== 'none') return stored;
    } catch {}

    return undefined;
  };

  // Neon-Glow Rahmen Lookup für Spieleranzeigen im gesamten System
  const getPlayerNameGlow = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    if ((playerObj as any)?.name_glow && (playerObj as any).name_glow !== 'none') return (playerObj as any).name_glow;
    if (!playerNameOrId) return undefined;
    const target = playerNameOrId.trim().toLowerCase();

    // 0. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if ((foundInPlayers as any)?.name_glow && (foundInPlayers as any).name_glow !== 'none') return (foundInPlayers as any).name_glow;

    // 1. Eingeloggter Benutzer
    const currentName = (profileUsername || supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    const currentId = supabaseUser?.id;
    if ((currentName && currentName === target) || (currentId && currentId === playerNameOrId)) {
      const glow = (userNameGlow && userNameGlow !== 'none' ? userNameGlow : undefined) || supabaseUser?.user_metadata?.name_glow;
      if (glow && glow !== 'none') return glow;
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = (playerAccountLinks as any)[playerNameOrId];
    if (directLinked) {
      if (directLinked.name_glow && directLinked.name_glow !== 'none') return directLinked.name_glow;
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if ((match as any)?.name_glow && (match as any).name_glow !== 'none') return (match as any).name_glow;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_name_glow_${directLinked.userId}`);
        if (stored && stored !== 'none') return stored;
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as any[]).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      if (linked.name_glow && linked.name_glow !== 'none') return linked.name_glow;
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.name_glow && (match as any).name_glow !== 'none') return (match as any).name_glow;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_name_glow_${linked.userId}`);
        if (stored && stored !== 'none') return stored;
      } catch {}
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.name_glow && (matchUser as any).name_glow !== 'none') return (matchUser as any).name_glow;

    // 3.5. Freunde-Liste
    const matchFriend = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    if (matchFriend?.name_glow && matchFriend.name_glow !== 'none') return matchFriend.name_glow;

    // 4. LocalStorage Fallback
    try {
      const stored = localStorage.getItem(`bundeswiega_user_name_glow_${playerNameOrId}`) || localStorage.getItem(`bundeswiega_user_name_glow_${target}`);
      if (stored && stored !== 'none') return stored;
    } catch {}

    return undefined;
  };

  // Avatar-Rahmen-Lookup für Spieleranzeigen im gesamten System
  const getPlayerAvatarFrame = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    const sanitizeNonNone = (val?: string | null): string | undefined => {
      if (!val) return undefined;
      const clean = sanitizeSerializedFrame(val);
      return clean !== 'none' ? clean : undefined;
    };

    const directObjFrame = sanitizeNonNone((playerObj as any)?.avatar_frame);
    if (directObjFrame) return directObjFrame;
    if (!playerNameOrId) return undefined;
    const target = playerNameOrId.trim().toLowerCase();

    // 0. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.name?.trim().toLowerCase() === target);
    const inPlayersFrame = sanitizeNonNone((foundInPlayers as any)?.avatar_frame);
    if (inPlayersFrame) return inPlayersFrame;

    // 1. Eingeloggter Benutzer
    const currentName = (supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    const currentId = supabaseUser?.id;
    if ((currentName && currentName === target) || (currentId && currentId === playerNameOrId)) {
      const frame = sanitizeNonNone(userAvatarFrame || supabaseUser?.user_metadata?.avatar_frame);
      if (frame) return frame;
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = (playerAccountLinks as any)[playerNameOrId];
    if (directLinked) {
      const linkedFrame = sanitizeNonNone(directLinked.avatar_frame);
      if (linkedFrame) return linkedFrame;
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      const matchFrame = sanitizeNonNone((match as any)?.avatar_frame);
      if (matchFrame) return matchFrame;
      try {
        const stored = sanitizeNonNone(localStorage.getItem(`bundeswiega_user_avatar_frame_${directLinked.userId}`));
        if (stored) return stored;
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as any[]).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      const linkedFrame = sanitizeNonNone(linked.avatar_frame);
      if (linkedFrame) return linkedFrame;
      const match = clerkUsers.find(u => u.id === linked.userId);
      const matchFrame = sanitizeNonNone((match as any)?.avatar_frame);
      if (matchFrame) return matchFrame;
      try {
        const stored = sanitizeNonNone(localStorage.getItem(`bundeswiega_user_avatar_frame_${linked.userId}`));
        if (stored) return stored;
      } catch {}
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    const matchUserFrame = sanitizeNonNone((matchUser as any)?.avatar_frame);
    if (matchUserFrame) return matchUserFrame;

    // 3.5. Freunde-Liste
    const matchFriend = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    const matchFriendFrame = sanitizeNonNone(matchFriend?.avatar_frame);
    if (matchFriendFrame) return matchFriendFrame;

    // 4. LocalStorage Fallback
    try {
      const stored = sanitizeNonNone(
        localStorage.getItem(`bundeswiega_user_avatar_frame_${playerNameOrId}`) ||
        localStorage.getItem(`bundeswiega_user_avatar_frame_${target}`)
      );
      if (stored) return stored;
    } catch {}

    return undefined;
  };

  // Spielspalten-Design-Lookup für Spieleranzeigen im gesamten System
  const getPlayerColumnTheme = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    const rawTarget = playerNameOrId || playerObj?.userId || playerObj?.id || playerObj?.name;
    const target = rawTarget ? rawTarget.trim().toLowerCase() : '';
    const currentId = supabaseUser?.id;
    const currentNames = new Set(
      [
        supabaseUser?.user_metadata?.username,
        profileUsername,
      ]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map(v => v.trim().toLowerCase())
    );

    // 1. Eingeloggter Benutzer hat immer Vorrang (verhindert veralteten playerObj-Cache nach Design-Wechsel)
    const objMatchesSelf = Boolean(
      currentId && (playerObj?.userId === currentId || playerObj?.id === currentId)
    );
    const keyMatchesSelf = Boolean(
      (currentId && playerNameOrId === currentId) ||
        (target && currentNames.has(target)) ||
        (playerObj?.name && currentNames.has(playerObj.name.trim().toLowerCase()))
    );
    if (objMatchesSelf || keyMatchesSelf) {
      const liveSelfTheme =
        userColumnTheme && userColumnTheme !== 'none' && userColumnTheme !== 'none:none'
          ? userColumnTheme
          : supabaseUser?.user_metadata?.ingame_column_theme;
      if (liveSelfTheme && liveSelfTheme !== 'none' && liveSelfTheme !== 'none:none') {
        return mapLegacySurfaceTheme(liveSelfTheme, 'column').key;
      }
      if (userColumnTheme === 'none' || userColumnTheme === 'none:none') {
        return undefined;
      }
    }

    // 2. Direkter Match in aktuellem playerObj (z. B. aus active_games für Zuschauer)
    if ((playerObj as any)?.ingame_column_theme && (playerObj as any).ingame_column_theme !== 'none' && (playerObj as any).ingame_column_theme !== 'none:none') {
      return mapLegacySurfaceTheme((playerObj as any).ingame_column_theme, 'column').key;
    }
    if (!target) return undefined;

    // 3. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.userId === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if ((foundInPlayers as any)?.ingame_column_theme && (foundInPlayers as any).ingame_column_theme !== 'none' && (foundInPlayers as any).ingame_column_theme !== 'none:none') {
      return mapLegacySurfaceTheme((foundInPlayers as any).ingame_column_theme, 'column').key;
    }

    // 4. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = playerNameOrId ? (playerAccountLinks as any)[playerNameOrId] : undefined;
    if (directLinked) {
      if (directLinked.ingame_column_theme && directLinked.ingame_column_theme !== 'none') return mapLegacySurfaceTheme(directLinked.ingame_column_theme, 'column').key;
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if ((match as any)?.ingame_column_theme && (match as any).ingame_column_theme !== 'none') return mapLegacySurfaceTheme((match as any).ingame_column_theme, 'column').key;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_col_theme_${directLinked.userId}`);
        if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'column').key;
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as any[]).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      if (linked.ingame_column_theme && linked.ingame_column_theme !== 'none') return mapLegacySurfaceTheme(linked.ingame_column_theme, 'column').key;
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.ingame_column_theme && (match as any).ingame_column_theme !== 'none') return mapLegacySurfaceTheme((match as any).ingame_column_theme, 'column').key;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_col_theme_${linked.userId}`);
        if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'column').key;
      } catch {}
    }

    // 5. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.ingame_column_theme && (matchUser as any).ingame_column_theme !== 'none') {
      return mapLegacySurfaceTheme((matchUser as any).ingame_column_theme, 'column').key;
    }

    // 6. LocalStorage Fallback
    try {
      const stored = (playerNameOrId && localStorage.getItem(`bundeswiega_user_col_theme_${playerNameOrId}`)) || localStorage.getItem(`bundeswiega_user_col_theme_${target}`);
      if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'column').key;
    } catch {}

    return undefined;
  };

  // Ranglisten-Zeilendesign-Lookup für Spieleranzeigen im gesamten System
  const getPlayerRowTheme = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    const rawTarget = playerNameOrId || playerObj?.userId || playerObj?.id || playerObj?.name;
    const target = rawTarget ? rawTarget.trim().toLowerCase() : '';
    const currentId = supabaseUser?.id;
    const currentNames = new Set(
      [
        supabaseUser?.user_metadata?.username,
        profileUsername,
      ]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map(v => v.trim().toLowerCase())
    );

    const objMatchesSelf = Boolean(
      currentId && (playerObj?.userId === currentId || playerObj?.id === currentId)
    );
    const keyMatchesSelf = Boolean(
      (currentId && playerNameOrId === currentId) ||
        (target && currentNames.has(target)) ||
        (playerObj?.name && currentNames.has(playerObj.name.trim().toLowerCase()))
    );
    if (objMatchesSelf || keyMatchesSelf) {
      const liveSelfTheme =
        userRowTheme && userRowTheme !== 'none' && userRowTheme !== 'none:none'
          ? userRowTheme
          : supabaseUser?.user_metadata?.leaderboard_row_theme;
      if (liveSelfTheme && liveSelfTheme !== 'none' && liveSelfTheme !== 'none:none') {
        return mapLegacySurfaceTheme(liveSelfTheme, 'tableRow').key;
      }
      if (userRowTheme === 'none' || userRowTheme === 'none:none') {
        return undefined;
      }
    }

    if ((playerObj as any)?.leaderboard_row_theme && (playerObj as any).leaderboard_row_theme !== 'none' && (playerObj as any).leaderboard_row_theme !== 'none:none') {
      return mapLegacySurfaceTheme((playerObj as any).leaderboard_row_theme, 'tableRow').key;
    }
    if (!target) return undefined;

    // 0. Direkter Match in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.userId === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if ((foundInPlayers as any)?.leaderboard_row_theme && (foundInPlayers as any).leaderboard_row_theme !== 'none' && (foundInPlayers as any).leaderboard_row_theme !== 'none:none') {
      return mapLegacySurfaceTheme((foundInPlayers as any).leaderboard_row_theme, 'tableRow').key;
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = playerNameOrId ? (playerAccountLinks as any)[playerNameOrId] : undefined;
    if (directLinked) {
      if (directLinked.leaderboard_row_theme && directLinked.leaderboard_row_theme !== 'none') return mapLegacySurfaceTheme(directLinked.leaderboard_row_theme, 'tableRow').key;
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if ((match as any)?.leaderboard_row_theme && (match as any).leaderboard_row_theme !== 'none') return mapLegacySurfaceTheme((match as any).leaderboard_row_theme, 'tableRow').key;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_row_theme_${directLinked.userId}`);
        if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'tableRow').key;
      } catch {}
    }

    const linked = (Object.values(playerAccountLinks) as any[]).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      if (linked.leaderboard_row_theme && linked.leaderboard_row_theme !== 'none') return mapLegacySurfaceTheme(linked.leaderboard_row_theme, 'tableRow').key;
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.leaderboard_row_theme && (match as any).leaderboard_row_theme !== 'none') return mapLegacySurfaceTheme((match as any).leaderboard_row_theme, 'tableRow').key;
      try {
        const stored = localStorage.getItem(`bundeswiega_user_row_theme_${linked.userId}`);
        if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'tableRow').key;
      } catch {}
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.leaderboard_row_theme && (matchUser as any).leaderboard_row_theme !== 'none') {
      return mapLegacySurfaceTheme((matchUser as any).leaderboard_row_theme, 'tableRow').key;
    }

    // 4. LocalStorage Fallback
    try {
      const stored = (playerNameOrId && localStorage.getItem(`bundeswiega_user_row_theme_${playerNameOrId}`)) || localStorage.getItem(`bundeswiega_user_row_theme_${target}`);
      if (stored && stored !== 'none') return mapLegacySurfaceTheme(stored, 'tableRow').key;
    } catch {}

    return undefined;
  };

  // Ermittelt, ob ein Spieler ein Gast ist (kein registrierter / verknüpfter Account)
  const isPlayerGuest = (playerNameOrId?: string, playerObj?: any): boolean => {
    if (playerObj?.isGuest === true) return true;
    if (playerObj?.isGuest === false) return false;
    if (playerObj?.userId || playerObj?.user_id) return false;
    if (playerObj?.id && (playerAccountLinks[playerObj.id]?.userId || teamMemberAccountLinks[playerObj.id]?.userId)) return false;

    // Bei aktiven Spielern außerhalb von Turnieren zählt ausschließlich die echte Account-Verknüpfung
    // (ein unlinked Gast mit zufällig gleichem Namen wie ein bestehender Account bleibt trotzdem Gast)
    if (playerObj && typeof playerObj === 'object' && playerObj.id && activeTournamentTable === null) {
      return true;
    }

    if (!playerNameOrId) return true;
    const target = playerNameOrId.trim().toLowerCase();

    // 1. Eingeloggter Benutzer
    const currentUsername = (supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    const currentEmail = (supabaseUser?.email || '').trim().toLowerCase();
    if (supabaseUser?.id && (
      (currentUsername && currentUsername === target) ||
      (currentEmail && currentEmail === target) ||
      playerNameOrId === supabaseUser.id
    )) {
      return false;
    }

    // 2. Verknüpfte Spieler-Accounts per ID
    const directLink = playerAccountLinks[playerNameOrId] || teamMemberAccountLinks[playerNameOrId];
    if (directLink?.userId) return false;

    // Verknüpfte Spieler-Accounts per Name oder User-ID
    const allLinks = [
      ...(Object.values(playerAccountLinks) as Array<{ userId: string; userName: string }>),
      ...(Object.values(teamMemberAccountLinks) as Array<{ userId: string; userName: string }>)
    ];
    const linked = allLinks.find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked?.userId) return false;

    // 3. Registrierte Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId ||
           u.name?.trim().toLowerCase() === target ||
           (u as any).username?.trim().toLowerCase() === target
    );
    if (matchUser?.id) return false;

    return true;
  };

  // Level-Lookup für Spieleranzeigen im gesamten System
  const getPlayerLevel = (playerNameOrId?: string): number => {
    if (!playerNameOrId) return 1;
    const target = playerNameOrId.trim().toLowerCase();

    // 1. Eingeloggter Benutzer
    const currentName = (supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    if ((currentName && currentName === target) || (supabaseUser?.id && supabaseUser.id === playerNameOrId)) {
      return userLevel || 1;
    }

    // 2. Verknüpfte Spieler-Accounts
    const linked = [
      ...(Object.values(playerAccountLinks) as Array<{ userId: string; userName: string }>),
      ...(Object.values(teamMemberAccountLinks) as Array<{ userId: string; userName: string }>)
    ].find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.xp !== undefined && (match as any)?.xp !== null) {
        return calculateLevelFromXp(Number((match as any).xp) || 0).level;
      }
      if ((match as any)?.level) return Math.min(20, Number((match as any).level) || 1);
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.xp !== undefined && (matchUser as any)?.xp !== null) {
      return calculateLevelFromXp(Number((matchUser as any).xp) || 0).level;
    }
    if ((matchUser as any)?.level) return Math.min(20, Number((matchUser as any).level) || 1);

    return 1;
  };

  // XP-Lookup für Spieleranzeigen im gesamten System
  const getPlayerXp = (playerNameOrId?: string): number => {
    if (!playerNameOrId) return 0;
    const target = playerNameOrId.trim().toLowerCase();

    const currentName = (supabaseUser?.user_metadata?.username || '').trim().toLowerCase();
    if ((currentName && currentName === target) || (supabaseUser?.id && supabaseUser.id === playerNameOrId)) {
      return userXp || 0;
    }

    const linked = [
      ...(Object.values(playerAccountLinks) as Array<{ userId: string; userName: string }>),
      ...(Object.values(teamMemberAccountLinks) as Array<{ userId: string; userName: string }>)
    ].find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      const match = clerkUsers.find(u => u.id === linked.userId);
      if ((match as any)?.xp !== undefined) return Number((match as any).xp) || 0;
    }

    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if ((matchUser as any)?.xp !== undefined) return Number((matchUser as any).xp) || 0;

    // 3.5. Freunde-Liste
    const matchFriend = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    if (matchFriend) {
      if (typeof matchFriend.xp === 'number' && matchFriend.xp > 0) return matchFriend.xp;
      if (matchFriend.level && matchFriend.level > 1) return xpForLevel(matchFriend.level);
    }

    return 0;
  };

  // Profilbild-Lookup für Spieleranzeigen im gesamten System
  const getPlayerAvatarUrl = (playerNameOrId?: string, playerObj?: Player): string | undefined => {
    if (playerObj?.avatar_url && playerObj.avatar_url.trim()) return playerObj.avatar_url.trim();
    if (playerObj?.imageUrl && playerObj.imageUrl.trim()) return playerObj.imageUrl.trim();
    if (!playerNameOrId) return undefined;
    const target = playerNameOrId.trim().toLowerCase();

    // 0. Direkter Treffer in players-Liste
    const foundInPlayers = players.find(p => p.id === playerNameOrId || p.name?.trim().toLowerCase() === target);
    if (foundInPlayers?.avatar_url && foundInPlayers.avatar_url.trim()) return foundInPlayers.avatar_url.trim();
    if (foundInPlayers?.imageUrl && foundInPlayers.imageUrl.trim()) return foundInPlayers.imageUrl.trim();

    // 0.5. Treffer in Freunden
    const foundInFriends = friends?.find(
      f => f.id === playerNameOrId || f.name?.trim().toLowerCase() === target
    );
    if (foundInFriends?.imageUrl && foundInFriends.imageUrl.trim()) return foundInFriends.imageUrl.trim();

    // 1. Eingeloggter Benutzer (Host)
    const currentName = (supabaseUser?.user_metadata?.username || supabaseUser?.email || '').trim().toLowerCase();
    const currentId = supabaseUser?.id;
    if ((currentName && currentName === target) || (currentId && currentId === playerNameOrId)) {
      const userAvatar = supabaseUser?.user_metadata?.avatar_url || (supabaseUser as any)?.avatar_url;
      if (userAvatar && userAvatar.trim()) return userAvatar.trim();
    }

    // 2. Verknüpfte Spieler-Accounts per Player-ID oder Name
    const directLinked = (playerAccountLinks as any)[playerNameOrId] || (teamMemberAccountLinks as any)[playerNameOrId];
    if (directLinked) {
      if (directLinked.imageUrl && directLinked.imageUrl.trim()) return directLinked.imageUrl.trim();
      if (directLinked.avatar_url && directLinked.avatar_url.trim()) return directLinked.avatar_url.trim();
      const match = clerkUsers.find(u => u.id === directLinked.userId);
      if (match?.imageUrl && match.imageUrl.trim()) return match.imageUrl.trim();
      if ((match as any)?.avatar_url && (match as any).avatar_url.trim()) return (match as any).avatar_url.trim();
    }

    const linked = (Object.values(playerAccountLinks) as Array<{ userId: string; userName: string; imageUrl?: string; avatar_url?: string }>).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    ) || (Object.values(teamMemberAccountLinks) as Array<{ userId: string; userName: string; imageUrl?: string; avatar_url?: string }>).find(
      l => l.userName?.trim().toLowerCase() === target || l.userId === playerNameOrId
    );
    if (linked) {
      if (linked.imageUrl && linked.imageUrl.trim()) return linked.imageUrl.trim();
      if (linked.avatar_url && linked.avatar_url.trim()) return linked.avatar_url.trim();
      const match = clerkUsers.find(u => u.id === linked.userId);
      if (match?.imageUrl && match.imageUrl.trim()) return match.imageUrl.trim();
      if ((match as any)?.avatar_url && (match as any).avatar_url.trim()) return (match as any).avatar_url.trim();
    }

    // 3. Benutzer-Liste aus Supabase/Backend
    const matchUser = clerkUsers.find(
      u => u.id === playerNameOrId || u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target
    );
    if (matchUser?.imageUrl && matchUser.imageUrl.trim()) return matchUser.imageUrl.trim();
    if ((matchUser as any)?.avatar_url && (matchUser as any).avatar_url.trim()) return (matchUser as any).avatar_url.trim();

    // 4. LocalStorage Fallback (falls lokal abgespeichert)
    try {
      const stored = localStorage.getItem(`bundeswiega_avatar_${playerNameOrId}`) || localStorage.getItem(`bundeswiega_avatar_${target}`);
      if (stored && stored.trim()) return stored.trim();
    } catch {}

    return undefined;
  };

  /**
   * Reichert eine Spielerliste vor dem Schreiben in active_games garantiert mit avatar_url an
   */
  const enrichPlayersForActiveGame = (playersList: Player[]): Player[] => {
    if (!Array.isArray(playersList)) return [];
    return playersList.map(p => {
      const avatar = getPlayerAvatarUrl(p.id, p) || getPlayerAvatarUrl(p.name, p) || p.avatar_url || p.imageUrl || null;
      const avatarFrame = getPlayerAvatarFrame(p.id, p) || getPlayerAvatarFrame(p.name, p) || (p as any).avatar_frame || 'none';
      const colTheme = getPlayerColumnTheme(p.id, p) || getPlayerColumnTheme(p.name, p) || (p as any).ingame_column_theme || 'none';
      const rowTheme = getPlayerRowTheme(p.id, p) || getPlayerRowTheme(p.name, p) || (p as any).leaderboard_row_theme || 'none';
      const nameBg = getPlayerNameBgColor(p.id, p) || getPlayerNameBgColor(p.name, p) || (p as any).name_bg_color || 'none';
      const nameGlow = getPlayerNameGlow(p.id, p) || getPlayerNameGlow(p.name, p) || (p as any).name_glow || 'none';
      const title = getPlayerTitle(p.id, p) || getPlayerTitle(p.name, p) || (p as any).title || '';
      return {
        ...p,
        avatar_url: avatar,
        imageUrl: avatar,
        avatar_frame: avatarFrame,
        ingame_column_theme: colTheme,
        leaderboard_row_theme: rowTheme,
        name_bg_color: nameBg,
        name_glow: nameGlow,
        title: title
      };
    });
  };

  // Prüfung auf neu freigeschaltete Titel
  const checkForNewTitles = (stats: any, targetUserId?: string) => {
    const uid = targetUserId || supabaseUser?.id;
    if (!uid) return;
    const storageKey = `bundeswiega_unlocked_titles_${uid}`;
    let known: string[] = [];
    const hasStorage = localStorage.getItem(storageKey) !== null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) known = JSON.parse(raw);
    } catch {
      known = [];
    }

    const unlocked = getUnlockedTitles(stats);
    const unlockedIds = unlocked.map(t => t.id);

    if (!hasStorage) {
      // Beim ersten Laden bestehende freigeschaltete Titel vormerken
      try {
        localStorage.setItem(storageKey, JSON.stringify(unlockedIds));
      } catch {}
      return;
    }

    // Neu freigeschaltete Titel ermitteln
    const newlyUnlocked = unlocked.filter(t => !known.includes(t.id));
    if (newlyUnlocked.length > 0) {
      const newest = newlyUnlocked[0];
      setUnlockedTitleToast(newest);
      try {
        const updatedKnown = Array.from(new Set([...known, ...unlockedIds]));
        localStorage.setItem(storageKey, JSON.stringify(updatedKnown));
      } catch {}
    }
  };

  // Titel direkt aus dem Toast ausrüsten
  const handleEquipTitleFromToast = async (titleName: string) => {
    setUserTitle(titleName);
    const uid = supabaseUser?.id;
    if (uid) {
      try {
        await supabase.auth.updateUser({ data: { title: titleName } });
        await supabase.from('profiles').update({ title: titleName }).eq('id', uid);
        localStorage.setItem(`bundeswiega_user_title_${uid}`, titleName);
        await fetch('/api/users/update-title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: uid, title: titleName })
        });
        await refreshUserData();
      } catch (e) {
        console.warn('Equip title warning:', e);
      }
    }
  };



  // Achievements Admin Modal State
  const [showAdminAchievementsModal, setShowAdminAchievementsModal] = useState(false);

  // Friends & Privacy States
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingFriendRequest[]>([]);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [friendRequestError, setFriendRequestError] = useState<string | null>(null);
  const [friendRequestSuccess, setFriendRequestSuccess] = useState<string | null>(null);
  const [privacyState, setPrivacyState] = useState<Record<string, boolean>>({
    showRecords: true,
    showStandardspiel: true,
    showSpeedwiegen: true,
    showTeamwiegen: true,
    showAchievements: true,
  });

  // Profile Modal State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [profileTab, setProfileTab] = useState<'profil' | 'rekorde' | 'wiegschaften' | 'freunde' | 'einstellungen'>('profil');
  const [showDeleteProfileModal, setShowDeleteProfileModal] = useState(false);
  const [deleteProfileInput, setDeleteProfileInput] = useState('');
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [recordsSortBy, setRecordsSortBy] = useState<'datum' | 'avg' | 'schnaepse' | 'total'>('datum');
  const [recordsSortDir, setRecordsSortDir] = useState<'asc' | 'desc'>('desc');
  const [profileUsername, setProfileUsername] = useState('');
  const [profileSaveState, setProfileSaveState] = useState<Record<string, 'idle' | 'loading' | 'success' | 'error'>>({});
  const [profileSaveMessage, setProfileSaveMessage] = useState<Record<string, string>>({});
  const [profileEmail, setProfileEmail] = useState('');
  const [profileCurrentPw, setProfileCurrentPw] = useState('');
  const [profileNewPw, setProfileNewPw] = useState('');
  const [profileNewPwConfirm, setProfileNewPwConfirm] = useState('');
  const [profileShowRecords, setProfileShowRecords] = useState(true);
  const [profileSaveMessageOld, setProfileSaveMessageOld] = useState<{ section: string; type: 'success' | 'error'; text: string } | null>(null);
  const [profileLoadingSection, setProfileLoadingSection] = useState<string | null>(null);

  const [myGameData, setMyGameData] = useState<any[]>([]);
  const [myAchievementsData, setMyAchievementsData] = useState<any[]>([]);
  const [recordsSubTab, setRecordsSubTab] = useState<string>('alle');
  const [profileStats, setProfileStats] = useState({
    gamesPlayed: 0,
    totalSchnaepse: 0,
    bestAvg: null as number | null,
    achievementsCount: 0,
    level: 1,
    xp: 0
  });

  const resetUserStates = () => {
    setSupabaseUser(null);
    setSupabaseSession(null);
    setProfileRole('');
    setProfileStats({
      gamesPlayed: 0,
      totalSchnaepse: 0,
      bestAvg: null,
      achievementsCount: 0,
      level: 1,
      xp: 0
    });
    setUserLevel(1);
    setUserXp(0);
    setMyGameData([]);
    setMyAchievementsData([]);
    setFriends([]);
    setPendingRequests([]);
    setProfileUsername('');
    setProfileEmail('');
    setProfileCurrentPw('');
    setProfileNewPw('');
    setProfileNewPwConfirm('');
    setProfileSaveMessageOld(null);
    setProfileSaveState({});
    setProfileSaveMessage({});
    setAccountResultsSaved([]);
    setPlayerAccountLinks({});
    setTeamMemberAccountLinks({});
  };

  const fetchServerProfileData = async (userId: string) => {
    try {
      const res = await fetch(`/api/users/profile-data?userId=${encodeURIComponent(userId)}`);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.warn('fetchServerProfileData network warning:', err);
    }
    return null;
  };

  const loadUserProfile = async (targetUserId?: string) => {
    const currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId || !isSupabaseConfigured()) return;

    try {
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUserId)
        .maybeSingle();

      if (profErr) {
        console.warn('loadUserProfile warning:', profErr.message || profErr);
      }

      if (prof) {
        setProfileRole(typeof prof.role === 'string' ? prof.role : '');
        if (prof.username) {
          setProfileUsername(prof.username);
        }
        const rawTitle = prof.selected_title ?? prof.title ?? supabaseUser?.user_metadata?.title ?? '';
        const activeTitle = isValidTitle(rawTitle) ? rawTitle.trim() : '';
        setUserTitle(activeTitle);
        const activeNameBg = prof.name_bg_color || supabaseUser?.user_metadata?.name_bg_color || localStorage.getItem(`bundeswiega_user_name_bg_${currentUserId}`) || 'none';
        setUserNameBgColor(activeNameBg);
        const activeNameGlow = prof.name_glow || supabaseUser?.user_metadata?.name_glow || localStorage.getItem(`bundeswiega_user_name_glow_${currentUserId}`) || 'none';
        setUserNameGlow(activeNameGlow);
        const activeFrame = sanitizeSerializedFrame(
          prof.avatar_frame || supabaseUser?.user_metadata?.avatar_frame || localStorage.getItem(`bundeswiega_user_avatar_frame_${currentUserId}`) || 'none'
        );
        setUserAvatarFrame(activeFrame);
        const activeColTheme = prof.ingame_column_theme || supabaseUser?.user_metadata?.ingame_column_theme || localStorage.getItem(`bundeswiega_user_col_theme_${currentUserId}`) || 'none';
        setUserColumnTheme(mapLegacySurfaceTheme(activeColTheme, 'column').key);
        const activeRowTheme = prof.leaderboard_row_theme || supabaseUser?.user_metadata?.leaderboard_row_theme || localStorage.getItem(`bundeswiega_user_row_theme_${currentUserId}`) || 'none';
        setUserRowTheme(mapLegacySurfaceTheme(activeRowTheme, 'tableRow').key);
        const xp = Number(prof.xp) || 0;
        const calculatedLvl = calculateLevelFromXp(xp).level;
        const lvl = Math.max(Number(prof.level) || 1, calculatedLvl);
        setUserLevel(lvl);
        setUserXp(xp);

        // 1. Willkommens-Modal prüfen:
        const welcomeKey = `bundeswiega_welcome_seen_${currentUserId}`;
        if (!localStorage.getItem(welcomeKey)) {
          setShowWelcomeModal(true);
        }

        // 2. Level-Up Modal bei Stufenaufstieg prüfen:
        const lastLevelKey = `bundeswiega_last_seen_level_${currentUserId}`;
        const lastSeenLevelStr = localStorage.getItem(lastLevelKey);
        if (lastSeenLevelStr !== null) {
          const lastSeenLevel = parseInt(lastSeenLevelStr, 10);
          if (lvl > lastSeenLevel) {
            setLevelUpData({ newLevel: lvl, unlockedTitle: prof.selected_title || getTitleForLevel(lvl) });
            setShowLevelUpModal(true);
            localStorage.setItem(lastLevelKey, String(lvl));
          }
        } else {
          // Erstanmeldung / Initialstand setzen, damit Level 1 nicht als Aufstieg gilt
          localStorage.setItem(lastLevelKey, String(lvl));
        }

        setPrivacyState({
          showRecords: prof.show_records ?? true,
          showStandardspiel: prof.show_standardspiel ?? true,
          showSpeedwiegen: prof.show_speedwiegen ?? true,
          showTeamwiegen: prof.show_teamwiegen ?? true,
          showAchievements: prof.show_achievements ?? true,
        });
        setProfileShowRecords(prof.show_records ?? true);
      }
    } catch (e: any) {
      console.warn('loadUserProfile exception:', e?.message || e);
    }
  };

  // Lädt alle Spielergebnisse inklusive der über teamwiegen_players verknüpften Spiele
  const fetchUserGamesWithTeamwiegen = async (userId: string) => {
    const combinedResults: any[] = [];
    const existingIds = new Set<string>();

    const addResultRow = (row: any, extra?: Record<string, any>) => {
      if (!row) return;
      const rowId = row.id !== undefined && row.id !== null ? String(row.id) : null;
      if (rowId) {
        if (existingIds.has(rowId)) return;
        existingIds.add(rowId);
      }
      combinedResults.push(extra ? { ...row, ...extra } : row);
    };

    try {
      const PAGE_SIZE = 1000;
      let from = 0;
      while (true) {
        const { data: directResults, error: dirErr } = await supabase
          .from('game_results')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (dirErr) {
          console.warn('game_results direct query warning:', dirErr.message || dirErr);
          break;
        }
        if (!Array.isArray(directResults) || directResults.length === 0) break;
        directResults.forEach(r => addResultRow(r));
        if (directResults.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
    } catch (e) {
      console.warn('direct game_results fetch error:', e);
    }

    try {
      const { data: teamPlayers, error: tpErr } = await supabase
        .from('teamwiegen_players')
        .select('game_id')
        .eq('user_id', userId)
        .range(0, 9999);

      if (tpErr) {
        console.warn('teamwiegen_players query warning:', tpErr.message || tpErr);
      }

      const teamGameIds = Array.from(
        new Set((teamPlayers || []).map((t: any) => t.game_id).filter(Boolean))
      );
      if (teamGameIds.length > 0) {
        const CHUNK_SIZE = 500;
        for (let i = 0; i < teamGameIds.length; i += CHUNK_SIZE) {
          const chunk = teamGameIds.slice(i, i + CHUNK_SIZE);
          const { data: teamGames, error: tgErr } = await supabase
            .from('game_results')
            .select('*')
            .in('id', chunk);

          if (tgErr) {
            console.warn('teamGames fetch warning:', tgErr.message || tgErr);
          }

          if (Array.isArray(teamGames) && teamGames.length > 0) {
            for (const tg of teamGames) {
              addResultRow(tg, { is_team_player: true });
            }
          }
        }
      }
    } catch (tpErr) {
      console.warn('teamwiegen_players query error:', tpErr);
    }

    combinedResults.sort((a, b) => {
      const timeA = new Date(a.created_at || (a.date ? a.date.split('.').reverse().join('-') : 0)).getTime();
      const timeB = new Date(b.created_at || (b.date ? b.date.split('.').reverse().join('-') : 0)).getTime();
      return timeB - timeA;
    });

    return combinedResults;
  };

  const fetchUserAchievementsPaginated = async (userId: string) => {
    const PAGE_SIZE = 1000;
    const allAchRows: any[] = [];
    const seenIds = new Set<string>();
    const addAchRow = (row: any) => {
      if (!row) return;
      const rowId = row.id !== undefined && row.id !== null ? String(row.id) : null;
      if (rowId) {
        if (seenIds.has(rowId)) return;
        seenIds.add(rowId);
      }
      allAchRows.push(row);
    };

    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from('achievements')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);

      if (error) {
        console.warn('fetchUserAchievementsPaginated warning:', error.message || error);
        break;
      }
      if (!data || data.length === 0) break;
      data.forEach(addAchRow);
      if (data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    return allAchRows;
  };

  const loadProfileStats = async (targetUserId?: string) => {
    if (!isSupabaseConfigured()) {
      setProfileStats({
        gamesPlayed: 0,
        totalSchnaepse: 0,
        bestAvg: null,
        achievementsCount: 0,
        level: 1,
        xp: 0
      });
      return;
    }

    const currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId) {
      setProfileStats({
        gamesPlayed: 0,
        totalSchnaepse: 0,
        bestAvg: null,
        achievementsCount: 0,
        level: 1,
        xp: 0
      });
      return;
    }

    try {
      // Versuche primär über das sichere Serverless-Backend abzufragen
      const serverData = await fetchServerProfileData(currentUserId);
      if (serverData && serverData.gameResults) {
        const dedupedServerAchs = groundAndDeduplicatePlayerAchievements(
          serverData.achievements || [],
          serverData.gameResults || []
        );
        const stats = calculateUserModeStats(
          serverData.gameResults,
          dedupedServerAchs,
          currentUserId,
          'alle'
        );

        setProfileStats({
          gamesPlayed: stats.gamesPlayed,
          totalSchnaepse: stats.totalSchnaepse,
          bestAvg: stats.bestAvg,
          achievementsCount: stats.achievementsCount,
          level: userLevel || 1,
          xp: userXp || 0
        });
        checkForNewTitles(stats, currentUserId);
        return;
      }
    } catch (apiErr) {
      console.warn('loadProfileStats via API fallback triggered:', apiErr);
    }

    try {
      const [results, rawAchs] = await Promise.all([
        fetchUserGamesWithTeamwiegen(currentUserId),
        fetchUserAchievementsPaginated(currentUserId)
      ]);
      const dedupedAchs = groundAndDeduplicatePlayerAchievements(rawAchs || [], results || []);

      const stats = calculateUserModeStats(
        results || [],
        dedupedAchs,
        currentUserId,
        'alle'
      );

      setProfileStats({
        gamesPlayed: stats.gamesPlayed,
        totalSchnaepse: stats.totalSchnaepse,
        bestAvg: stats.bestAvg,
        achievementsCount: dedupedAchs.length,
        level: userLevel || 1,
        xp: userXp || 0
      });
      checkForNewTitles(stats, currentUserId);
    } catch (err) {
      console.error('Error loading profile stats:', err);
      setProfileStats({
        gamesPlayed: 0,
        totalSchnaepse: 0,
        bestAvg: null,
        achievementsCount: 0,
        level: 1,
        xp: 0
      });
    }
  };

  const loadMyProfileData = async (targetUserId?: string) => {
    const currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId || !isSupabaseConfigured()) {
      setMyGameData([]);
      setMyAchievementsData([]);
      return;
    }

    await loadUserProfile(currentUserId);

    try {
      // Versuche primär über das sichere Serverless-Backend abzufragen (nur wenn es tatsächlich Arrays liefert)
      const serverData = await fetchServerProfileData(currentUserId);
      if (serverData && Array.isArray(serverData.gameResults) && Array.isArray(serverData.achievements)) {
        setMyGameData(serverData.gameResults);
        setMyAchievementsData(serverData.achievements);
        return;
      }
    } catch (apiErr) {
      console.warn('loadMyProfileData via API fallback triggered:', apiErr);
    }

    try {
      const [resData, allAchRows] = await Promise.all([
        fetchUserGamesWithTeamwiegen(currentUserId),
        fetchUserAchievementsPaginated(currentUserId)
      ]);
      setMyGameData(Array.isArray(resData) ? resData : []);
      setMyAchievementsData(allAchRows);
    } catch (e) {
      console.error('Error loading profile data:', e);
      setMyGameData([]);
      setMyAchievementsData([]);
    }
  };

  const loadMyResults = async (targetUserId?: string) => {
    if (!isSupabaseConfigured()) {
      setMyGameData([]);
      return;
    }

    const currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId) {
      console.warn('loadMyResults: keine User ID vorhanden');
      setMyGameData([]);
      return;
    }

    try {
      const serverData = await fetchServerProfileData(currentUserId);
      if (serverData && Array.isArray(serverData.gameResults)) {
        setMyGameData(serverData.gameResults);
        return;
      }
    } catch (apiErr) {
      console.warn('loadMyResults API fallback:', apiErr);
    }

    try {
      const safeData = await fetchUserGamesWithTeamwiegen(currentUserId);
      console.log('game_results (inkl. Teamwiegen) geladen:', safeData.length, 'Einträge');
      setMyGameData(safeData);
    } catch (err: any) {
      console.error('loadMyResults Exception:', err.message);
      setMyGameData([]);
    }
  };

  const loadMyAchievements = async (targetUserId?: string) => {
    if (!isSupabaseConfigured()) {
      setMyAchievementsData([]);
      return;
    }

    const currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId) {
      console.warn('loadMyAchievements: keine User ID vorhanden');
      setMyAchievementsData([]);
      return;
    }

    try {
      const serverData = await fetchServerProfileData(currentUserId);
      if (serverData && Array.isArray(serverData.achievements)) {
        setMyAchievementsData(serverData.achievements);
        return;
      }
    } catch (apiErr) {
      console.warn('loadMyAchievements API fallback:', apiErr);
    }

    try {
      const allAchRows = await fetchUserAchievementsPaginated(currentUserId);
      console.log('achievements geladen:', allAchRows.length, 'Einträge');
      setMyAchievementsData(allAchRows);
    } catch (err: any) {
      console.error('loadMyAchievements Exception:', err.message);
      setMyAchievementsData([]);
    }
  };

  const loadFriendships = async (targetUserId?: string) => {
    let currentUserId = targetUserId || supabaseUser?.id;
    if (!currentUserId) {
      const { data: { session } } = await supabase.auth.getSession();
      currentUserId = session?.user?.id;
    }
    if (!currentUserId) return;

    try {
      const { friends: loadedFriends, pendingRequests: loadedPending } =
        await fetchFriendsAndRequests(currentUserId, { viewerIsAdmin: isAdmin });
      setFriends(loadedFriends);
      setPendingRequests(loadedPending);
    } catch (err) {
      console.error('Fehler beim Laden der Freundesdaten:', err);
    }
  };

  useEffect(() => {
    if (!showProfileModal || !supabaseUser?.id) {
      if (showProfileModal && !supabaseUser?.id) {
        console.warn('showProfileModal: Keine aktive Supabase-Session');
        resetUserStates();
      }
      return;
    }

    const userId = supabaseUser.id;

    // Formular-Felder initialisieren
    setProfileUsername(supabaseUser.user_metadata?.username || '');
    setProfileEmail(supabaseUser.email || '');
    const p = supabaseUser.user_metadata?.privacy || {};
    setPrivacyState({
      showRecords: p.showRecords ?? (supabaseUser.user_metadata?.showRecords ?? true),
      showStandardspiel: p.showStandardspiel ?? true,
      showSpeedwiegen: p.showSpeedwiegen ?? true,
      showTeamwiegen: p.showTeamwiegen ?? true,
      showAchievements: p.showAchievements ?? true,
    });
    setProfileCurrentPw('');
    setProfileNewPw('');
    setProfileNewPwConfirm('');
    setProfileSaveMessageOld(null);
    setProfileSaveState({});
    setProfileSaveMessage({});

    let isMounted = true;
    (async () => {
      console.log('→ Lade Profil-Daten für:', userId);
      await Promise.allSettled([
        loadUserProfile(userId),
        loadProfileStats(userId),
        loadMyResults(userId),
        loadMyAchievements(userId),
        loadFriendships(userId)
      ]);
    })();

    return () => { isMounted = false; };
  }, [showProfileModal, supabaseUser?.id]);

  useEffect(() => {
    if (!showProfileModal || !supabaseUser?.id) return;
    if (profileTab === 'rekorde') {
      loadMyResults(supabaseUser.id);
      loadMyAchievements(supabaseUser.id);
    } else if (profileTab === 'freunde') {
      loadFriendships(supabaseUser.id);
    }
  }, [profileTab]);

  const handleSendFriendRequest = async () => {
    setFriendRequestError('');
    setFriendRequestSuccess('');

    const query = friendSearchQuery.trim();
    if (!query) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      const currentUserId = user?.id || supabaseUser?.id;
      if (!currentUserId) {
        setFriendRequestError('Sitzung fehlerhaft. Bitte melde dich erneut an.');
        return;
      }

      const res = await apiSendFriendRequest(currentUserId, query, { viewerIsAdmin: isAdmin });
      if (res.success) {
        setFriendRequestSuccess(res.message || 'Anfrage gesendet!');
        setFriendSearchQuery('');
        loadFriendships(currentUserId);
      } else {
        setFriendRequestError(res.error || 'Anfrage konnte nicht gesendet werden.');
      }
    } catch (err: any) {
      console.error('Fehler beim Senden:', err);
      setFriendRequestError(err?.message || 'Anfrage konnte nicht gesendet werden.');
    }
  };

  const handleAcceptFriendRequest = async (friendshipId: string) => {
    try {
      const res = await apiAcceptFriendRequest(friendshipId);
      if (res.success) {
        loadFriendships();
      } else if (res.error) {
        console.error('Error accepting friend request:', res.error);
      }
    } catch (e) {
      console.error('Error accepting friend request:', e);
    }
  };

  const handleRejectFriendRequest = async (friendshipId: string) => {
    try {
      const res = await apiRejectFriendRequest(friendshipId);
      if (res.success) {
        loadFriendships();
      } else if (res.error) {
        console.error('Error rejecting friend request:', res.error);
      }
    } catch (e) {
      console.error('Error rejecting friend request:', e);
    }
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    try {
      const res = await apiRemoveFriend(friendshipId);
      if (res.success) {
        loadFriendships();
      } else if (res.error) {
        console.error('Error removing friend:', res.error);
      }
    } catch (e) {
      console.error('Error removing friend:', e);
    }
  };

  const handleSavePrivacy = async () => {
    if (!isSupabaseConfigured()) return;
    const currentUserId = supabaseUser?.id;
    if (!currentUserId) return;

    setProfileLoadingSection('privacy');
    setProfileSaveMessageOld(null);
    try {
      const { error: dbErr } = await supabase
        .from('profiles')
        .update({
          show_records: privacyState.showRecords,
          show_standardspiel: privacyState.showStandardspiel,
          show_speedwiegen: privacyState.showSpeedwiegen,
          show_teamwiegen: privacyState.showTeamwiegen,
          show_achievements: privacyState.showAchievements,
          updated_at: new Date().toISOString()
        })
        .eq('id', currentUserId);

      if (dbErr) throw dbErr;

      await supabase.auth.updateUser({
        data: { showRecords: privacyState.showRecords }
      });

      setProfileSaveMessageOld({ section: 'privacy', type: 'success', text: 'Datenschutzeinstellungen erfolgreich in Supabase gespeichert!' });
      fetchRecords();
    } catch (err: any) {
      setProfileSaveMessageOld({ section: 'privacy', type: 'error', text: err.message || 'Fehler beim Speichern der Datenschutzeinstellungen.' });
    } finally {
      setProfileLoadingSection(null);
    }
  };

  const handleUsernameChange = async () => {
    const newName = profileUsername.trim();
    if (!newName) {
      setProfileSaveState(prev => ({ ...prev, username: 'error' }));
      return;
    }

    if (newName.length < 3 || newName.length > 40) {
      setProfileSaveState(prev => ({ ...prev, username: 'error' }));
      setProfileSaveMessage(prev => ({
        ...prev,
        username: 'Benutzername muss zwischen 3 und 40 Zeichen lang sein.'
      }));
      return;
    }

    const currentUserId = supabaseUser?.id;
    if (!currentUserId) {
      setProfileSaveState(prev => ({ ...prev, username: 'error' }));
      setProfileSaveMessage(prev => ({
        ...prev,
        username: 'Nicht authentifiziert. Bitte erneut anmelden.'
      }));
      return;
    }

    setProfileSaveState(prev => ({ ...prev, username: 'loading' }));

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      let serverHandled = false;

      if (accessToken) {
        try {
          const apiRes = await fetch('/api/users/update-username', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({ newUsername: newName })
          });
          const contentType = apiRes.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const apiJson = await apiRes.json();
            if (!apiRes.ok || !apiJson.success) {
              setProfileSaveState(prev => ({ ...prev, username: 'error' }));
              setProfileSaveMessage(prev => ({
                ...prev,
                username: apiJson.error || 'Benutzername konnte nicht gespeichert werden.'
              }));
              return;
            }
            serverHandled = true;
          }
        } catch (apiErr) {
          console.warn('API /users/update-username fallback triggered:', apiErr);
        }
      }

      if (!serverHandled) {
        // Fallback: direkte Supabase-Prüfung & Aktualisierung anhand user_id
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id, username')
          .ilike('username', newName)
          .neq('id', currentUserId)
          .limit(1);

        if (existingProfile && existingProfile.length > 0) {
          setProfileSaveState(prev => ({ ...prev, username: 'error' }));
          setProfileSaveMessage(prev => ({
            ...prev,
            username: `"${newName}" ist bereits vergeben. Bitte wähle einen anderen Namen (z.B. "${newName}123").`
          }));
          return;
        }

        const { error: profileError } = await supabase
          .from('profiles')
          .update({ username: newName })
          .eq('id', currentUserId);

        if (profileError) {
          setProfileSaveState(prev => ({ ...prev, username: 'error' }));
          setProfileSaveMessage(prev => ({ ...prev, username: profileError.message }));
          return;
        }

        await Promise.allSettled([
          supabase.from('game_results').update({ player_name: newName }).eq('user_id', currentUserId),
          supabase.from('achievements').update({ player_name: newName }).eq('user_id', currentUserId)
        ]);
      }

      // Username in Supabase Auth Metadaten synchronisieren
      const { error: authError } = await supabase.auth.updateUser({
        data: { username: newName }
      });

      if (authError) {
        console.warn('auth updateUser username warning:', authError.message);
      }

      // UI & Caches sofort mit dem neuen Namen synchronisieren
      await Promise.allSettled([
        loadUserProfile(currentUserId),
        loadProfileStats(currentUserId),
        fetchAllProfiles(),
        fetchRecords()
      ]);

      setProfileSaveState(prev => ({ ...prev, username: 'success' }));
      setProfileSaveMessage(prev => ({
        ...prev,
        username: '✅ Benutzername überall erfolgreich aktualisiert!'
      }));
    } catch (err: any) {
      setProfileSaveState(prev => ({ ...prev, username: 'error' }));
      setProfileSaveMessage(prev => ({
        ...prev,
        username: err?.message || 'Fehler beim Speichern des Benutzernamens.'
      }));
    }
  };

  const handleDeleteProfile = async () => {
    const currentUserId = supabaseUser?.id;
    if (deleteProfileInput !== 'delete' || !currentUserId) return;
    setDeletingProfile(true);
    try {
      const res = await fetch('/api/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await handleSignOut();
    } catch (err: any) {
      alert(`Fehler beim Löschen: ${err.message}`);
    } finally {
      setDeletingProfile(false);
    }
  };

  const sortedGameData = [...myGameData].sort((a, b) => {
    let valA: any, valB: any;
    switch (recordsSortBy) {
      case 'datum':
        valA = new Date(a.date ? a.date.split('.').reverse().join('-') : 0).getTime();
        valB = new Date(b.date ? b.date.split('.').reverse().join('-') : 0).getTime();
        break;
      case 'avg': valA = a.avg || 0; valB = b.avg || 0; break;
      case 'schnaepse': valA = a.schnaepse || 0; valB = b.schnaepse || 0; break;
      case 'total': valA = a.total || 0; valB = b.total || 0; break;
    }
    return recordsSortDir === 'asc' ? valA - valB : valB - valA;
  });



  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showAdminUsersView, setShowAdminUsersView] = useState(false);
  const [showAdminSeasonalView, setShowAdminSeasonalView] = useState(false);
  const [themePreference, setThemePreference] = useState<AppThemePreference>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_theme_preference');
      return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [simulatedSkyMinutes, setSimulatedSkyMinutes] = useState<number | null>(null);
  const [simulatedSkyDateKey, setSimulatedSkyDateKey] = useState<string | null>(null);
  const [cloudTriggerCount, setCloudTriggerCount] = useState<number>(0);
  const [lightningTriggerCount, setLightningTriggerCount] = useState<number>(0);
  const [gameState, setGameState] = useState<GameState>(GameState.START);

  // Saisonale Hintergrund-Animationen (Admin-Override + automatische Datum/Uhrzeit-Auswertung)
  const [seasonalThemeOverride, setSeasonalThemeOverride] = useState<SeasonalThemeOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_theme_override');
      return (saved as SeasonalThemeOverride) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [seasonalAuroraOverride, setSeasonalAuroraOverride] = useState<AuroraOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_aurora_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [seasonalRainOverride, setSeasonalRainOverride] = useState<RainOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_rain_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [seasonalSnowGroundOverride, setSeasonalSnowGroundOverride] = useState<SnowGroundOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_snow_ground_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [seasonalChristmasTreesOverride, setSeasonalChristmasTreesOverride] = useState<ChristmasTreesOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_christmas_trees_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [snowDriftEnabled, setSnowDriftEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_snow_drift');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [seasonalOceanEdgeOverride, setSeasonalOceanEdgeOverride] = useState<OceanEdgeOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_ocean_edge_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [oceanWavesEnabled, setOceanWavesEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_ocean_waves');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [seasonalEnabled, setSeasonalEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_seasonal_enabled');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [seasonSelection, setSeasonSelection] = useState<SeasonSelection>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_season_selection');
      return saved === 'spring' || saved === 'summer' || saved === 'autumn' || saved === 'winter'
        ? saved
        : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [specialThemeOverrides, setSpecialThemeOverrides] = useState<
    Partial<Record<SpecialThemeId, OverrideMode>>
  >(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_special_theme_overrides');
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [bonfireOverride, setBonfireOverride] = useState<BonfireOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_bonfire_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [shootingStarsOverride, setShootingStarsOverride] = useState<ShootingStarsOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_shooting_stars_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [autumnGaleOverride, setAutumnGaleOverride] = useState<AutumnGaleOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_autumn_gale_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [bloodMoonOverride, setBloodMoonOverride] = useState<BloodMoonOverride>(() => {
    try {
      const saved = localStorage.getItem('bundeswiega_blood_moon_override');
      return saved === 'on' || saved === 'off' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [seasonalClock, setSeasonalClock] = useState<Date>(() => new Date());
  const [starWarsEffectMode, setStarWarsEffectMode] = useState<StarWarsEffectMode>('duel');

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSeasonalClock(new Date());
    }, 60 * 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_theme_preference', themePreference);
    } catch {}
  }, [themePreference]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_theme_override', seasonalThemeOverride);
    } catch {}
  }, [seasonalThemeOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_aurora_override', seasonalAuroraOverride);
    } catch {}
  }, [seasonalAuroraOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_rain_override', seasonalRainOverride);
    } catch {}
  }, [seasonalRainOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_snow_ground_override', seasonalSnowGroundOverride);
    } catch {}
  }, [seasonalSnowGroundOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_christmas_trees_override', seasonalChristmasTreesOverride);
    } catch {}
  }, [seasonalChristmasTreesOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_snow_drift', String(snowDriftEnabled));
    } catch {}
  }, [snowDriftEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_ocean_edge_override', seasonalOceanEdgeOverride);
    } catch {}
  }, [seasonalOceanEdgeOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_ocean_waves', String(oceanWavesEnabled));
    } catch {}
  }, [oceanWavesEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_seasonal_enabled', String(seasonalEnabled));
    } catch {}
  }, [seasonalEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_season_selection', seasonSelection);
    } catch {}
  }, [seasonSelection]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'bundeswiega_special_theme_overrides',
        JSON.stringify(specialThemeOverrides)
      );
    } catch {}
  }, [specialThemeOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_bonfire_override', bonfireOverride);
    } catch {}
  }, [bonfireOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_shooting_stars_override', shootingStarsOverride);
    } catch {}
  }, [shootingStarsOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_autumn_gale_override', autumnGaleOverride);
    } catch {}
  }, [autumnGaleOverride]);

  useEffect(() => {
    try {
      localStorage.setItem('bundeswiega_blood_moon_override', bloodMoonOverride);
    } catch {}
  }, [bloodMoonOverride]);

  const handleSpecialThemeOverrideChange = useCallback(
    (id: SpecialThemeId, mode: OverrideMode) => {
      setSpecialThemeOverrides((prev) => ({ ...prev, [id]: mode }));
    },
    []
  );

  const handleResetSpecialThemeOverrides = useCallback(() => {
    setSpecialThemeOverrides({});
  }, []);

  const simulatedSkyDate = useMemo(() => {
    if (simulatedSkyMinutes === null && simulatedSkyDateKey === null) return null;
    const d = new Date(seasonalClock);
    if (simulatedSkyDateKey) {
      const [y, m, day] = simulatedSkyDateKey.split('-').map(Number);
      if (y && m && day) {
        d.setFullYear(y, m - 1, day);
      }
    }
    if (simulatedSkyMinutes !== null) {
      d.setHours(Math.floor(simulatedSkyMinutes / 60), simulatedSkyMinutes % 60, 0, 0);
    }
    return d;
  }, [simulatedSkyMinutes, simulatedSkyDateKey, seasonalClock]);

  const skyCycleState = useMemo(
    () =>
      resolveSkyCycleState(
        simulatedSkyDate ?? seasonalClock,
        seasonSelection === 'auto' ? undefined : seasonSelection
      ),
    [simulatedSkyDate, seasonalClock, seasonSelection]
  );

  const resolvedSeasonal = useMemo(
    () =>
      resolveSeasonalState(simulatedSkyDate ?? seasonalClock, {
        theme: seasonalThemeOverride,
        seasonSelection,
        specialThemeOverrides,
        auroraOverride: seasonalAuroraOverride,
        rainOverride: seasonalRainOverride,
        snowGroundOverride: seasonalSnowGroundOverride,
        oceanEdgeOverride: seasonalOceanEdgeOverride,
        christmasTreesOverride: seasonalChristmasTreesOverride,
        bonfireOverride,
        shootingStarsOverride,
        autumnGaleOverride,
        bloodMoonOverride,
      }),
    [
      simulatedSkyDate,
      seasonalClock,
      seasonalThemeOverride,
      seasonSelection,
      specialThemeOverrides,
      seasonalAuroraOverride,
      seasonalRainOverride,
      seasonalSnowGroundOverride,
      seasonalOceanEdgeOverride,
      seasonalChristmasTreesOverride,
      bonfireOverride,
      shootingStarsOverride,
      autumnGaleOverride,
      bloodMoonOverride,
    ]
  );

  const starWarsNightOverride = seasonalEnabled && resolvedSeasonal.starWarsDayActive;
  const darkMode = starWarsNightOverride
    ? true
    : themePreference === 'auto'
      ? skyCycleState.suggestedTheme === 'dark'
      : themePreference === 'dark';

  // Live Spectator Mode States
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const activeGameIdRef = useRef<string | null>(null);
  activeGameIdRef.current = activeGameId;
  const lastSyncedActivePayloadRef = useRef<string>('');
  const liveSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveSyncRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveSyncRetryCountRef = useRef<number>(0);
  const liveSyncDiscreteSigRef = useRef<string>('');
  const latestActiveSnapshotRef = useRef<(() => { currentRound: number; players: any[]; gameData: Record<string, any> } | null) | null>(null);

  const [showLiveGamesModal, setShowLiveGamesModal] = useState(false);
  const [showResumeGameModal, setShowResumeGameModal] = useState(false);
  const [resumableGames, setResumableGames] = useState<ResumableGameSummary[]>([]);
  const [resumableLoading, setResumableLoading] = useState(false);
  const [duelAutoResumeId, setDuelAutoResumeId] = useState<string | null>(null);
  const [showPushModal, setShowPushModal] = useState(false);
  const [spectatingGame, setSpectatingGame] = useState<ActiveGame | null>(null);
  const [activeFriendsGamesCount, setActiveFriendsGamesCount] = useState<number>(0);

  // In-Game Live-Emoji-Reaktionen (Standard: aktiv, lokal im localStorage gespeichert)
  const [emojisEnabled, setEmojisEnabled] = useState<boolean>(() => getStoredEmojisEnabled());
  const toggleEmojisEnabled = () => {
    setEmojisEnabled((prev) => {
      const next = !prev;
      setStoredEmojisEnabled(next);
      return next;
    });
  };
  const {
    reactions: inGameEmojiReactions,
    removeReaction: removeInGameEmojiReaction
  } = useLiveEmojiReactions({
    gameId: !spectatingGame && gameState !== GameState.START ? activeGameId : null,
    emojisEnabled
  });

  // Bestehendes Geräte-Push-Abo automatisch mit eingeloggtem Account (user_id) verknüpfen
  useEffect(() => {
    if (authLoading) return;
    if (supabaseUser?.id) {
      syncExistingPushSubscription(supabaseUser.id);
    }
  }, [authLoading, supabaseUser?.id]);

  // Deep-Link beim Klick auf eine Web-Push-Benachrichtigung öffnen
  useEffect(() => {
    if (authLoading) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const pushTarget = params.get('push');
      if (!pushTarget) return;

      if (pushTarget === 'live' && isSignedIn) {
        setShowLiveGamesModal(true);
      } else if (pushTarget === 'friends' && isSignedIn) {
        setProfileTab('freunde');
        setShowProfileModal(true);
      } else if (pushTarget === 'guild' && isSignedIn) {
        setProfileTab('wiegschaften');
        setShowProfileModal(true);
      } else if (pushTarget === 'tournament') {
        const tName = params.get('tournament');
        fetchTournamentsList();
        if (tName) {
          openTournamentDetail(tName);
        } else {
          setShowTournamentOverview(true);
        }
      }

      params.delete('push');
      params.delete('tournament');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // ignore URL parse errors
    }
  }, [authLoading, isSignedIn]);

  const refreshResumableGames = useCallback(async () => {
    if (!isSignedIn || !supabaseUser?.id) {
      setResumableGames([]);
      return;
    }
    setResumableLoading(true);
    try {
      const res = await fetchResumableActiveGames(accessTokenRef.current);
      if (res.success) {
        setResumableGames(res.games);
      }
    } finally {
      setResumableLoading(false);
    }
  }, [isSignedIn, supabaseUser?.id]);

  // Zähler der aktiven Spiele von Freunden & eigene fortsetzbare Spiele aktualisieren
  useEffect(() => {
    cleanupFinishedActiveGames();
    if (isSignedIn && supabaseUser?.id && gameState === GameState.START) {
      fetchFriendsActiveGames(supabaseUser.id, { viewerIsAdmin: isAdmin })
        .then(games => setActiveFriendsGamesCount(games.length))
        .catch(() => {});
      void refreshResumableGames();
    } else if (!isSignedIn) {
      setResumableGames([]);
    }
  }, [isSignedIn, supabaseUser?.id, gameState, isAdmin, refreshResumableGames]);

  // Bei Fenster-Fokus im Hauptmenü fortsetzbare Spiele erneut prüfen
  useEffect(() => {
    if (!isSignedIn || !supabaseUser?.id || gameState !== GameState.START) return;
    const handleFocus = () => {
      void refreshResumableGames();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [isSignedIn, supabaseUser?.id, gameState, refreshResumableGames]);

  // Beim Verlassen/Neuladen: Spiel bleibt in_progress; aktueller Stand wird optional per keepalive gesichert
  useEffect(() => {
    const handleAppExit = () => {
      const gId = activeGameIdRef.current;
      if (!gId || !accessTokenRef.current) return;
      const snap = latestActiveSnapshotRef.current?.();
      if (!snap) return;
      try {
        fetch('/api/active-games/snapshot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessTokenRef.current}`
          },
          body: JSON.stringify({
            gameId: gId,
            currentRound: snap.currentRound,
            players: snap.players,
            gameData: snap.gameData
          }),
          keepalive: true
        }).catch(() => {});
      } catch {}
    };

    window.addEventListener('pagehide', handleAppExit);
    window.addEventListener('beforeunload', handleAppExit);
    return () => {
      window.removeEventListener('pagehide', handleAppExit);
      window.removeEventListener('beforeunload', handleAppExit);
    };
  }, []);

  // Floating Banner nach 3 Sekunden zeigen wenn auf Handy und noch nicht installiert
  useEffect(() => {
    if (!isAppInstalled && (isIOS || isAndroid) && gameState === GameState.START) {
      const alreadyShown = localStorage.getItem('installBannerShown');
      if (!alreadyShown) {
        const timer = setTimeout(() => setShowInstallBanner(true), 3000);
        return () => clearTimeout(timer);
      }
    }
  }, [gameState, isAppInstalled, isIOS, isAndroid]);

  const questInitUserIdRef = useRef<string | null>(null);

  // Bei Login & Rückkehr ins Hauptmenü Nutzerprofil, Level-Up / Welcome & Freunde prüfen
  useEffect(() => {
    if (supabaseUser?.id && gameState === GameState.START) {
      loadUserProfile(supabaseUser.id);
      loadFriendships(supabaseUser.id);
      if (questInitUserIdRef.current !== supabaseUser.id) {
        questInitUserIdRef.current = supabaseUser.id;
        fetch('/api/users/evaluate-quests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: supabaseUser.id })
        })
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            if (data && Number(data.xpGained) > 0) {
              loadUserProfile(supabaseUser.id);
            }
          })
          .catch(() => {});
      }
    } else if (!supabaseUser?.id) {
      questInitUserIdRef.current = null;
    }
  }, [supabaseUser?.id, gameState]);
  const [playerCount, setPlayerCount] = useState(3);
  const [isShortMode, setIsShortMode] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundHistory, setRoundHistory] = useState<RoundHistoryData>({ playerIds: [], ranksPerRound: [] });
  const gameBaseTimestampRef = useRef<number>(Date.now());
  const [currentRoundResults, setCurrentRoundResults] = useState<Record<string, string>>({});
  const [currentRoundTargets, setCurrentRoundTargets] = useState<Record<string, string>>({});
  const [showSummary, setShowSummary] = useState(false);
  const [showFinalIntro, setShowFinalIntro] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showModeInfo, setShowModeInfo] = useState(false);
  const [tournamentMode, setTournamentMode] = useState(false);
  const [showTournamentInfo, setShowTournamentInfo] = useState(false);

  // World of Wiegen (Wiegen forever) States
  const [worldOfWiegenEnabled, setWorldOfWiegenEnabled] = useState(false);
  const [worldOfWiegenPool, setWorldOfWiegenPool] = useState<WorldOfWiegenPool>('kreiswiega');
  const [showWorldOfWiegenInfo, setShowWorldOfWiegenInfo] = useState(false);
  const [showWorldOfWiegenQuestlog, setShowWorldOfWiegenQuestlog] = useState(false);
  const [showAdminWorldOfWiegen, setShowAdminWorldOfWiegen] = useState(false);
  const canUseWowOverrides = isTestUser || isAdmin;
  const [wowDebugOverrides, setWowDebugOverrides] = useState<WorldOfWiegenDebugOverrides>({
    forcedQuestId: null,
    forcedEffectCode: null
  });
  useEffect(() => {
    if (!canUseWowOverrides && (wowDebugOverrides.forcedQuestId || wowDebugOverrides.forcedEffectCode)) {
      setWowDebugOverrides({ forcedQuestId: null, forcedEffectCode: null });
    }
  }, [canUseWowOverrides, wowDebugOverrides.forcedQuestId, wowDebugOverrides.forcedEffectCode]);
  const [activeQuests, setActiveQuests] = useState<ActiveQuest[]>([]);
  const [questHistory, setQuestHistory] = useState<ActiveQuest[]>([]);
  const [activeEffects, setActiveEffects] = useState<ActiveEffect[]>([]);
  const [effectHistory, setEffectHistory] = useState<ActiveEffect[]>([]);
  const [pendingNewQuest, setPendingNewQuest] = useState<ActiveQuest | null>(null);
  const [pendingQuestChoicePlayer, setPendingQuestChoicePlayer] = useState<Player | null>(null);
  const [pendingQuestDistributionQueue, setPendingQuestDistributionQueue] = useState<Player[]>([]);
  const [pendingQuestDistributionContext, setPendingQuestDistributionContext] = useState<{
    currentRoundIdx: number;
    playerRanks: Map<string, number>;
    playerAverages: Map<string, number>;
    allPlayers: Player[];
  } | null>(null);

  const handleSelectQuestDifficulty = (player: Player, chosenPool: WorldOfWiegenPool) => {
    if (!pendingQuestDistributionContext) return;
    const { currentRoundIdx, playerRanks, playerAverages, allPlayers } = pendingQuestDistributionContext;
    const existingQuestIds = activeQuests.map(q => q.questId);

    const selection = selectEligibleQuest(
      player,
      allPlayers,
      currentRoundIdx + 1,
      playerRanks,
      playerAverages,
      chosenPool,
      existingQuestIds,
      canUseWowOverrides ? wowDebugOverrides.forcedQuestId : null
    );

    if (selection) {
      const newQuest = createQuestInstance(
        selection.quest,
        player,
        chosenPool,
        currentRoundIdx,
        playerRanks,
        playerAverages,
        selection.targetPlayer,
        selection.targetValue
      );
      setPendingNewQuest(newQuest);
    } else {
      const myRank = playerRanks.get(player.id) || 1;
      const fallbackDef = WORLD_OF_WIEGEN_QUESTS.find(q => {
        if (q.id === 'better_than_x' && myRank === 1) return false;
        return q.pool === 'both' || q.pool === chosenPool;
      }) || WORLD_OF_WIEGEN_QUESTS[1];
      const newQuest = createQuestInstance(
        fallbackDef,
        player,
        chosenPool,
        currentRoundIdx,
        playerRanks,
        playerAverages
      );
      setPendingNewQuest(newQuest);
    }
  };

  const handleConfirmRevealedQuest = () => {
    if (pendingNewQuest) {
      setActiveQuests(prev => [...prev, pendingNewQuest]);
      setPendingNewQuest(null);
    }

    if (pendingQuestDistributionQueue.length > 0) {
      const nextPlayer = pendingQuestDistributionQueue[0];
      setPendingQuestChoicePlayer(nextPlayer);
      setPendingQuestDistributionQueue(prev => prev.slice(1));
    } else {
      setPendingQuestChoicePlayer(null);
      setPendingQuestDistributionContext(null);
    }
  };

  const handleUpdatePendingEffect = (updatedEffect: ActiveEffect) => {
    if (pendingEffectUnlock) {
      setPendingEffectUnlock(prev => prev ? { ...prev, activeEffect: updatedEffect } : null);
    }
    setActiveEffects(prev => prev.map(e => (e.id === updatedEffect.id ? updatedEffect : e)));
    setEffectHistory(prev => prev.map(e => (e.id === updatedEffect.id ? updatedEffect : e)));
  };

  const handleUpdatePendingQuestTarget = (targetPlayer: Player) => {
    if (!pendingNewQuest) return;
    let customDesc = pendingNewQuest.customDescription;
    if (pendingNewQuest.questId === 'wiegebuddy') {
      customDesc = `Wiegebuddy-Gleichklang: Wiege in den nächsten 2 Runden im Einklang auf derselben Seite des Zielgewichts wie ${targetPlayer.name}!`;
    }
    setPendingNewQuest(prev => prev ? {
      ...prev,
      targetPlayerId: targetPlayer.id,
      targetPlayerName: targetPlayer.name,
      customDescription: customDesc
    } : null);
  };
  const [pendingEffectUnlock, setPendingEffectUnlock] = useState<{
    quest: ActiveQuest;
    effect: EffectDefinition;
    activeEffect: ActiveEffect;
  } | null>(null);
  const [activeMinigame, setActiveMinigame] = useState<'E07' | 'E10' | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showAutoTargetModal, setShowAutoTargetModal] = useState<{ target: number, reason: string } | null>(null);
  const [startWeightError, setStartWeightError] = useState<string | null>(null);
  const [targetWeightError, setTargetWeightError] = useState<{ message: string, correction: number } | null>(null);
  const [disqualifiedNotice, setDisqualifiedNotice] = useState<Array<{name: string, diff: number, reason: string}> | null>(null);
  const [finalTriggered, setFinalTriggered] = useState(false);
  const [triggeringPlayers, setTriggeringPlayers] = useState<Array<{name: string, weight: number, limit: number}>>([]);
  const [nextTargetInput, setNextTargetInput] = useState('');
  const [summaryData, setSummaryData] = useState<any>(null);
  const [tempWeights, setTempWeights] = useState<string[]>([]);
  const [uploadState, setUploadState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [uploadMessage, setUploadMessage] = useState<string>('');
  
  // Achievement States
  const [earnedAchievements, setEarnedAchievements] = useState<Achievement[]>([]);
  const [showAchievements, setShowAchievements] = useState<boolean>(false);
  const [newlyEarnedAchievements, setNewlyEarnedAchievements] = useState<Achievement[]>([]);

  // Announcer State
  const [announcingPlayerIndex, setAnnouncingPlayerIndex] = useState<number>(0);

  // Bluetooth-Waage (Cosori CNS-R101S) auf Eltern-Ebene, damit GATT-Verbindung über alle Phasen bestehen bleibt
  const playersRef = useRef<Player[]>(players);
  playersRef.current = players;
  const isScaleManualInputFocusedRef = useRef<boolean>(false);
  const scaleStableHistoryRef = useRef<Record<string, { weight: number; updatedAt: number }>>({});
  const [currentRoundWeightSources, setCurrentRoundWeightSources] = useState<Record<string, 'scale' | 'manual'>>({});
  const [plausibilityModal, setPlausibilityModal] = useState<{
    warnings: WeightWarning[];
    onConfirm: () => void;
  } | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const showSpeedKlassischModalRef = useRef<boolean>(false);
  const isSpeedStartWeightFocusedRef = useRef<boolean>(false);
  const [speedActiveStageIndex, setSpeedActiveStageIndex] = useState<number>(0);
  const [speedManualApplySeq, setSpeedManualApplySeq] = useState<number>(0);

  const handleManualRoundWeightChange = useCallback((playerId: string, value: string) => {
    setCurrentRoundResults((prev) => ({ ...prev, [playerId]: value }));
    delete scaleStableHistoryRef.current[playerId];
    setCurrentRoundWeightSources((prev) => {
      if (value.trim() === '') {
        if (!(playerId in prev)) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      }
      if (prev[playerId] === 'manual') return prev;
      return { ...prev, [playerId]: 'manual' };
    });
  }, []);

  const handleClearPlayerWeight = useCallback((playerId: string) => {
    delete scaleStableHistoryRef.current[playerId];
    setCurrentRoundResults((prev) => {
      if (!(playerId in prev)) return prev;
      const next = { ...prev };
      delete next[playerId];
      return next;
    });
    setCurrentRoundWeightSources((prev) => {
      if (!(playerId in prev)) return prev;
      const next = { ...prev };
      delete next[playerId];
      return next;
    });
  }, []);

  const handleScaleApplyGrams = useCallback((grams: number, target: ScaleTarget | null) => {
    // Speedwiegen Klassisch Modal: stabiles Startgewicht direkt übernehmen
    if (showSpeedKlassischModalRef.current) {
      if (!isSpeedStartWeightFocusedRef.current && grams > 0) {
        setSpeedKlassischStartWeight(grams.toFixed(1));
      }
      return;
    }

    // Im Speedwiegen-Ablauf übernimmt SpeedWeighingBoard (inkl. Abwärts-Guard) selbst
    const gs = gameStateRef.current;
    if (
      gs === GameState.SPEED_SETUP ||
      gs === GameState.SPEED_CONFIG ||
      gs === GameState.SPEED_COUNTDOWN ||
      gs === GameState.SPEED_GAMEPLAY ||
      gs === GameState.SPEED_RESULT
    ) {
      return;
    }

    if (!target) return;
    const rounded = Math.round(grams);
    const clampedStr = String(Math.min(999, Math.max(0, rounded)));
    if (target.phase === 'start') {
      setTempWeights((prev) => {
        if (target.playerIndex < 0 || target.playerIndex >= prev.length) return prev;
        const next = [...prev];
        next[target.playerIndex] = clampedStr;
        return next;
      });
      return;
    }
    if (target.phase === 'round') {
      const targetPlayer = playersRef.current[target.playerIndex];
      if (!targetPlayer || targetPlayer.isDisqualified) return;

      // Manueller Fokus gewinnt immer gegenüber eingehenden Waagen-Updates
      const activeEl = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
      const isTargetInputFocused = activeEl?.getAttribute?.('data-player-weight-input') === targetPlayer.id;
      if (isScaleManualInputFocusedRef.current || isTargetInputFocused) {
        return;
      }

      const now = Date.now();
      const prevStable = scaleStableHistoryRef.current[targetPlayer.id];
      const elapsedMs = prevStable ? now - prevStable.updatedAt : Number.POSITIVE_INFINITY;

      // Restwerte (< 10 g) und starke Gewichtsabfälle (z. B. beim Abnehmen von der Waage) ignorieren
      if (shouldIgnoreScaleDrop(prevStable?.weight ?? null, rounded, elapsedMs)) {
        return;
      }

      const clamped = Math.min(999, Math.max(0, rounded));
      scaleStableHistoryRef.current[targetPlayer.id] = { weight: clamped, updatedAt: now };
      setCurrentRoundResults((prev) => ({ ...prev, [targetPlayer.id]: String(clamped) }));
      setCurrentRoundWeightSources((prev) => ({ ...prev, [targetPlayer.id]: 'scale' }));
    }
  }, []);

  const scale = useScale({
    onApplyGrams: handleScaleApplyGrams,
    isUserEditing: () => isScaleManualInputFocusedRef.current,
    isAdmin: adminDebug.isAdmin,
    debugEnabled: adminDebug.scaleDebugEnabled || adminDebug.debugEnabled,
    onDebugEnabledChange: adminDebug.setScaleDebugEnabled,
  });

  useEffect(() => {
    if (!scale.scaleEnabledInGame) return;
    if (gameState === GameState.START_WEIGHTS || gameState === GameState.TEAM_START_WEIGHTS) {
      scale.setActiveTarget((prev) =>
        prev?.phase === 'start' ? prev : { phase: 'start', playerIndex: 0 }
      );
    } else if (
      gameState === GameState.GAMEPLAY ||
      gameState === GameState.FINAL_ROUND_RESULTS ||
      gameState === GameState.TEAM_GAMEPLAY
    ) {
      const firstActiveIdx = Math.max(0, playersRef.current.findIndex((p) => !p.isDisqualified));
      scale.setActiveTarget({ phase: 'round', playerIndex: firstActiveIdx });
    }
  }, [gameState, scale.scaleEnabledInGame]);

  const scaleTargetLabel = useMemo(() => {
    if (!scale.activeTarget) return undefined;
    const targetPlayer = players[scale.activeTarget.playerIndex];
    const pLabel = targetPlayer?.name?.trim() || `Spieler ${scale.activeTarget.playerIndex + 1}`;
    if (scale.activeTarget.phase === 'start') {
      return `Startgewicht · ${pLabel}`;
    }
    if (gameState === GameState.FINAL_ROUND_RESULTS) {
      return `Finale · ${pLabel}`;
    }
    return `Runde ${Math.max(1, rounds.length)} · ${pLabel}`;
  }, [scale.activeTarget, players, gameState, rounds.length]);

  // Records States
  const [showRecords, setShowRecords] = useState(false);
  const [recordsData, setRecordsData] = useState<any[][] | null>(null);
  const [allDbAchievements, setAllDbAchievements] = useState<any[]>([]);
  const [allDbGameResults, setAllDbGameResults] = useState<any[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [activeRecordsTab, setActiveRecordsTab] = useState<'Wiegschaften' | 'Spiele' | 'Achievements'>('Wiegschaften');
  const [recordsGamesSubTab, setRecordsGamesSubTab] = useState<'Standardspiel' | '1v1' | 'Speedwiegen' | 'Teamwiegen'>('Standardspiel');
  const [activeAchSubTab, setActiveAchSubTab] = useState<'Alle' | 'Standardspiel' | 'Speedwiegen' | 'Teamwiegen' | 'Turnier'>('Alle');
  const [expandedAchIds, setExpandedAchIds] = useState<Record<string, boolean>>({});

  const [activeStandardSubTab, setActiveStandardSubTab] = useState<'all' | 'highest_schnaepse' | 'best_avg' | 'best_total'>('all');
  const [standardspielSizeTab, setStandardspielSizeTab] = useState<'500ml' | '0,33L'>('500ml');
  const [standardMinGamesFilter, setStandardMinGamesFilter] = useState<'all' | '3plus'>('3plus');
  const [speedwiegenSizeTab, setSpeedwiegenSizeTab] = useState<'500ml' | '0,33L'>('500ml');
  const [duelSizeTab, setDuelSizeTab] = useState<'500ml' | '0,33L'>('500ml');
  const [showDuelModal, setShowDuelModal] = useState(false);
  const [selectedPlayerForDetails, setSelectedPlayerForDetails] = useState<string | null>(null);
  const [playerDetailsInitialSubTab, setPlayerDetailsInitialSubTab] = useState<'overview' | 'history' | 'achievements'>('overview');
  const [activePlayerNameTab, setActivePlayerNameTab] = useState<string | null>(null);
  const [schnaepseSortMode, setSchnaepseSortMode] = useState<'gesamt' | 'einzelspiel'>('gesamt');
  const [avgSortMode, setAvgSortMode] = useState<'gesamt' | 'einzelspiel'>('gesamt');
  const [totalSortMode, setTotalSortMode] = useState<'gesamt' | 'einzelspiel'>('gesamt');
  const [schnaepseSortDir, setSchnaepseSortDir] = useState<'asc' | 'desc'>('desc');
  const [avgSortDir, setAvgSortDir] = useState<'asc' | 'desc'>('asc');
  const [totalSortDir, setTotalSortDir] = useState<'asc' | 'desc'>('asc');
  const [speedmeisterSortDir, setSpeedmeisterSortDir] = useState<'asc' | 'desc'>('asc');
  const [speedBestsSortDir, setSpeedBestsSortDir] = useState<'asc' | 'desc'>('asc');
  const [speedPointsSortDir, setSpeedPointsSortDir] = useState<'asc' | 'desc'>('asc');
  const [speedHistorySortDir, setSpeedHistorySortDir] = useState<'asc' | 'desc'>('asc');
  const [teamBestsSortDir, setTeamBestsSortDir] = useState<'asc' | 'desc'>('asc');
  const [teamPointsSortDir, setTeamPointsSortDir] = useState<'asc' | 'desc'>('desc');
  const [teamHistorySortDir, setTeamHistorySortDir] = useState<'asc' | 'desc'>('desc');
  const [gameHistorySortKey, setGameHistorySortKey] = useState<'date' | 'player' | 'avg' | 'levels' | 'points' | 'score'>('date');
  const [gameHistorySortDir, setGameHistorySortDir] = useState<'asc' | 'desc'>('desc');
  const [playerGamesSortKey, setPlayerGamesSortKey] = useState<'date' | 'avg' | 'schnaepse' | 'total'>('date');
  const [playerMatchesSortDir, setPlayerMatchesSortDir] = useState<'asc' | 'desc'>('desc');
  const [isPlayerAvatarFullscreen, setIsPlayerAvatarFullscreen] = useState(false);
  const [playerDetailsTab, setPlayerDetailsTab] = useState<'overview' | 'history'>('overview');
  const [playerHistoryFilter, setPlayerHistoryFilter] = useState<'all' | '500ml' | '0,33L' | 'Speedwiegen' | 'Teamwiegen'>('all');
  const [playerHistorySortDir, setPlayerHistorySortDir] = useState<'desc' | 'asc'>('desc');
  const [playerGuildInfo, setPlayerGuildInfo] = useState<{ name: string; tag: string; logoUrl?: string; role?: string } | null>(null);

  useEffect(() => {
    if (!selectedPlayerForDetails) {
      setPlayerGuildInfo(null);
      setIsPlayerAvatarFullscreen(false);
      return;
    }

    if (!recordsData || recordsData.length === 0) {
      fetchRecords();
    }

    const target = selectedPlayerForDetails.trim().toLowerCase();
    let foundUserId = '';
    if (supabaseUser && ((supabaseUser.user_metadata?.username || '').trim().toLowerCase() === target || supabaseUser.email?.trim().toLowerCase() === target)) {
      foundUserId = supabaseUser.id;
    } else {
      const match = clerkUsers.find(u => u.name?.trim().toLowerCase() === target || (u as any).username?.trim().toLowerCase() === target);
      if (match?.id) {
        foundUserId = match.id;
      } else {
        const matchFriend = friends?.find(f => f.name?.trim().toLowerCase() === target || f.id === target);
        if (matchFriend?.id) foundUserId = matchFriend.id;
      }
    }

    if (foundUserId) {
      (async () => {
        try {
          const { data: memberData } = await supabase
            .from('guild_members')
            .select('role, guild_id, guilds(id, name, tag, logo_url)')
            .eq('user_id', foundUserId)
            .maybeSingle();

          if (memberData && (memberData as any).guilds) {
            const g = (memberData as any).guilds;
            setPlayerGuildInfo({
              name: g.name,
              tag: g.tag,
              logoUrl: g.logo_url,
              role: memberData.role
            });
          } else {
            setPlayerGuildInfo(null);
          }
        } catch {
          setPlayerGuildInfo(null);
        }
      })();
    } else {
      setPlayerGuildInfo(null);
    }
  }, [selectedPlayerForDetails, clerkUsers, supabaseUser, friends, recordsData]);
  
  // Tournament States
  const [showTournamentOverview, setShowTournamentOverview] = useState(false);
  const [showCreateTournamentModal, setShowCreateTournamentModal] = useState(false);
  const [showTournamentDetailModal, setShowTournamentDetailModal] = useState(false);
  const [tournamentsList, setTournamentsList] = useState<any[]>([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(false);
  const [selectedTournamentName, setSelectedTournamentName] = useState<string | null>(null);
  const [activeTournamentData, setActiveTournamentData] = useState<any | null>(null);
  const [tournamentDetailLoading, setTournamentDetailLoading] = useState(false);

  // Create Tournament Form States
  const [newTournamentName, setNewTournamentName] = useState('');
  const [newTournamentTableCount, setNewTournamentTableCount] = useState<number>(0);
  const [tableCountError, setTableCountError] = useState<string | null>(null);
  const [newTournamentQualiVorrunde, setNewTournamentQualiVorrunde] = useState<number>(1);
  const [newTournamentQualiSecondChance, setNewTournamentQualiSecondChance] = useState<number>(1);
  const [newTournamentSecondChance, setNewTournamentSecondChance] = useState<boolean>(true);
  const [createTournamentSubmitting, setCreateTournamentSubmitting] = useState(false);
  const [createTournamentError, setCreateTournamentError] = useState<string | null>(null);

  // Tournament Delete States
  const [showDeleteTournamentModal, setShowDeleteTournamentModal] = useState(false);
  const [tournamentToDelete, setTournamentToDelete] = useState<string | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingTournament, setDeletingTournament] = useState(false);
  const [deleteTournamentError, setDeleteTournamentError] = useState<string | null>(null);

  // Active Tournament Table Session state
  const [activeTournamentTableId, setActiveTournamentTableId] = useState<string | null>(null);
  const [activeTournamentTableName, setActiveTournamentTableName] = useState<string | null>(null);
  const [activeTournamentTable, setActiveTournamentTable] = useState<{
    tournamentName: string;
    tableId: string | number;
    tableColor: string;
    tableName?: string;
  } | null>(null);
  
  // Tournament Table Auto-Save States
  const [tournamentTableSaved, setTournamentTableSaved] = useState(false);
  const [tournamentTableSaveState, setTournamentTableSaveState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [tournamentTableSaveMessage, setTournamentTableSaveMessage] = useState<string>('');

  // Tournament Standings States
  const [showTournamentStandings, setShowTournamentStandings] = useState(false);
  const [tournamentStandingsData, setTournamentStandingsData] = useState<any>(null);
  const [tournamentStandingsLoading, setTournamentStandingsLoading] = useState(false);

  // Tournament Participant Management States
  const [showParticipantsModal, setShowParticipantsModal] = useState(false);
  const [tableCustomNames, setTableCustomNames] = useState<Record<string, string>>({});
  const [guestNameInput, setGuestNameInput] = useState<string>('');
  const [selectedAccountName, setSelectedAccountName] = useState<string>('');
  const [participantsList, setParticipantsList] = useState<string[]>([]);
  const [registeredProfiles, setRegisteredProfiles] = useState<Array<{ id: string; username: string }>>([]);
  const [isSavingParticipants, setIsSavingParticipants] = useState<boolean>(false);
  const [participantsSaveError, setParticipantsSaveError] = useState<string | null>(null);

  // Screenshot States
  const [showScreenshotNotice, setShowScreenshotNotice] = useState(false);

  // Speedwiegen Empty Weight States
  const [showEmptyWeightModal, setShowEmptyWeightModal] = useState(false);
  const [emptyWeightGuess, setEmptyWeightGuess] = useState('');
  const [emptyWeightActual, setEmptyWeightActual] = useState('');
  const [speedEmptyGuess, setSpeedEmptyGuess] = useState<number | null>(null);
  const [speedEmptyActual, setSpeedEmptyActual] = useState<number | null>(null);

  // Second Chance Selection Modal States
  const [showSecondChancePlayerSelect, setShowSecondChancePlayerSelect] = useState(false);
  const [secondChancePlayers, setSecondChancePlayers] = useState<Array<{name: string; sourceTisch: string; placement: number; selected: boolean}>>([]);
  const [secondChanceTableData, setSecondChanceTableData] = useState<any>(null);
  const [isSavingSecondChance, setIsSavingSecondChance] = useState(false);
  
  // Speedwiegen States
  const [speedPlayerName, setSpeedPlayerName] = useState('');
  const [speedUserId, setSpeedUserId] = useState<string | null>(null);
  const [speedAccountTouched, setSpeedAccountTouched] = useState<boolean>(false);
  const [speedGuestOverride, setSpeedGuestOverride] = useState<boolean>(false);
  const [speedLevels, setSpeedLevels] = useState<string>('3');
  const [speedIsShortMode, setSpeedIsShortMode] = useState<boolean>(false);
  const [showSpeedKlassischModal, setShowSpeedKlassischModal] = useState<boolean>(false);
  showSpeedKlassischModalRef.current = showSpeedKlassischModal;
  const [speedKlassischStartWeight, setSpeedKlassischStartWeight] = useState<string>('520');
  const [speedTargets, setSpeedTargets] = useState<Record<number, string>>({});
  const [speedResults, setSpeedResults] = useState<Record<number, string>>({});
  const [speedCountdown, setSpeedCountdown] = useState<string | number>(3);
  const [speedStartTime, setSpeedStartTime] = useState<number | null>(null);
  const [speedEndTime, setSpeedEndTime] = useState<number | null>(null);
  const [speedCurrentTime, setSpeedCurrentTime] = useState<number>(0);

  // Save Results Modal States
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [resultsSaved, setResultsSaved] = useState(false);
  const [savedGuestItemIds, setSavedGuestItemIds] = useState<string[]>([]);
  const [showExitWithoutSaveConfirm, setShowExitWithoutSaveConfirm] = useState(false);
  const [csvNames, setCsvNames] = useState<string[]>([]);
  const [csvNamesError, setCsvNamesError] = useState<string | null>(null);
  const [saveModalLoadingCsv, setSaveModalLoadingCsv] = useState(false);
  const [saveModalCsvError, setSaveModalCsvError] = useState<string | null>(null);
  const [saveModalChecked, setSaveModalChecked] = useState<Record<string, boolean>>({});
  const [saveModalMappings, setSaveModalMappings] = useState<Record<string, string>>({});
  const [saveAchievementsChecked, setSaveAchievementsChecked] = useState(true);
  const [saveModalSubmitting, setSaveModalSubmitting] = useState(false);
  const [saveModalSuccess, setSaveModalSuccess] = useState(false);
  const [saveModalError, setSaveModalError] = useState<string | null>(null);

  // Teamwiegen States
  const [teamCount, setTeamCount] = useState(2);
  const [teamSizes, setTeamSizes] = useState<Record<number, number>>({ 1: 2, 2: 2 });
  const [activeTeamIndex, setActiveTeamIndex] = useState(0);
  const [showStartPlayerModal, setShowStartPlayerModal] = useState(false);
  const [teamStepIndex, setTeamStepIndex] = useState(0);
  
  const rankingAreaRef = useRef<HTMLDivElement>(null);
  const roundsAreaRef = useRef<HTMLDivElement>(null);
  const statsAreaRef = useRef<HTMLDivElement>(null);

  // ─── BLOCK 3: Live-Synchronisation jeder relevanten Eingabe nach active_games ───
  const isSpeedSyncState =
    gameState === GameState.SPEED_COUNTDOWN ||
    gameState === GameState.SPEED_GAMEPLAY;
  const isStandardTeamSyncState =
    gameState === GameState.ROUND_TARGET ||
    gameState === GameState.GAMEPLAY ||
    gameState === GameState.FINAL_ROUND_TARGETS ||
    gameState === GameState.FINAL_ROUND_RESULTS ||
    gameState === GameState.TEAM_ROUND_TARGET ||
    gameState === GameState.TEAM_GAMEPLAY;

  const buildActiveGameSnapshot = useCallback((): { currentRound: number; players: any[]; gameData: Record<string, any> } | null => {
    if (isSpeedSyncState) {
      const speedAvatar = getPlayerAvatarUrl(speedUserId || undefined) || getPlayerAvatarUrl(speedPlayerName) || null;
      const maxLvl = Math.max(1, parseInt(speedLevels) || 3);
      return {
        currentRound: Math.min(maxLvl, (speedActiveStageIndex || 0) + 1),
        players: [{
          id: 'speed_1',
          name: speedPlayerName || 'Gast',
          userId: speedUserId || undefined,
          avatar_url: speedAvatar,
          imageUrl: speedAvatar
        }],
        gameData: {
          gameState,
          speedLevels,
          speedTargets,
          speedResults,
          speedIsShortMode,
          speedPlayerName,
          speedPlayerAvatar: speedAvatar,
          speedStartTime,
          speedActiveStageIndex,
          speedUserId,
          speedGuestOverride,
          speedEmptyGuess,
          speedEmptyActual,
          emptyWeightGuess,
          emptyWeightActual,
          scaleEnabledInGame: scale.scaleEnabledInGame
        }
      };
    }

    if (isStandardTeamSyncState) {
      return {
        currentRound: Math.max(1, rounds.length),
        players: enrichPlayersForActiveGame(players),
        gameData: {
          gameState,
          rounds,
          teams,
          currentRoundResults,
          currentRoundWeightSources,
          currentRoundTargets,
          announcingPlayerIndex,
          nextTargetInput,
          teamStepIndex,
          isShortMode,
          tournamentMode,
          activeTournamentTable,
          selectedTournamentName,
          activeTournamentTableId,
          playerAccountLinks,
          teamMemberAccountLinks,
          finalTriggered,
          scaleEnabledInGame: scale.scaleEnabledInGame
        }
      };
    }

    return null;
  }, [
    isSpeedSyncState,
    isStandardTeamSyncState,
    gameState,
    players,
    rounds,
    teams,
    currentRoundResults,
    currentRoundWeightSources,
    currentRoundTargets,
    announcingPlayerIndex,
    nextTargetInput,
    teamStepIndex,
    isShortMode,
    tournamentMode,
    activeTournamentTable,
    selectedTournamentName,
    activeTournamentTableId,
    playerAccountLinks,
    teamMemberAccountLinks,
    finalTriggered,
    speedLevels,
    speedTargets,
    speedResults,
    speedIsShortMode,
    speedPlayerName,
    speedStartTime,
    speedActiveStageIndex,
    speedUserId,
    speedGuestOverride,
    speedEmptyGuess,
    speedEmptyActual,
    emptyWeightGuess,
    emptyWeightActual,
    scale.scaleEnabledInGame
  ]);

  latestActiveSnapshotRef.current = buildActiveGameSnapshot;

  const pushActiveGameSnapshot = useCallback(async (reason: string) => {
    const LIVE_SYNC_RETRY_DELAYS_MS = [3000, 6000, 12000];
    const gId = activeGameIdRef.current;
    if (!gId) return;
    const snap = latestActiveSnapshotRef.current?.();
    if (!snap) return;

    let sig = '';
    try {
      sig = JSON.stringify(snap);
    } catch {
      return;
    }
    if (sig === lastSyncedActivePayloadRef.current) return;

    if (reason !== 'retry') {
      liveSyncRetryCountRef.current = 0;
    }

    const scheduleQuietRetry = (err?: unknown) => {
      if (liveSyncRetryTimerRef.current) return;
      if (liveSyncRetryCountRef.current >= LIVE_SYNC_RETRY_DELAYS_MS.length) {
        console.debug(
          `[live-sync] active_games retry limit reached (${LIVE_SYNC_RETRY_DELAYS_MS.length}), waiting for next input:`,
          reason,
          ...(err !== undefined ? [err] : [])
        );
        return;
      }
      const delayMs = LIVE_SYNC_RETRY_DELAYS_MS[liveSyncRetryCountRef.current];
      liveSyncRetryCountRef.current += 1;
      console.debug(
        `[live-sync] active_games update failed, scheduling quiet retry ${liveSyncRetryCountRef.current}/${LIVE_SYNC_RETRY_DELAYS_MS.length} in ${delayMs}ms:`,
        reason,
        ...(err !== undefined ? [err] : [])
      );
      liveSyncRetryTimerRef.current = setTimeout(() => {
        liveSyncRetryTimerRef.current = null;
        void pushActiveGameSnapshot('retry');
      }, delayMs);
    };

    try {
      const ok = await updateActiveGame(gId, {
        currentRound: snap.currentRound,
        players: snap.players,
        gameData: snap.gameData
      });
      if (ok) {
        lastSyncedActivePayloadRef.current = sig;
        liveSyncRetryCountRef.current = 0;
        if (liveSyncRetryTimerRef.current) {
          clearTimeout(liveSyncRetryTimerRef.current);
          liveSyncRetryTimerRef.current = null;
        }
      } else {
        scheduleQuietRetry();
      }
    } catch (err) {
      scheduleQuietRetry(err);
    }
  }, []);

  // Automatische Synchronisation: sofort bei Struktur-/Statuswechseln, 500ms Debounce bei reinen Texteingaben
  useEffect(() => {
    if (!activeGameId || (!isSpeedSyncState && !isStandardTeamSyncState)) return;

    const discreteSig = (() => {
      try {
        return JSON.stringify({
          gameState,
          roundsLen: rounds.length,
          rounds,
          teams,
          players,
          announcingPlayerIndex,
          teamStepIndex,
          finalTriggered,
          currentRoundWeightSources,
          speedActiveStageIndex,
          speedStartTime,
          speedEmptyGuess,
          speedEmptyActual,
          scaleEnabledInGame: scale.scaleEnabledInGame
        });
      } catch {
        return '';
      }
    })();

    const isDiscreteChange = discreteSig !== liveSyncDiscreteSigRef.current;
    liveSyncDiscreteSigRef.current = discreteSig;

    if (liveSyncTimerRef.current) {
      clearTimeout(liveSyncTimerRef.current);
      liveSyncTimerRef.current = null;
    }

    if (isDiscreteChange) {
      void pushActiveGameSnapshot('discrete');
    } else {
      liveSyncTimerRef.current = setTimeout(() => {
        liveSyncTimerRef.current = null;
        void pushActiveGameSnapshot('debounced-input');
      }, 500);
    }

    return () => {
      if (liveSyncTimerRef.current) {
        clearTimeout(liveSyncTimerRef.current);
        liveSyncTimerRef.current = null;
      }
    };
  }, [
    activeGameId,
    isSpeedSyncState,
    isStandardTeamSyncState,
    gameState,
    players,
    rounds,
    teams,
    currentRoundResults,
    currentRoundWeightSources,
    currentRoundTargets,
    announcingPlayerIndex,
    nextTargetInput,
    teamStepIndex,
    finalTriggered,
    speedLevels,
    speedTargets,
    speedResults,
    speedStartTime,
    speedActiveStageIndex,
    speedEmptyGuess,
    speedEmptyActual,
    emptyWeightGuess,
    emptyWeightActual,
    scale.scaleEnabledInGame,
    pushActiveGameSnapshot
  ]);

  // Sofortiges Speichern beim Verlassen eines Eingabefelds (Blur)
  useEffect(() => {
    if (!activeGameId || (!isSpeedSyncState && !isStandardTeamSyncState)) return;
    const handleBlur = (e: FocusEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        if (liveSyncTimerRef.current) {
          clearTimeout(liveSyncTimerRef.current);
          liveSyncTimerRef.current = null;
        }
        void pushActiveGameSnapshot('blur');
      }
    };
    document.addEventListener('blur', handleBlur, true);
    return () => {
      document.removeEventListener('blur', handleBlur, true);
    };
  }, [activeGameId, isSpeedSyncState, isStandardTeamSyncState, pushActiveGameSnapshot]);

  // Cleanup von Retry-Timern bei Unmount / Spielwechsel
  useEffect(() => {
    if (!activeGameId) {
      lastSyncedActivePayloadRef.current = '';
      liveSyncDiscreteSigRef.current = '';
      liveSyncRetryCountRef.current = 0;
      if (liveSyncRetryTimerRef.current) {
        clearTimeout(liveSyncRetryTimerRef.current);
        liveSyncRetryTimerRef.current = null;
      }
    }
  }, [activeGameId]);

  // QR Expiry timer effect
  useEffect(() => {
    if (!qrExpiry) return;
    const timer = setInterval(() => {
      if (Date.now() > qrExpiry) {
        setQrCodeValue('');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [qrExpiry]);

  // Function to open Admin Panel and load users
  const openAdminPanel = async () => {
    setShowAdminPanel(true);
    setAdminUsersLoading(true);
    setAdminUsersError(null);
    try {
      const res = await fetch('/api/users/list');
      const contentType = res.headers.get('content-type');
      if (!contentType?.includes('application/json')) {
        const text = await res.text();
        throw new Error(`API returned non-JSON: ${text.substring(0, 100)}`);
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Fehler beim Laden der Nutzer');
      setClerkUsers(json.users || []);
    } catch (err: any) {
      setAdminUsersError(err.message);
      setClerkUsers([]);
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const saveResultToSupabase = async (
    userId: string,
    gameResult: {
      game_mode: string;
      date: string;
      avg: number;
      schnaepse: number;
      total: number;
      levels?: number;
      time_seconds?: number;
      team_name?: string;
      tournament_name?: string;
      tournament_table?: string;
      rank?: number;
      isWinner?: boolean;
      isTeamMode?: boolean;
      isTeamGame?: boolean;
      isTeamWinner?: boolean;
      tournamentRank?: number;
      disqualified?: boolean;
      isSpeedMode?: boolean;
      teamPlayerUserIds?: string[];
      memberUserIds?: string[];
      player_name?: string;
      is_guest?: boolean;
    },
    achievements: any[]
  ) => {
    try {
      const canonicalMode = normalizeGameMode(gameResult.game_mode);
      const isSpeed = String(canonicalMode || '').toLowerCase().includes('speed') || Boolean(gameResult.isSpeedMode);
      const isTeam = String(canonicalMode || '').toLowerCase().includes('team') || Boolean(gameResult.isTeamMode || gameResult.isTeamGame);
      const avg = Number(gameResult.avg) || 0;
      const schnaepse = isSpeed ? 0 : (Number(gameResult.schnaepse) || 0);
      const total = gameResult.total !== undefined && !isNaN(Number(gameResult.total))
        ? Number(gameResult.total)
        : (isSpeed
            ? Math.round(avg * (Number(gameResult.levels) || 1) * 100) / 100
            : Math.round((avg + schnaepse) * 100) / 100);

      const isTourney = String(canonicalMode || '').toLowerCase().includes('turnier') || Boolean(gameResult.tournament_name || gameResult.tournament_table);
      const { month: berlinMonth, hour: berlinHour } = getBerlinTimeParts(Date.now());
      if (berlinMonth === 10 || berlinHour >= 22 || berlinHour < 3) {
        recordQuestStat(userId, 'halloween_games_count', 1);
      }
      if (berlinMonth === 12) {
        recordQuestStat(userId, 'december_games_count', 1);
      }
      if (!isSpeed && !isTeam && !isTourney && berlinHour >= 0 && berlinHour < 3) {
        recordQuestStat(userId, 'standard_night_0_3_count', 1);
      }

      const pendingIncrements = consumePendingQuestIncrements(userId);
      const saveHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const { data: sessData } = await supabase.auth.getSession();
        if (sessData?.session?.access_token) {
          saveHeaders.Authorization = `Bearer ${sessData.session.access_token}`;
        }
      } catch {}
      const res = await fetch('/api/users/save-game-result', {
        method: 'POST',
        headers: saveHeaders,
        body: JSON.stringify({
          userId,
          gameResult: {
            ...gameResult,
            game_mode: canonicalMode,
            avg,
            schnaepse,
            total,
            isSpeedMode: isSpeed,
            isTeamMode: isTeam,
            isTeamGame: isTeam,
            isTeamWinner: Boolean(gameResult.isTeamWinner),
            disqualified: Boolean(gameResult.disqualified)
          },
          achievements: (achievements || []).map(a => ({
            ...a,
            game_mode: a.game_mode ? normalizeGameMode(a.game_mode) : canonicalMode
          })),
          questStats: pendingIncrements,
          roundIncrements: pendingIncrements
        })
      });

      const contentType = res.headers.get('content-type');
      if (!contentType?.includes('application/json')) {
        const text = await res.text();
        throw new Error(`Non-JSON response: ${text.substring(0, 100)}`);
      }

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unbekannter Fehler');

      if (Number(json.xpEarned) > 0) {
        recordDailyXpClient(userId, Number(json.xpEarned));
      }
      const hasGameRank = gameResult.rank !== undefined && !isNaN(Number(gameResult.rank)) && Number(gameResult.rank) >= 1;
      if (hasGameRank || gameResult.disqualified) {
        recordTop3OutcomeClient(userId, !gameResult.disqualified && Number(gameResult.rank) <= 3);
      }

      setAccountResultsSaved(prev => (prev.includes(userId) ? prev : [...prev, userId]));

      if (json.xpEarned !== undefined && gameResult.player_name) {
        setRoundPlayerXp(prev => ({
          ...prev,
          [gameResult.player_name as string]: {
            xpEarned: json.xpEarned,
            newLevel: json.newLevel || 1,
            newXp: json.newXp || 0,
            levelUp: json.levelUp,
            xpBreakdown: json.xpBreakdown
          }
        }));
      }

      // Sofortige UI- & State-Synchronisation (nur für den aktuell eingeloggten Account)
      if (supabaseUser && userId === supabaseUser.id) {
        if (json.newLevel) setUserLevel(json.newLevel);
        if (json.newXp !== undefined) setUserXp(json.newXp);
        if (json.levelUp) {
          setLevelUpData({
            newLevel: json.newLevel,
            unlockedTitle: json.unlockedTitle || getTitleForLevel(json.newLevel)
          });
          setShowLevelUpModal(true);
        }
        loadProfileStats(userId);
        loadMyProfileData(userId);
        window.dispatchEvent(new Event('questProgressUpdated'));
      }
      fetchAllProfiles();

      return true;
    } catch (err: any) {
      console.error('saveResultToSupabase error:', err);
      return false;
    }
  };

  const fetchAllProfiles = async () => {
    try {
      const res = await fetch('/api/users/list');
      if (res.ok) {
        const data = await res.json();
        if (data?.users && Array.isArray(data.users) && data.users.length > 0) {
          setClerkUsers(data.users);
          return;
        }
      }
    } catch (err) {
      console.warn('Fehler beim Abruf von /api/users/list:', err);
    }

    // Direkter Supabase-Fallback, falls die API leer zurückgibt
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, username, email, role, avatar_url, title, level, xp, name_bg_color, name_glow, avatar_frame, ingame_column_theme, leaderboard_row_theme')
          .order('username', { ascending: true });
        if (!error && data && data.length > 0) {
          setClerkUsers(data.map((p: any) => ({
            id: p.id,
            name: p.username || 'Spieler',
            username: p.username || 'Spieler',
            email: p.email || '',
            role: p.role || 'user',
            imageUrl: p.avatar_url || '',
            title: p.title || '',
            level: p.level || 1,
            xp: p.xp || 0,
            name_bg_color: p.name_bg_color || 'none',
            name_glow: p.name_glow || 'none',
            avatar_frame: p.avatar_frame || 'none',
            ingame_column_theme: p.ingame_column_theme || 'none',
            leaderboard_row_theme: p.leaderboard_row_theme || 'none'
          })));
        }
      } catch (e) {
        console.error('Fallback profile load error:', e);
      }
    }
  };

  // Load clerk users list & historical records on mount for profile mapping and podium badges
  useEffect(() => {
    fetchAllProfiles();
    fetchRecords();
  }, []);

  // Sync profile data when entering setup states
  useEffect(() => {
    if (
      gameState === GameState.PLAYER_NAMES ||
      gameState === GameState.TEAM_SETUP ||
      gameState === GameState.TEAM_NAMES ||
      gameState === GameState.SPEED_SETUP
    ) {
      fetchAllProfiles();
      if (supabaseUser?.id) {
        loadFriendships(supabaseUser.id);
      }
    }
  }, [gameState, supabaseUser?.id]);

  // Sync profile data when Profile Modal updates
  const refreshUserData = async () => {
    if (supabaseUser?.id) {
      await Promise.allSettled([
        loadUserProfile(supabaseUser.id),
        loadProfileStats(supabaseUser.id),
        loadFriendships(supabaseUser.id),
        fetchAllProfiles()
      ]);
    }
  };

  // Speedwiegen auto fill logged in username (nur als initialer Standardvorschlag, solange nicht manuell geändert/abgewählt)
  useEffect(() => {
    if (gameState === GameState.SPEED_SETUP && isSignedIn && supabaseUser && !speedAccountTouched && !speedUserId) {
      const username = supabaseUser.user_metadata?.username || supabaseUser.email || '';
      if (username) {
        setSpeedPlayerName(prev => prev || username);
        setSpeedUserId(supabaseUser.id);
      }
    }
  }, [gameState, isSignedIn, supabaseUser, speedAccountTouched, speedUserId]);

  // QR Scanner Functions (html5-qrcode)
  const startQrScanner = (playerId: string) => {
    setScanningForPlayerId(playerId);
    setShowQrScanner(true);
    setQrError(null);
  };

  const stopQrScanner = () => {
    setShowQrScanner(false);
    setScanningForPlayerId(null);
    setQrError(null);
  };

  const handleQrScan = async (decodedText: string, targetPlayerId?: string | null) => {
    try {
      const trimmed = (decodedText || '').trim();
      if (!trimmed) {
        setQrError('Leerer QR-Code.');
        return;
      }

      let candidateUserId: string | null = null;
      let candidateUsername: string | null = null;
      let candidateEmail: string | null = null;

      // 1. Base64 JSON (z.B. aus Bundeswiega Profil-QR)
      try {
        const decoded = atob(trimmed);
        const parsed = JSON.parse(decoded);
        if (parsed && typeof parsed === 'object') {
          candidateUserId = parsed.userId || parsed.user_id || parsed.id || parsed.uid || null;
          candidateUsername = parsed.userName || parsed.username || parsed.name || parsed.accountName || null;
          candidateEmail = parsed.email || null;
        }
      } catch {
        // Kein Base64 JSON
      }

      // 2. Direktes JSON
      if (!candidateUserId && !candidateUsername) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === 'object') {
            candidateUserId = parsed.userId || parsed.user_id || parsed.id || parsed.uid || null;
            candidateUsername = parsed.userName || parsed.username || parsed.name || parsed.accountName || null;
            candidateEmail = parsed.email || null;
          }
        } catch {
          // Kein JSON
        }
      }

      // 3. URL mit Parametern (z.B. ?user=... oder ?userId=...)
      if (!candidateUserId && !candidateUsername && (trimmed.startsWith('http://') || trimmed.startsWith('https://'))) {
        try {
          const url = new URL(trimmed);
          candidateUserId = url.searchParams.get('userId') || url.searchParams.get('user_id') || url.searchParams.get('id') || url.searchParams.get('uid') || null;
          candidateUsername = url.searchParams.get('username') || url.searchParams.get('user') || url.searchParams.get('name') || null;
          candidateEmail = url.searchParams.get('email') || null;
        } catch {
          // URL-Parsing fehlgeschlagen
        }
      }

      // 4. Reiner Text (u-ID im UUID-Format oder Accountname / Benutzername)
      if (!candidateUserId && !candidateUsername) {
        const clean = trimmed.replace(/^@/, '');
        const isUuid = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(clean);
        if (isUuid) {
          candidateUserId = clean;
        } else if (clean.includes('@')) {
          candidateEmail = clean;
        } else {
          candidateUsername = clean;
        }
      }

      // 5. Profil in Supabase Datenbank 'profiles' oder clerkUsers abgleichen
      let matchedProfile: {
        id: string;
        username: string;
        avatar_url?: string | null;
        title?: string;
        email?: string;
      } | null = null;

      // A. Vorab im lokalen Cache (clerkUsers) prüfen
      if (clerkUsers && clerkUsers.length > 0) {
        const localMatch = clerkUsers.find(u => {
          if (candidateUserId && u.id.toLowerCase() === candidateUserId.toLowerCase()) return true;
          if (candidateUsername && (u.name || (u as any).username || '').toLowerCase() === candidateUsername.toLowerCase()) return true;
          if (candidateEmail && (u.email || '').toLowerCase() === candidateEmail.toLowerCase()) return true;
          return false;
        });
        if (localMatch) {
          matchedProfile = {
            id: localMatch.id,
            username: localMatch.name || (localMatch as any).username || 'Spieler',
            avatar_url: localMatch.imageUrl,
            title: localMatch.title,
            email: localMatch.email
          };
        }
      }

      // B. Direkt in Supabase Tabelle 'profiles' nachschlagen
      if (!matchedProfile && isSupabaseConfigured()) {
        try {
          if (candidateUserId) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, email, avatar_url, title')
              .eq('id', candidateUserId)
              .maybeSingle();
            if (data) matchedProfile = data;
          }

          if (!matchedProfile && candidateUsername) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, email, avatar_url, title')
              .ilike('username', candidateUsername)
              .maybeSingle();
            if (data) matchedProfile = data;
          }

          if (!matchedProfile && candidateEmail) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, email, avatar_url, title')
              .ilike('email', candidateEmail)
              .maybeSingle();
            if (data) matchedProfile = data;
          }

          if (!matchedProfile && trimmed) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, email, avatar_url, title')
              .or(`username.ilike.${trimmed},id.eq.${trimmed}`)
              .maybeSingle();
            if (data) matchedProfile = data;
          }
        } catch (dbErr) {
          console.warn('[QR-Scan] Fehler beim Abgleich mit Supabase profiles:', dbErr);
        }
      }

      if (!matchedProfile) {
        setQrError(`Kein Profil in der Datenbank gefunden für "${candidateUsername || candidateUserId || trimmed}".`);
        return;
      }

      // 6. Zu besetzenden Spieler ermitteln
      let effectivePlayerId = targetPlayerId || scanningForPlayerId;

      const pName = matchedProfile.username || 'Spieler';
      const pUid = matchedProfile.id;
      const pAvatar = matchedProfile.avatar_url || undefined;

      if (effectivePlayerId === 'speed_player') {
        setSpeedAccountTouched(true);
        setSpeedUserId(pUid);
        setSpeedPlayerName(pName);

        setClerkUsers(prev => {
          if (prev.some(u => u.id === pUid)) return prev;
          return [...prev, {
            id: pUid,
            name: pName,
            email: matchedProfile.email || '',
            imageUrl: pAvatar || '',
            title: matchedProfile.title || ''
          }];
        });

        stopQrScanner();
        try {
          playGlobalClickSound();
        } catch {}

        setQrSuccessToast(`✨ ${pName} für Speedwiegen via QR-Code ausgewählt!`);
        setTimeout(() => {
          setQrSuccessToast(null);
        }, 4000);
        return;
      }

      if (!effectivePlayerId) {
        const emptySlot = players.find(p => !p.name.trim() && !playerAccountLinks[p.id]);
        if (emptySlot) effectivePlayerId = emptySlot.id;
        else if (players.length > 0) effectivePlayerId = players[0].id;
      }

      if (!effectivePlayerId) {
        setQrError('Kein freier Spieler-Platz für die Eintragung gefunden.');
        return;
      }

      // 7. Prüfen, ob dieser Account bereits einem anderen Spieler im Spiel zugewiesen ist
      const usedUserIds = [
        ...(Object.values(playerAccountLinks) as Array<{ userId: string }>).map(l => l.userId),
        ...(Object.values(teamMemberAccountLinks) as Array<{ userId: string }>).map(l => l.userId)
      ];
      const currentlyAssignedUserId = playerAccountLinks[effectivePlayerId]?.userId || teamMemberAccountLinks[effectivePlayerId]?.userId;

      if (usedUserIds.includes(matchedProfile.id) && currentlyAssignedUserId !== matchedProfile.id) {
        setQrError(`Account "${matchedProfile.username}" ist diesem Spiel bereits zugewiesen.`);
        return;
      }

      // 8. Automatisch als Spieler für dieses Spiel eintragen
      const isTeamModeScan = teams.length > 0 || gameState === GameState.TEAM_NAMES;
      const isStandardPlayer = !isTeamModeScan && players.some(p => p.id === effectivePlayerId);
      if (isStandardPlayer) {
        setPlayers(prev => prev.map(p =>
          p.id === effectivePlayerId ? {
            ...p,
            name: pName,
            userId: pUid,
            isGuest: false,
            avatar_url: pAvatar || null,
            imageUrl: pAvatar || null,
            title: matchedProfile.title || undefined
          } : p
        ));
        setPlayerAccountLinks(prev => ({
          ...prev,
          [effectivePlayerId]: {
            userId: pUid,
            userName: pName,
            imageUrl: pAvatar || null,
            avatar_url: pAvatar || null
          }
        }));
      } else {
        setPlayers(prev => prev.map(p =>
          p.id === effectivePlayerId ? {
            ...p,
            name: pName,
            userId: pUid,
            isGuest: false,
            avatar_url: pAvatar || null,
            imageUrl: pAvatar || null,
            title: matchedProfile.title || undefined
          } : p
        ));
        setTeamMemberAccountLinks(prev => ({
          ...prev,
          [effectivePlayerId]: {
            userId: pUid,
            userName: pName,
            imageUrl: pAvatar || null,
            avatar_url: pAvatar || null
          }
        }));
      }

      // In clerkUsers hinterlegen, falls noch nicht vorhanden
      setClerkUsers(prev => {
        if (prev.some(u => u.id === pUid)) return prev;
        return [...prev, {
          id: pUid,
          name: pName,
          email: matchedProfile.email || '',
          imageUrl: pAvatar || '',
          title: matchedProfile.title || ''
        }];
      });

      // 9. AUTOMATISCH: Kamera & Scanner sofort schließen – kein weiterer Klick nötig!
      stopQrScanner();
      try {
        playGlobalClickSound();
      } catch {}

      // Erfolgs-Toast anzeigen
      setQrSuccessToast(`✨ ${pName} automatisch via QR-Code eingetragen!`);
      setTimeout(() => {
        setQrSuccessToast(null);
      }, 4000);

    } catch (err: any) {
      console.error('[handleQrScan error]:', err);
      setQrError('Fehler beim Verarbeiten des QR-Codes.');
    }
  };

  const generateQrCode = () => {
    if (!supabaseUser) return;
    const userName = supabaseUser.user_metadata?.username || supabaseUser.email || 'Spieler';
    const expires = Date.now() + 5 * 60 * 1000;
    const qrPayload = {
      userId: supabaseUser.id,
      userName: userName,
      imageUrl: supabaseUser.user_metadata?.avatar_url || null,
      timestamp: Date.now(),
      expires,
    };
    setQrCodeValue(btoa(JSON.stringify(qrPayload)));
    setQrExpiry(expires);
  };

  const openJoinTableModal = () => {
    generateQrCode();
    setShowJoinTableModal(true);
  };

  const [extraSavedTeamNames, setExtraSavedTeamNames] = useState<string[]>([]);

  useEffect(() => {
    if (gameState !== GameState.TEAM_NAMES || !isSupabaseConfigured()) return;
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('game_results')
          .select('team_name, user_id')
          .not('team_name', 'is', null)
          .limit(1000);
        if (!active || !Array.isArray(data)) return;
        const testUserIds = new Set(
          clerkUsers.filter(u => isTestRoleUser(u)).map(u => u.id)
        );
        const names = new Set<string>();
        data.forEach((row: any) => {
          if (!isAdmin && row?.user_id && testUserIds.has(row.user_id)) return;
          const clean = String(row?.team_name || '').trim();
          if (clean) names.add(clean);
        });
        setExtraSavedTeamNames(Array.from(names));
      } catch {
        // Fallback auf bereits geladene allDbGameResults
      }
    })();
    return () => {
      active = false;
    };
  }, [gameState, clerkUsers, isAdmin]);

  const savedTeamNameSuggestions = useMemo<NameSuggestionItem[]>(() => {
    const seen = new Map<string, string>();
    const addTeam = (raw?: string | null) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) seen.set(key, clean);
    };

    allDbGameResults.forEach((row: any) => addTeam(row?.team_name));
    extraSavedTeamNames.forEach(addTeam);

    return Array.from(seen.entries())
      .map(([key, name]) => ({
        id: `team_${key}`,
        name,
        kind: 'team' as const
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
  }, [allDbGameResults, extraSavedTeamNames]);

  const getAvailableAccountsForDropdown = (currentAssignedId?: string) => {
    const usedIds = [
      ...(Object.values(playerAccountLinks) as Array<{ userId: string }>).map(l => l.userId),
      ...(Object.values(teamMemberAccountLinks) as Array<{ userId: string }>).map(l => l.userId)
    ];
    const friendUserIds = new Set(friends.map(f => f.id));

    return clerkUsers
      .filter(u => (!usedIds.includes(u.id) || u.id === currentAssignedId) && (isAdmin || !isTestRoleUser(u)))
      .sort((a, b) => {
        const aIsFriend = friendUserIds.has(a.id);
        const bIsFriend = friendUserIds.has(b.id);
        // Zunächst die Freunde, dann die anderen
        if (aIsFriend && !bIsFriend) return -1;
        if (!aIsFriend && bIsFriend) return 1;
        // Alphabetisch sortiert
        return (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' });
      });
  };

  const getUserNameSuggestions = (currentAssignedId?: string, includeUsed = false): NameSuggestionItem[] => {
    const friendUserIds = new Set(friends.map(f => f.id));
    const source = includeUsed
      ? clerkUsers.filter(u => isAdmin || !isTestRoleUser(u))
      : getAvailableAccountsForDropdown(currentAssignedId);
    return source.map(u => ({
      id: u.id,
      name: (u.name || u.username || '').trim(),
      avatarUrl: u.imageUrl || (u as any).avatar_url || null,
      level: u.level,
      isFriend: friendUserIds.has(u.id),
      isTestUser: isAdmin && isTestRoleUser(u),
      kind: 'user' as const
    })).filter(item => item.name.length > 0);
  };

  const findRegisteredUserByName = (rawName?: string | null) => {
    const target = (rawName || '').trim().toLowerCase();
    if (!target) return null;
    const match = clerkUsers.find(
      u => (u.username || '').trim().toLowerCase() === target || (u.name || '').trim().toLowerCase() === target
    );
    if (match) return match;
    if (supabaseUser?.id) {
      const currentUsername = (supabaseUser.user_metadata?.username || '').trim().toLowerCase();
      const currentEmail = (supabaseUser.email || '').trim().toLowerCase();
      if ((currentUsername && currentUsername === target) || (currentEmail && currentEmail === target)) {
        return {
          id: supabaseUser.id,
          name: supabaseUser.user_metadata?.username || supabaseUser.email || rawName?.trim() || 'Spieler',
          username: supabaseUser.user_metadata?.username || supabaseUser.email || 'Spieler',
          imageUrl: supabaseUser.user_metadata?.avatar_url || '',
          title: userTitle || '',
          name_bg_color: userNameBgColor,
          name_glow: userNameGlow,
          avatar_frame: userAvatarFrame
        } as any;
      }
    }
    return null;
  };

  const isUserIdTakenByOtherSlot = (userId: string, excludePlayerId: string): boolean => {
    if (!userId) return false;
    if (players.some(pl => pl.id !== excludePlayerId && pl.userId === userId)) return true;
    const otherStandard = Object.entries(playerAccountLinks).some(
      ([pid, link]: [string, any]) => pid !== excludePlayerId && link?.userId === userId
    );
    if (otherStandard) return true;
    const otherTeam = Object.entries(teamMemberAccountLinks).some(
      ([pid, link]: [string, any]) => pid !== excludePlayerId && link?.userId === userId
    );
    return otherTeam;
  };

  const resolvePlayerTargetUserId = (
    pl?: Player | null,
    playerList: Player[] = players
  ): string | null => {
    if (!pl || pl.isGuest === true) return null;
    const direct =
      pl.userId ||
      (pl as any).user_id ||
      playerAccountLinks[pl.id]?.userId ||
      teamMemberAccountLinks[pl.id]?.userId;
    if (direct) return direct;

    const matched = findRegisteredUserByName(pl.name);
    if (!matched?.id) return null;
    const duplicateInPlayers = playerList.some(
      other => other.id !== pl.id && (other.userId === matched.id || playerAccountLinks[other.id]?.userId === matched.id || teamMemberAccountLinks[other.id]?.userId === matched.id)
    );
    if (duplicateInPlayers) return null;
    return matched.id;
  };

  const assignAccountToPlayer = (playerId: string, accountId: string) => {
    if (!accountId) return;
    const match = clerkUsers.find(u => u.id === accountId);
    if (match) {
      const avatar = match.imageUrl || (match as any).avatar_url || null;
      setPlayers(prev => prev.map(p => p.id === playerId ? {
        ...p,
        name: match.name,
        userId: match.id,
        isGuest: false,
        imageUrl: avatar,
        avatar_url: avatar,
        title: match.title,
        name_bg_color: (match as any).name_bg_color || p.name_bg_color,
        name_glow: (match as any).name_glow || (p as any).name_glow,
        avatar_frame: (match as any).avatar_frame || (p as any).avatar_frame
      } : p));
      setPlayerAccountLinks(prev => ({
        ...prev,
        [playerId]: {
          userId: match.id,
          userName: match.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (match as any).name_bg_color || null,
          name_glow: (match as any).name_glow || null,
          avatar_frame: (match as any).avatar_frame || null
        }
      }));
    }
  };

  const unlinkAccount = (playerId: string) => {
    setPlayers(prev => prev.map(p => p.id === playerId ? {
      ...p,
      userId: undefined,
      isGuest: true,
      imageUrl: null,
      avatar_url: null,
      title: undefined,
      name_bg_color: undefined,
      name_glow: undefined,
      avatar_frame: undefined
    } : p));
    setPlayerAccountLinks(prev => {
      const copy = { ...prev };
      delete copy[playerId];
      return copy;
    });
  };

  const handlePlayerNameInputChange = (playerId: string, newName: string) => {
    const matched = findRegisteredUserByName(newName);
    const canLink = Boolean(matched?.id && !isUserIdTakenByOtherSlot(matched.id, playerId));

    if (canLink && matched) {
      const avatar = matched.imageUrl || (matched as any).avatar_url || null;
      setPlayers(prev => prev.map(p => p.id === playerId ? {
        ...p,
        name: newName,
        userId: matched.id,
        isGuest: false,
        imageUrl: avatar,
        avatar_url: avatar,
        title: matched.title,
        name_bg_color: (matched as any).name_bg_color || null,
        name_glow: (matched as any).name_glow || null,
        avatar_frame: (matched as any).avatar_frame || null
      } : p));
      setPlayerAccountLinks(prev => ({
        ...prev,
        [playerId]: {
          userId: matched.id,
          userName: matched.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (matched as any).name_bg_color || null,
          name_glow: (matched as any).name_glow || null,
          avatar_frame: (matched as any).avatar_frame || null
        }
      }));
    } else {
      setPlayers(prev => prev.map(p => p.id === playerId ? {
        ...p,
        name: newName,
        userId: undefined,
        isGuest: undefined,
        imageUrl: null,
        avatar_url: null,
        title: undefined,
        name_bg_color: undefined,
        name_glow: undefined,
        avatar_frame: undefined
      } : p));
      setPlayerAccountLinks(prev => {
        if (!prev[playerId]) return prev;
        const copy = { ...prev };
        delete copy[playerId];
        return copy;
      });
    }
  };

  const assignAccountToTeamMember = (teamId: string, memberId: string, accountId: string) => {
    if (!accountId) return;
    const match = clerkUsers.find(u => u.id === accountId);
    if (match) {
      const avatar = match.imageUrl || (match as any).avatar_url || null;
      setPlayers(prevPlayers => prevPlayers.map(p => p.id === memberId ? {
        ...p,
        name: match.name,
        userId: match.id,
        isGuest: false,
        imageUrl: avatar,
        avatar_url: avatar,
        title: match.title,
        name_bg_color: (match as any).name_bg_color || p.name_bg_color,
        name_glow: (match as any).name_glow || (p as any).name_glow,
        avatar_frame: (match as any).avatar_frame || (p as any).avatar_frame
      } : p));
      setTeamMemberAccountLinks(prev => ({
        ...prev,
        [memberId]: {
          userId: match.id,
          userName: match.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (match as any).name_bg_color || null,
          name_glow: (match as any).name_glow || null,
          avatar_frame: (match as any).avatar_frame || null
        }
      }));
    }
  };

  const unlinkTeamMemberAccount = (memberId: string) => {
    setPlayers(prevPlayers => prevPlayers.map(p => p.id === memberId ? {
      ...p,
      userId: undefined,
      isGuest: true,
      imageUrl: null,
      avatar_url: null,
      title: undefined,
      name_bg_color: undefined,
      name_glow: undefined,
      avatar_frame: undefined
    } : p));
    setTeamMemberAccountLinks(prev => {
      const copy = { ...prev };
      delete copy[memberId];
      return copy;
    });
  };

  const handleTeamMemberNameInputChange = (memberId: string, newName: string) => {
    const matched = findRegisteredUserByName(newName);
    const canLink = Boolean(matched?.id && !isUserIdTakenByOtherSlot(matched.id, memberId));

    if (canLink && matched) {
      const avatar = matched.imageUrl || (matched as any).avatar_url || null;
      setPlayers(prev => prev.map(p => p.id === memberId ? {
        ...p,
        name: newName,
        userId: matched.id,
        isGuest: false,
        imageUrl: avatar,
        avatar_url: avatar,
        title: matched.title,
        name_bg_color: (matched as any).name_bg_color || null,
        name_glow: (matched as any).name_glow || null,
        avatar_frame: (matched as any).avatar_frame || null
      } : p));
      setTeamMemberAccountLinks(prev => ({
        ...prev,
        [memberId]: {
          userId: matched.id,
          userName: matched.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (matched as any).name_bg_color || null,
          name_glow: (matched as any).name_glow || null,
          avatar_frame: (matched as any).avatar_frame || null
        }
      }));
    } else {
      setPlayers(prev => prev.map(p => p.id === memberId ? {
        ...p,
        name: newName,
        userId: undefined,
        isGuest: undefined,
        imageUrl: null,
        avatar_url: null,
        title: undefined,
        name_bg_color: undefined,
        name_glow: undefined,
        avatar_frame: undefined
      } : p));
      setTeamMemberAccountLinks(prev => {
        if (!prev[memberId]) return prev;
        const copy = { ...prev };
        delete copy[memberId];
        return copy;
      });
    }
  };

  const assignAccountToSpeedPlayer = (accountId: string) => {
    if (!accountId) return;
    const match = clerkUsers.find(u => u.id === accountId);
    if (match) {
      setSpeedAccountTouched(true);
      setSpeedGuestOverride(false);
      setSpeedUserId(match.id);
      setSpeedPlayerName(match.name);
    }
  };

  const unlinkSpeedAccount = () => {
    setSpeedAccountTouched(true);
    setSpeedGuestOverride(false);
    setSpeedUserId(null);
    setSpeedPlayerName('');
  };

  // Friends Functions & Effects
  const loadFriends = async () => {
    await loadFriendships();
  };

  const loadPendingRequests = async () => {
    await loadFriendships();
  };

  const sendFriendRequest = async () => {
    await handleSendFriendRequest();
  };

  const acceptFriendRequest = async (friendshipId: string) => {
    await handleAcceptFriendRequest(friendshipId);
  };

  const rejectFriendRequest = async (friendshipId: string) => {
    await handleRejectFriendRequest(friendshipId);
  };

  const removeFriend = async (friendshipId: string) => {
    await handleRemoveFriend(friendshipId);
  };

  useEffect(() => {
    if (!supabaseUser?.id) {
      setFriends([]);
      setPendingRequests([]);
      return;
    }

    // Freunde & ausstehende Anfragen direkt beim App-Start / Login laden
    loadFriendships(supabaseUser.id);

    const channel = supabase
      .channel(`friendships_${supabaseUser.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'friendships',
        filter: `receiver_id=eq.${supabaseUser.id}`
      }, () => {
        loadFriendships(supabaseUser.id);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'friendships',
        filter: `requester_id=eq.${supabaseUser.id}`
      }, () => {
        loadFriendships(supabaseUser.id);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabaseUser?.id]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const isResultScreen = gameState === GameState.RESULT_SCREEN || gameState === GameState.SPEED_RESULT;
      const shouldWarn = (gameState !== GameState.START && !isResultScreen) || (isResultScreen && !resultsSaved);

      if (shouldWarn) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [gameState, resultsSaved]);

  useEffect(() => {
    let interval: any;
    if (gameState === GameState.SPEED_GAMEPLAY && speedStartTime && !speedEndTime) {
      interval = setInterval(() => {
        setSpeedCurrentTime(Date.now() - speedStartTime);
      }, 50);
    }
    return () => clearInterval(interval);
  }, [gameState, speedStartTime, speedEndTime]);

  useEffect(() => {
    if (gameState === GameState.SPEED_CONFIG) {
      const lastLevel = parseInt(speedLevels);
      setSpeedTargets(prev => {
        if (prev[lastLevel] !== '0') {
          return { ...prev, [lastLevel]: '0' };
        }
        return prev;
      });
    }
  }, [gameState, speedLevels]);

  const getScreenshotFilename = (prefix: string) => {
    const now = new Date();
    const date = now.toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).replace(/\./g, '-'); // z.B. 11-08-2026
    const time = now.toLocaleTimeString('de-DE', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).replace(/:/g, '-'); // z.B. 14-30-05
    return `${prefix}_${date}_${time}`;
  };

  const captureElement = async (ref: React.RefObject<HTMLDivElement>, filename: string) => {
    if (!ref.current) return;
    try {
      const canvas = await html2canvas(ref.current, {
        backgroundColor: darkMode ? '#111827' : '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false
      });
      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      alert("Screenshot konnte nicht erstellt werden.");
    }
  };

  useEffect(() => {
    if (gameState === GameState.RESULT_SCREEN) {
      setShowScreenshotNotice(true);
      const noticeTimer = setTimeout(() => setShowScreenshotNotice(false), 3000);

      const timer = setTimeout(async () => {
        if (rankingAreaRef.current) {
          await captureElement(rankingAreaRef, getScreenshotFilename('Bundeswiega_Ranking'));
        }
        await new Promise(resolve => setTimeout(resolve, 500));
        if (roundsAreaRef.current) {
          await captureElement(roundsAreaRef, getScreenshotFilename('Bundeswiega_Tabelle'));
        }
      }, 800);

      return () => {
        clearTimeout(timer);
        clearTimeout(noticeTimer);
      };
    }

    if (gameState === GameState.SPEED_RESULT) {
      setShowScreenshotNotice(true);
      const noticeTimer = setTimeout(() => setShowScreenshotNotice(false), 3000);

      const timer = setTimeout(async () => {
        if (rankingAreaRef.current) {
          await captureElement(rankingAreaRef, getScreenshotFilename(`Bundeswiega_Speed_Result_${speedPlayerName || 'Gast'}`));
        }
      }, 800);

      return () => {
        clearTimeout(timer);
        clearTimeout(noticeTimer);
      };
    }
  }, [gameState]);

  // Auto-save results when RESULT_SCREEN or SPEED_RESULT is loaded
  const resultSavedRef = useRef<boolean>(false);
  const tournamentSaveInFlightRef = useRef<boolean>(false);

  const calculatePlayerAvg = (playerId: string, roundsData: Round[]) => calculateAverageDistance(playerId, roundsData);

  const getSpeedGameMetrics = () => {
    const totalLevels = parseInt(speedLevels) || 1;
    let totalDiff = 0;
    const stepDiffs: Record<number, number> = {};

    for (let i = 1; i <= totalLevels; i++) {
      if (i === totalLevels) {
        // Letzte Stufe: Leergewicht (nur bei Speedwiegen)
        const guess = speedEmptyGuess !== null ? speedEmptyGuess : (parseInt(emptyWeightGuess) || 0);
        const actual = speedEmptyActual !== null ? speedEmptyActual : (parseInt(speedResults[i]) || parseInt(emptyWeightActual) || 0);
        const diff = Math.abs(guess - actual);
        stepDiffs[i] = diff;
        totalDiff += diff;
      } else {
        const target = parseFloat(String(speedTargets[i] ?? '0').replace(',', '.')) || 0;
        const result = parseFloat(String(speedResults[i] ?? '0').replace(',', '.')) || 0;
        const diff = Number(Math.abs(result - target).toFixed(2));
        stepDiffs[i] = diff;
        totalDiff = Number((totalDiff + diff).toFixed(2));
      }
    }

    const timeSec = speedStartTime && speedEndTime ? Number(((speedEndTime - speedStartTime) / 1000).toFixed(2)) : 0;
    const avgDistance = totalLevels > 0 ? Number((totalDiff / totalLevels).toFixed(2)) : 0;
    const normalizedScore = totalLevels > 0 ? Number(((totalDiff / totalLevels) + (timeSec / totalLevels)).toFixed(2)) : 0;

    return {
      totalLevels,
      totalDiff,
      timeSec,
      avgDistance,
      normalizedScore,
      stepDiffs
    };
  };

  const calculateSpeedAvg = () => {
    const { avgDistance } = getSpeedGameMetrics();
    return avgDistance;
  };

  const computePlayerRoundQuestMetadata = (playerId: string, roundsList: Round[]) => {
    let bullseyesCount = 0;
    let specialWeightsCount = 0;
    let currentSub5Streak = 0;
    let hasStreak4Sub5g = false;
    let completedRoundsCount = 0;
    for (const r of roundsList) {
      const w = r?.results?.[playerId];
      if (typeof w !== 'number' || isNaN(w)) {
        currentSub5Streak = 0;
        continue;
      }
      completedRoundsCount++;
      const tgt = (r.isFinal && r.individualTargets) ? r.individualTargets[playerId] : r.targetWeight;
      const dist = typeof tgt === 'number' && !isNaN(tgt) ? Math.abs(w - tgt) : null;
      if (dist !== null && Math.abs(dist) < 0.05) {
        bullseyesCount++;
      }
      if (dist !== null && dist < 5.0) {
        currentSub5Streak++;
        if (currentSub5Streak >= 4) hasStreak4Sub5g = true;
      } else {
        currentSub5Streak = 0;
      }
      const isSchnaps = SPECIAL_NUMBERS.includes(w) || (w >= 11 && String(w).split('').every(ch => ch === String(w)[0]));
      const isSmoothHundred = w > 0 && w % 100 === 0;
      if (isSchnaps || isSmoothHundred) {
        specialWeightsCount++;
      }
    }
    return {
      rounds_count: completedRoundsCount || roundsList.length,
      bullseyes_count: bullseyesCount,
      special_weights_count: specialWeightsCount,
      has_streak_4_sub5g: hasStreak4Sub5g
    };
  };

  const countSpeedSpecialWeights = (levelsCount: number, resultsMap: Record<number, string>) => {
    let count = 0;
    for (let i = 1; i <= levelsCount; i++) {
      const w = parseInt(String(resultsMap[i] ?? '0'), 10);
      if (!isNaN(w) && w > 0) {
        const isSchnaps = SPECIAL_NUMBERS.includes(w) || (w >= 11 && String(w).split('').every(ch => ch === String(w)[0]));
        const isSmoothHundred = w % 100 === 0;
        if (isSchnaps || isSmoothHundred) count++;
      }
    }
    return count;
  };

  // Automatismus: Nach Spielende alle registrierten Spieler-Accounts in Supabase speichern
  useEffect(() => {
    const autoSaveAccounts = async () => {
      if (gameState !== GameState.RESULT_SCREEN && gameState !== GameState.SPEED_RESULT) {
        resultSavedRef.current = false;
        setAutoSaveErrors([]);
        return;
      }
      if (resultSavedRef.current) return;
      resultSavedRef.current = true;
      setAutoSaveErrors([]);

      const today = new Date().toLocaleDateString('de-DE');

      const saveForPlayer = async (
        userId: string,
        playerName: string,
        avg: number,
        schnaepse: number,
        gameMode: string,
        extraFields: Record<string, any> = {}
      ) => {
        const isSpeed = String(gameMode || '').toLowerCase().includes('speed') || extraFields.isSpeedMode === true;
        const timeSec = extraFields.time_seconds ?? extraFields.time ?? extraFields.Time;
        const total = extraFields.total !== undefined
          ? Number(extraFields.total)
          : (isSpeed
              ? Math.round(avg * (Number(extraFields.levels) || 1) * 100) / 100
              : Math.round((avg + schnaepse) * 100) / 100);

        console.log(`Speichere für ${playerName} (${userId}):`, { gameMode, avg, schnaepse, total, isSpeed, timeSec });

        const targetNameLower = String(playerName || '').trim().toLowerCase();
        const achievementsPayload = earnedAchievements
          .filter(a => a.earnedBy?.some(eb => String(eb || '').trim().toLowerCase() === targetNameLower))
          .map(a => ({
            id: a.id,
            title: a.title,
            description: a.description || '',
            icon: a.icon || '',
            rarity: a.rarity,
            earnedBy: [playerName],
            earnedTogether: Boolean(a.earnedTogether && (a.earnedBy?.length || 0) > 1),
            ...(a.roundNumber !== undefined ? { roundNumber: a.roundNumber, round_number: a.roundNumber } : {}),
            ...(a.createdAt ? { createdAt: a.createdAt, created_at: a.createdAt } : {})
          }));
        let pendingIncrements: Record<string, any> = {};

        try {
          const isTeamAuto = String(gameMode || '').toLowerCase().includes('team') || Boolean(extraFields.isTeamMode || extraFields.isTeamGame);
          const isTourneyAuto = String(gameMode || '').toLowerCase().includes('turnier');
          const { month: berlinMonth, hour: berlinHour } = getBerlinTimeParts(Date.now());
          if (berlinMonth === 10 || berlinHour >= 22 || berlinHour < 3) {
            recordQuestStat(userId, 'halloween_games_count', 1);
          }
          if (berlinMonth === 12) {
            recordQuestStat(userId, 'december_games_count', 1);
          }
          if (!isSpeed && !isTeamAuto && !isTourneyAuto && berlinHour >= 0 && berlinHour < 3) {
            recordQuestStat(userId, 'standard_night_0_3_count', 1);
          }
          pendingIncrements = consumePendingQuestIncrements(userId);
          const saveHeadersAuto: Record<string, string> = { 'Content-Type': 'application/json' };
          try {
            const { data: sessData } = await supabase.auth.getSession();
            if (sessData?.session?.access_token) {
              saveHeadersAuto.Authorization = `Bearer ${sessData.session.access_token}`;
            }
          } catch {}
          const res = await fetch('/api/users/save-game-result', {
            method: 'POST',
            headers: saveHeadersAuto,
            body: JSON.stringify({
              userId,
              gameResult: {
                game_mode: normalizeGameMode(gameMode),
                date: today,
                avg: Number(avg.toFixed(2)),
                schnaepse,
                total,
                player_name: playerName,
                ...extraFields
              },
              achievements: achievementsPayload,
              questStats: pendingIncrements,
              roundIncrements: pendingIncrements
            })
          });

          const json = await res.json().catch(() => ({} as any));
          if (!res.ok || json?.success === false) {
            const errText =
              res.status === 401
                ? 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an und tippe auf „Erneut speichern“.'
                : res.status === 403
                  ? (json?.error || 'Keine Berechtigung zum Speichern dieses Ergebnisses.')
                  : (json?.error || `Speichern fehlgeschlagen (HTTP ${res.status}).`);
            console.error(`Speichern fehlgeschlagen für ${playerName}:`, errText);
            setAutoSaveErrors(prev => [
              ...prev.filter(item => item.userId !== userId),
              {
                userId,
                playerName,
                status: res.status,
                message: errText,
                avg,
                schnaepse,
                gameMode,
                extraFields,
                achievementsPayload,
                pendingIncrements,
                savedDate: today,
                savedTotal: total
              }
            ]);
          } else {
            console.log(`✅ Erfolgreich gespeichert für ${playerName}`, json);
            setAutoSaveErrors(prev => prev.filter(item => item.userId !== userId));
            if (Number(json.xpEarned) > 0) {
              recordDailyXpClient(userId, Number(json.xpEarned));
            }
            const hasAutoRank = extraFields.rank !== undefined && !isNaN(Number(extraFields.rank)) && Number(extraFields.rank) >= 1;
            if (hasAutoRank || extraFields.disqualified) {
              recordTop3OutcomeClient(userId, !extraFields.disqualified && Number(extraFields.rank) <= 3);
            }
            setAccountResultsSaved(prev => (prev.includes(userId) ? prev : [...prev, userId]));
            if (json.xpEarned !== undefined) {
              setRoundPlayerXp(prev => ({
                ...prev,
                [playerName]: {
                  xpEarned: json.xpEarned,
                  newLevel: json.newLevel || 1,
                  newXp: json.newXp || 0,
                  levelUp: json.levelUp,
                  xpBreakdown: json.xpBreakdown
                }
              }));
            }
            if (supabaseUser && userId === supabaseUser.id) {
              if (json.newLevel) setUserLevel(json.newLevel);
              if (json.newXp !== undefined) setUserXp(json.newXp);
              if (json.levelUp || (json.newLevel && json.newLevel > (userLevel || 1))) {
                setLevelUpData({
                  newLevel: json.newLevel,
                  unlockedTitle: json.unlockedTitle || getTitleForLevel(json.newLevel)
                });
                setShowLevelUpModal(true);
              }
              loadProfileStats(userId);
              loadMyProfileData(userId);
            }
            fetchAllProfiles();
            window.dispatchEvent(new Event('questProgressUpdated'));
          }
        } catch (err: any) {
          console.error(`Netzwerkfehler beim Speichern für ${playerName}:`, err);
          setAutoSaveErrors(prev => [
            ...prev.filter(item => item.userId !== userId),
            {
              userId,
              playerName,
              status: 0,
              message: err?.message || 'Netzwerkfehler beim Speichern. Bitte erneut versuchen.',
              avg,
              schnaepse,
              gameMode,
              extraFields,
              achievementsPayload,
              pendingIncrements,
              savedDate: today,
              savedTotal: total
            }
          ]);
        }
      };

      // Für Standard- & Teamspiele
      if (gameState === GameState.RESULT_SCREEN) {
        if (activeTournamentTable !== null) return;

        // Standardspiel
        if (teams.length === 0) {
          const rankedPlayers = calculateCompetitionRanks(
            players.map(p => {
              const avg = calculateAverageDistance(p.id, rounds);
              const schnaepse = Number(p.schnaepse) || 0;
              const total = avg + schnaepse;
              return {
                id: p.id,
                name: p.name,
                avg,
                schnaepse,
                total,
                isDisqualified: p.isDisqualified
              };
            })
          );

          for (const player of players) {
            const targetUserId = resolvePlayerTargetUserId(player, players);
            if (targetUserId && !accountResultsSaved.includes(targetUserId)) {
              const ranked = rankedPlayers.find(sp => sp.id === player.id);
              const avg = ranked ? ranked.avg : calculateAverageDistance(player.id, rounds);
              const rank = ranked ? ranked.rank : 1;
              const isWin = rank === 1 && !player.isDisqualified;
              const roundMeta = computePlayerRoundQuestMetadata(player.id, rounds);
              if (roundMeta.rounds_count >= 11) recordQuestStat(targetUserId, 'standard_11plus_rounds_count', 1);
              if (isWin && (Number(player.schnaepse) || 0) <= 3) recordQuestStat(targetUserId, 'win_max3_schnaepse_count', 1);
              if (roundMeta.has_streak_4_sub5g) recordQuestStat(targetUserId, 'streak_4_sub5g_count', 1);
              if (roundMeta.bullseyes_count >= 3) recordQuestStat(targetUserId, 'standard_3_bullseyes_game_count', 1);
              if (roundMeta.special_weights_count >= 3) recordQuestStat(targetUserId, 'game_3_special_weights_count', 1);
              await saveForPlayer(
                targetUserId,
                player.name,
                avg,
                player.schnaepse,
                isShortMode ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)',
                {
                  rank,
                  isWinner: isWin,
                  disqualified: player.isDisqualified,
                  ...roundMeta
                }
              );
            }
          }
        }

        // Teamwiegen (falls Teams vorhanden sind)
        if (teams.length > 0) {
          const rankedTeams = calculateTeamCompetitionRanks(teams);
          const allTeamUserIds = Array.from(new Set([
            ...Object.values(teamMemberAccountLinks || {}).map((link: any) => link?.userId),
            ...players.map(pl => resolvePlayerTargetUserId(pl, players))
          ])).filter(Boolean) as string[];

          for (const player of players) {
            const targetUserId = resolvePlayerTargetUserId(player, players);
            if (targetUserId && !accountResultsSaved.includes(targetUserId)) {
              const team = teams.find(t => t.playerIds?.includes(player.id));
              if (team) {
                const teamRank = rankedTeams.find(st => st.id === team.id)?.rank || 1;
                const avg = calculateAverageDistance(player.id, rounds);
                const roundMeta = computePlayerRoundQuestMetadata(player.id, rounds);
                const isTeamWin = teamRank === 1;
                if (isTeamWin && (Number(team.points) || 0) <= 3) recordQuestStat(targetUserId, 'win_max3_schnaepse_count', 1);
                if (roundMeta.has_streak_4_sub5g) recordQuestStat(targetUserId, 'streak_4_sub5g_count', 1);
                if (roundMeta.special_weights_count >= 3) recordQuestStat(targetUserId, 'game_3_special_weights_count', 1);
                await saveForPlayer(
                  targetUserId,
                  player.name || teamMemberAccountLinks[player.id]?.userName || 'Teamspieler',
                  avg,
                  team.points || 0,
                  'Teamwiegen',
                  {
                    team_name: team.name,
                    isTeamMode: true,
                    isTeamGame: true,
                    isTeamWinner: isTeamWin,
                    teamPlayerUserIds: allTeamUserIds,
                    memberUserIds: allTeamUserIds,
                    rank: teamRank,
                    isWinner: isTeamWin,
                    ...roundMeta
                  }
                );
              }
            }
          }
        }
      } 
      // Für Speedwiegen
      else if (gameState === GameState.SPEED_RESULT) {
        const matchedByName = !speedUserId && !speedGuestOverride ? findRegisteredUserByName(speedPlayerName) : null;
        const targetSpeedUserId = speedUserId || matchedByName?.id || null;
        if (targetSpeedUserId && !accountResultsSaved.includes(targetSpeedUserId)) {
          const effectiveSpeedName = matchedByName?.name || speedPlayerName || 'Spieler';
          if (!speedUserId && matchedByName?.id) {
            setSpeedUserId(matchedByName.id);
            setSpeedPlayerName(effectiveSpeedName);
          }
          const { totalLevels, totalDiff, timeSec, avgDistance } = getSpeedGameMetrics();
          const speedSpecialWeights = countSpeedSpecialWeights(totalLevels, speedResults);

          await saveForPlayer(
            targetSpeedUserId,
            effectiveSpeedName,
            avgDistance,
            0,
            speedIsShortMode ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)',
            {
              levels: totalLevels,
              time_seconds: timeSec,
              isSpeedMode: true,
              total: totalDiff,
              player_name: effectiveSpeedName,
              special_weights_count: speedSpecialWeights
            }
          );
        }
      }
    };

    autoSaveAccounts();
  }, [gameState]);

  const handleRetryAutoSave = async () => {
    if (autoSaveErrors.length === 0 || autoSaveRetrying) return;
    setAutoSaveRetrying(true);
    try {
      const today = new Date().toLocaleDateString('de-DE');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      try {
        const { data: sessData } = await supabase.auth.getSession();
        const freshToken = sessData?.session?.access_token ?? accessTokenRef.current;
        if (freshToken) {
          accessTokenRef.current = freshToken;
          headers.Authorization = `Bearer ${freshToken}`;
        }
      } catch {}

      const snapshot = [...autoSaveErrors];
      const remaining: typeof autoSaveErrors = [];

      for (const item of snapshot) {
        try {
          const res = await fetch('/api/users/save-game-result', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              userId: item.userId,
              gameResult: {
                game_mode: normalizeGameMode(item.gameMode),
                date: item.savedDate || today,
                avg: Number(item.avg.toFixed(2)),
                schnaepse: item.schnaepse,
                total:
                  item.savedTotal !== undefined
                    ? item.savedTotal
                    : item.extraFields.total !== undefined
                      ? Number(item.extraFields.total)
                      : Number((item.avg + item.schnaepse).toFixed(2)),
                player_name: item.playerName,
                ...item.extraFields
              },
              achievements: item.achievementsPayload,
              questStats: item.pendingIncrements,
              roundIncrements: item.pendingIncrements
            })
          });
          const json = await res.json().catch(() => ({} as any));
          if (!res.ok || json?.success === false) {
            const errText =
              res.status === 401
                ? 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an und tippe auf „Erneut speichern“.'
                : res.status === 403
                  ? (json?.error || 'Keine Berechtigung zum Speichern dieses Ergebnisses.')
                  : (json?.error || `Speichern fehlgeschlagen (HTTP ${res.status}).`);
            remaining.push({ ...item, status: res.status, message: errText });
            continue;
          }
          setAccountResultsSaved(prev => (prev.includes(item.userId) ? prev : [...prev, item.userId]));
          if (json.xpEarned !== undefined) {
            setRoundPlayerXp(prev => ({
              ...prev,
              [item.playerName]: {
                xpEarned: json.xpEarned,
                newLevel: json.newLevel || 1,
                newXp: json.newXp || 0,
                levelUp: json.levelUp,
                xpBreakdown: json.xpBreakdown
              }
            }));
          }
          if (supabaseUser && item.userId === supabaseUser.id) {
            if (json.newLevel) setUserLevel(json.newLevel);
            if (json.newXp !== undefined) setUserXp(json.newXp);
            loadProfileStats(item.userId);
            loadMyProfileData(item.userId);
          }
          fetchAllProfiles();
          window.dispatchEvent(new Event('questProgressUpdated'));
        } catch (err: any) {
          remaining.push({
            ...item,
            status: 0,
            message: err?.message || 'Netzwerkfehler beim Speichern. Bitte erneut versuchen.'
          });
        }
      }

      setAutoSaveErrors(remaining);
    } finally {
      setAutoSaveRetrying(false);
    }
  };

  const handleAssignAndSaveParticipants = async () => {
    const currentTournamentName = selectedTournamentName || activeTournamentData?.config?.name;
    if (!currentTournamentName) return;

    let currentList = [...participantsList];
    const pendingGuest = guestNameInput.trim();
    const pendingAccount = selectedAccountName.trim();
    if (pendingGuest && !currentList.includes(pendingGuest)) {
      currentList.push(pendingGuest);
    }
    if (pendingAccount && !currentList.includes(pendingAccount)) {
      currentList.push(pendingAccount);
    }

    if (currentList.length === 0) {
      setParticipantsSaveError('Bitte füge mindestens einen Teilnehmer zur Liste hinzu.');
      return;
    }

    const vorrundeTables = (activeTournamentData?.tables || []).filter(
      (t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final"
    );

    if (vorrundeTables.length === 0) {
      setParticipantsSaveError('Keine Vorrundentische gefunden.');
      return;
    }

    const tableIds = vorrundeTables.map((t: any) => t.id);
    const newDistribution = distributePlayers(currentList, tableIds);

    const updatedTablesPayload = (activeTournamentData?.tables || []).map((t: any, idx: number) => {
      if (t.id === 'table_second_chance' || t.id === 'table_final') return t;
      const custom = tableCustomNames[t.id] || '';
      const formattedName = formatTableName(idx + 1, custom);
      const playersList = newDistribution[t.id] || [];
      return {
        ...t,
        id: t.id,
        name: formattedName,
        players: playersList,
        color: t.color
      };
    });

    setIsSavingParticipants(true);
    setParticipantsSaveError(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (supabaseSession?.access_token) {
        headers['Authorization'] = `Bearer ${supabaseSession.access_token}`;
      }
      const saveRes = await fetch('/api/tournament/save', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'updateParticipantsAndTables',
          name: currentTournamentName,
          tables: updatedTablesPayload
        })
      });

      const saveCT = saveRes.headers.get('content-type');
      if (!saveCT?.includes('application/json')) {
        const text = await saveRes.text();
        throw new Error(`Save API returned non-JSON: ${text.substring(0, 100)}`);
      }

      const saveJson = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveJson.error || 'Fehler beim Speichern');

      // Update local tournament state immediately
      setActiveTournamentData((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          tables: updatedTablesPayload
        };
      });

      // Synchronize in background without blocking or reloading
      fetchTournamentsList().catch(() => {});
      openTournamentDetail(currentTournamentName).catch(() => {});

      // Close modal cleanly - NO window.location.reload()!
      setShowParticipantsModal(false);
      setGuestNameInput('');
      setSelectedAccountName('');
    } catch (err: any) {
      setParticipantsSaveError(err.message || 'Fehler beim Speichern der Zuweisung.');
    } finally {
      setIsSavingParticipants(false);
    }
  };

  const saveTournamentTableResults = async () => {
    if (!activeTournamentTable || tournamentTableSaved || tournamentSaveInFlightRef.current) return;
    tournamentSaveInFlightRef.current = true;

    setTournamentTableSaveState('loading');
    setTournamentTableSaveMessage('Tischergebnisse werden gespeichert...');

    try {
      // 1. Erst GET zur Verifikation/Laden
      const getRes = await fetch(
        `/api/tournament/get?name=${encodeURIComponent(activeTournamentTable.tournamentName)}`
      );

      // Prüfen ob Response wirklich JSON ist
      const contentType = getRes.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await getRes.text();
        throw new Error(`API returned non-JSON: ${text.substring(0, 100)}`);
      }

      const getJson = await getRes.json();
      if (!getRes.ok) throw new Error(getJson.error || 'Fehler beim Laden der Turnier-CSV');

      // 2. Player results zusammenstellen mit Standard Competition Ranking (Tie-Handling)
      const rawTournamentResults = players.map(p => {
        const avg = calculateAverageDistance(p.id, rounds);
        const schnaepse = Number(p.schnaepse) || 0;
        const total = avg + schnaepse;
        return {
          id: p.id,
          name: p.name,
          avg: Number(avg.toFixed(2)),
          schnaepse: schnaepse,
          total: Number(total.toFixed(2)),
          isDisqualified: p.isDisqualified
        };
      });

      const rankedTournamentResults = calculateCompetitionRanks(rawTournamentResults);

      const playerResults = rankedTournamentResults.map(p => ({
        id: p.id,
        name: p.name,
        rank: p.rank,
        avg: p.avg,
        schnaepse: p.schnaepse,
        total: p.total,
        isDisqualified: p.isDisqualified
      }));

      const targetTableId = activeTournamentTableId || activeTournamentTable.tableId;
      const isSecondChance = targetTableId === 'table_second_chance' || targetTableId === 'SecondChance';
      const outPlayers = isSecondChance ? secondChancePlayers.filter(p => !p.selected).map(p => p.name) : [];

      // 3. Dann SAVE
      const saveRes = await fetch('/api/tournament/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'saveTableResult',
          name: activeTournamentTable.tournamentName,
          tableId: targetTableId,
          results: playerResults.map(({ id: _id, isDisqualified: _dq, ...rest }) => rest),
          outPlayers: outPlayers,
          date: new Date().toLocaleDateString('de-DE')
        })
      });

      const saveCT = saveRes.headers.get('content-type');
      if (!saveCT || !saveCT.includes('application/json')) {
        const text = await saveRes.text();
        throw new Error(`Save API returned non-JSON: ${text.substring(0, 100)}`);
      }

      const saveJson = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveJson.error || 'Fehler beim Speichern');

      setTournamentTableSaved(true);
      setTournamentTableSaveState('success');
      setTournamentTableSaveMessage('Tischergebnisse erfolgreich im Turnier gespeichert!');

      const isFinalTable = targetTableId === 'table_final' || targetTableId === 'Final';
      const todayDateStr = new Date().toLocaleDateString('de-DE');
      let tourneyAchObjs: Achievement[] = [];

      if (isFinalTable) {
        try {
          const tGetRes = await fetch(
            `/api/tournament/get?name=${encodeURIComponent(activeTournamentTable.tournamentName)}`
          );
          if (tGetRes.ok) {
            const tourneyData = await tGetRes.json();
            const earnedTourneyAchs = checkTournamentAchievements(tourneyData);
            if (earnedTourneyAchs.length > 0) {
              tourneyAchObjs = earnedTourneyAchs.map(e => {
                const def = MASTER_ACHIEVEMENTS_DEFINITIONS.find(a => a.id === e.id);
                return {
                  id: e.id,
                  title: def ? def.title : e.id,
                  description: def ? def.description : '',
                  icon: def ? def.icon : '🏆',
                  rarity: def ? def.rarity : 'common',
                  earnedBy: e.earnedBy
                };
              });
              setEarnedAchievements(prev => {
                const existingIds = new Set(prev.map(a => a.id));
                const fresh = tourneyAchObjs.filter(a => !existingIds.has(a.id));
                return fresh.length > 0 ? [...prev, ...fresh] : prev;
              });
              setNewlyEarnedAchievements(prev => {
                const existingIds = new Set(prev.map(a => a.id));
                const fresh = tourneyAchObjs.filter(a => !existingIds.has(a.id));
                return fresh.length > 0 ? [...prev, ...fresh] : prev;
              });
              setShowAchievements(true);
            }
          }
        } catch (tourneyAchErr) {
          console.warn('Fehler beim Auswerten der Turnier-Achievements:', tourneyAchErr);
        }
      }

      const newlySavedUserIds = new Set<string>(accountResultsSaved);
      const persistedTourneyPlayerNames = new Set<string>();
      const failedTourneySaves: string[] = [];

      // Speichere Spieler-Einzelergebnisse in der Datenbank
      for (const p of playerResults) {
        try {
          const normName = p.name.trim().toLowerCase();
          const matchedUser = clerkUsers.find(
            u => (u.username || '').trim().toLowerCase() === normName || (u.name || '').trim().toLowerCase() === normName
          );
          const origPlayer = players.find(pl => pl.id === p.id || pl.name === p.name);
          const resolvedUserId = origPlayer?.userId || (origPlayer ? playerAccountLinks[origPlayer.id]?.userId : null) || (playerAccountLinks && playerAccountLinks[p.name]?.userId) || (matchedUser ? matchedUser.id : null);
          if (resolvedUserId && newlySavedUserIds.has(resolvedUserId)) {
            continue;
          }
          const isPlayerDisqualified = Boolean(p.isDisqualified || origPlayer?.isDisqualified);

          const combinedAchievementsForPlayer = [...earnedAchievements, ...tourneyAchObjs];
          const seenAchKeys = new Set<string>();
          const playerAchievements = combinedAchievementsForPlayer
            .filter(a => {
              const achKey = a.roundNumber !== undefined ? `${a.id}::${a.roundNumber}` : a.id;
              if (seenAchKeys.has(achKey)) return false;
              const matches = a.earnedBy?.some(eb => eb.trim().toLowerCase() === normName);
              if (matches) seenAchKeys.add(achKey);
              return Boolean(matches);
            })
            .map(a => ({
              id: a.id,
              title: a.title,
              description: a.description || '',
              icon: a.icon || '',
              rarity: a.rarity,
              earnedBy: [p.name],
              earnedTogether: Boolean(a.earnedTogether && (a.earnedBy?.length || 0) > 1),
              ...(a.roundNumber !== undefined ? { roundNumber: a.roundNumber, round_number: a.roundNumber } : {}),
              ...(a.createdAt ? { createdAt: a.createdAt, created_at: a.createdAt } : {})
            }));

          const tourneyRoundMeta = origPlayer
            ? computePlayerRoundQuestMetadata(origPlayer.id, rounds)
            : { rounds_count: rounds.length, bullseyes_count: 0, special_weights_count: 0, has_streak_4_sub5g: false };
          const isTourneyWin = p.rank === 1 && !isPlayerDisqualified;
          if (resolvedUserId) {
            if (isTourneyWin && (Number(p.schnaepse) || 0) <= 3) recordQuestStat(resolvedUserId, 'win_max3_schnaepse_count', 1);
            if (tourneyRoundMeta.has_streak_4_sub5g) recordQuestStat(resolvedUserId, 'streak_4_sub5g_count', 1);
            if (tourneyRoundMeta.special_weights_count >= 3) recordQuestStat(resolvedUserId, 'game_3_special_weights_count', 1);
            const { month: berlinMonth, hour: berlinHour } = getBerlinTimeParts(Date.now());
            if (berlinMonth === 10 || berlinHour >= 22 || berlinHour < 3) {
              recordQuestStat(resolvedUserId, 'halloween_games_count', 1);
            }
            if (berlinMonth === 12) {
              recordQuestStat(resolvedUserId, 'december_games_count', 1);
            }
          }
          const pendingIncrements = resolvedUserId ? consumePendingQuestIncrements(resolvedUserId) : {};
          const saveHeadersTourney: Record<string, string> = { 'Content-Type': 'application/json' };
          try {
            const { data: sessData } = await supabase.auth.getSession();
            if (sessData?.session?.access_token) {
              saveHeadersTourney.Authorization = `Bearer ${sessData.session.access_token}`;
            }
          } catch {}
          const res = await fetch('/api/users/save-game-result', {
            method: 'POST',
            headers: saveHeadersTourney,
            body: JSON.stringify({
              userId: resolvedUserId || null,
              gameResult: {
                game_mode: 'Turnierspiel',
                date: todayDateStr,
                avg: p.avg,
                schnaepse: p.schnaepse,
                total: p.total,
                is_guest: !resolvedUserId,
                player_name: p.name,
                tournament_name: activeTournamentTable.tournamentName,
                tournament_table: targetTableId,
                rank: p.rank,
                isWinner: isTourneyWin,
                tournamentRank: isFinalTable && !isPlayerDisqualified ? p.rank : undefined,
                disqualified: isPlayerDisqualified,
                ...tourneyRoundMeta
              },
              achievements: playerAchievements,
              questStats: pendingIncrements,
              roundIncrements: pendingIncrements
            })
          });

          if (res.ok) {
            persistedTourneyPlayerNames.add(normName);
            const json = await res.json();
            if (resolvedUserId) {
              if (Number(json.xpEarned) > 0) {
                recordDailyXpClient(resolvedUserId, Number(json.xpEarned));
              }
              const hasTourneyRank = p.rank !== undefined && !isNaN(Number(p.rank)) && Number(p.rank) >= 1;
              if (hasTourneyRank || isPlayerDisqualified) {
                recordTop3OutcomeClient(resolvedUserId, !isPlayerDisqualified && Number(p.rank) <= 3);
              }
              newlySavedUserIds.add(resolvedUserId);
              setAccountResultsSaved(prev => (prev.includes(resolvedUserId) ? prev : [...prev, resolvedUserId]));
            } else {
              const guestItemKey = origPlayer?.id || p.id;
              if (guestItemKey) {
                setSavedGuestItemIds(prev => (prev.includes(guestItemKey) ? prev : [...prev, guestItemKey]));
              }
            }
            if (json.xpEarned !== undefined) {
              setRoundPlayerXp(prev => ({
                ...prev,
                [p.name]: {
                  xpEarned: json.xpEarned,
                  newLevel: json.newLevel || 1,
                  newXp: json.newXp || 0,
                  levelUp: json.levelUp,
                  xpBreakdown: json.xpBreakdown
                }
              }));
            }
            if (supabaseUser && resolvedUserId === supabaseUser.id) {
              if (json.newLevel) setUserLevel(json.newLevel);
              if (json.newXp !== undefined) setUserXp(json.newXp);
              if (json.levelUp || (json.newLevel && json.newLevel > (userLevel || 1))) {
                setLevelUpData({
                  newLevel: json.newLevel,
                  unlockedTitle: json.unlockedTitle || getTitleForLevel(json.newLevel)
                });
                setShowLevelUpModal(true);
              }
              loadProfileStats(resolvedUserId);
            }
          } else {
            const errJson = await res.json().catch(() => ({} as any));
            const reason =
              res.status === 401
                ? 'Sitzung abgelaufen (bitte neu anmelden)'
                : res.status === 403
                  ? (errJson?.error || 'Keine Berechtigung')
                  : (errJson?.error || `HTTP ${res.status}`);
            failedTourneySaves.push(`${p.name}: ${reason}`);
          }
        } catch (e: any) {
          console.warn('Fehler beim Speichern des Turnierspieler-Ergebnisses:', e);
          failedTourneySaves.push(`${p.name}: ${e?.message || 'Netzwerkfehler'}`);
        }
      }

      if (failedTourneySaves.length > 0) {
        setTournamentTableSaveState('error');
        setTournamentTableSaveMessage(
          `Einzelergebnis(se) noch nicht gespeichert (${failedTourneySaves.join('; ')}). Das Ergebnis bleibt erhalten – bitte erneut versuchen.`
        );
      }

      // Persistiere Turnier-Achievements auch für Nicht-Finalisten (z.B. Final-Favorit, Schnaps-König, Nah dran)
      if (isFinalTable && tourneyAchObjs.length > 0) {
        try {
          await fetch('/api/tournament/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'saveTournamentAchievements',
              name: activeTournamentTable.tournamentName,
              date: todayDateStr,
              achievements: tourneyAchObjs,
              skipPlayerNames: Array.from(persistedTourneyPlayerNames)
            })
          });
        } catch (achPersistErr) {
          console.warn('Fehler beim Speichern übriger Turnier-Achievements:', achPersistErr);
        }
      }

      // Reload tournament detail if modal is active
      if (selectedTournamentName) {
        openTournamentDetail(selectedTournamentName);
      }

    } catch (err: any) {
      console.error('Tournament save error:', err);
      setTournamentTableSaveState('error');
      setTournamentTableSaveMessage(
        `Fehler: ${err.message}. Bitte prüfe die Vercel Environment Variables (BLOB_READ_WRITE_TOKEN).`
      );
    } finally {
      tournamentSaveInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (
      gameState === GameState.RESULT_SCREEN &&
      activeTournamentTable !== null &&
      !tournamentTableSaved
    ) {
      saveTournamentTableResults();
    }
  }, [gameState, activeTournamentTable, tournamentTableSaved]);

  const loadTournamentStandings = async (tName?: string) => {
    const name = tName || activeTournamentData?.config?.name || selectedTournamentName || activeTournamentTable?.tournamentName;
    if (!name) return;

    setShowTournamentStandings(true);
    setTournamentStandingsLoading(true);

    try {
      const res = await fetch(`/api/tournament/get?name=${encodeURIComponent(name)}`);
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await res.text();
        throw new Error(`API returned non-JSON: ${text.substring(0, 100)}`);
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Fehler beim Laden des Spielstands');
      setTournamentStandingsData(json);
    } catch (err: any) {
      console.error('Error loading tournament standings:', err);
    } finally {
      setTournamentStandingsLoading(false);
    }
  };

  const startGame = () => {
    clearAllPendingQuestIncrements();
    setGameState(GameState.PLAYER_COUNT);
    setResultsSaved(false);
    setSavedGuestItemIds([]);
    setAccountResultsSaved([]);
    setRounds([]);
    setRoundHistory({ playerIds: [], ranksPerRound: [] });
    gameBaseTimestampRef.current = Date.now();
    setPlayers([]);
    setTeams([]);
    setEarnedAchievements([]);
    setNewlyEarnedAchievements([]);
    setFinalTriggered(false);
    setIsShortMode(false);
    setTournamentMode(false);
    setActiveQuests([]);
    setQuestHistory([]);
    setActiveEffects([]);
    setEffectHistory([]);
    setPendingNewQuest(null);
    setPendingQuestChoicePlayer(null);
    setPendingQuestDistributionQueue([]);
    setPendingQuestDistributionContext(null);
    setPendingEffectUnlock(null);
    setActiveMinigame(null);
    setUploadState('idle');
    setUploadMessage('');
    setAnnouncingPlayerIndex(0);
    setTournamentTableSaved(false);
    setTournamentTableSaveState('idle');
    setTournamentTableSaveMessage('');
  };

  const startTeamwiegen = () => {
    clearAllPendingQuestIncrements();
    setGameState(GameState.TEAM_SETUP);
    setResultsSaved(false);
    setSavedGuestItemIds([]);
    setAccountResultsSaved([]);
    setTeamCount(2);
    setTeamSizes({ 1: 2, 2: 2 });
    setTeamStepIndex(0);
    setRounds([]);
    setRoundHistory({ playerIds: [], ranksPerRound: [] });
    gameBaseTimestampRef.current = Date.now();
    setPlayers([]);
    setTeams([]);
    setEarnedAchievements([]);
    setNewlyEarnedAchievements([]);
    setIsShortMode(false);
    setUploadState('idle');
    setUploadMessage('');
    setAnnouncingPlayerIndex(0);
    setTournamentTableSaved(false);
    setTournamentTableSaveState('idle');
    setTournamentTableSaveMessage('');
  };

  const startSpeedwiegen = () => {
    clearAllPendingQuestIncrements();
    setGameState(GameState.SPEED_SETUP);
    setResultsSaved(false);
    setSavedGuestItemIds([]);
    setAccountResultsSaved([]);
    setSpeedAccountTouched(false);
    setSpeedGuestOverride(false);
    setSpeedPlayerName(isSignedIn && supabaseUser ? (supabaseUser.user_metadata?.username || supabaseUser.email || '') : '');
    setSpeedUserId(isSignedIn && supabaseUser ? supabaseUser.id : null);
    setSpeedLevels('3');
    setSpeedIsShortMode(false);
    setSpeedTargets({});
    setSpeedResults({});
    setSpeedStartTime(null);
    setSpeedEndTime(null);
    setSpeedCurrentTime(0);
    setEarnedAchievements([]);
    setNewlyEarnedAchievements([]);
    setUploadState('idle');
    setUploadMessage('');
    setTournamentTableSaved(false);
    setTournamentTableSaveState('idle');
    setTournamentTableSaveMessage('');
  };

  const resetToStart = () => {
    clearAllPendingQuestIncrements();
    setGameState(GameState.START);
    setResultsSaved(false);
    setSavedGuestItemIds([]);
    setSpeedAccountTouched(false);
    setSpeedGuestOverride(false);
    setSpeedUserId(null);
    setSpeedPlayerName('');
    setShowExitWithoutSaveConfirm(false);
    setRounds([]);
    setRoundHistory({ playerIds: [], ranksPerRound: [] });
    gameBaseTimestampRef.current = Date.now();
    setPlayers([]);
    setTeams([]);
    setEarnedAchievements([]);
    setNewlyEarnedAchievements([]);
    setTeamStepIndex(0);
    setActiveQuests([]);
    setQuestHistory([]);
    setActiveEffects([]);
    setEffectHistory([]);
    setPendingNewQuest(null);
    setPendingQuestChoicePlayer(null);
    setPendingQuestDistributionQueue([]);
    setPendingQuestDistributionContext(null);
    setPendingEffectUnlock(null);
    setActiveMinigame(null);
    setShowResetConfirm(false);
    setUploadState('idle');
    setUploadMessage('');
    setAnnouncingPlayerIndex(0);
    setActiveTournamentTable(null);
    setTournamentTableSaved(false);
    setTournamentTableSaveState('idle');
    setTournamentTableSaveMessage('');
    setPlayerAccountLinks({});
    setTeamMemberAccountLinks({});
    setAccountResultsSaved([]);
    if (activeGameIdRef.current) {
      abortActiveGame(activeGameIdRef.current);
      setActiveGameId(null);
    }
  };

  const hasGuestsInCurrentGame = (): boolean => {
    if (gameState === GameState.SPEED_RESULT) {
      const effectiveSpeedUid = speedUserId || (!speedGuestOverride ? findRegisteredUserByName(speedPlayerName)?.id : null);
      return !effectiveSpeedUid;
    }
    if (gameState === GameState.RESULT_SCREEN) {
      // Turniertische speichern alle Teilnehmer (inkl. Gäste) automatisch über saveTournamentTableResults
      if (activeTournamentTable !== null) {
        return false;
      }
      if (teams.length > 0) {
        return players.some(p => !resolvePlayerTargetUserId(p, players));
      }
      return players.some(p => !resolvePlayerTargetUserId(p, players));
    }
    return false;
  };

  const handleExitToMainMenu = () => {
    if (activeGameIdRef.current) {
      abortActiveGame(activeGameIdRef.current);
      setActiveGameId(null);
    }
    if (activeTournamentTable !== null) {
      if (tournamentTableSaved) {
        window.location.reload();
      } else {
        setShowExitWithoutSaveConfirm(true);
      }
      return;
    }
    if (resultsSaved || !hasGuestsInCurrentGame()) {
      window.location.reload();
    } else {
      setShowExitWithoutSaveConfirm(true);
    }
  };

  const fetchTournamentsList = async () => {
    setTournamentsLoading(true);
    try {
      const res = await fetch('/api/tournament/list');
      const json = await res.json();
      if (res.ok) {
        setTournamentsList(json.tournaments || []);
      }
    } catch (err) {
      console.error('Error fetching tournaments list:', err);
    } finally {
      setTournamentsLoading(false);
    }
  };

  const openTournamentDetail = async (name: string) => {
    setSelectedTournamentName(name);
    setShowTournamentDetailModal(true);
    setTournamentDetailLoading(true);
    try {
      const res = await fetch(`/api/tournament/get?name=${encodeURIComponent(name)}`);
      const json = await res.json();
      if (res.ok) {
        setActiveTournamentData(json);
      }
    } catch (err) {
      console.error('Error fetching tournament details:', err);
    } finally {
      setTournamentDetailLoading(false);
    }
  };

  const handleCreateTournamentSubmit = async () => {
    if (!newTournamentName.trim()) {
      setCreateTournamentError('Bitte einen Turniernamen eingeben.');
      return;
    }
    if (!newTournamentTableCount || newTournamentTableCount < 2 || newTournamentTableCount > 10) {
      setTableCountError('Bitte eine gültige Anzahl zwischen 2 und 10 Tischen eingeben.');
      return;
    }
    setCreateTournamentSubmitting(true);
    setCreateTournamentError(null);
    setTableCountError(null);
    try {
      const res = await fetch('/api/tournament/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: newTournamentName.trim(),
          tablesCount: newTournamentTableCount,
          qualifikationVorrunde: newTournamentQualiVorrunde,
          qualifikationSecondChance: newTournamentQualiSecondChance,
          hasSecondChance: newTournamentSecondChance
        })
      });
      const json = await res.json();
      if (res.ok) {
        setShowCreateTournamentModal(false);
        const createdName = newTournamentName.trim();
        setNewTournamentName('');
        setNewTournamentTableCount(0);
        setTableCountError(null);
        await fetchTournamentsList();
        openTournamentDetail(createdName);
      } else {
        setCreateTournamentError(json.error || 'Fehler beim Erstellen des Turniers.');
      }
    } catch (err: any) {
      setCreateTournamentError(err.message || 'Verbindungsfehler.');
    } finally {
      setCreateTournamentSubmitting(false);
    }
  };

  const handleOpenDeleteModal = (name: string) => {
    setTournamentToDelete(name);
    setDeleteConfirmInput('');
    setDeleteTournamentError(null);
    setShowDeleteTournamentModal(true);
  };

  const handleConfirmDeleteTournament = async () => {
    if (!tournamentToDelete) return;
    if (deleteConfirmInput.trim().toLowerCase() !== 'delete') return;

    setDeletingTournament(true);
    setDeleteTournamentError(null);

    try {
      const res = await fetch('/api/tournament/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tournamentToDelete })
      });
      const json = await res.json();

      if (res.ok) {
        setShowDeleteTournamentModal(false);
        setDeleteConfirmInput('');
        const deletedName = tournamentToDelete;
        setTournamentToDelete(null);
        await fetchTournamentsList();
        if (selectedTournamentName === deletedName) {
          setShowTournamentDetailModal(false);
        }
      } else {
        setDeleteTournamentError(json.error || 'Fehler beim Löschen des Turniers.');
      }
    } catch (err: any) {
      setDeleteTournamentError(err.message || 'Verbindungsfehler.');
    } finally {
      setDeletingTournament(false);
    }
  };

  const openParticipantsModal = () => {
    if (!activeTournamentData) return;
    const allTables = activeTournamentData.tables || [];
    const vorrundeTables = allTables.filter((t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final");

    const initCustomNames: Record<string, string> = {};
    const existingPlayers: string[] = [];

    vorrundeTables.forEach((t: any, idx: number) => {
      initCustomNames[t.id] = extractCustomName(t.name, idx + 1);
      if (Array.isArray(t.players)) {
        t.players.forEach((p: string) => {
          if (p && p.trim()) existingPlayers.push(p.trim());
        });
      }
    });

    setTableCustomNames(initCustomNames);
    setParticipantsList(existingPlayers);
    setGuestNameInput('');
    setSelectedAccountName('');
    setParticipantsSaveError(null);

    // Refresh profiles from Supabase profiles
    if (isSupabaseConfigured()) {
      (async () => {
        try {
          const { data, error } = await supabase
            .from('profiles')
            .select('id, username, email')
            .order('username');
          if (!error && data && data.length > 0) {
            const list = data
              .map(p => ({
                id: p.id,
                username: (p.username || p.email || '').trim()
              }))
              .filter(p => p.username.length > 0);
            setRegisteredProfiles(list);
          }
        } catch {
          // ignore
        }
      })();
    }

    setShowParticipantsModal(true);
  };

  const handleAddParticipant = () => {
    setParticipantsSaveError(null);
    const guest = guestNameInput.trim();
    const account = selectedAccountName.trim();

    const toAdd: string[] = [];
    if (guest) toAdd.push(guest);
    if (account && account !== guest) toAdd.push(account);

    if (toAdd.length === 0) {
      setParticipantsSaveError('Bitte gib einen Gastnamen ein oder wähle einen Account aus.');
      return;
    }

    setParticipantsList(prev => [...prev, ...toAdd]);
    setGuestNameInput('');
    setSelectedAccountName('');
  };

  const handleRemoveParticipant = (indexToRemove: number) => {
    setParticipantsList(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const openSecondChanceModal = (scTable: any) => {
    if (!activeTournamentData || !activeTournamentData.results || activeTournamentData.results.length === 0) {
      alert("Bitte zuerst alle Vorrundentische abschließen");
      return;
    }

    const qVorrunde = activeTournamentData.config?.qualifikationVorrunde || 1;
    const allResults = activeTournamentData.results || [];
    const allTables = activeTournamentData.tables || [];
    const vorrundeTables = allTables.filter((t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final");

    const eligible: Array<{ name: string; sourceTisch: string; placement: number; selected: boolean }> = [];

    vorrundeTables.forEach((vt: any) => {
      const vtResults = allResults.filter((r: any) => r.tableId === vt.id);
      vtResults.forEach((r: any) => {
        if (r.rank > qVorrunde) {
          eligible.push({
            name: r.playerName,
            sourceTisch: vt.name || `Tisch ${vt.id.replace('table_', '')}`,
            placement: r.rank,
            selected: true
          });
        }
      });
    });

    if (eligible.length === 0) {
      alert("Bitte zuerst alle Vorrundentische abschließen");
      return;
    }

    eligible.sort((a, b) => a.placement - b.placement || a.sourceTisch.localeCompare(b.sourceTisch));

    setSecondChancePlayers(eligible);
    setSecondChanceTableData(scTable);
    setShowSecondChancePlayerSelect(true);
  };

  const handleConfirmSecondChance = async () => {
    const selectedPlayers = secondChancePlayers.filter(p => p.selected);
    if (selectedPlayers.length < 2 || !secondChanceTableData) return;

    setIsSavingSecondChance(true);
    const selectedNames = selectedPlayers.map(p => p.name);

    const updatedTable = {
      id: secondChanceTableData.id,
      name: secondChanceTableData.name || 'Second Chance',
      players: selectedNames,
      color: secondChanceTableData.color || '#F59E0B'
    };

    try {
      if (selectedTournamentName) {
        await fetch('/api/tournament/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'updateParticipantsAndTables',
            name: selectedTournamentName,
            tables: [updatedTable]
          })
        });

        await openTournamentDetail(selectedTournamentName);
      }

      setShowSecondChancePlayerSelect(false);

      const prefilledPlayers = selectedNames.map((pName: string, i: number) => ({
        id: `p${i}`,
        name: pName,
        startWeight: 0,
        schnaepse: 0,
        isDisqualified: false
      }));

      setActiveTournamentTableId(secondChanceTableData.id);
      setActiveTournamentTableName(secondChanceTableData.name || 'Second Chance');
      setActiveTournamentTable({
        tournamentName: selectedTournamentName || activeTournamentData?.config?.name || 'Turnier',
        tableId: secondChanceTableData.id,
        tableName: secondChanceTableData.name || 'Second Chance',
        tableColor: secondChanceTableData.color || '#F59E0B'
      });

      setTournamentTableSaved(false);
      setTournamentTableSaveState('idle');
      setTournamentTableSaveMessage('');

      setShowTournamentDetailModal(false);
      setShowTournamentOverview(false);

      setPlayerCount(prefilledPlayers.length);
      setPlayers(prefilledPlayers);
      setRoundHistory({ playerIds: [], ranksPerRound: [] });
      gameBaseTimestampRef.current = Date.now();
      setEarnedAchievements([]);
      setNewlyEarnedAchievements([]);
      setTempWeights(new Array(prefilledPlayers.length).fill(''));
      setGameState(GameState.START_WEIGHTS);
      setTournamentMode(true);
    } catch (err: any) {
      alert("Fehler beim Starten des Second Chance Tisches: " + err.message);
    } finally {
      setIsSavingSecondChance(false);
    }
  };

  const startTournamentTable = (table: any) => {
    if (table.id === 'table_second_chance') {
      openSecondChanceModal(table);
      return;
    }

    const tableColor = table.color || (
      table.id === 'table_second_chance' ? '#F59E0B' :
      table.id === 'table_final' ? '#D4AF37' :
      table.id.startsWith('table_') ? (
        TOURNAMENT_TABLE_COLORS[(parseInt(table.id.replace('table_', '')) - 1) % TOURNAMENT_TABLE_COLORS.length] || TOURNAMENT_TABLE_COLORS[0]
      ) : TOURNAMENT_TABLE_COLORS[0]
    );

    setActiveTournamentTableId(table.id);
    setActiveTournamentTableName(table.name);
    setActiveTournamentTable({
      tournamentName: selectedTournamentName || activeTournamentData?.config?.name || 'Turnier',
      tableId: table.id,
      tableColor: tableColor,
      tableName: table.name
    });

    setTournamentTableSaved(false);
    setTournamentTableSaveState('idle');
    setTournamentTableSaveMessage('');
    setRoundHistory({ playerIds: [], ranksPerRound: [] });
    gameBaseTimestampRef.current = Date.now();
    setEarnedAchievements([]);
    setNewlyEarnedAchievements([]);

    setShowTournamentDetailModal(false);
    setShowTournamentOverview(false);

    let effectivePlayers = table.players || [];
    if ((table.id === 'table_final' || table.id === 'Final') && (!effectivePlayers || effectivePlayers.length === 0)) {
      const config = activeTournamentData?.config || {};
      const qVorrunde = config.qualifikationVorrunde || 1;
      const qSecondChance = config.qualifikationSecondChance || 1;
      const allResults = activeTournamentData?.results || [];
      const allTables = activeTournamentData?.tables || [];
      const vorrundeTables = allTables.filter((t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final");
      const scTable = allTables.find((t: any) => t.id === "table_second_chance");

      const computedFinalists: string[] = [];
      vorrundeTables.forEach((vt: any) => {
        const vtResults = allResults.filter((r: any) => r.tableId === vt.id).sort((a: any, b: any) => a.rank - b.rank);
        vtResults.forEach((r: any) => {
          if (r.rank <= qVorrunde) {
            computedFinalists.push(r.playerName);
          }
        });
      });

      if (scTable && (scTable.status === 'Abgeschlossen' || scTable.status === 'gespielt')) {
        const scResults = allResults.filter((r: any) => r.tableId === scTable.id).sort((a: any, b: any) => a.rank - b.rank);
        scResults.forEach((r: any) => {
          if (r.rank <= qSecondChance) {
            computedFinalists.push(r.playerName);
          }
        });
      }
      effectivePlayers = computedFinalists;
    }

    if (effectivePlayers && effectivePlayers.length > 0) {
      const nextLinks: Record<string, any> = {};
      const prefilledPlayers = effectivePlayers.map((pName: string, i: number) => {
        const matched = findRegisteredUserByName(pName);
        const pid = `p${i}`;
        const avatar = matched ? (matched.imageUrl || (matched as any).avatar_url || null) : null;
        if (matched?.id) {
          nextLinks[pid] = {
            userId: matched.id,
            userName: matched.name || pName,
            imageUrl: avatar,
            avatar_url: avatar,
            name_bg_color: (matched as any).name_bg_color || null,
            name_glow: (matched as any).name_glow || null,
            avatar_frame: (matched as any).avatar_frame || null
          };
        }
        return {
          id: pid,
          name: pName,
          startWeight: 0,
          schnaepse: 0,
          isDisqualified: false,
          userId: matched?.id || undefined,
          isGuest: matched?.id ? false : undefined,
          avatar_url: avatar,
          imageUrl: avatar,
          title: matched?.title || undefined,
          name_bg_color: (matched as any)?.name_bg_color || undefined,
          name_glow: (matched as any)?.name_glow || undefined,
          avatar_frame: (matched as any)?.avatar_frame || undefined
        };
      });
      setPlayerCount(prefilledPlayers.length);
      setPlayers(prefilledPlayers);
      setPlayerAccountLinks(nextLinks);
      setTempWeights(new Array(prefilledPlayers.length).fill(''));
      setGameState(GameState.START_WEIGHTS);
    } else {
      setPlayerCount(4);
      setGameState(GameState.PLAYER_COUNT);
    }
    setTournamentMode(true);
  };

  const handlePlayerCountConfirm = () => {
    const username = (isSignedIn && supabaseUser) ? (supabaseUser.user_metadata?.username || supabaseUser.email || '') : '';
    const hostAvatar = (isSignedIn && supabaseUser) ? (supabaseUser.user_metadata?.avatar_url || null) : null;
    const effectivePlayerCount = Math.max(3, playerCount);
    const initialPlayers = Array.from({ length: effectivePlayerCount }, (_, i) => ({
      id: `p${i}`,
      name: i === 0 ? username : '',
      startWeight: 0,
      schnaepse: 0,
      isDisqualified: false,
      userId: i === 0 && isSignedIn && supabaseUser ? supabaseUser.id : undefined,
      isGuest: i === 0 && isSignedIn && supabaseUser ? false : undefined,
      avatar_url: i === 0 ? hostAvatar : null,
      imageUrl: i === 0 ? hostAvatar : null,
      name_bg_color: i === 0 ? userNameBgColor : undefined,
      name_glow: i === 0 ? userNameGlow : undefined,
      avatar_frame: i === 0 ? userAvatarFrame : undefined
    }));
    setPlayers(initialPlayers);
    if (isSignedIn && supabaseUser && initialPlayers.length > 0) {
      setPlayerAccountLinks(prev => ({
        ...prev,
        [initialPlayers[0].id]: {
          userId: supabaseUser.id,
          userName: username,
          imageUrl: hostAvatar,
          avatar_url: hostAvatar,
          name_bg_color: userNameBgColor,
          name_glow: userNameGlow,
          avatar_frame: userAvatarFrame
        }
      }));
    }
    setGameState(GameState.PLAYER_NAMES);
    setAnnouncingPlayerIndex(0);
  };

  const handlePlayerNamesConfirm = () => {
    if (players.some(p => !p.name.trim())) {
      alert("Bitte alle Namen ausfüllen.");
      return;
    }
    const usedIds = new Set<string>(
      players.map(p => p.userId || playerAccountLinks[p.id]?.userId).filter(Boolean) as string[]
    );
    const updatedLinks: Record<string, any> = { ...playerAccountLinks };
    const resolvedPlayers = players.map(p => {
      if (p.isGuest === true) return p;
      const existingUid = p.userId || updatedLinks[p.id]?.userId;
      if (existingUid) return p;
      const matched = findRegisteredUserByName(p.name);
      if (matched?.id && !usedIds.has(matched.id)) {
        usedIds.add(matched.id);
        const avatar = matched.imageUrl || (matched as any).avatar_url || null;
        updatedLinks[p.id] = {
          userId: matched.id,
          userName: matched.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (matched as any).name_bg_color || null,
          name_glow: (matched as any).name_glow || null,
          avatar_frame: (matched as any).avatar_frame || null
        };
        return {
          ...p,
          name: matched.name,
          userId: matched.id,
          isGuest: false,
          imageUrl: avatar,
          avatar_url: avatar,
          title: matched.title || p.title,
          name_bg_color: (matched as any).name_bg_color || p.name_bg_color,
          name_glow: (matched as any).name_glow || p.name_glow,
          avatar_frame: (matched as any).avatar_frame || p.avatar_frame
        };
      }
      return p;
    });

    setPlayerAccountLinks(updatedLinks);
    setPlayers(enrichPlayersForActiveGame(resolvedPlayers));
    setTempWeights(new Array(resolvedPlayers.length).fill(''));
    setGameState(GameState.START_WEIGHTS);
  };

  const onWeightsSubmit = () => {
    const limit = isShortMode ? 330 : 500;
    const numericWeights = tempWeights.map(w => parseInt(w));
    for (let i = 0; i < numericWeights.length; i++) {
        if (isNaN(numericWeights[i]) || numericWeights[i] < limit) {
            setStartWeightError(`Das eingegebene Startgewicht bei "${players[i].name}" ist mit ${numericWeights[i] || 0}g zu niedrig (Minimum: ${limit}g).`);
            return;
        }
    }
    const updatedPlayers = enrichPlayersForActiveGame(
      players.map((p, i) => ({ ...p, startWeight: numericWeights[i] }))
    );
    setPlayers(updatedPlayers);

    // Live-Spiel in active_games registrieren, falls Host eingeloggt ist
    if (supabaseUser?.id) {
      const modeName = teams.length > 0
        ? 'Teamwiegen'
        : (activeTournamentTable
            ? `Turnierspiel (${activeTournamentTable.tableName || activeTournamentTable.tournamentName || 'Tisch'})`
            : (isShortMode ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)'));

      const initialGameData = {
        gameState: teams.length > 0 ? GameState.TEAM_ROUND_TARGET : GameState.ROUND_TARGET,
        rounds: [],
        teams: teams || [],
        currentRoundResults: {},
        currentRoundWeightSources: {},
        currentRoundTargets: {},
        announcingPlayerIndex: 0,
        nextTargetInput: '',
        teamStepIndex: 0,
        isShortMode,
        tournamentMode,
        activeTournamentTable,
        selectedTournamentName,
        activeTournamentTableId,
        playerAccountLinks,
        teamMemberAccountLinks,
        finalTriggered: false
      };

      createActiveGame({
        hostUserId: supabaseUser.id,
        gameMode: modeName,
        currentRound: 1,
        players: updatedPlayers,
        gameData: initialGameData
      }).then(newId => {
        if (newId) {
          setActiveGameId(newId);
        }
      });
    }

    // Pick random start player before first target weight
    const active = updatedPlayers.filter(p => !p.isDisqualified);
    if (active.length > 0) {
      const randomIndex = Math.floor(Math.random() * active.length);
      setAnnouncingPlayerIndex(randomIndex);
      setShowStartPlayerModal(true);
    } else {
      setGameState(teams.length > 0 ? GameState.TEAM_ROUND_TARGET : GameState.ROUND_TARGET);
    }
  };

  const handleTargetWeightConfirm = (customTarget?: number) => {
    const target = (typeof customTarget === 'number') ? customTarget : parseInt(nextTargetInput);
    const activePlayers = players.filter(p => !p.isDisqualified);
    const prevResults = rounds.length === 0 
      ? activePlayers.map(p => p.startWeight) 
      : activePlayers.map(p => rounds[rounds.length - 1].results[p.id]);
    
    const range = getTargetRange(prevResults);
    
    if (typeof customTarget !== 'number') {
        if (isNaN(target) || target < range.min || target > range.max) {
            let reason = "";
            let correction = target;
            const currentMin = Math.min(...prevResults);
            const currentMax = Math.max(...prevResults);
            
            if (isNaN(target) || nextTargetInput.trim() === '') {
                reason = "Bitte ein gültiges Zielgewicht eingeben.";
                correction = Math.round(range.max);
            } else if (target > currentMin - 10) {
                reason = `Das Zielgewicht von ${target}g ist zu hoch. Es muss mindestens 10g unter dem aktuell niedrigsten Füllstand (${currentMin}g) liegen.`;
                correction = currentMin - 10;
            } else if (target < currentMax - 100) {
                reason = `Das Zielgewicht von ${target}g ist zu niedrig. Es darf maximal 100g unter dem aktuell höchsten Füllstand (${currentMax}g) liegen.`;
                correction = currentMax - 100;
            } else {
                reason = `Das Zielgewicht von ${target}g liegt außerhalb des gültigen Bereichs (${Math.round(range.min)}g - ${Math.round(range.max)}g).`;
                correction = Math.round(range.max);
            }
            setTargetWeightError({ message: reason, correction });
            return;
        }
    }

    const currentAnnouncer = activePlayers.length > 0 ? activePlayers[announcingPlayerIndex % activePlayers.length] : null;
    const newRounds = [...rounds, { targetWeight: target, minTarget: range.min, maxTarget: range.max, results: {}, announcingPlayerId: currentAnnouncer?.id }];

    setRounds(newRounds);
    setCurrentRoundResults({});
    setCurrentRoundWeightSources({});
    scaleStableHistoryRef.current = {};
    setNextTargetInput('');
    setTeamStepIndex(0);
    setGameState(teams.length > 0 ? GameState.TEAM_GAMEPLAY : GameState.GAMEPLAY);

    // Live-Synchronisation für Zuschauer
    if (activeGameIdRef.current) {
      updateActiveGame(activeGameIdRef.current, {
        currentRound: newRounds.length,
        players: enrichPlayersForActiveGame(players),
        gameData: {
          gameState: teams.length > 0 ? GameState.TEAM_GAMEPLAY : GameState.GAMEPLAY,
          rounds: newRounds,
          teams,
          currentRoundResults: {},
          currentRoundWeightSources: {},
          currentRoundTargets,
          announcingPlayerIndex,
          nextTargetInput: '',
          teamStepIndex: 0,
          isShortMode,
          tournamentMode,
          activeTournamentTable,
          selectedTournamentName,
          activeTournamentTableId,
          playerAccountLinks,
          teamMemberAccountLinks,
          finalTriggered,
          scaleEnabledInGame: scale.scaleEnabledInGame
        }
      });
    }
  };

  const handleNextRound = (bypassPlausibility = false) => {
    const shouldBypass = bypassPlausibility === true;
    const activePlayers = players.filter(p => !p.isDisqualified);
    if (!activePlayers.every(p => currentRoundResults[p.id] && !isNaN(parseInt(currentRoundResults[p.id])))) {
      alert("Bitte alle Gewichte eintragen.");
      return;
    }

    // Gameplay input validation: Weight cannot be higher than previous round
    for (const p of activePlayers) {
      const currWeight = parseInt(currentRoundResults[p.id]);
      const prevWeight = rounds.length <= 1 ? p.startWeight : rounds[rounds.length - 2].results[p.id];
      if (prevWeight !== undefined && currWeight > prevWeight) {
        alert(`Eingabefehler bei ${p.name}: Das eingegebene Gewicht (${currWeight}g) darf nicht höher sein als das vorherige Gewicht (${prevWeight}g).`);
        return;
      }
    }

    if (!shouldBypass) {
      const currentRoundRef = rounds[rounds.length - 1];
      const warnings = evaluateRoundWeights(
        activePlayers.map((p) => ({
          playerId: p.id,
          playerName: p.name,
          weightGrams: parseInt(currentRoundResults[p.id], 10),
          targetGrams: currentRoundRef?.isFinal
            ? currentRoundRef.individualTargets?.[p.id]
            : currentRoundRef?.targetWeight,
        }))
      );
      if (warnings.length > 0) {
        setPlausibilityModal({
          warnings,
          onConfirm: () => {
            setPlausibilityModal(null);
            handleNextRound(true);
          },
        });
        return;
      }
    }

    const updatedRounds = [...rounds];
    const currentRound = updatedRounds[updatedRounds.length - 1];
    activePlayers.forEach(p => { currentRound.results[p.id] = parseInt(currentRoundResults[p.id]); });

    const summary = getRoundSummary(currentRound, players, tournamentMode);
    const newlyDisqualified: any[] = [];
    const updatedPlayers = players.map(p => {
      if (p.isDisqualified) return p;
      const weight = currentRound.results[p.id];
      const dist = Math.abs(weight - currentRound.targetWeight);
      let disq = p.isDisqualified;
      if (tournamentMode && dist >= 50) { 
        disq = true; 
        newlyDisqualified.push({ name: p.name, diff: dist, reason: "Abweichung ≥ 50g" }); 
      }
      
      // Award points for EACH achievement (count occurrences in pointsToAward)
      const pointsThisRound = summary.pointsToAward.filter((id: string) => id === p.id).length;
      
      return { ...p, schnaepse: p.schnaepse + pointsThisRound, isDisqualified: disq };
    });

    finishRoundLogic(updatedPlayers, updatedRounds, newlyDisqualified, summary);
  };

  const finishRoundLogic = (updatedPlayers: Player[], updatedRounds: Round[], newlyDisqualified: any[], summary: any) => {
    const currentRound = updatedRounds[updatedRounds.length - 1];
    const triggerThreshold = isShortMode ? 278 : 445;
    const minStart = Math.min(...updatedPlayers.map(p => p.startWeight));
    const triggers: any[] = [];
    
    const allDisqualified = tournamentMode && updatedPlayers.length > 0 && updatedPlayers.every(p => p.isDisqualified);

    if (!currentRound.isFinal) {
      if (allDisqualified) {
        setFinalTriggered(false);
        setShowAutoTargetModal(null);
      } else {
        updatedPlayers.forEach(p => {
          if (currentRound.results[p.id] < minStart - triggerThreshold) {
            triggers.push({ name: p.name, weight: currentRound.results[p.id], limit: minStart - triggerThreshold });
          }
        });

        if (triggers.length > 0) {
          setFinalTriggered(true);
          setTriggeringPlayers(triggers);
          setShowAutoTargetModal(null);
        } else {
          const active = updatedPlayers.filter(p => !p.isDisqualified);
          const weights = active.map(p => currentRound.results[p.id]);
          const minW = Math.min(...weights);
          const maxW = Math.max(...weights);
          
          // Auto-target if range size < 10
          // Range is [maxW - 100, minW - 10]
          // Size is (minW - 10) - (maxW - 100) = minW - maxW + 90
          if (active.length > 0 && (minW - maxW + 90 < 10)) {
            setShowAutoTargetModal({ 
              target: Math.round(minW - 10), 
              reason: "Automatisches Zielgewicht gesetzt, da der berechnete Bereich für das Zielgewicht kleiner als 10 Gramm ist." 
            });
          } else {
            setShowAutoTargetModal(null);
          }
        }
      }
    }

    // Check achievements & roundHistory for intermediate round (Standardspiel)
    if (teams.length === 0 && gameState !== GameState.SPEED_RESULT && gameState !== GameState.SPEED_GAMEPLAY) {
      const completedRounds = updatedRounds.filter(r => r.results && Object.keys(r.results).length > 0);
      const hasNonFinal = completedRounds.some(r => !r.isFinal);
      const roundScoreItems = updatedPlayers.map(p => {
        let avg = 0;
        if (hasNonFinal) {
          avg = calculateAverageDistance(p.id, completedRounds);
        } else {
          const w = currentRound.results[p.id];
          const t = (currentRound.isFinal && currentRound.individualTargets) ? currentRound.individualTargets[p.id] : currentRound.targetWeight;
          avg = w !== undefined && t !== undefined ? Math.abs(w - t) : 0;
        }
        const schnaepse = Number(p.schnaepse) || 0;
        return {
          id: p.id,
          name: p.name,
          avg,
          schnaepse,
          total: avg + schnaepse,
          isDisqualified: p.isDisqualified
        };
      });
      const rankedThisRound = calculateCompetitionRanks(roundScoreItems);
      const rankById: Record<string, number> = {};
      rankedThisRound.forEach(item => { rankById[item.id] = item.rank; });
      const currentPlayerIds = updatedPlayers.map(p => p.id);
      const currentRankRow = currentPlayerIds.map(pid => rankById[pid] ?? updatedPlayers.length);
      const isAlignedWithPrev =
        roundHistory.ranksPerRound.length === completedRounds.length - 1 &&
        roundHistory.playerIds.length === currentPlayerIds.length &&
        roundHistory.playerIds.every((id, idx) => id === currentPlayerIds[idx]);
      const nextRoundHistory: RoundHistoryData = isAlignedWithPrev
        ? {
            playerIds: currentPlayerIds,
            ranksPerRound: [...roundHistory.ranksPerRound, currentRankRow]
          }
        : (() => {
            const computed = computeStandardRanksPerRound(updatedPlayers, completedRounds, tournamentMode);
            return { playerIds: computed.playerIds, ranksPerRound: computed.ranksPerRound };
          })();
      setRoundHistory(nextRoundHistory);

      const achModeRound = (selectedTournamentName && activeTournamentTableId)
        ? 'tournament'
        : (teams.length > 0 ? 'team' : 'standard');
      const existingMonthlyByPlayerRound: Record<string, ReadonlySet<string>> = {};
      updatedPlayers.forEach(p => {
        const uid = resolvePlayerTargetUserId(p, updatedPlayers);
        const pLower = String(p.name || '').trim().toLowerCase();
        const unlockedSet = new Set<string>();
        (allDbAchievements || []).forEach((dbAch: any) => {
          const aid = String(dbAch?.achievement_id || dbAch?.id || '').trim();
          if (!isMonthlyStandardWinAchievementId(aid)) return;
          if (uid && dbAch?.user_id === uid) {
            unlockedSet.add(aid);
          } else if (!dbAch?.user_id && String(dbAch?.player_name || '').trim().toLowerCase() === pLower) {
            unlockedSet.add(aid);
          }
        });
        existingMonthlyByPlayerRound[p.id] = unlockedSet;
        if (pLower) existingMonthlyByPlayerRound[pLower] = unlockedSet;
      });

      const newAch = checkAchievements(
        updatedPlayers,
        updatedRounds,
        teams,
        currentRound.isFinal || false,
        earnedAchievements,
        nextRoundHistory,
        gameBaseTimestampRef.current,
        tournamentMode,
        achModeRound,
        existingMonthlyByPlayerRound
      );
      if (newAch && newAch.length > 0) {
        setNewlyEarnedAchievements(newAch);
        setEarnedAchievements(prev => {
          const updated = [...prev];
          newAch.forEach(ach => {
            const existing = updated.find(a =>
              ach.roundNumber !== undefined
                ? (a.id === ach.id && a.roundNumber === ach.roundNumber)
                : (a.id === ach.id && a.roundNumber === undefined)
            );
            if (existing) {
              ach.earnedBy.forEach(name => {
                if (!existing.earnedBy.includes(name)) {
                  existing.earnedBy.push(name);
                }
              });
              if (ach.earnedTogether || existing.earnedBy.length > 1) {
                existing.earnedTogether = Boolean(existing.earnedTogether || ach.earnedTogether);
              }
            } else {
              updated.push({ ...ach });
            }
          });
          return updated;
        });

        // Multi-Achievement-Quests für neu errungene Achievements dieser Runde verbuchen
        newAch.forEach(ach => {
          ach.earnedBy.forEach(name => {
            const pl = updatedPlayers.find(p => p.name === name);
            const targetUserId = resolvePlayerTargetUserId(pl, updatedPlayers);
            if (targetUserId) {
              if (ach.id === 'calculator') recordQuestStat(targetUserId, 'ach_kopfrechner_count', 1);
              if (ach.id === 'sharpshooter') recordQuestStat(targetUserId, 'ach_scharfschuetze_count', 1);
              if (ach.id === 'strategist') recordQuestStat(targetUserId, 'strategist_count', 1);
              if (ach.id === 'so_close') recordQuestStat(targetUserId, 'ach_knapp_daneben_count', 1);
              if (ach.id === 'six_seven') recordQuestStat(targetUserId, 'ach_67_count', 1);
              if (ach.id === 'twins' || ach.id === 'doppelganger') recordQuestStat(targetUserId, 'same_weight_count', 1);
              if (ach.id === 'schnapps_hunter' || ach.id === 'triple_seven') recordQuestStat(targetUserId, 'schnapszahl_count', 1);
              if (ach.id === 'round_number') recordQuestStat(targetUserId, 'hundreds_count', 1);
              if (ach.id === 'bullseye_king' || ach.id === 'prophet' || ach.id === 'perfect_balance') recordQuestStat(targetUserId, 'perfect_hits_count', 1);
              if (ach.id === 'poker_face' || ach.id === 'pokerface') recordQuestStat(targetUserId, 'poker_face_count', 1);
            }
          });
        });
      }
    }

    // Level-4 Quests: Metriken auswerten (Volltreffer, Schnapszahlen, Gleiches Gewicht, Hunderterzahlen)
    try {
      const activeInRound = updatedPlayers.filter(p => !p.isDisqualified && currentRound.results[p.id] !== undefined);
      activeInRound.forEach(p => {
        const weight = currentRound.results[p.id];
        if (typeof weight !== 'number' || isNaN(weight)) return;

        const target = (currentRound.isFinal && currentRound.individualTargets)
          ? currentRound.individualTargets[p.id]
          : currentRound.targetWeight;
        const dist = typeof target === 'number' ? Math.abs(weight - target) : null;

        const targetUserId = resolvePlayerTargetUserId(p, updatedPlayers);

        if (targetUserId) {
          // 1. Volltreffer (l4_fire_animation_quest: dist === 0)
          if (dist === 0) {
            recordQuestStat(targetUserId, 'perfect_hits_count', 1);
          }
          // 2. Schnapszahl (l4_lightning_animation_quest: SPECIAL_NUMBERS oder identische Ziffern)
          if (SPECIAL_NUMBERS.includes(weight) || (weight >= 11 && String(weight).split('').every(ch => ch === String(weight)[0]))) {
            recordQuestStat(targetUserId, 'schnapszahl_count', 1);
          }
          // 3. Selbes Gewicht wie ein anderer Spieler (l4_snow_animation_quest)
          const hasSameWeight = activeInRound.some(other => other.id !== p.id && currentRound.results[other.id] === weight);
          if (hasSameWeight) {
            recordQuestStat(targetUserId, 'same_weight_count', 1);
          }
          // 4. Volle Hunderterzahl (l4_waves_animation_quest: 100, 200, 300, etc.)
          if (weight > 0 && weight % 100 === 0) {
            recordQuestStat(targetUserId, 'hundreds_count', 1);
          }
          // 5. Exakt 5g Abstand zum Ziel (Quest: Präzisions-Schuss)
          if (dist !== null && Math.abs(dist - 5) < 0.05) {
            recordQuestStat(targetUserId, 'exact_five_g_count', 1);
          }
          // 6. Stratege (Quest: Taktischer Stratege) - Zielgewicht vorgegeben & Mitspieler landet Volltreffer
          const someoneElseBullseye = activeInRound.some(other => {
            if (other.id === p.id) return false;
            const ow = currentRound.results[other.id];
            if (typeof ow !== 'number' || isNaN(ow)) return false;
            const ot = (currentRound.isFinal && currentRound.individualTargets) ? currentRound.individualTargets[other.id] : currentRound.targetWeight;
            return typeof ot === 'number' && Math.abs(ow - ot) === 0;
          });
          if (someoneElseBullseye && !currentRound.isFinal) {
            recordQuestStat(targetUserId, 'strategist_count', 1);
          }
          // 7. Achievement 67 (Quest: Herzchen-Regen)
          if (Math.round(weight) === 67) {
            recordQuestStat(targetUserId, 'ach_67_count', 1);
          }
          // 8. Knapp daneben (Quest: Schwapp-Welle - exakt 1g Abstand)
          if (dist !== null && Math.abs(dist - 1) < 0.05) {
            recordQuestStat(targetUserId, 'ach_knapp_daneben_count', 1);
          }
          // 9. Ruhige Hand, voller Krug (Level 6 Avatar-Rahmen: innerhalb ±3g ohne Strafpunkt in dieser Runde)
          const roundPenaltyPoints = Array.isArray(summary?.pointsToAward)
            ? summary.pointsToAward.filter((id: string) => id === p.id).length
            : 0;
          if (dist !== null && dist <= 3.0 && roundPenaltyPoints === 0) {
            recordQuestStat(targetUserId, 'close_round_no_schnaps_count', 1);
          }
        }
      });
    } catch (questStatErr) {
      console.warn('Error recording quest statistics in finishRoundLogic:', questStatErr);
    }

    // World of Wiegen (Wiegen forever) - Quest Lifecycle & Effect Evaluation
    if (worldOfWiegenEnabled && teams.length === 0) {
      const currentRoundIdx = updatedRounds.length - 1;

      // 1. Calculate ranks and averages of active players up to this round
      const playerRanks = new Map<string, number>();
      const playerAverages = new Map<string, number>();

      const activePlayers = updatedPlayers.filter(p => !p.isDisqualified);
      const playerStats = activePlayers.map(p => {
        const avg = calculateAverageDistance(p.id, updatedRounds);
        playerAverages.set(p.id, avg);
        return { player: p, avg, total: avg + p.schnaepse };
      });
      // Sort by total (asc: lower is better in Wiegen)
      playerStats.sort((a, b) => a.total - b.total);
      playerStats.forEach((stat, idx) => {
        playerRanks.set(stat.player.id, idx + 1);
      });

      // 2. Evaluate existing active quests
      const remainingQuests: ActiveQuest[] = [];
      const newlyCompletedQuests: ActiveQuest[] = [];

      for (const q of activeQuests) {
        const player = updatedPlayers.find(p => p.id === q.playerId);
        if (!player || player.isDisqualified) {
          setQuestHistory(prev => [...prev, { ...q, status: 'failed', progressText: 'Spieler ausgeschieden.' }]);
          continue;
        }

        const evaluation = evaluateQuestAtRoundEnd(
          q,
          player,
          updatedPlayers,
          updatedRounds,
          currentRoundIdx,
          playerRanks
        );

        const updatedQ: ActiveQuest = {
          ...q,
          streakCount: evaluation.streakCount,
          progressText: evaluation.progressText,
          status: evaluation.status
        };

        if (evaluation.status === 'completed') {
          updatedQ.completedRound = currentRoundIdx;
          newlyCompletedQuests.push(updatedQ);
          setQuestHistory(prev => [...prev, updatedQ]);

          // Trigger reward effect based on this quest's individual difficulty / pool!
          const reward = selectRewardEffect(
            player,
            updatedPlayers,
            q.pool || 'kreiswiega',
            currentRoundIdx + 1,
            activeEffects,
            canUseWowOverrides ? wowDebugOverrides.forcedEffectCode : null
          );

          updatedQ.rewardEffectId = reward.effect.code;

          // Add to active effects
          setActiveEffects(prev => [...prev, reward.activeEffect]);
          setEffectHistory(prev => [...prev, reward.activeEffect]);

          // Trigger unlock banner modal
          setPendingEffectUnlock({
            quest: updatedQ,
            effect: reward.effect,
            activeEffect: reward.activeEffect
          });

          // If minigame, open minigame modal once effect is confirmed
          if (reward.effect.isMinigame && (reward.effect.code === 'E07' || reward.effect.code === 'E10')) {
            setActiveMinigame(reward.effect.code as 'E07' | 'E10');
          }
        } else if (evaluation.status === 'failed') {
          setQuestHistory(prev => [...prev, updatedQ]);
        } else {
          remainingQuests.push(updatedQ);
        }
      }

      // 3. Expire single-round effects (duration 'next_round' activated in previous rounds)
      const currentRoundNumber = updatedRounds.length;
      setActiveEffects(prev =>
        prev.filter(eff => {
          if (eff.expiresRound && currentRoundNumber >= eff.expiresRound) {
            return false;
          }
          return true;
        })
      );

      // 4. Offer new quests if needed:
      // REGEL 1: AUSLÖSER-BEDINGUNG (TRIGGER)
      // Aufgaben dürfen erst abgerufen oder ausgelost werden, wenn:
      // a) Mindestens Runde 2 erreicht ist (nextRoundNumber >= 2), ODER
      // b) Ein Spieler unter die Marke von 420 Gramm gefallen ist.
      // Vorher werden keine Aufgaben vergeben!
      const nextRoundNumber = updatedRounds.length + 1;
      const isQuestTriggered = isWorldOfWiegenQuestTriggered(nextRoundNumber, updatedPlayers, updatedRounds);

      // REGEL 2: ONE-TIME-COMPLETION (KEINE SCHLEIFE)
      // Sobald ein Spieler eine zugewiesene "World of Wiegen"-Aufgabe erfolgreich erfüllt hat, ist diese abgeschlossen.
      // Der Spieler erhält danach KEINE neuen Aufgaben mehr in derselben Runde / demselben Spiel (einmalig pro Match).
      const completedPlayerIds = new Set<string>([
        ...questHistory.filter(q => q.status === 'completed').map(q => q.playerId),
        ...newlyCompletedQuests.map(q => q.playerId)
      ]);

      const playersWithoutQuest = isQuestTriggered
        ? activePlayers.filter(
            p => !remainingQuests.some(q => q.playerId === p.id) && !completedPlayerIds.has(p.id)
          )
        : [];

      setActiveQuests(remainingQuests);

      if (playersWithoutQuest.length > 0) {
        setPendingQuestDistributionContext({
          currentRoundIdx,
          playerRanks,
          playerAverages,
          allPlayers: updatedPlayers
        });
        setPendingQuestChoicePlayer(playersWithoutQuest[0]);
        setPendingQuestDistributionQueue(playersWithoutQuest.slice(1));
      }
    }

    setAnnouncingPlayerIndex(prev => prev + 1);
    setPlayers(updatedPlayers);
    setSummaryData(summary);
    setRounds(updatedRounds);
    setDisqualifiedNotice(newlyDisqualified.length > 0 ? newlyDisqualified : null);
    setShowSummary(true);

    // Live-Update für Zuschauer nach Rundenabschluss
    if (activeGameIdRef.current) {
      updateActiveGame(activeGameIdRef.current, {
        currentRound: updatedRounds.length,
        players: enrichPlayersForActiveGame(updatedPlayers),
        gameData: {
          gameState,
          rounds: updatedRounds,
          teams,
          currentRoundResults: {},
          currentRoundWeightSources: {},
          currentRoundTargets,
          announcingPlayerIndex: announcingPlayerIndex + 1,
          nextTargetInput,
          teamStepIndex,
          isShortMode,
          tournamentMode,
          activeTournamentTable,
          selectedTournamentName,
          activeTournamentTableId,
          playerAccountLinks,
          teamMemberAccountLinks,
          finalTriggered,
          scaleEnabledInGame: scale.scaleEnabledInGame
        }
      });
    }
  };

  const handleModalSequence = () => {
    if (showSummary) {
      setShowSummary(false);
      if (newlyEarnedAchievements.length > 0) {
        setShowAchievements(true);
        return;
      }
    }

    if (showAchievements) {
      setShowAchievements(false);
      setNewlyEarnedAchievements([]);
    }

    if (gameState === GameState.SPEED_GAMEPLAY || gameState === GameState.SPEED_RESULT) {
      setGameState(GameState.SPEED_RESULT);
      if (activeGameIdRef.current) {
        finishActiveGame(activeGameIdRef.current);
      }
      return;
    }

    if (rounds.length > 0 && rounds[rounds.length - 1].isFinal) {
      setGameState(GameState.RESULT_SCREEN);
      if (activeGameIdRef.current) {
        finishActiveGame(activeGameIdRef.current);
      }
      if (teams.length === 0 && gameState !== GameState.SPEED_RESULT && gameState !== GameState.SPEED_GAMEPLAY) {
        const achModeFinal = (selectedTournamentName && activeTournamentTableId)
          ? 'tournament'
          : (teams.length > 0 ? 'team' : 'standard');
        const existingMonthlyByPlayerFinal: Record<string, ReadonlySet<string>> = {};
        players.forEach(p => {
          const uid = resolvePlayerTargetUserId(p, players);
          const pLower = String(p.name || '').trim().toLowerCase();
          const unlockedSet = new Set<string>();
          (allDbAchievements || []).forEach((dbAch: any) => {
            const aid = String(dbAch?.achievement_id || dbAch?.id || '').trim();
            if (!isMonthlyStandardWinAchievementId(aid)) return;
            if (uid && dbAch?.user_id === uid) {
              unlockedSet.add(aid);
            } else if (!dbAch?.user_id && String(dbAch?.player_name || '').trim().toLowerCase() === pLower) {
              unlockedSet.add(aid);
            }
          });
          existingMonthlyByPlayerFinal[p.id] = unlockedSet;
          if (pLower) existingMonthlyByPlayerFinal[pLower] = unlockedSet;
        });

        const finalAch = checkAchievements(
          players,
          rounds,
          teams,
          true,
          earnedAchievements,
          roundHistory,
          gameBaseTimestampRef.current,
          tournamentMode,
          achModeFinal,
          existingMonthlyByPlayerFinal
        );
        if (finalAch && finalAch.length > 0) {
          setNewlyEarnedAchievements(finalAch);
          setEarnedAchievements(prev => {
            const updated = [...prev];
            finalAch.forEach(ach => {
              const existing = updated.find(a =>
                ach.roundNumber !== undefined
                  ? (a.id === ach.id && a.roundNumber === ach.roundNumber)
                  : (a.id === ach.id && a.roundNumber === undefined)
              );
              if (existing) {
                ach.earnedBy.forEach(name => {
                  if (!existing.earnedBy.includes(name)) {
                    existing.earnedBy.push(name);
                  }
                });
                if (ach.earnedTogether || existing.earnedBy.length > 1) {
                  existing.earnedTogether = Boolean(existing.earnedTogether || ach.earnedTogether);
                }
              } else {
                updated.push({ ...ach });
              }
            });
            return updated;
          });
          setShowAchievements(true);

          // Multi-Achievement-Quests für finale Errungenschaften verbuchen (z. B. Kopfrechner, Scharfschütze)
          finalAch.forEach(ach => {
            ach.earnedBy.forEach(name => {
              const pl = players.find(p => p.name === name);
              const targetUserId = resolvePlayerTargetUserId(pl, players);
              if (targetUserId) {
                if (ach.id === 'calculator') recordQuestStat(targetUserId, 'ach_kopfrechner_count', 1);
                if (ach.id === 'sharpshooter') recordQuestStat(targetUserId, 'ach_scharfschuetze_count', 1);
                if (ach.id === 'strategist') recordQuestStat(targetUserId, 'strategist_count', 1);
                if (ach.id === 'so_close') recordQuestStat(targetUserId, 'ach_knapp_daneben_count', 1);
                if (ach.id === 'six_seven') recordQuestStat(targetUserId, 'ach_67_count', 1);
                if (ach.id === 'twins' || ach.id === 'doppelganger') recordQuestStat(targetUserId, 'same_weight_count', 1);
                if (ach.id === 'schnapps_hunter' || ach.id === 'triple_seven') recordQuestStat(targetUserId, 'schnapszahl_count', 1);
                if (ach.id === 'round_number') recordQuestStat(targetUserId, 'hundreds_count', 1);
                if (ach.id === 'bullseye_king' || ach.id === 'prophet' || ach.id === 'perfect_balance') recordQuestStat(targetUserId, 'perfect_hits_count', 1);
                if (ach.id === 'poker_face' || ach.id === 'pokerface') recordQuestStat(targetUserId, 'poker_face_count', 1);
              }
            });
          });
          window.dispatchEvent(new Event('questProgressUpdated'));
        }
      } else if (teams.length > 0) {
        const finalTeamAch = checkTeamAchievements(teams, players, rounds, true, earnedAchievements);
        if (finalTeamAch && finalTeamAch.length > 0) {
          setNewlyEarnedAchievements(finalTeamAch);
          setEarnedAchievements(prev => {
            const updated = [...prev];
            finalTeamAch.forEach(ach => {
              const existing = updated.find(a => a.id === ach.id);
              if (existing) {
                ach.earnedBy.forEach(name => {
                  if (!existing.earnedBy.includes(name)) {
                    existing.earnedBy.push(name);
                  }
                });
              } else {
                updated.push({ ...ach });
              }
            });
            return updated;
          });
          setShowAchievements(true);
          window.dispatchEvent(new Event('questProgressUpdated'));
        }
      }
    } else if (!disqualifiedNotice) {
      triggerNextStep();
    }
  };

  const triggerNextStep = () => {
    if (gameState === GameState.SPEED_GAMEPLAY || gameState === GameState.SPEED_RESULT) {
      setGameState(GameState.SPEED_RESULT);
      return;
    }
    const allDisqualified = tournamentMode && players.length > 0 && players.every(p => p.isDisqualified);
    if (allDisqualified) {
      setGameState(GameState.RESULT_SCREEN);
      return;
    }
    if (showAutoTargetModal) {
      handleTargetWeightConfirm(showAutoTargetModal.target);
      setShowAutoTargetModal(null);
      return;
    }
    if (finalTriggered) { setShowFinalIntro(true); return; }
    setGameState(teams.length > 0 ? GameState.TEAM_ROUND_TARGET : GameState.ROUND_TARGET);
  };

  const startFinalSequence = () => { 
    setShowFinalIntro(false); 
    setCurrentRoundTargets({});
    setGameState(GameState.FINAL_ROUND_TARGETS); 
  };

  const handleFinalTargetsConfirm = () => {
    const active = players.filter(p => !p.isDisqualified);
    if (!active.every(p => currentRoundTargets[p.id])) { alert("Alle Leergewichte schätzen."); return; }
    const indTargets: Record<string, number> = {};
    active.forEach(p => indTargets[p.id] = parseInt(currentRoundTargets[p.id]));
    const currentAnnouncer = active.length > 0 ? active[announcingPlayerIndex % active.length] : null;
    setRounds([...rounds, { targetWeight: 0, individualTargets: indTargets, results: {}, isFinal: true, announcingPlayerId: currentAnnouncer?.id }]);
    setCurrentRoundResults({});
    setCurrentRoundWeightSources({});
    scaleStableHistoryRef.current = {};
    setGameState(GameState.FINAL_ROUND_RESULTS);
  };

  const handleFinalResultsConfirm = () => {
    const active = players.filter(p => !p.isDisqualified);
    if (!active.every(p => currentRoundResults[p.id])) { alert("Bitte alle Ergebnisse eintragen."); return; }
    const updatedRounds = [...rounds];
    const currentRound = updatedRounds[updatedRounds.length - 1];
    active.forEach(p => { currentRound.results[p.id] = parseInt(currentRoundResults[p.id]); });
    
    if (teams.length > 0) {
      const teamEval = teams.map(t => {
        let rawOffsetSum = 0;
        t.playerIds.forEach(pid => {
          const target = currentRound.individualTargets?.[pid] || 0;
          rawOffsetSum += (currentRound.results[pid] - target);
        });
        const absDist = Math.abs(rawOffsetSum);
        return { team: t, rawOffsetSum, absDist };
      });

      const absDists = teamEval.map(e => e.absDist);
      const isAllTie = teams.length > 1 && absDists.every(d => d === absDists[0]);
      const bullseyeTeams = teamEval.filter(e => e.absDist === 0);

      const penaltyPoints: Record<string, number> = {};
      teams.forEach(t => { penaltyPoints[t.id] = 0; });
      const eventMessages: string[] = [];

      if (isAllTie) {
        eventMessages.push("🤝 Gleichstand! Keine Punkte in dieser Runde.");
      } else {
        const maxDist = Math.max(...absDists);
        const worstTeams = teamEval.filter(e => e.absDist === maxDist);
        worstTeams.forEach(wt => {
          penaltyPoints[wt.team.id] += 1;
          eventMessages.push(`🪨 ${wt.team.name} hat den größten Abstand (${wt.absDist}g) und erhält 1 Strafpunkt.`);
        });

        if (bullseyeTeams.length > 0) {
          bullseyeTeams.forEach(be => {
            eventMessages.push(`🎯 ${be.team.name} trifft exakt! Alle anderen Teams erhalten 1 zusätzlichen Strafpunkt!`);
          });
          teamEval.forEach(e => {
            if (e.absDist > 0) {
              penaltyPoints[e.team.id] += 1;
            }
          });
        }
      }

      teamEval.forEach(e => {
        if (SPECIAL_NUMBERS.includes(e.absDist)) {
          penaltyPoints[e.team.id] += 1;
          eventMessages.push(`🥂 ${e.team.name} hat eine Schnappszahl als Abstand (${e.absDist}g)! +1 Strafpunkt.`);
        }
      });

      const updatedTeams = teams.map(t => ({
        ...t,
        points: t.points + (penaltyPoints[t.id] || 0)
      }));
      setTeams(updatedTeams);

      const summary = {
        isTeamSummary: true,
        teamEval,
        eventMessages,
        furthestPlayers: [],
        exactHits: [],
        specialHits: [],
        duplicates: [],
        pointsToAward: []
      };
      finishRoundLogic(players, updatedRounds, [], summary);
    } else {
      const summary = getRoundSummary(currentRound, players, tournamentMode);
      const updatedPlayers = players.map(p => {
        if (p.isDisqualified) return p;
        const pointsThisRound = summary.pointsToAward.filter((id: string) => id === p.id).length;
        return { ...p, schnaepse: p.schnaepse + pointsThisRound };
      });
      finishRoundLogic(updatedPlayers, updatedRounds, [], summary);
    }
  };

  // Speedwiegen Handlers
  const handleSpeedSetupConfirm = () => {
    if (!speedPlayerName.trim()) { alert("Bitte Namen eingeben."); return; }
    if (!speedUserId && !speedGuestOverride) {
      const matched = findRegisteredUserByName(speedPlayerName);
      if (matched?.id) {
        setSpeedUserId(matched.id);
        setSpeedPlayerName(matched.name);
      }
    }
    const lastLevel = parseInt(speedLevels);
    setSpeedTargets(prev => ({ ...prev, [lastLevel]: 'leer' }));
    setSpeedEmptyGuess(null);
    setSpeedEmptyActual(null);
    setEmptyWeightGuess('');
    setEmptyWeightActual('');
    setGameState(GameState.SPEED_CONFIG);
  };

  const startSpeedCountdown = (overrideUserId?: string | null, overridePlayerName?: string) => {
    const effectiveUid = overrideUserId !== undefined ? overrideUserId : speedUserId;
    const effectiveName = overridePlayerName !== undefined ? overridePlayerName : speedPlayerName;
    setGameState(GameState.SPEED_COUNTDOWN);
    setSpeedCountdown(3);

    // Live-Spiel für Speedwiegen in active_games registrieren
    if (supabaseUser?.id) {
      const modeName = speedIsShortMode ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)';
      const speedAvatar = getPlayerAvatarUrl(effectiveUid || undefined) || getPlayerAvatarUrl(effectiveName) || null;
      createActiveGame({
        hostUserId: supabaseUser.id,
        gameMode: modeName,
        currentRound: 1,
        players: [{
          id: 'speed_1',
          name: effectiveName || 'Gast',
          userId: effectiveUid || undefined,
          avatar_url: speedAvatar,
          imageUrl: speedAvatar
        }],
        gameData: {
          gameState: GameState.SPEED_COUNTDOWN,
          speedLevels,
          speedTargets,
          speedResults: {},
          speedIsShortMode,
          speedPlayerName: effectiveName,
          speedPlayerAvatar: speedAvatar,
          speedStartTime: null,
          speedActiveStageIndex: 0,
          speedUserId: effectiveUid || null,
          speedGuestOverride,
          speedEmptyGuess: null,
          speedEmptyActual: null
        }
      }).then(newId => {
        if (newId) setActiveGameId(newId);
      });
    }

    const interval = setInterval(() => {
      setSpeedCountdown(prev => {
        if (prev === 3) return 2;
        if (prev === 2) return 1;
        if (prev === 1) return "LOS!";
        clearInterval(interval);
        setTimeout(() => {
          setSpeedActiveStageIndex(0);
          setGameState(GameState.SPEED_GAMEPLAY);
          setSpeedStartTime(Date.now());
        }, 1000);
        return prev;
      });
    }, 1000);
  };

  const handleSpeedConfigConfirm = () => {
    const lastLevel = parseInt(speedLevels);
    speedTargets[lastLevel] = 'leer'; // Die letzte Stufe ist immer "leer"
    for (let i = 1; i < lastLevel; i++) {
      if (!speedTargets[i] && speedTargets[i] !== '0') { alert("Bitte alle Zielgewichte ausfüllen."); return; }
    }
    startSpeedCountdown();
  };

  const handleLeertrinkenClick = () => {
    const levels = parseInt(speedLevels);
    for (let i = 1; i < levels; i++) {
      if (!speedResults[i]) { alert("Bitte alle bisherigen Ergebnisse eintragen."); return; }
    }
    setSpeedEndTime(Date.now());
    setEmptyWeightGuess('');
    setEmptyWeightActual('');
    setShowEmptyWeightModal(true);
  };

  const handleConfirmEmptyWeight = () => {
    if (!emptyWeightActual || isNaN(parseInt(emptyWeightActual))) {
      alert('Bitte tatsächliches Leergewicht eintragen.');
      return;
    }
    if (!emptyWeightGuess || isNaN(parseInt(emptyWeightGuess))) {
      alert('Bitte geschätztes Leergewicht eintragen.');
      return;
    }

    const lastLevel = parseInt(speedLevels);
    const guessVal = parseInt(emptyWeightGuess) || 0;
    const actualVal = parseInt(emptyWeightActual) || 0;
    const leerDiff = Math.abs(guessVal - actualVal);

    const matchedByName = !speedUserId && !speedGuestOverride ? findRegisteredUserByName(speedPlayerName) : null;
    const effectiveSpeedUserId = speedUserId || matchedByName?.id || null;
    const effectiveSpeedName = matchedByName?.name || speedPlayerName || 'Gast';
    if (!speedUserId && matchedByName?.id) {
      setSpeedUserId(matchedByName.id);
      setSpeedPlayerName(effectiveSpeedName);
    }

    setSpeedEmptyGuess(guessVal);
    setSpeedEmptyActual(actualVal);

    const updatedResults = { ...speedResults, [lastLevel]: String(actualVal) };
    setSpeedResults(updatedResults);

    setShowEmptyWeightModal(false);

    // Speedwiegen-Quest-Inkremente direkt vor Übergang auf SPEED_RESULT erfassen
    const endTimeMs = speedEndTime || Date.now();
    if (effectiveSpeedUserId) {
      try {
        let sumDiff = 0;
        for (let i = 1; i <= lastLevel; i++) {
          if (i === lastLevel) {
            sumDiff += leerDiff;
          } else {
            const tgt = parseFloat(String(speedTargets[i] ?? '0').replace(',', '.')) || 0;
            const res = parseFloat(String(updatedResults[i] ?? '0').replace(',', '.')) || 0;
            sumDiff += Math.abs(res - tgt);
          }
        }
        const computedAvg = lastLevel > 0 ? sumDiff / lastLevel : 0;
        const computedTimeSec = speedStartTime ? (endTimeMs - speedStartTime) / 1000 : 0;
        if (computedAvg >= 0 && computedAvg < 5.0) {
          recordQuestStat(effectiveSpeedUserId, 'speed_avg_sub5_count', 1);
        }
        if (computedTimeSec > 0 && computedTimeSec < 100) {
          recordQuestStat(effectiveSpeedUserId, 'speed_time_sub100_count', 1);
        }
        if (computedTimeSec > 0 && computedTimeSec < 110 && computedAvg >= 0 && computedAvg < 6.0) {
          recordQuestStat(effectiveSpeedUserId, 'speed_sub110_avg_sub6_count', 1);
        }
        const speedSpecialWeights = countSpeedSpecialWeights(lastLevel, updatedResults);
        if (speedSpecialWeights >= 3) {
          recordQuestStat(effectiveSpeedUserId, 'game_3_special_weights_count', 1);
        }
      } catch (speedStatErr) {
        console.warn('Error recording speed quest stats:', speedStatErr);
      }
    }

    setGameState(GameState.SPEED_RESULT);
    if (activeGameIdRef.current) {
      const speedAvatar = getPlayerAvatarUrl(effectiveSpeedUserId || undefined) || getPlayerAvatarUrl(effectiveSpeedName) || null;
      updateActiveGame(activeGameIdRef.current, {
        currentRound: lastLevel,
        status: 'finished',
        players: [{
          id: 'speed_1',
          name: effectiveSpeedName,
          userId: effectiveSpeedUserId || undefined,
          avatar_url: speedAvatar,
          imageUrl: speedAvatar
        }],
        gameData: {
          gameState: GameState.SPEED_RESULT,
          speedLevels,
          speedTargets,
          speedResults: updatedResults,
          speedIsShortMode,
          speedPlayerName: effectiveSpeedName,
          speedPlayerAvatar: speedAvatar,
          speedStartTime,
          speedActiveStageIndex: Math.max(0, lastLevel - 1),
          speedUserId: effectiveSpeedUserId || null,
          speedGuestOverride,
          speedEmptyGuess: guessVal,
          speedEmptyActual: actualVal
        }
      });
      finishActiveGame(activeGameIdRef.current);
    }

    const speedAch = checkSpeedAchievements(
      effectiveSpeedName,
      lastLevel,
      speedTargets,
      updatedResults,
      speedStartTime,
      endTimeMs,
      earnedAchievements,
      leerDiff
    );

    if (speedAch && speedAch.length > 0) {
      setNewlyEarnedAchievements(speedAch);
      setEarnedAchievements(prev => {
        const updated = [...prev];
        speedAch.forEach(ach => {
          const existing = updated.find(a => a.id === ach.id);
          if (existing) {
            ach.earnedBy.forEach(name => {
              if (!existing.earnedBy.includes(name)) {
                existing.earnedBy.push(name);
              }
            });
          } else {
            updated.push({ ...ach });
          }
        });
        return updated;
      });
      setShowAchievements(true);
    }
  };

  const handleSpeedGameplayConfirm = () => {
    handleLeertrinkenClick();
  };

  // Teamwiegen Handlers
  const handleTeamSetupConfirm = () => {
    const initialTeams: Team[] = [];
    const initialPlayers: Player[] = [];
    let pIdx = 0;
    for (let i = 1; i <= teamCount; i++) {
      const pIds: string[] = [];
      const size = teamSizes[i] || 2;
      for (let s = 0; s < size; s++) {
        const pId = `p${pIdx++}`;
        pIds.push(pId);
        initialPlayers.push({ id: pId, name: '', startWeight: 0, schnaepse: 0 });
      }
      initialTeams.push({ id: `t${i}`, name: '', playerIds: pIds, points: 0 });
    }
    setTeams(initialTeams);
    setPlayers(initialPlayers);
    setGameState(GameState.TEAM_NAMES);
  };

  const handleTeamNamesConfirm = () => {
    if (players.some(p => !p.name.trim()) || teams.some(t => !t.name.trim())) {
      alert("Bitte alle Namen ausfüllen.");
      return;
    }
    const usedIds = new Set<string>(
      players.map(p => p.userId || teamMemberAccountLinks[p.id]?.userId).filter(Boolean) as string[]
    );
    const updatedLinks: Record<string, any> = { ...teamMemberAccountLinks };
    const resolvedPlayers = players.map(p => {
      if (p.isGuest === true) return p;
      const existingUid = p.userId || updatedLinks[p.id]?.userId;
      if (existingUid) return p;
      const matched = findRegisteredUserByName(p.name);
      if (matched?.id && !usedIds.has(matched.id)) {
        usedIds.add(matched.id);
        const avatar = matched.imageUrl || (matched as any).avatar_url || null;
        updatedLinks[p.id] = {
          userId: matched.id,
          userName: matched.name,
          imageUrl: avatar,
          avatar_url: avatar,
          name_bg_color: (matched as any).name_bg_color || null,
          name_glow: (matched as any).name_glow || null,
          avatar_frame: (matched as any).avatar_frame || null
        };
        return {
          ...p,
          name: matched.name,
          userId: matched.id,
          isGuest: false,
          imageUrl: avatar,
          avatar_url: avatar,
          title: matched.title || p.title,
          name_bg_color: (matched as any).name_bg_color || p.name_bg_color,
          name_glow: (matched as any).name_glow || p.name_glow,
          avatar_frame: (matched as any).avatar_frame || p.avatar_frame
        };
      }
      return p;
    });

    setTeamMemberAccountLinks(updatedLinks);
    setPlayers(enrichPlayersForActiveGame(resolvedPlayers));
    setTempWeights(new Array(resolvedPlayers.length).fill(''));
    setGameState(GameState.TEAM_START_WEIGHTS);
  };

  const handleTeamNextStep = (bypassPlausibility = false) => {
    const shouldBypass = bypassPlausibility === true;
    if (teams.length === 0) return;
    const maxTeamSize = Math.max(...teams.map(t => t.playerIds.length));
    const safeRowIndex = Math.min(teamStepIndex, maxTeamSize - 1);
    const roundOffset = Math.max(0, rounds.length - 1);

    // Find all player IDs present in row safeRowIndex (rotating order per round)
    const activeRowPlayerIds = teams
      .map(t => {
        if (safeRowIndex >= t.playerIds.length) return null;
        const memberIdx = (roundOffset + safeRowIndex) % t.playerIds.length;
        return t.playerIds[memberIdx];
      })
      .filter((pid): pid is string => Boolean(pid));

    const missing = activeRowPlayerIds.some(
      pid => !currentRoundResults[pid] || currentRoundResults[pid] === '' || isNaN(parseInt(currentRoundResults[pid]))
    );
    if (missing) {
      alert("Bitte die Gewichte für alle Mitglieder dieser Reihe eintragen.");
      return;
    }

    if (safeRowIndex < maxTeamSize - 1) {
      setTeamStepIndex(safeRowIndex + 1);
      return;
    }

    if (!shouldBypass) {
      const currentRoundRef = rounds[rounds.length - 1];
      const warnings = evaluateRoundWeights(
        players.map((p) => ({
          playerId: p.id,
          playerName: p.name,
          weightGrams: parseInt(currentRoundResults[p.id], 10),
          targetGrams: currentRoundRef?.targetWeight,
        }))
      );
      if (warnings.length > 0) {
        setPlausibilityModal({
          warnings,
          onConfirm: () => {
            setPlausibilityModal(null);
            handleTeamNextStep(true);
          },
        });
        return;
      }
    }

    // Evaluate whole round
    const updatedRounds = [...rounds];
    const currentRound = updatedRounds[updatedRounds.length - 1];
    players.forEach(p => {
      currentRound.results[p.id] = parseInt(currentRoundResults[p.id]) || 0;
    });

    const targetWeight = currentRound.targetWeight;

    const teamEval = teams.map(t => {
      let rawOffsetSum = 0;
      t.playerIds.forEach(pId => {
        const val = currentRound.results[pId] || 0;
        rawOffsetSum += (val - targetWeight);
      });
      const absDist = Math.abs(rawOffsetSum);
      return { team: t, rawOffsetSum, absDist };
    });

    const absDists = teamEval.map(e => e.absDist);
    const isAllTie = teams.length > 1 && absDists.every(d => d === absDists[0]);
    const bullseyeTeams = teamEval.filter(e => e.absDist === 0);

    const penaltyPoints: Record<string, number> = {};
    teams.forEach(t => { penaltyPoints[t.id] = 0; });
    const eventMessages: string[] = [];

    // 1. Gleichstand
    if (isAllTie) {
      eventMessages.push("🤝 Gleichstand! Keine Punkte in dieser Runde.");
    } else {
      // 2. Normaler Fall
      const maxDist = Math.max(...absDists);
      const worstTeams = teamEval.filter(e => e.absDist === maxDist);
      worstTeams.forEach(wt => {
        penaltyPoints[wt.team.id] += 1;
        eventMessages.push(`🪨 ${wt.team.name} hat den größten Abstand (${wt.absDist}g) und erhält 1 Strafpunkt.`);
      });

      // 3. Volltreffer
      if (bullseyeTeams.length > 0) {
        bullseyeTeams.forEach(be => {
          eventMessages.push(`🎯 ${be.team.name} trifft exakt! Alle anderen Teams erhalten 1 zusätzlichen Strafpunkt!`);
        });
        teamEval.forEach(e => {
          if (e.absDist > 0) {
            penaltyPoints[e.team.id] += 1;
          }
        });
      }
    }

    // 4. Schnappszahl
    teamEval.forEach(e => {
      if (SPECIAL_NUMBERS.includes(e.absDist)) {
        penaltyPoints[e.team.id] += 1;
        eventMessages.push(`🥂 ${e.team.name} hat eine Schnappszahl als Abstand (${e.absDist}g)! +1 Strafpunkt.`);
      }
    });

    const updatedTeams = teams.map(t => ({
      ...t,
      points: t.points + (penaltyPoints[t.id] || 0)
    }));

    setTeams(updatedTeams);
    setRounds(updatedRounds);

    // Check for final round trigger
    const triggerThreshold = isShortMode ? 278 : 450;
    const minStart = Math.min(...players.map(p => p.startWeight));
    const triggers: any[] = [];
    players.forEach(p => {
      if (currentRound.results[p.id] < minStart - triggerThreshold) {
        triggers.push({ name: p.name, weight: currentRound.results[p.id], limit: minStart - triggerThreshold });
      }
    });

    if (triggers.length > 0) {
      setFinalTriggered(true);
      setTriggeringPlayers(triggers);
    }

    const teamAch = checkTeamAchievements(
      updatedTeams,
      players,
      updatedRounds,
      false,
      earnedAchievements
    );

    if (teamAch && teamAch.length > 0) {
      setNewlyEarnedAchievements(teamAch);
      setEarnedAchievements(prev => {
        const updated = [...prev];
        teamAch.forEach(ach => {
          const existing = updated.find(a => a.id === ach.id);
          if (existing) {
            ach.earnedBy.forEach(name => {
              if (!existing.earnedBy.includes(name)) {
                existing.earnedBy.push(name);
              }
            });
          } else {
            updated.push({ ...ach });
          }
        });
        return updated;
      });
    }

    // Level-4/5 Runden-Quests auch im Teamwiegen pro Spieler verbuchen
    try {
      const activeInRound = players.filter(p => !p.isDisqualified && currentRound.results[p.id] !== undefined);
      activeInRound.forEach(p => {
        const weight = currentRound.results[p.id];
        if (typeof weight !== 'number' || isNaN(weight)) return;
        const dist = typeof targetWeight === 'number' ? Math.abs(weight - targetWeight) : null;
        const targetUserId = resolvePlayerTargetUserId(p, players);
        if (!targetUserId) return;
        if (dist === 0) recordQuestStat(targetUserId, 'perfect_hits_count', 1);
        if (SPECIAL_NUMBERS.includes(weight) || (weight >= 11 && String(weight).split('').every(ch => ch === String(weight)[0]))) {
          recordQuestStat(targetUserId, 'schnapszahl_count', 1);
        }
        const hasSameWeight = activeInRound.some(other => other.id !== p.id && currentRound.results[other.id] === weight);
        if (hasSameWeight) recordQuestStat(targetUserId, 'same_weight_count', 1);
        if (weight > 0 && weight % 100 === 0) recordQuestStat(targetUserId, 'hundreds_count', 1);
        if (dist !== null && Math.abs(dist - 5) < 0.05) recordQuestStat(targetUserId, 'exact_five_g_count', 1);
        if (Math.round(weight) === 67) recordQuestStat(targetUserId, 'ach_67_count', 1);
        if (dist !== null && Math.abs(dist - 1) < 0.05) recordQuestStat(targetUserId, 'ach_knapp_daneben_count', 1);
        const pTeam = updatedTeams.find(t => t.playerIds?.includes(p.id));
        const teamPenaltiesThisRound = pTeam ? (penaltyPoints[pTeam.id] || 0) : 0;
        if (dist !== null && dist <= 3.0 && teamPenaltiesThisRound === 0) {
          recordQuestStat(targetUserId, 'close_round_no_schnaps_count', 1);
        }
      });
    } catch (teamQuestErr) {
      console.warn('Error recording team quest statistics:', teamQuestErr);
    }

    setAnnouncingPlayerIndex(prev => prev + 1);

    setSummaryData({
      isTeamSummary: true,
      teamEval,
      eventMessages,
      furthestPlayers: [],
      exactHits: [],
      specialHits: [],
      duplicates: [],
      pointsToAward: []
    });
    setShowSummary(true);

    // Live-Update für Zuschauer im Teamwiegen
    if (activeGameIdRef.current) {
      updateActiveGame(activeGameIdRef.current, {
        currentRound: updatedRounds.length,
        players: enrichPlayersForActiveGame(players),
        gameData: {
          gameState,
          rounds: updatedRounds,
          teams: updatedTeams,
          currentRoundResults: {},
          currentRoundWeightSources: {},
          currentRoundTargets,
          announcingPlayerIndex: announcingPlayerIndex + 1,
          nextTargetInput,
          teamStepIndex,
          isShortMode,
          tournamentMode,
          activeTournamentTable,
          selectedTournamentName,
          activeTournamentTableId,
          playerAccountLinks,
          teamMemberAccountLinks,
          finalTriggered,
          scaleEnabledInGame: scale.scaleEnabledInGame
        }
      });
    }
  };

  const downloadCSV = () => {
    let csv = "";
    if (gameState === GameState.SPEED_RESULT) {
      const { totalLevels, totalDiff, timeSec, avgDistance, normalizedScore, stepDiffs } = getSpeedGameMetrics();
      csv = "Stufe;Ziel;Ergebnis;Abstand\n";
      for (let i = 1; i <= totalLevels; i++) {
        const isLast = i === totalLevels;
        const targetStr = isLast ? 'leer' : `${speedTargets[i]}g`;
        const guess = speedEmptyGuess !== null ? speedEmptyGuess : (parseInt(emptyWeightGuess) || 0);
        const actual = speedEmptyActual !== null ? speedEmptyActual : (parseInt(speedResults[i]) || 0);
        const resultStr = isLast ? `${actual}g (geschätzt: ${guess}g)` : `${speedResults[i]}g`;
        const diff = stepDiffs[i] ?? 0;
        csv += `${i};${targetStr};${resultStr};${diff}g\n`;
      }
      csv += `\nZeit;${timeSec.toFixed(2)}s\n`;
      csv += `Gesamtabstand;${totalDiff}g\n`;
      csv += `Stufen;${totalLevels}\n`;
      csv += `Abstand pro Stufe (Ø);${avgDistance.toFixed(2)}g\n`;
      csv += `Score (normiert);${normalizedScore.toFixed(2)}\n`;
    } else {
      csv = "Runde;Ziel;";
      players.forEach(p => csv += `${p.name};`);
      csv += "\n";
      rounds.forEach((r, i) => {
        csv += `${i+1};${r.isFinal ? 'Finale' : r.targetWeight + 'g'};`;
        players.forEach(p => csv += `${r.results[p.id] || '-'};`);
        csv += "\n";
      });
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = gameState === GameState.SPEED_RESULT ? `Speedwiegen_${speedPlayerName}.csv` : "Bundeswiega_Export.csv";
    a.click();
  };

  const handleUploadResults = async () => {
    setUploadState('loading');
    setUploadMessage('');

    try {
      const today = new Date().toLocaleDateString('de-DE');
      let gameMode = 'Standardspiel';
      let resultsToUpload: Array<{ name: string; avg: number; schnaepse: number; levels?: number; total?: number }> = [];

      if (gameState === GameState.SPEED_RESULT) {
        gameMode = speedIsShortMode ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)';
        const { totalLevels, totalDiff, timeSec, avgDistance } = getSpeedGameMetrics();
        resultsToUpload = [{ name: speedPlayerName || "Gast", avg: avgDistance, schnaepse: timeSec, levels: totalLevels, total: totalDiff }];
      } else if (gameState === GameState.RESULT_SCREEN) {
        if (teams.length > 0) {
          gameMode = 'Teamwiegen';
          resultsToUpload = teams.map(t => {
            let totalOffset = 0;
            let roundsCount = 0;
            rounds.forEach(r => {
              let roundOffset = 0;
              let playersCount = 0;
              t.playerIds.forEach(pid => {
                const val = r.results[pid];
                if (val !== undefined && val !== null) {
                  roundOffset += Math.abs(val - r.targetWeight);
                  playersCount++;
                }
              });
              if (playersCount > 0) {
                totalOffset += (roundOffset / playersCount);
                roundsCount++;
              }
            });
            const avg = roundsCount > 0 ? (totalOffset / roundsCount) : 0;
            return {
              name: t.name,
              avg: Number(avg.toFixed(2)),
              schnaepse: t.points
            };
          });
        } else {
          gameMode = isShortMode ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)';
          resultsToUpload = players.map(p => {
            const avg = calculateAverageDistance(p.id, rounds);
            return {
              name: p.name,
              avg: Number(avg.toFixed(2)),
              schnaepse: p.schnaepse
            };
          });
        }
      }

      if (resultsToUpload.length === 0) {
        setUploadState('error');
        setUploadMessage('Keine Ergebnisse zum Hochladen vorhanden.');
        return;
      }

      console.log("Uploading to backend:", { gameMode, results: resultsToUpload, date: today, achievements: earnedAchievements });
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          gameMode,
          results: resultsToUpload,
          date: today,
          achievements: earnedAchievements
        })
      });

      const data = await response.json();
      if (response.ok) {
        setUploadState('success');
        setUploadMessage(data.message || 'Ergebnisse erfolgreich hochgeladen!');
        setResultsSaved(true);
      } else {
        setUploadState('error');
        setUploadMessage(data.error || 'Fehler beim Hochladen der Ergebnisse.');
      }
    } catch (err: any) {
      console.error("Error calling upload API:", err);
      setUploadState('error');
      setUploadMessage(err.message || 'Netzwerkfehler beim Hochladen.');
    }
  };

  const getParticipatingItems = () => {
    let items: Array<{ id: string; name: string; avg: number; schnaepse: number; levels?: number; total?: number; teamName?: string; teamRank?: number; isTeamWinner?: boolean }> = [];
    if (gameState === GameState.SPEED_RESULT) {
      const { totalLevels, totalDiff, timeSec, avgDistance } = getSpeedGameMetrics();
      items = [{
        id: 'speed_player',
        name: speedPlayerName || 'Gast',
        avg: avgDistance,
        schnaepse: timeSec,
        levels: totalLevels,
        total: totalDiff
      }];
    } else if (gameState === GameState.RESULT_SCREEN) {
      if (teams.length > 0) {
        const rankedTeams = calculateTeamCompetitionRanks(teams);
        items = players.map(p => {
          const team = teams.find(t => t.playerIds?.includes(p.id));
          const teamRank = team ? (rankedTeams.find(rt => rt.id === team.id)?.rank || 1) : 1;
          const avgRounded = Number(calculateAverageDistance(p.id, rounds).toFixed(2));
          const schnaepseVal = Number(team?.points) || 0;
          return {
            id: p.id,
            name: p.name,
            avg: avgRounded,
            schnaepse: schnaepseVal,
            total: Number((avgRounded + schnaepseVal).toFixed(2)),
            teamName: team?.name,
            teamRank,
            isTeamWinner: teamRank === 1
          };
        });
      } else {
        items = players.map(p => {
          const avgRounded = Number(calculateAverageDistance(p.id, rounds).toFixed(2));
          const schnaepseVal = Number(p.schnaepse) || 0;
          return {
            id: p.id,
            name: p.name,
            avg: avgRounded,
            schnaepse: schnaepseVal,
            total: Number((avgRounded + schnaepseVal).toFixed(2))
          };
        });
      }
    }
    return items;
  };

  const isLinkedToAccount = (item: { id: string; name: string }) => {
    if (gameState === GameState.SPEED_RESULT || item.id === 'speed_player') {
      return Boolean(speedUserId);
    }
    const directPlayer = players.find(p => p.id === item.id || p.name === item.name);
    if (directPlayer && (directPlayer.userId || playerAccountLinks[directPlayer.id]?.userId || teamMemberAccountLinks[directPlayer.id]?.userId)) {
      return true;
    }
    if (playerAccountLinks[item.id]?.userId || teamMemberAccountLinks[item.id]?.userId) {
      return true;
    }
    return [...Object.entries(playerAccountLinks), ...Object.entries(teamMemberAccountLinks)].some(([playerId, link]: [string, { userId: string; userName: string; imageUrl?: string }]) => {
      const player = players.find(p => p.id === playerId);
      return (player?.name === item.name || player?.id === item.id) && !!link.userId;
    });
  };

  const openSaveModal = async () => {
    const allItems = getParticipatingItems();
    const guestItems = allItems.filter(item => !isLinkedToAccount(item));

    if (guestItems.length === 0 && allItems.length > 0) {
      return;
    }

    setShowSaveModal(true);
    setSaveModalLoadingCsv(true);
    setSaveModalCsvError(null);
    setSaveModalSuccess(false);
    setSaveModalError(null);
    setSaveAchievementsChecked(true);

    const initialChecked: Record<string, boolean> = {};
    guestItems.forEach(it => { initialChecked[it.id] = !savedGuestItemIds.includes(it.id); });
    setSaveModalChecked(initialChecked);

    try {
      const res = await fetch('/api/records');
      const json = await res.json();
      if (res.ok && json.data) {
        const isTeamMode = (gameState === GameState.RESULT_SCREEN && teams.length > 0);
        const namesSet = new Set<string>();
        json.data.slice(1).forEach((row: string[]) => {
          if (row && row[2] && row[2].trim()) {
            const rowMode = row[1] ? row[1].trim() : '';
            if (isTeamMode) {
              namesSet.add(row[2].trim());
            } else if (rowMode !== 'Teamwiegen') {
              namesSet.add(row[2].trim());
            }
          }
        });
        const sorted = Array.from(namesSet).sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
        setCsvNames(sorted);

        const initialMappings: Record<string, string> = {};
        guestItems.forEach(it => {
          const match = sorted.find(c => c.trim().toLowerCase() === it.name.trim().toLowerCase());
          initialMappings[it.id] = match || '__NEW__';
        });

        setSaveModalMappings(initialMappings);
      } else {
        setSaveModalCsvError('CSV-Namen konnten nicht geladen werden.');
        setCsvNames([]);
        const initialMappings: Record<string, string> = {};
        guestItems.forEach(it => { initialMappings[it.id] = '__NEW__'; });
        setSaveModalMappings(initialMappings);
      }
    } catch (err) {
      console.error('Error fetching records for save modal:', err);
      setSaveModalCsvError('CSV-Namen konnten nicht geladen werden.');
      setCsvNames([]);
      const initialMappings: Record<string, string> = {};
      guestItems.forEach(it => { initialMappings[it.id] = '__NEW__'; });
      setSaveModalMappings(initialMappings);
    } finally {
      setSaveModalLoadingCsv(false);
    }
  };

  const handleSaveResultsModalSubmit = async () => {
    setSaveModalSubmitting(true);
    setSaveModalError(null);
    setSaveModalSuccess(false);

    try {
      const today = new Date().toLocaleDateString('de-DE');
      let gameMode = 'Standardspiel';
      if (gameState === GameState.SPEED_RESULT) {
        gameMode = speedIsShortMode ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)';
      } else if (gameState === GameState.RESULT_SCREEN) {
        if (teams.length > 0) {
          gameMode = 'Teamwiegen';
        } else {
          gameMode = isShortMode ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)';
        }
      }

      const items = getParticipatingItems();
      const guestItemsOnly = items.filter(it => !isLinkedToAccount(it));
      const selectedItems = guestItemsOnly.filter(it => saveModalChecked[it.id]);

      if (selectedItems.length === 0) {
        setSaveModalError('Bitte mindestens einen Gast-Spieler auswählen.');
        setSaveModalSubmitting(false);
        return;
      }

      const resultsToUpload = selectedItems.map(it => {
        const mapping = saveModalMappings[it.id] || '__NEW__';
        const isAccountTarget = mapping.startsWith('__ACCOUNT__:');
        const targetAccountId = isAccountTarget ? mapping.slice('__ACCOUNT__:'.length) : null;
        const targetAccount = targetAccountId ? clerkUsers.find(u => u.id === targetAccountId) : null;
        const finalName = targetAccount
          ? targetAccount.name
          : ((mapping && mapping !== '__NEW__') ? mapping : it.name);
        const computedTotal = it.total !== undefined
          ? it.total
          : Number(((Number(it.avg) || 0) + (Number(it.schnaepse) || 0)).toFixed(2));
        return {
          id: it.id,
          originalName: it.name,
          name: finalName,
          avg: it.avg,
          schnaepse: it.schnaepse,
          total: computedTotal,
          targetAccountId,
          ...(it.levels !== undefined ? { levels: it.levels } : {}),
          ...(it.teamName ? { team_name: it.teamName, teamRank: it.teamRank, isTeamWinner: it.isTeamWinner } : {})
        };
      });

      const accountAssignedResults = resultsToUpload.filter(r => Boolean(r.targetAccountId));
      const guestCsvResults = resultsToUpload.filter(r => !r.targetAccountId);

      const buildAchievementsForItems = (itemList: typeof selectedItems, mappedList: typeof resultsToUpload) => {
        const out: Achievement[] = [];
        earnedAchievements.forEach(ach => {
          const isTogetherAch = Boolean(ach.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(ach.id));
          const checkedNames: string[] = [];
          const seenCheckedLowers = new Set<string>();

          (ach.earnedBy || []).forEach(originalName => {
            const origClean = String(originalName || '').trim();
            if (!origClean || origClean.toLowerCase() === 'und andere') return;
            const matchItem = itemList.find(i => i.name.trim().toLowerCase() === origClean.toLowerCase());
            if (matchItem) {
              const mapped = mappedList.find(m => m.id === matchItem.id);
              if (mapped) {
                const resolvedName = String(mapped.name || '').trim();
                const resLower = resolvedName.toLowerCase();
                if (resolvedName && !seenCheckedLowers.has(resLower)) {
                  seenCheckedLowers.add(resLower);
                  checkedNames.push(resolvedName);
                }
              }
            }
          });

          if (checkedNames.length > 0) {
            out.push({
              ...ach,
              earnedTogether: Boolean(isTogetherAch && (ach.earnedBy?.length || 0) > 1),
              earnedBy: checkedNames
            });
          }
        });
        return out;
      };

      const guestResultsToUpload = guestCsvResults.map(
        ({ id: _id, originalName: _orig, targetAccountId: _accId, teamRank: _tr, isTeamWinner: _tw, ...rest }) => rest
      );
      const guestAchievementsToUpload = buildAchievementsForItems(
        selectedItems.filter(it => !resultsToUpload.find(r => r.id === it.id)?.targetAccountId),
        guestCsvResults
      );

      let uploadSuccess = true;
      if (guestResultsToUpload.length > 0) {
        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gameMode,
            results: guestResultsToUpload,
            date: today,
            achievements: guestAchievementsToUpload
          })
        });

        const data = await response.json();
        if (!response.ok) {
          uploadSuccess = false;
          setSaveModalError(data.error || 'Fehler beim Hochladen der Gast-Ergebnisse.');
        }
      }

      if (uploadSuccess) {
        if (selectedTournamentName && activeTournamentTableId && !tournamentTableSaved && activeTournamentTable === null) {
          try {
            const tRes = await fetch('/api/tournament/save', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'saveTableResult',
                name: selectedTournamentName,
                tableId: activeTournamentTableId,
                results: calculateCompetitionRanks(resultsToUpload).map(r => ({
                  name: r.name,
                  rank: r.rank,
                  avg: r.avg,
                  schnaepse: r.schnaepse,
                  total: r.total
                })),
                date: today
              })
            });

            if (tRes.ok && (activeTournamentTableId === 'table_final' || activeTournamentTableId === 'Final')) {
              const tGetRes = await fetch(`/api/tournament/get?name=${encodeURIComponent(selectedTournamentName)}`);
              if (tGetRes.ok) {
                const tourneyData = await tGetRes.json();
                const earnedTourneyAchs = checkTournamentAchievements(tourneyData);
                if (earnedTourneyAchs.length > 0) {
                  const tourneyAchObjs: Achievement[] = earnedTourneyAchs.map(e => {
                    const def = MASTER_ACHIEVEMENTS_DEFINITIONS.find(a => a.id === e.id);
                    return {
                      id: e.id,
                      title: def ? def.title : e.id,
                      description: def ? def.description : '',
                      icon: def ? def.icon : '🏆',
                      rarity: def ? def.rarity : 'common',
                      earnedBy: e.earnedBy
                    };
                  });
                  setEarnedAchievements(prev => [...prev, ...tourneyAchObjs]);
                  setNewlyEarnedAchievements(tourneyAchObjs);
                  setShowAchievements(true);
                  await fetch('/api/tournament/save', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'saveTournamentAchievements',
                      name: selectedTournamentName,
                      date: today,
                      achievements: tourneyAchObjs
                    })
                  });
                }
              }
            }
          } catch (tErr) {
            console.error('Error saving tournament table result:', tErr);
          }
        }

        // Nachträgliche direkte Account-Zuordnung für Gäste (Standardspiel, Teamwiegen & Speedwiegen)
        if (accountAssignedResults.length > 0) {
          const isSpeedMode = gameState === GameState.SPEED_RESULT;
          const isTeamMode = gameState === GameState.RESULT_SCREEN && teams.length > 0;
          const rankedSingle = (!isSpeedMode && !isTeamMode)
            ? calculateCompetitionRanks(
                players.map(pl => {
                  const avg = calculateAverageDistance(pl.id, rounds);
                  const schnaepse = Number(pl.schnaepse) || 0;
                  return { id: pl.id, name: pl.name, avg, schnaepse, total: avg + schnaepse, isDisqualified: pl.isDisqualified };
                })
              )
            : [];

          const allTeamUserIds = isTeamMode
            ? Array.from(new Set([
                ...(Object.values(teamMemberAccountLinks || {}) as Array<{ userId: string }>).map(l => l.userId),
                ...accountAssignedResults.map(r => r.targetAccountId as string)
              ])).filter(Boolean)
            : [];

          for (const accRes of accountAssignedResults) {
            const targetUid = accRes.targetAccountId as string;
            if (!targetUid || accountResultsSaved.includes(targetUid)) continue;

            const origNameLower = accRes.originalName.trim().toLowerCase();
            const itemAchievements = earnedAchievements
              .filter(ach => ach.earnedBy?.some(eb => eb.trim().toLowerCase() === origNameLower))
              .map(ach => ({
                id: ach.id,
                title: ach.title,
                description: ach.description || '',
                icon: ach.icon || '',
                rarity: ach.rarity,
                earnedBy: [accRes.name],
                earnedTogether: Boolean(ach.earnedTogether && (ach.earnedBy?.length || 0) > 1),
                ...(ach.roundNumber !== undefined ? { roundNumber: ach.roundNumber, round_number: ach.roundNumber } : {}),
                ...(ach.createdAt ? { createdAt: ach.createdAt, created_at: ach.createdAt } : {})
              }));

            if (isSpeedMode) {
              const { totalLevels, totalDiff, timeSec, avgDistance } = getSpeedGameMetrics();
              const speedSpecialWeights = countSpeedSpecialWeights(totalLevels, speedResults);
              const ok = await saveResultToSupabase(
                targetUid,
                {
                  game_mode: gameMode,
                  date: today,
                  avg: avgDistance,
                  schnaepse: 0,
                  total: totalDiff,
                  levels: totalLevels,
                  time_seconds: timeSec,
                  isSpeedMode: true,
                  player_name: accRes.name,
                  special_weights_count: speedSpecialWeights
                } as any,
                itemAchievements
              );
              if (ok) {
                setSpeedAccountTouched(true);
                setSpeedUserId(targetUid);
                setSpeedPlayerName(accRes.name);
              }
            } else if (isTeamMode) {
              const rank = accRes.teamRank || 1;
              const isWinner = rank === 1;
              const origPlayer = players.find(pl => pl.id === accRes.id || pl.name === accRes.originalName);
              const roundMeta = origPlayer
                ? computePlayerRoundQuestMetadata(origPlayer.id, rounds)
                : { rounds_count: rounds.length, bullseyes_count: 0, special_weights_count: 0, has_streak_4_sub5g: false };
              if (isWinner && (Number(accRes.schnaepse) || 0) <= 3) recordQuestStat(targetUid, 'win_max3_schnaepse_count', 1);
              if (roundMeta.has_streak_4_sub5g) recordQuestStat(targetUid, 'streak_4_sub5g_count', 1);
              if (roundMeta.special_weights_count >= 3) recordQuestStat(targetUid, 'game_3_special_weights_count', 1);
              const ok = await saveResultToSupabase(
                targetUid,
                {
                  game_mode: 'Teamwiegen',
                  date: today,
                  avg: Number(accRes.avg.toFixed(2)),
                  schnaepse: accRes.schnaepse,
                  total: Number((accRes.avg + accRes.schnaepse).toFixed(2)),
                  team_name: accRes.team_name,
                  isTeamMode: true,
                  isTeamGame: true,
                  isTeamWinner: isWinner,
                  teamPlayerUserIds: allTeamUserIds,
                  memberUserIds: allTeamUserIds,
                  rank,
                  isWinner,
                  player_name: accRes.name,
                  ...roundMeta
                } as any,
                itemAchievements
              );
              if (ok) {
                setPlayers(prev => prev.map(pl => pl.id === accRes.id ? { ...pl, userId: targetUid, name: accRes.name } : pl));
                setTeamMemberAccountLinks(prev => ({
                  ...prev,
                  [accRes.id]: { userId: targetUid, userName: accRes.name }
                }));
              }
            } else {
              const origPlayer = players.find(pl => pl.id === accRes.id || pl.name === accRes.originalName);
              const ranked = rankedSingle.find(rp => rp.id === origPlayer?.id || rp.name === accRes.originalName);
              const rank = ranked?.rank;
              const isDisqualified = Boolean(origPlayer?.isDisqualified);
              const isWinner = rank === 1 && !isDisqualified;
              const roundMeta = origPlayer
                ? computePlayerRoundQuestMetadata(origPlayer.id, rounds)
                : { rounds_count: rounds.length, bullseyes_count: 0, special_weights_count: 0, has_streak_4_sub5g: false };
              if (roundMeta.rounds_count >= 11) recordQuestStat(targetUid, 'standard_11plus_rounds_count', 1);
              if (isWinner && (Number(accRes.schnaepse) || 0) <= 3) recordQuestStat(targetUid, 'win_max3_schnaepse_count', 1);
              if (roundMeta.has_streak_4_sub5g) recordQuestStat(targetUid, 'streak_4_sub5g_count', 1);
              if (roundMeta.bullseyes_count >= 3) recordQuestStat(targetUid, 'standard_3_bullseyes_game_count', 1);
              if (roundMeta.special_weights_count >= 3) recordQuestStat(targetUid, 'game_3_special_weights_count', 1);
              const ok = await saveResultToSupabase(
                targetUid,
                {
                  game_mode: gameMode,
                  date: today,
                  avg: Number(accRes.avg.toFixed(2)),
                  schnaepse: accRes.schnaepse,
                  total: Number((accRes.avg + accRes.schnaepse).toFixed(2)),
                  rank,
                  isWinner,
                  disqualified: isDisqualified,
                  player_name: accRes.name,
                  ...roundMeta
                } as any,
                itemAchievements
              );
              if (ok) {
                setPlayers(prev => prev.map(pl => pl.id === accRes.id ? { ...pl, userId: targetUid, name: accRes.name } : pl));
                setPlayerAccountLinks(prev => ({
                  ...prev,
                  [accRes.id]: { userId: targetUid, userName: accRes.name }
                }));
              }
            }
          }
        }

        const nextSavedGuestIds = Array.from(new Set([...savedGuestItemIds, ...guestCsvResults.map(r => r.id)]));
        setSavedGuestItemIds(nextSavedGuestIds);
        const remainingGuests = guestItemsOnly.filter(
          it => !accountAssignedResults.some(acc => acc.id === it.id) && !nextSavedGuestIds.includes(it.id)
        );
        setResultsSaved(remainingGuests.length === 0);

        if (supabaseUser) {
          loadProfileStats(supabaseUser.id);
          loadMyProfileData(supabaseUser.id);
          fetchAllProfiles();
          window.dispatchEvent(new Event('questProgressUpdated'));
        }
        fetchRecords();

        setSaveModalSuccess(true);
        setTimeout(() => {
          setShowSaveModal(false);
          setSaveModalSuccess(false);
        }, 2000);
      }
    } catch (err: any) {
      console.error('Error in save results submit:', err);
      setSaveModalError(err.message || 'Netzwerkfehler beim Speichern.');
    } finally {
      setSaveModalSubmitting(false);
    }
  };

  const fetchRecords = async () => {
    console.log('=== fetchRecords START ===');
    setRecordsLoading(true);
    setRecordsError(null);
    try {
      // 1. CSV Records laden (mit sicherem try/catch)
      let csvRows: string[][] = [];
      try {
        const csvRes = await fetch('/api/records');
        if (csvRes.ok) {
          const csvJson = await csvRes.json();
          csvRows = (csvJson.data || []).filter((row: string[]) =>
            row.length >= 5 && row[0] !== 'Datum' && row[2] !== 'Name' && row[2]?.trim() !== ''
          );
        }
      } catch (e) {
        console.warn('CSV Fehler beim Laden der Records (offline oder nicht verfügbar):', e);
      }

      // 2. Supabase Aufrufe in EINEM parallelen Aufruf (Promise.all)
      let supabaseRows: string[][] = [];
      const profileMap: Record<string, any> = {};

      if (isSupabaseConfigured()) {
        try {
          const fetchAllTableRows = async (table: string, orderCol?: string): Promise<any[]> => {
            const PAGE_SIZE = 1000;
            const allRows: any[] = [];
            const seenIds = new Set<string>();
            let from = 0;
            while (true) {
              let q = supabase.from(table).select('*').range(from, from + PAGE_SIZE - 1);
              if (orderCol) {
                q = q.order(orderCol, { ascending: true }).order('id', { ascending: true });
              } else {
                q = q.order('id', { ascending: true });
              }
              const { data, error } = await q;
              if (error) {
                console.warn(`${table} fetch warning:`, error.message);
                break;
              }
              if (!data || data.length === 0) break;
              data.forEach((row: any) => {
                if (row && row.id !== undefined && row.id !== null) {
                  const idStr = String(row.id);
                  if (seenIds.has(idStr)) return;
                  seenIds.add(idStr);
                }
                allRows.push(row);
              });
              if (data.length < PAGE_SIZE) break;
              from += PAGE_SIZE;
            }
            return allRows;
          };

          // Parallelisierung mit vollständiger Paginierung (>1.000-Zeilen-Limit umgehen)
          const [safeResults, safeProfiles, safeAchs] = await Promise.all([
            fetchAllTableRows('game_results', 'created_at'),
            fetchAllTableRows('profiles'),
            fetchAllTableRows('achievements', 'created_at')
          ]);

          // Profile Mapping
          safeProfiles.forEach(p => {
            if (p && p.id) profileMap[p.id] = p;
          });

          // Aufbereitete game_results für die Achievement-Spielzuordnung speichern (ohne Test-Accounts)
          const resolvedDbGames = safeResults
            .filter(r => {
              if (!r) return false;
              if (r.user_id) {
                const profile = profileMap[r.user_id];
                if (isTestRoleUser(profile)) return false;
                if (profile?.show_records === false) return false;
              }
              return true;
            })
            .map(r => {
              const profile = r.user_id ? profileMap[r.user_id] : null;
              const resolvedName = profile?.username || r.player_name || r.playerName || r.name || '';
              return {
                ...r,
                player_name: resolvedName
              };
            });
          setAllDbGameResults(resolvedDbGames);

          // Direkte Achievements-Liste mit aktuellem Profilnamen für den Achievements-Tab aufbereiten (ohne Test-Accounts)
          const seenAchIds = new Set<string>();
          const resolvedDbAchs = safeAchs
            .filter(a => {
              if (!a) return false;
              if (a.id !== undefined && a.id !== null) {
                const aidStr = String(a.id);
                if (seenAchIds.has(aidStr)) return false;
                seenAchIds.add(aidStr);
              }
              if (a.user_id) {
                const profile = profileMap[a.user_id];
                if (isTestRoleUser(profile)) return false;
                if (profile?.show_records === false) return false;
              }
              return true;
            })
            .map(a => {
              const achProfileUsername = a.user_id && profileMap[a.user_id]?.username
                ? String(profileMap[a.user_id].username).trim()
                : null;
              return {
                ...a,
                player_name: achProfileUsername || String(a.player_name || '').trim()
              };
            });

          setAllDbAchievements(resolvedDbAchs);

          supabaseRows = safeResults
            .filter(r => {
              if (!r) return false;
              if (r.user_id) {
                const profile = profileMap[r.user_id];
                if (profile) {
                  if (isTestRoleUser(profile)) return false;
                  if (profile.show_records === false) return false;
                  if (r.game_mode?.includes('Standardspiel') && profile.show_standardspiel === false) return false;
                  if (r.game_mode?.includes('Speedwiegen') && profile.show_speedwiegen === false) return false;
                  if (r.game_mode?.includes('Teamwiegen') && profile.show_teamwiegen === false) return false;
                }
                return true;
              }
              // Gast-Spieler (is_guest = true oder ohne user_id) werden immer in der Bestenliste / Historie berücksichtigt
              return true;
            })
            .map(r => {
              const profile = r.user_id ? profileMap[r.user_id] : null;
              const canonicalMode = normalizeGameMode(r.game_mode);
              const isSpeed = canonicalMode.includes('Speedwiegen');
              const rPlayerLower = String(r.player_name || r.playerName || r.name || '').trim().toLowerCase();
              const entryAchs = resolvedDbAchs
                .filter(a => {
                  if (!a || a.date !== r.date) return false;
                  const modeMatches =
                    matchesGameMode(a.game_mode, canonicalMode) ||
                    (Boolean(r.tournament_name) && String(a.game_mode || '').toLowerCase().includes('turnier'));
                  if (!modeMatches) return false;
                  if (r.user_id && a.user_id) return a.user_id === r.user_id;
                  if (!r.user_id && !a.user_id) {
                    const aPlayerLower = String(a.player_name || '').trim().toLowerCase();
                    if (aPlayerLower && rPlayerLower && aPlayerLower === rPlayerLower) return true;
                  }
                  return false;
                })
                .map(a => {
                  const meta = getAchievementMeta(a.achievement_id, a);
                  return {
                    id: a.achievement_id,
                    title: meta.title,
                    icon: meta.icon,
                    rarity: meta.rarity,
                    earnedBy: a.player_name ? [a.player_name] : [],
                    earnedTogether: Boolean(a.earned_together || meta.earnedTogether)
                  };
                });

              const avgVal = Number(r.avg) || 0;
              const schnaepseVal = Number(r.schnaepse !== undefined && r.schnaepse !== null
                ? r.schnaepse
                : (r.schnapse !== undefined && r.schnapse !== null
                    ? r.schnapse
                    : (r.schnaps !== undefined && r.schnaps !== null ? r.schnaps : 0))) || 0;

              const timeSec = r.time_seconds !== undefined && r.time_seconds !== null && !isNaN(Number(r.time_seconds))
                ? Number(r.time_seconds)
                : (r.time !== undefined && r.time !== null && !isNaN(Number(r.time))
                    ? Number(r.time)
                    : (r.Time !== undefined && r.Time !== null && !isNaN(Number(r.Time))
                        ? Number(r.Time)
                        : (isSpeed && schnaepseVal > 0 ? schnaepseVal : 0)));

              const levelsVal = r.levels !== undefined && r.levels !== null && !isNaN(Number(r.levels))
                ? Number(r.levels)
                : (r.speed_levels !== undefined && r.speed_levels !== null && !isNaN(Number(r.speed_levels))
                    ? Number(r.speed_levels)
                    : undefined);

              const totalVal = r.total !== undefined && r.total !== null && !isNaN(Number(r.total))
                ? Number(r.total)
                : (isSpeed ? Math.round((avgVal + timeSec) * 100) / 100 : Math.round((avgVal + schnaepseVal) * 100) / 100);

              const pName = r.team_name || profile?.username || r.player_name || r.playerName || r.name || (r.is_guest ? 'Gast' : 'Unbekannt');

              return [
                r.date || '',
                canonicalMode,
                pName,
                avgVal.toString(),
                (isSpeed ? 0 : schnaepseVal).toString(),
                totalVal.toString(),
                entryAchs.length > 0 ? JSON.stringify(entryAchs) : '',
                r.tournament_name || '',
                r.tournament_table || '',
                timeSec.toString(),
                levelsVal !== undefined ? levelsVal.toString() : '',
                r.id ? String(r.id) : ''
              ];
            });
        } catch (supaErr: any) {
          console.warn('Supabase fetchRecords warning:', supaErr?.message || supaErr);
        }
      }

      // 3. Duplikate zwischen CSV / API und Supabase vollständig anhand ID / Composite-Key deduplizieren
      const headerRow = ["Datum", "Modus", "Name", "Avg", "Schnaepse", "Total", "Achievements", "Turnier", "Tisch", "TimeSeconds", "Levels", "ID"];
      
      const allCandidateRows = [...supabaseRows, ...csvRows];
      const seenRowKeys = new Set<string>();
      const deduplicatedRows: string[][] = [];

      for (const row of allCandidateRows) {
        if (!row || row.length < 3) continue;
        const rowId = row[11]?.trim();
        const key = rowId
          ? `id:${rowId}`
          : `comp:${row[0]?.trim()}_${row[1]?.trim()}_${row[2]?.toLowerCase()?.trim()}_${Number(row[3] || 0).toFixed(2)}_${row[4]?.trim()}_${row[7]?.trim() || ''}_${row[8]?.trim() || ''}`;
        
        if (!seenRowKeys.has(key)) {
          seenRowKeys.add(key);
          deduplicatedRows.push(row);
        }
      }

      const combinedData = [headerRow, ...deduplicatedRows];
      setRecordsData(combinedData);

      const namesSet = new Set<string>();
      deduplicatedRows.forEach((row: string[]) => {
        if (row && row[2] && row[2].trim()) {
          namesSet.add(row[2].trim());
        }
      });
      const sortedNames = Array.from(namesSet).sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
      setCsvNames(sortedNames);

    } catch (err: any) {
      console.error('fetchRecords error:', err);
      setRecordsError(err.message || 'Fehler beim Laden der Bestenliste.');
    } finally {
      setRecordsLoading(false);
    }
  };

  // Auto-fill player 1 name from Supabase account if signed in (only if slot 0 is still blank & untouched)
  useEffect(() => {
    if (isSignedIn && supabaseUser && gameState === GameState.PLAYER_NAMES && players.length > 0) {
      const p0 = players[0];
      if (p0.name?.trim() || p0.userId || p0.isGuest === true || playerAccountLinks[p0.id]) return;

      const username = supabaseUser.user_metadata?.username || supabaseUser.email || '';
      const avatarUrl = supabaseUser.user_metadata?.avatar_url || null;

      if (username) {
        setPlayers(prev => prev.map((p, i) =>
          i === 0 ? {
            ...p,
            name: username,
            userId: supabaseUser.id,
            isGuest: false,
            avatar_url: avatarUrl,
            imageUrl: avatarUrl
          } : p
        ));
        setPlayerAccountLinks(prev => ({
          ...prev,
          [p0.id]: {
            userId: supabaseUser.id,
            userName: username,
            imageUrl: avatarUrl,
            avatar_url: avatarUrl
          }
        }));
      }
    }
  }, [gameState, isSignedIn, supabaseUser]);

  const standardPodiumMap = useMemo(() => computeStandardPodiumMap(recordsData), [recordsData]);

  const showModeFooter = ![GameState.START, GameState.PLAYER_COUNT, GameState.TEAM_SETUP, GameState.SPEED_SETUP].includes(gameState);

  return (
    <StandardPodiumProvider value={standardPodiumMap}>
    <>
      <SkyBackgroundCanvas
        simulatedDate={simulatedSkyDate}
        cloudTriggerCount={cloudTriggerCount}
        rainActive={resolvedSeasonal.rainActive && seasonalEnabled}
        hasThunder={resolvedSeasonal.rainActive && seasonalEnabled && resolvedSeasonal.isStormDay}
        lightningTriggerCount={lightningTriggerCount}
        seasonSelection={seasonSelection}
        summerSolsticeActive={resolvedSeasonal.summerSolsticeActive && seasonalEnabled}
        winterSolsticeActive={resolvedSeasonal.winterSolsticeActive && seasonalEnabled}
        shootingStarsActive={resolvedSeasonal.shootingStarsActive && seasonalEnabled}
        shootingStarsForceVisible={
          shootingStarsOverride === 'on' ||
          (specialThemeOverrides.perseids === 'on' && shootingStarsOverride !== 'off')
        }
        shootingStarsIntensity={resolvedSeasonal.shootingStarsIntensity}
        bloodMoonActive={resolvedSeasonal.bloodMoonActive && seasonalEnabled}
        bloodMoonForceVisible={bloodMoonOverride === 'on'}
        forcedThemeMode={
          starWarsNightOverride
            ? 'dark'
            : simulatedSkyDate
              ? null
              : themePreference === 'auto'
                ? null
                : themePreference
        }
      />
      <OceanEdgeBackdrop
        visible={resolvedSeasonal.oceanEdgeActive && seasonalEnabled && !starWarsNightOverride}
        animateWaves={oceanWavesEnabled}
        isRaining={resolvedSeasonal.rainActive && seasonalEnabled}
        hasThunder={resolvedSeasonal.rainActive && seasonalEnabled && resolvedSeasonal.isStormDay}
        rainBlend={resolvedSeasonal.rainActive && seasonalEnabled ? 1 : 0}
      />
      <SolsticeBonfireBackdrop
        visible={resolvedSeasonal.bonfireActive && seasonalEnabled}
        variant={
          resolvedSeasonal.summerSolsticeActive && !resolvedSeasonal.winterSolsticeActive
            ? 'summer'
            : 'winter'
        }
        referenceDate={simulatedSkyDate ?? seasonalClock}
      />
      {(() => {
        const cherryBlossomActive =
          seasonalEnabled &&
          (resolvedSeasonal.activeSpecialThemes['cherry-blossom'] ||
            resolvedSeasonal.primaryTheme === 'sakura');
        const autumnActive =
          seasonalEnabled &&
          (resolvedSeasonal.seasonBase === 'autumn' ||
            resolvedSeasonal.primaryTheme === 'autumn');
        const baseWindIntensity =
          resolvedSeasonal.rainActive && seasonalEnabled
            ? resolvedSeasonal.isStormDay
              ? 0.95
              : 0.62
            : 0.25;
        const windIntensity =
          resolvedSeasonal.autumnGaleActive && seasonalEnabled
            ? Math.max(baseWindIntensity, 0.92)
            : baseWindIntensity;
        return (
          <BranchOverlayBackdrop
            visible={autumnActive || cherryBlossomActive}
            variant={cherryBlossomActive ? 'cherry-blossom' : 'autumn'}
            autumnWeight={
              autumnActive
                ? cherryBlossomActive
                  ? 0.5
                  : resolvedSeasonal.oktoberfestActive
                    ? 0.55
                    : 1
                : 0
            }
            cherryBlossomWeight={cherryBlossomActive ? 1 : 0}
            windIntensity={windIntensity}
          />
        );
      })()}
      <OktoberfestBackdrop
        visible={resolvedSeasonal.oktoberfestActive && seasonalEnabled}
        isDarkMode={darkMode}
      />
      <StarWarsDayBackdrop
        visible={starWarsNightOverride}
        onModeChange={setStarWarsEffectMode}
      />
      <SeasonalBackgroundCanvas
        theme={resolvedSeasonal.primaryTheme}
        auroraActive={resolvedSeasonal.auroraActive}
        rainActive={resolvedSeasonal.rainActive}
        autumnGaleActive={resolvedSeasonal.autumnGaleActive}
        hasThunder={resolvedSeasonal.rainActive && resolvedSeasonal.isStormDay}
        snowGroundActive={resolvedSeasonal.snowGroundActive}
        snowDriftEnabled={snowDriftEnabled}
        christmasTreesActive={resolvedSeasonal.christmasTreesActive}
        bonfireActive={resolvedSeasonal.bonfireActive && seasonalEnabled}
        isDarkMode={darkMode}
        enabled={seasonalEnabled}
        referenceDate={simulatedSkyDate ?? seasonalClock}
      />
      <div className={`bw-app-shell ${darkMode ? 'bw-dark bg-transparent text-white' : 'bw-light bg-transparent text-gray-900'} ${starWarsNightOverride ? 'bw-star-wars-day' : ''} relative z-10 min-h-dvh flex flex-col p-4 md:p-8 pt-safe-top pb-52 md:pb-safe-bottom overflow-y-auto transition-colors duration-300`}>
      {!spectatingGame && (
      <>
      <header className="relative z-20 flex justify-between items-center mb-8 max-w-6xl mx-auto w-full flex-wrap gap-2">
        <div className="flex items-center space-x-2.5 sm:space-x-3 cursor-pointer shrink-0" onClick={() => gameState !== GameState.START && setShowResetConfirm(true)}>
          <ScaleLoaderLogo
            src={LOGO_URL}
            alt="Logo"
            showLabel={false}
            className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] shrink-0"
          />
          <h1 className="text-xl sm:text-2xl font-black tracking-tighter bw-text-contour whitespace-nowrap" style={{ color: '#2dd4bf' }}>1. Bundeswiega</h1>
        </div>
        <div className="flex items-center justify-end flex-wrap gap-1.5 sm:gap-2 min-w-0 max-w-full">
          {/* Host Spectator Presence während eines laufenden Spiels */}
          {activeGameId && gameState !== GameState.START && (
            <LiveSpectatorPresence
              gameId={activeGameId}
              currentUser={{
                id: supabaseUser?.id || '',
                username: supabaseUser?.user_metadata?.username || 'Host',
                avatarUrl: supabaseUser?.user_metadata?.avatar_url,
                title: userTitle
              }}
              isHost={true}
              darkMode={darkMode}
              className="mr-1"
            />
          )}
          {/* In-Game Toggle zum lokalen Stummschalten der Live-Emojis */}
          {gameState !== GameState.START && (
            <InGameEmojiToggle
              enabled={emojisEnabled}
              onToggle={toggleEmojisEnabled}
              darkMode={darkMode}
            />
          )}
          {gameState === GameState.START && (
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className={`px-2.5 sm:px-3.5 py-2 rounded-xl border-2 border-black font-bold text-xs flex items-center justify-center sm:gap-1.5 cursor-pointer shadow-sm transition-all active:scale-95 shrink-0 ${darkMode ? 'bg-slate-900/85 text-teal-300 hover:bg-slate-800' : 'bg-white/90 text-teal-800 hover:bg-white'}`}
              title="1. Bundeswiega teilen"
              aria-label="1. Bundeswiega teilen"
            >
              <i className="fas fa-share-alt"></i>
              <span className="hidden sm:inline">Teilen</span>
            </button>
          )}
          {gameState === GameState.START && (
            !isSignedIn ? (
              <div className="flex items-center flex-wrap justify-end gap-1.5 sm:gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(null); setShowAuthModal(true); }}
                  className={`px-3 sm:px-4 py-2 rounded-xl border-2 border-black font-bold text-xs sm:text-sm cursor-pointer transition-all active:scale-95 whitespace-nowrap ${darkMode ? 'bg-slate-900/85 text-teal-300 hover:bg-slate-800' : 'bg-white/90 text-slate-900 hover:bg-white'}`}
                >
                  Anmelden
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('register'); setAuthError(null); setShowAuthModal(true); }}
                  className="px-3 sm:px-4 py-2 rounded-xl text-white font-bold text-xs sm:text-sm cursor-pointer hover:opacity-80 transition-all active:scale-95 whitespace-nowrap"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  Registrieren
                </button>
              </div>
            ) : (
              <div className="flex items-center flex-wrap justify-end gap-1.5 sm:gap-2 min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileModal(true);
                    }}
                    className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 sm:gap-2 cursor-pointer hover:opacity-90 shadow transition-all w-fit min-w-0 max-w-[190px] sm:max-w-[260px]"
                    style={{ backgroundColor: BRAND_COLOR }}
                    title="Profil verwalten"
                  >
                    <PlayerAvatar
                      url={supabaseUser?.user_metadata?.avatar_url}
                      name={supabaseUser?.user_metadata?.username || 'Mein Profil'}
                      showPodium={false}
                      className="w-5 h-5 shrink-0"
                    />
                    <PlayerNameTag name={supabaseUser?.user_metadata?.username || 'Profil'} colorKey={userNameBgColor} glowKey={userNameGlow} className="px-1.5 py-0.5 w-fit max-w-[115px] sm:max-w-[175px]" />
                  {pendingRequests.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black animate-pulse shrink-0">
                      {pendingRequests.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Abmelden"
                  aria-label="Abmelden"
                  className={`px-3 py-2 rounded-xl border-2 border-black font-bold text-xs cursor-pointer transition-colors shrink-0 ${darkMode ? 'bg-slate-900/85 text-white hover:bg-slate-800' : 'bg-white/90 text-slate-900 hover:bg-white'}`}
                >
                  <i className="fas fa-sign-out-alt"></i>
                </button>
              </div>
            )
          )}
          {gameState === GameState.START && (
            <button
              type="button"
              onClick={() => setShowPushModal(true)}
              className={`p-2 rounded-full border-2 border-black cursor-pointer transition-colors shrink-0 ${darkMode ? 'bg-slate-900/85 text-teal-300 hover:bg-slate-800' : 'bg-white/90 text-teal-800 hover:bg-white'}`}
              title="Push-Benachrichtigungen verwalten"
              aria-label="Push-Benachrichtigungen verwalten"
            >
              <i className="fas fa-bell"></i>
            </button>
          )}
          <div className="flex items-center gap-1 shrink-0">
            {themePreference !== 'auto' && (
              <button
                type="button"
                onClick={() => setThemePreference('auto')}
                className={`px-2.5 py-1 rounded-full border-2 border-black text-[10px] font-bold uppercase cursor-pointer transition whitespace-nowrap ${darkMode ? 'bg-slate-900/85 text-white hover:bg-slate-800' : 'bg-white/90 text-slate-900 hover:bg-white'}`}
                title="Automatisches Tag/Nacht-Theme wiederherstellen"
              >
                Auto
              </button>
            )}
            <button
              type="button"
              onClick={() => setThemePreference(darkMode ? 'light' : 'dark')}
              className={`p-2 rounded-full border-2 border-black cursor-pointer transition-colors shrink-0 ${darkMode ? 'bg-slate-900/85 hover:bg-slate-800' : 'bg-white/90 hover:bg-white'}`}
              title={
                themePreference === 'auto'
                  ? 'Theme-Modus fest umschalten'
                  : `Aktuell fest (${darkMode ? 'Dunkel' : 'Hell'}) – zum Umschalten klicken`
              }
            >
              <i className={`fas ${darkMode ? 'fa-sun text-yellow-400' : 'fa-moon text-indigo-700'}`}></i>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-20 flex-1 flex flex-col items-center justify-center max-w-4xl w-full mx-auto pb-36 md:pb-12">
        {gameState === GameState.START && (
          <div className="text-center animate-in fade-in duration-700 w-full">
            <ScaleLoaderLogo
              src={LOGO_URL}
              alt="Bundeswiega Logo"
              className="w-56 h-56 sm:w-64 sm:h-64 mx-auto mb-8 sm:mb-12 drop-shadow-2xl"
            />
            <h1 className="text-3xl sm:text-5xl font-black mb-8 sm:mb-12 tracking-tighter uppercase bw-text-contour-lg px-2 whitespace-nowrap" style={{ color: '#2dd4bf' }}>1. Bundeswiega</h1>
            <div className="flex flex-col space-y-3 w-full max-w-sm sm:max-w-md mx-auto px-4">
              {/* 1. OBERER BEREICH: 2 Spalten (Links: Standardspiel hochkant, Rechts: 1 gegen 1 oben, Speedwiegen Mitte, Teamwiegen unten) */}
              <div className="grid grid-cols-2 gap-3 w-full">
                {/* Links: Große vertikale Kachel "Standardspiel starten" */}
                <button
                  onClick={startGame}
                  className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl shadow-xl active:scale-95 transition-transform text-white font-black text-center cursor-pointer min-h-[168px] sm:min-h-[192px] h-full border-2 border-black"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  <div className="bw-no-box-contour w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 flex items-center justify-center mb-2.5 sm:mb-3 shadow-inner">
                    <i className="fas fa-play text-xl sm:text-2xl text-white ml-0.5"></i>
                  </div>
                  <span className="text-base sm:text-xl leading-tight font-extrabold tracking-tight">
                    Standardspiel<br />starten
                  </span>
                </button>

                {/* Rechts: Drei übereinanderliegende Kacheln (1. 1 gegen 1, 2. Speedwiegen, 3. Teamwiegen) */}
                <div className="flex flex-col gap-2.5 h-full">
                  {/* 1. Oberste Kachel: 1 gegen 1 (nur für eingeloggte Spieler) */}
                  <button
                    type="button"
                    id="btn-duel-mode"
                    onClick={() => {
                      if (!isSignedIn) {
                        setAuthMode('login');
                        setAuthError(null);
                        setShowAuthModal(true);
                        return;
                      }
                      setShowDuelModal(true);
                    }}
                    className={`flex-1 flex items-center justify-center space-x-2 px-3 py-2.5 rounded-2xl shadow-lg active:scale-95 transition-transform text-white font-bold text-sm sm:text-base cursor-pointer relative ${
                      !isSignedIn ? 'opacity-75' : ''
                    }`}
                    style={{ backgroundColor: DARK_GRAY }}
                    title={!isSignedIn ? 'Anmelden erforderlich für 1 gegen 1' : '1 gegen 1 Live-Duell starten oder beitreten'}
                  >
                    <span className="text-base sm:text-lg leading-none">{GAME_MODE_META.duel.emoji}</span>
                    <span className="font-extrabold">1 gegen 1</span>
                    {!isSignedIn && (
                      <i className="fas fa-lock text-[10px] opacity-80 ml-0.5" aria-hidden="true"></i>
                    )}
                  </button>

                  {/* 2. Mittlere Kachel: Speedwiegen */}
                  <button
                    onClick={startSpeedwiegen}
                    className="flex-1 flex items-center justify-center space-x-2 px-3 py-2.5 rounded-2xl shadow-lg active:scale-95 transition-transform text-white font-bold text-sm sm:text-base cursor-pointer"
                    style={{ backgroundColor: DARK_GRAY }}
                  >
                    <span className="text-base sm:text-lg leading-none">{GAME_MODE_META.speed.emoji}</span>
                    <span className="font-extrabold">Speedwiegen</span>
                  </button>

                  {/* 3. Untere Kachel: Teamwiegen */}
                  <button
                    onClick={startTeamwiegen}
                    className="flex-1 flex items-center justify-center space-x-2 px-3 py-2.5 rounded-2xl shadow-lg active:scale-95 transition-transform text-white font-bold text-sm sm:text-base cursor-pointer"
                    style={{ backgroundColor: DARK_GRAY }}
                  >
                    <span className="text-base sm:text-lg leading-none">{GAME_MODE_META.team.emoji}</span>
                    <span className="font-extrabold">Teamwiegen</span>
                  </button>
                </div>
              </div>

              {/* 2. MITTLERER BEREICH: Volle Breite ("Turnier spielen") */}
              <button
                onClick={() => { setShowTournamentOverview(true); fetchTournamentsList(); }}
                className="w-full text-white font-extrabold py-3.5 sm:py-4 px-6 rounded-2xl shadow-xl active:scale-95 text-base sm:text-lg flex items-center justify-center space-x-2.5 cursor-pointer transition-transform"
                style={{ backgroundColor: '#238183' }}
              >
                <i className="fas fa-trophy text-amber-300 text-lg sm:text-xl"></i>
                <span>Turnier spielen</span>
              </button>

              {/* 3. ZWEISPALTIGER BEREICH: Championswiegtabelle & Livestream nebeneinander (nur bei eingeloggten Accounts sichtbar) */}
              {isSignedIn && (
                <div className="grid grid-cols-2 gap-3 w-full">
                  {/* Links: Championswiegtabelle */}
                  <div className="relative h-full">
                    {/* Animierte Sternchen für Glitzer-Effekt */}
                    <div className="absolute inset-0 pointer-events-none overflow-visible">
                      <span className="absolute -top-1.5 -left-1.5 text-white text-xs animate-twinkle" style={{ animationDuration: '1.8s', animationDelay: '0s' }}>✦</span>
                      <span className="absolute -top-2.5 -right-1.5 text-yellow-200 text-sm animate-twinkle" style={{ animationDuration: '2.3s', animationDelay: '0.4s' }}>✨</span>
                      <span className="absolute -bottom-1.5 -left-1.5 text-white text-xs animate-twinkle" style={{ animationDuration: '1.5s', animationDelay: '0.8s' }}>✨</span>
                      <span className="absolute -bottom-2 -right-1.5 text-yellow-100 text-xs animate-twinkle" style={{ animationDuration: '2.1s', animationDelay: '0.2s' }}>✦</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRecords(true);
                        fetchRecords();
                      }}
                      className="w-full h-full flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl shadow-lg active:scale-95 transition-transform text-white relative z-10 cursor-pointer min-h-[100px] sm:min-h-[110px]"
                      style={{ backgroundColor: GOLD_COLOR }}
                    >
                      <i className="fas fa-trophy text-amber-300 text-2xl sm:text-3xl mb-1.5 drop-shadow-sm"></i>
                      <span className="text-xs sm:text-sm md:text-base font-extrabold leading-tight text-center tracking-tight">
                        Championswieg-<br />tabelle
                      </span>
                    </button>
                  </div>

                  {/* Rechts: Geteilte Kachel (Livestream + Spiel fortsetzen) */}
                  <div className="flex flex-col gap-2.5 h-full min-h-[100px] sm:min-h-[110px]">
                    <button
                      type="button"
                      id="btn-spectator-mode"
                      onClick={() => {
                        setShowLiveGamesModal(true);
                      }}
                      className="flex-1 flex items-center justify-center space-x-2 px-3 py-2.5 rounded-2xl shadow-lg active:scale-95 transition-transform text-white font-extrabold text-xs sm:text-sm cursor-pointer relative overflow-hidden"
                      style={{ backgroundColor: '#DC2626' }}
                    >
                      <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                      </span>
                      <i className="fas fa-satellite-dish text-red-100 text-sm sm:text-base"></i>
                      <span>Livestream</span>
                      {activeFriendsGamesCount > 0 && (
                        <span className="bg-white text-red-600 text-[11px] px-1.5 py-0.5 rounded-full font-black animate-pulse shadow-sm">
                          {activeFriendsGamesCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      id="btn-resume-game"
                      disabled={resumableGames.length === 0}
                      onClick={() => {
                        if (resumableGames.length === 0) return;
                        void refreshResumableGames();
                        setShowResumeGameModal(true);
                      }}
                      className={`flex-1 flex items-center justify-center space-x-2 px-3 py-2.5 rounded-2xl shadow-lg transition-all text-xs sm:text-sm font-extrabold ${
                        resumableGames.length > 0
                          ? 'text-white active:scale-95 cursor-pointer bg-teal-600 hover:bg-teal-500'
                          : 'text-white/50 bg-slate-600/50 cursor-not-allowed'
                      }`}
                      title={
                        resumableGames.length > 0
                          ? `${resumableGames.length} laufende(s) Spiel(e) fortsetzen`
                          : 'Keine eigenen fortsetzbaren Spiele vorhanden'
                      }
                    >
                      <i className="fas fa-play-circle text-sm sm:text-base"></i>
                      <span>Spiel fortsetzen</span>
                      {resumableGames.length > 0 && (
                        <span className="bg-white text-teal-700 text-[11px] px-1.5 py-0.5 rounded-full font-black shadow-sm">
                          {resumableGames.length}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* 4. UNTERER BEREICH: Volle Breite ("Regeln", ggf. Admin, "App auf Handy installieren") */}
              {/* Regeln */}
              <button
                onClick={() => setShowRules(true)}
                className="w-full text-white font-extrabold py-3.5 sm:py-4 px-6 rounded-2xl shadow-lg active:scale-95 flex items-center justify-center space-x-2 cursor-pointer transition-transform text-base sm:text-lg"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                <i className="fas fa-book text-lg sm:text-xl"></i>
                <span>Regeln</span>
              </button>

              {hasAdminPanelAccess && (
                <button
                  onClick={openAdminPanel}
                  className="w-full text-white font-bold py-3.5 sm:py-4 rounded-2xl shadow-lg active:scale-95 flex items-center justify-center space-x-2 cursor-pointer transition-transform text-sm sm:text-base"
                  style={{ backgroundColor: isAdmin ? '#DC2626' : '#0891B2' }}
                >
                  <i className={isAdmin ? 'fas fa-shield-alt' : 'fas fa-flask'}></i>
                  <span>{isAdmin ? '👑 Admin Panel' : '🧪 Test & Admin Panel'}</span>
                </button>
              )}

              {/* App auf Handy installieren (am ganz unteren Ende) */}
              {!isAppInstalled && gameState === GameState.START && (
                <div className="w-full pt-1">
                  <button
                    onClick={() => {
                      if (isAndroid && deferredPrompt) {
                        handleInstallAndroid();
                      } else {
                        setShowInstallModal(true);
                      }
                    }}
                    className={`w-full py-3.5 rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center space-x-2 border-2 border-black transition-all active:scale-95 cursor-pointer shadow-lg ${darkMode ? 'bg-slate-900/85 text-teal-300 hover:bg-slate-800' : 'bg-white/90 text-slate-900 hover:bg-white'}`}
                  >
                    <i className="fas fa-download"></i>
                    <span>📱 App auf Handy installieren</span>
                  </button>
                </div>
              )}

              {/* Bereits installiert – kleiner Hinweis */}
              {isAppInstalled && gameState === GameState.START && (
                <p className="text-center text-xs font-bold text-white bw-text-contour mt-4">
                  ✅ App ist installiert
                </p>
              )}
            </div>

            {/* Floating Banner für neue Besucher */}
            {showInstallBanner && !isAppInstalled && gameState === GameState.START && (
              <div className="fixed bottom-4 left-4 right-4 z-[800] max-w-md mx-auto animate-slide-up">
                <div className={`rounded-2xl p-4 shadow-2xl border flex items-center justify-between space-x-3 ${
                  darkMode
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-white border-gray-200 text-slate-900'
                }`}>
                  <div className="flex items-center space-x-3 text-left">
                    <img src="/icons/Bundeswiega_192x192.png" className="w-10 h-10 rounded-xl flex-shrink-0 object-contain bg-slate-900/30 p-1" alt="Logo" />
                    <div>
                      <p className="font-black text-sm">Als App installieren</p>
                      <p className="text-xs opacity-60">Schneller Zugriff vom Homescreen</p>
                    </div>
                  </div>
                  <div className="flex space-x-2 flex-shrink-0">
                    <button
                      onClick={() => {
                        setShowInstallBanner(false);
                        localStorage.setItem('installBannerShown', 'true');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold opacity-50 hover:opacity-100 cursor-pointer"
                    >
                      Später
                    </button>
                    <button
                      onClick={() => {
                        setShowInstallBanner(false);
                        localStorage.setItem('installBannerShown', 'true');
                        if (isAndroid && deferredPrompt) {
                          handleInstallAndroid();
                        } else {
                          setShowInstallModal(true);
                        }
                      }}
                      className="px-4 py-2 rounded-xl text-white text-xs font-black active:scale-95 cursor-pointer shadow-md"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      Installieren
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PLAYER_COUNT SCREEN */}
        {gameState === GameState.PLAYER_COUNT && (
          <div className="p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-md text-center">
            <h2 className="text-2xl font-black mb-8">Spieleranzahl</h2>
            <select value={Math.max(3, playerCount)} onChange={e => setPlayerCount(Math.max(3, parseInt(e.target.value)))} className="w-full p-4 rounded-xl border-2 mb-8 bg-transparent font-bold text-center" style={{ borderColor: BRAND_COLOR }}>
              {[3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n} Spieler</option>)}
            </select>
            <div className="flex flex-col space-y-4 items-center justify-center mb-8">
              <div className="flex items-center space-x-2">
                <div className="relative inline-block w-10 h-6">
                  <input type="checkbox" id="sm-count" checked={isShortMode} onChange={e => setIsShortMode(e.target.checked)} className="opacity-0 w-0 h-0" />
                  <label htmlFor="sm-count" className={`absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-colors ${isShortMode ? '' : 'bg-gray-400'}`} style={{ backgroundColor: isShortMode ? BRAND_COLOR : undefined }}>
                    <span className={`absolute left-1 bottom-1 bg-white w-4 h-4 rounded-full transition-transform ${isShortMode ? 'translate-x-4' : ''}`}></span>
                  </label>
                </div>
                <label htmlFor="sm-count" className="font-bold text-sm select-none">0,33 L Modus</label>
                <button onClick={() => setShowModeInfo(true)} className="w-6 h-6 rounded-full border border-gray-500 text-xs flex items-center justify-center text-gray-500"><i className="fas fa-question"></i></button>
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative inline-block w-10 h-6">
                  <input type="checkbox" id="tournament-switch" checked={tournamentMode} onChange={e => setTournamentMode(e.target.checked)} className="opacity-0 w-0 h-0" />
                  <label htmlFor="tournament-switch" className={`absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-colors ${tournamentMode ? '' : 'bg-gray-400'}`} style={{ backgroundColor: tournamentMode ? BRAND_COLOR : undefined }}>
                    <span className={`absolute left-1 bottom-1 bg-white w-4 h-4 rounded-full transition-transform ${tournamentMode ? 'translate-x-4' : ''}`}></span>
                  </label>
                </div>
                <label htmlFor="tournament-switch" className="font-bold text-sm select-none">Turnier Modus</label>
                <button onClick={() => setShowTournamentInfo(true)} className="w-6 h-6 rounded-full border border-gray-500 text-xs flex items-center justify-center text-gray-500"><i className="fas fa-question"></i></button>
              </div>

              {/* World of Wiegen (Wiegen forever) Toggle */}
              <div className="flex flex-col items-center space-y-2 w-full pt-2 border-t border-gray-500/20">
                <div className="flex items-center space-x-2">
                  <div className="relative inline-block w-10 h-6">
                    <input
                      type="checkbox"
                      id="wow-switch"
                      checked={worldOfWiegenEnabled}
                      onChange={e => {
                        const isChecked = e.target.checked;
                        setWorldOfWiegenEnabled(isChecked);
                        if (isChecked) {
                          playWorldOfWiegenSound();
                        }
                      }}
                      className="opacity-0 w-0 h-0"
                    />
                    <label
                      htmlFor="wow-switch"
                      className={`absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-colors ${
                        worldOfWiegenEnabled ? '' : 'bg-gray-400'
                      }`}
                      style={{ backgroundColor: worldOfWiegenEnabled ? '#D97706' : undefined }}
                    >
                      <span
                        className={`absolute left-1 bottom-1 bg-white w-4 h-4 rounded-full transition-transform ${
                          worldOfWiegenEnabled ? 'translate-x-4' : ''
                        }`}
                      ></span>
                    </label>
                  </div>
                  <label htmlFor="wow-switch" className="font-bold text-sm select-none flex items-center space-x-1.5 cursor-pointer">
                    <span className="text-amber-500">⚔️</span>
                    <span>World of Wiegen (Wiegen forever)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowWorldOfWiegenInfo(true)}
                    title="Aktiviert Nebenquests, Trink-Regeländerungen, Minigames & chaotische Gruppeneffekte! WICHTIG: Sämtliche Quests & Effekte dienen der Unterhaltung und beeinflussen NIEMALS die reguläre Wertung (Points / Pre-Average / Highscores) des Spiels!"
                    className="w-6 h-6 rounded-full border border-gray-500 text-xs flex items-center justify-center text-gray-500 hover:text-amber-500 hover:border-amber-500 transition-colors cursor-pointer"
                  >
                    <i className="fas fa-question"></i>
                  </button>
                </div>

                {worldOfWiegenEnabled && (
                  <div className="flex flex-col items-center justify-center pt-1.5 animate-in fade-in duration-200 text-center space-y-1.5 max-w-sm">
                    <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      <span>🎲</span>
                      <span>Individuelle Quest-Wahl pro Spieler</span>
                    </div>
                    <p className="text-[11px] opacity-80 leading-relaxed font-semibold">
                      Bei Vergabe wählt jeder Spieler zuerst seinen Schwierigkeitsgrad: <br />
                      <span className="text-teal-600 dark:text-teal-400 font-black">🤝 Kreiswiega</span> (leichter, Gemeinschaft) oder <span className="text-amber-600 dark:text-amber-400 font-black">👑 Championswieg</span> (schwerer, Machtvorteile).
                    </p>
                  </div>
                )}
              </div>
              {/* Automatische Waage (nur sichtbar bei kompatiblen Browsern) */}
              {scale.isSupported && (
                <div className="w-full pt-2 border-t border-gray-500/20">
                  <ScaleSettingsToggle
                    isSupported={scale.isSupported}
                    enabled={scale.scaleEnabledInGame}
                    onChange={scale.setScaleEnabledInGame}
                    darkMode={darkMode}
                  />
                </div>
              )}
            </div>
            <button onClick={handlePlayerCountConfirm} className="w-full text-white font-bold py-4 rounded-2xl active:scale-95 shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Namen eingeben</button>
          </div>
        )}

        {/* PLAYER_NAMES SCREEN */}
        {gameState === GameState.PLAYER_NAMES && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-xl pb-8">
            <h2 className="text-2xl font-black mb-8 text-center">Spielernamen</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              {players.map((p, i) => (
                <div key={p.id} className="flex flex-col space-y-2 p-3 rounded-2xl border bg-black/5 dark:bg-white/5 border-gray-500/20">
                  <NameAutocompleteInput
                    value={p.name}
                    onChange={val => handlePlayerNameInputChange(p.id, val)}
                    onSelectSuggestion={item => assignAccountToPlayer(p.id, item.id)}
                    suggestions={getUserNameSuggestions(playerAccountLinks[p.id]?.userId)}
                    placeholder={`Spieler ${i+1} (Gast)`}
                    className={`w-full p-3 rounded-xl border-2 bg-transparent font-bold ${darkMode ? 'text-white border-white/20' : 'text-black border-black/20'}`}
                    style={{ borderColor: p.name ? BRAND_COLOR : '' }}
                    darkMode={darkMode}
                    hideWhenExactMatch={Boolean(playerAccountLinks[p.id])}
                  />
                  {!playerAccountLinks[p.id] ? (
                    <div className="flex space-x-2">
                      <button
                        type="button"
                        onClick={() => startQrScanner(p.id)}
                        className="flex-1 py-2 rounded-xl border-2 font-bold text-xs flex items-center justify-center space-x-1 cursor-pointer hover:opacity-80 transition-all"
                        style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
                      >
                        <i className="fas fa-qrcode"></i>
                        <span>QR scannen</span>
                      </button>

                      <select
                        value=""
                        onChange={e => assignAccountToPlayer(p.id, e.target.value)}
                        className={`flex-1 py-2 px-2 rounded-xl border-2 bg-transparent font-bold text-xs cursor-pointer ${darkMode ? 'text-white border-white/20 bg-slate-900' : 'text-black border-black/20 bg-white'}`}
                      >
                        <option value="">Account wählen...</option>
                        {(() => {
                          const accounts = getAvailableAccountsForDropdown(playerAccountLinks[p.id]?.userId);
                          const friendUserIds = new Set(friends.map(f => f.id));
                          const friendsList = accounts.filter(u => friendUserIds.has(u.id));
                          const othersList = accounts.filter(u => !friendUserIds.has(u.id));

                          if (friendsList.length > 0) {
                            return (
                              <>
                                <optgroup label="⭐ Freunde">
                                  {friendsList.map(u => (
                                    <option key={u.id} value={u.id}>
                                      ⭐ {u.name}
                                    </option>
                                  ))}
                                </optgroup>
                                {othersList.length > 0 && (
                                  <optgroup label="Weitere Accounts">
                                    {othersList.map(u => (
                                      <option key={u.id} value={u.id}>
                                        {u.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </>
                            );
                          }

                          return accounts.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ));
                        })()}
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2 text-xs text-emerald-500 font-bold p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                      <i className="fas fa-check-circle"></i>
                      <span className="truncate">Verknüpft mit: {playerAccountLinks[p.id].userName}</span>
                      <button type="button" onClick={() => unlinkAccount(p.id)} className="text-red-400 ml-auto hover:text-red-500 font-bold cursor-pointer px-1">✕</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={handlePlayerNamesConfirm} className="w-full text-white font-bold py-4 rounded-2xl active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Startgewichte</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={handlePlayerNamesConfirm} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Startgewichte</button>
          </div>
          </>
        )}

        {/* START_WEIGHTS SCREEN */}
        {gameState === GameState.START_WEIGHTS && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-xl pb-8">
            <h2 className="text-2xl font-black mb-6 text-center">Startgewichte (g)</h2>
            <ScaleBar scale={scale} targetLabel={scaleTargetLabel} darkMode={darkMode} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {players.map((p, i) => {
                const isScaleTarget = scale.isSupported && scale.scaleEnabledInGame && scale.activeTarget?.phase === 'start' && scale.activeTarget.playerIndex === i;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (scale.scaleEnabledInGame) {
                        scale.setActiveTarget({ phase: 'start', playerIndex: i });
                      }
                    }}
                    className={`relative rounded-xl p-2 transition-all ${
                      scale.scaleEnabledInGame ? 'cursor-pointer' : ''
                    } ${
                      isScaleTarget
                        ? darkMode
                          ? 'bg-teal-500/15 ring-2 ring-teal-400/70'
                          : 'bg-teal-50 ring-2 ring-teal-500/70'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-[10px] font-bold opacity-60 uppercase truncate">{p.name}</label>
                      {isScaleTarget && (
                        <span className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-300 shrink-0">⚖️ Ziel</span>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      max="999"
                      value={tempWeights[i]}
                      onFocus={() => {
                        isScaleManualInputFocusedRef.current = true;
                        if (scale.scaleEnabledInGame) {
                          scale.setActiveTarget({ phase: 'start', playerIndex: i });
                        }
                      }}
                      onBlur={() => {
                        isScaleManualInputFocusedRef.current = false;
                      }}
                      onChange={e => {
                        const nw = [...tempWeights];
                        nw[i] = e.target.value.slice(0, 3);
                        setTempWeights(nw);
                      }}
                      className={`w-full p-2 rounded-lg border-2 bg-transparent font-bold tabular-nums ${darkMode ? 'text-white border-white/20' : 'text-black border-black/20'}`}
                      style={{ borderColor: tempWeights[i] ? BRAND_COLOR : '' }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={onWeightsSubmit} className="w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Zielgewicht festlegen</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={onWeightsSubmit} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Zielgewicht festlegen</button>
          </div>
          </>
        )}

        {/* ROUND_TARGET SCREEN */}
        {gameState === GameState.ROUND_TARGET && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-md text-center pb-8">
            <h2 className="text-3xl font-black mb-4">Zielgewicht</h2>

            {(() => {
              const activePlayers = players.filter(p => !p.isDisqualified);
              const currentAnnouncer = activePlayers.length > 0 ? activePlayers[announcingPlayerIndex % activePlayers.length] : null;
              if (!currentAnnouncer) return null;
              const announcerAccount = playerAccountLinks?.[currentAnnouncer.id];
              const announcerAvatar = currentAnnouncer.imageUrl || announcerAccount?.imageUrl;
              const announcerTitle = (getPlayerTitle ? (getPlayerTitle(currentAnnouncer.id, currentAnnouncer) || getPlayerTitle(currentAnnouncer.name, currentAnnouncer)) : undefined) || currentAnnouncer.title || undefined;
              const pIdx = players.indexOf(currentAnnouncer);
              const col = PLAYER_COLORS[(pIdx >= 0 ? pIdx : 0) % PLAYER_COLORS.length];

              return (
                <div className="mb-6 p-3.5 rounded-2xl border-2 font-black text-sm flex flex-col items-center justify-center space-y-2 shadow-sm" style={{ borderColor: BRAND_COLOR, backgroundColor: `${BRAND_COLOR}12` }}>
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <PlayerAvatar
                      url={announcerAvatar}
                      name={currentAnnouncer.name}
                      className="w-8 h-8 border-2 shadow-sm"
                      style={{ borderColor: col }}
                    />
                    <PlayerNameTag name={currentAnnouncer.name} colorKey={getPlayerNameBgColor(currentAnnouncer.id, currentAnnouncer)} className="text-base font-black px-2 py-0.5" />
                    <PlayerTitleBadge title={announcerTitle} size="sm" />
                  </div>
                  <span className="text-xs opacity-75 font-semibold">🎙️ sagt das Zielgewicht an</span>
                </div>
              );
            })()}

            <p className="text-xs font-bold opacity-40 uppercase tracking-widest mb-4">Aktuelle Füllstände</p>
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {players.map(p => (
                <div key={p.id} className={`flex justify-between p-2 rounded-xl ${darkMode ? 'bg-white/10' : 'bg-black/10'} text-[10px] md:text-xs`}>
                  <span>{p.name}</span>
                  <span className="font-black">{p.isDisqualified ? '❌' : (rounds.length === 0 ? p.startWeight : rounds[rounds.length-1].results[p.id]) + 'g'}</span>
                </div>
              ))}
            </div>
            {(() => {
              const act = players.filter(p => !p.isDisqualified).map(p => rounds.length === 0 ? p.startWeight : rounds[rounds.length-1].results[p.id]);
              const range = getTargetRange(act);
              return (
                <div className="mb-6">
                  <p className="text-xs opacity-50 mb-2">Gültiger Bereich: {Math.round(range.min)}g - {Math.round(range.max)}g</p>
                  <input type="number" min="0" max="999" value={nextTargetInput} onChange={e => setNextTargetInput(e.target.value.slice(0, 3))} className={`w-full p-4 rounded-xl border-4 text-center font-black text-4xl bg-transparent ${darkMode ? 'text-white border-white/20' : 'text-black border-black/20'}`} style={{ borderColor: BRAND_COLOR }} placeholder="?" />
                </div>
              );
            })()}
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={() => handleTargetWeightConfirm()} className="w-full max-w-md text-white font-bold py-4 md:py-5 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Bestätigen</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={() => handleTargetWeightConfirm()} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Bestätigen</button>
          </div>
          </>
        )}

        {/* GAMEPLAY SCREEN */}
        {gameState === GameState.GAMEPLAY && (
          <div className="w-full space-y-4 animate-in fade-in pb-40 flex flex-col items-center">
             <h2 className="text-2xl font-black uppercase text-center bw-text-contour" style={{ color: '#2dd4bf' }}>Runde {rounds.length}</h2>
             <div className="w-full max-w-2xl">
               <ScaleBar scale={scale} targetLabel={scaleTargetLabel} darkMode={darkMode} />
             </div>
             <GameTable 
               showInputs={true} 
               players={players} 
               rounds={rounds} 
               darkMode={darkMode} 
               currentRoundResults={currentRoundResults} 
               setCurrentRoundResults={setCurrentRoundResults} 
               playerAccountLinks={playerAccountLinks}
               getPlayerTitle={getPlayerTitle}
               getPlayerNameBgColor={getPlayerNameBgColor}
               getPlayerNameGlow={getPlayerNameGlow}
               getPlayerAvatarFrame={getPlayerAvatarFrame}
               getPlayerColumnTheme={getPlayerColumnTheme}
               worldOfWiegenActive={worldOfWiegenEnabled}
               activeQuests={activeQuests}
               activeEffects={activeEffects}
               onOpenQuestlog={() => setShowWorldOfWiegenQuestlog(true)}
               scaleActivePlayerIndex={scale.isSupported && scale.scaleEnabledInGame && scale.activeTarget?.phase === 'round' ? scale.activeTarget.playerIndex : null}
               onSelectScaleTargetPlayer={scale.scaleEnabledInGame ? (idx) => scale.setActiveTarget({ phase: 'round', playerIndex: idx }) : undefined}
               onScaleInputFocusChange={(focused) => { isScaleManualInputFocusedRef.current = focused; }}
               weightSources={currentRoundWeightSources}
               onManualWeightChange={handleManualRoundWeightChange}
               onClearPlayerWeight={handleClearPlayerWeight}
             />
             <div className="w-full sm:static fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-0 sm:pt-2 flex justify-center pointer-events-none sm:pointer-events-auto">
               <button onClick={() => handleNextRound(false)} className="pointer-events-auto w-full max-w-sm text-white font-black py-4 md:py-5 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Runde auswerten</button>
             </div>
          </div>
        )}

        {/* TEAM SETUP SCREENS */}
        {gameState === GameState.TEAM_SETUP && (
          <div className="p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-md text-center">
            <h2 className="text-2xl font-black mb-8">Teamwiegen Setup</h2>
            <div className="mb-8">
              <label className="block text-sm font-bold opacity-50 uppercase mb-2">Anzahl Teams</label>
              <select value={teamCount} onChange={e => setTeamCount(parseInt(e.target.value))} className="w-full p-3 rounded-xl border-2 bg-transparent font-bold text-center" style={{ borderColor: BRAND_COLOR }}>
                {[2,3,4,5].map(n => <option key={n} value={n}>{n} Teams</option>)}
              </select>
            </div>
            <div className="space-y-4 mb-8">
              {Array.from({ length: teamCount }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="font-bold">Team {i+1} Größe:</span>
                  <select value={teamSizes[i+1] || 2} onChange={e => setTeamSizes({...teamSizes, [i+1]: parseInt(e.target.value)})} className="p-2 rounded-lg border bg-transparent font-bold">
                    {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} Pers.</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex flex-col items-center space-y-4 mb-8">
              <div className="flex items-center justify-center space-x-4">
                <div className="flex items-center space-x-2">
                  <div className="relative inline-block w-10 h-6">
                    <input type="checkbox" id="team-sm-count" checked={isShortMode} onChange={e => setIsShortMode(e.target.checked)} className="opacity-0 w-0 h-0" />
                    <label htmlFor="team-sm-count" className={`absolute cursor-pointer top-0 left-0 right-0 bottom-0 rounded-full transition-colors ${isShortMode ? '' : 'bg-gray-400'}`} style={{ backgroundColor: isShortMode ? BRAND_COLOR : undefined }}>
                      <span className={`absolute left-1 bottom-1 bg-white w-4 h-4 rounded-full transition-transform ${isShortMode ? 'translate-x-4' : ''}`}></span>
                    </label>
                  </div>
                  <label htmlFor="team-sm-count" className="font-bold text-sm">0,33 L Modus</label>
                </div>
                <button onClick={() => setShowModeInfo(true)} className="w-6 h-6 rounded-full border border-gray-500 text-xs flex items-center justify-center text-gray-500"><i className="fas fa-question"></i></button>
              </div>
              {scale.isSupported && (
                <div className="w-full pt-2 border-t border-gray-500/20">
                  <ScaleSettingsToggle
                    isSupported={scale.isSupported}
                    enabled={scale.scaleEnabledInGame}
                    onChange={scale.setScaleEnabledInGame}
                    darkMode={darkMode}
                  />
                </div>
              )}
            </div>
            <button onClick={handleTeamSetupConfirm} className="w-full text-white font-bold py-4 rounded-2xl shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Teams benennen</button>
          </div>
        )}

        {gameState === GameState.TEAM_NAMES && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-2xl pb-8">
            <h2 className="text-2xl font-black mb-8 text-center">Team- & Spielernamen</h2>
            <div className="space-y-8">
              {teams.map((t, tIdx) => (
                <div key={t.id} className="p-4 rounded-2xl bg-black/10 border-l-4" style={{ borderColor: PLAYER_COLORS[tIdx % PLAYER_COLORS.length] }}>
                  <div className="mb-4">
                    <NameAutocompleteInput
                      value={t.name}
                      onChange={val => setTeams(teams.map(x => x.id === t.id ? { ...x, name: val } : x))}
                      onSelectSuggestion={item => setTeams(prev => prev.map(x => x.id === t.id ? { ...x, name: item.name } : x))}
                      suggestions={savedTeamNameSuggestions}
                      className="w-full text-xl font-black bg-transparent border-b border-white/20 placeholder:text-gray-400 placeholder:font-bold"
                      placeholder={`z.B. Team ${tIdx + 1}`}
                      darkMode={darkMode}
                      hideWhenExactMatch={true}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {t.playerIds.map(pid => {
                      const p = players.find(px => px.id === pid);
                      return (
                        <div key={pid} className="flex flex-col space-y-2 p-3 rounded-2xl border bg-black/5 dark:bg-white/5 border-gray-500/20">
                          <NameAutocompleteInput
                            value={p?.name || ''}
                            onChange={val => handleTeamMemberNameInputChange(pid, val)}
                            onSelectSuggestion={item => assignAccountToTeamMember(t.id, pid, item.id)}
                            suggestions={getUserNameSuggestions(teamMemberAccountLinks[pid]?.userId)}
                            className="w-full p-2.5 rounded-xl border-2 bg-transparent font-bold text-sm"
                            placeholder="Spieler Name (Gast)"
                            style={{ borderColor: p?.name ? BRAND_COLOR : '' }}
                            darkMode={darkMode}
                            hideWhenExactMatch={Boolean(teamMemberAccountLinks[pid])}
                          />
                          {!teamMemberAccountLinks[pid] ? (
                            <div className="flex space-x-2">
                              <button
                                type="button"
                                onClick={() => startQrScanner(pid)}
                                className="flex-1 py-1.5 rounded-xl border-2 font-bold text-[11px] flex items-center justify-center space-x-1 cursor-pointer hover:opacity-80 transition-all"
                                style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
                              >
                                <i className="fas fa-qrcode"></i>
                                <span>QR</span>
                              </button>
                              <select
                                value=""
                                onChange={e => assignAccountToTeamMember(t.id, pid, e.target.value)}
                                className={`flex-1 py-1.5 px-2 rounded-xl border-2 bg-transparent font-bold text-[11px] cursor-pointer ${darkMode ? 'text-white border-white/20 bg-slate-900' : 'text-black border-black/20 bg-white'}`}
                              >
                                <option value="">Account...</option>
                                {(() => {
                                  const accounts = getAvailableAccountsForDropdown(teamMemberAccountLinks[pid]?.userId);
                                  const friendUserIds = new Set(friends.map(f => f.id));
                                  const friendsList = accounts.filter(u => friendUserIds.has(u.id));
                                  const othersList = accounts.filter(u => !friendUserIds.has(u.id));

                                  if (friendsList.length > 0) {
                                    return (
                                      <>
                                        <optgroup label="⭐ Freunde">
                                          {friendsList.map(u => (
                                            <option key={u.id} value={u.id}>
                                              ⭐ {u.name}
                                            </option>
                                          ))}
                                        </optgroup>
                                        {othersList.length > 0 && (
                                          <optgroup label="Weitere Accounts">
                                            {othersList.map(u => (
                                              <option key={u.id} value={u.id}>
                                                {u.name}
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                      </>
                                    );
                                  }

                                  return accounts.map(u => (
                                    <option key={u.id} value={u.id}>
                                      {u.name}
                                    </option>
                                  ));
                                })()}
                              </select>
                            </div>
                          ) : (
                            <div className="flex items-center space-x-1 text-[11px] text-emerald-500 font-bold p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                              <i className="fas fa-check-circle"></i>
                              <span className="truncate">{teamMemberAccountLinks[pid].userName}</span>
                              <button type="button" onClick={() => unlinkTeamMemberAccount(pid)} className="text-red-400 ml-auto hover:text-red-500 font-bold cursor-pointer px-1">✕</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden sm:flex w-full sm:mt-8 justify-center">
              <button onClick={handleTeamNamesConfirm} className="w-full text-white font-bold py-4 rounded-2xl shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Startgewichte</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={handleTeamNamesConfirm} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Startgewichte</button>
          </div>
          </>
        )}

        {gameState === GameState.TEAM_START_WEIGHTS && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-2xl pb-8">
            <h2 className="text-2xl font-black mb-8 text-center">Team-Startgewichte</h2>
            <ScaleBar scale={scale} targetLabel={scaleTargetLabel} darkMode={darkMode} />
            <div className="space-y-6">
              {teams.map((t, tIdx) => (
                <div key={t.id} className="p-4 rounded-2xl bg-black/10">
                  <h3 className="font-black text-sm uppercase opacity-50 mb-3" style={{ color: PLAYER_COLORS[tIdx % PLAYER_COLORS.length] }}>{t.name}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {t.playerIds.map(pid => {
                      const p = players.find(px => px.id === pid)!;
                      const pGlobalIdx = players.indexOf(p);
                      const isScaleTarget = scale.isSupported && scale.scaleEnabledInGame && scale.activeTarget?.phase === 'start' && scale.activeTarget.playerIndex === pGlobalIdx;
                      return (
                        <div
                          key={pid}
                          onClick={() => {
                            if (scale.scaleEnabledInGame && pGlobalIdx >= 0) {
                              scale.setActiveTarget({ phase: 'start', playerIndex: pGlobalIdx });
                            }
                          }}
                          className={`rounded-xl p-2 transition-all ${
                            isScaleTarget
                              ? darkMode
                                ? 'bg-teal-500/15 ring-2 ring-teal-400/70'
                                : 'bg-teal-50 ring-2 ring-teal-500/70'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="text-[10px] font-bold opacity-60 truncate">{p.name}</label>
                            {isScaleTarget && (
                              <span className="text-[9px] font-black uppercase text-teal-600 dark:text-teal-300 shrink-0">⚖️ Ziel</span>
                            )}
                          </div>
                          <input
                            type="number"
                            min="0"
                            max="999"
                            value={tempWeights[pGlobalIdx]}
                            onFocus={() => {
                              isScaleManualInputFocusedRef.current = true;
                              if (scale.scaleEnabledInGame && pGlobalIdx >= 0) {
                                scale.setActiveTarget({ phase: 'start', playerIndex: pGlobalIdx });
                              }
                            }}
                            onBlur={() => {
                              isScaleManualInputFocusedRef.current = false;
                            }}
                            onChange={e => {
                              const nw = [...tempWeights];
                              nw[pGlobalIdx] = e.target.value.slice(0, 3);
                              setTempWeights(nw);
                            }}
                            className="w-full p-2 rounded-lg border bg-transparent font-bold tabular-nums"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden sm:flex w-full mt-6 justify-center">
              <button onClick={onWeightsSubmit} className="w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Zielgewicht</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={onWeightsSubmit} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Zielgewicht</button>
          </div>
          </>
        )}

        {gameState === GameState.TEAM_ROUND_TARGET && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-md text-center pb-8">
            <h2 className="text-3xl font-black mb-4">Team-Ziel</h2>
            {(() => {
              const activePlayers = players.filter(p => !p.isDisqualified);
              const currentAnnouncer = activePlayers.length > 0 ? activePlayers[announcingPlayerIndex % activePlayers.length] : null;
              if (!currentAnnouncer) return null;
              const announcerAccount = playerAccountLinks?.[currentAnnouncer.id];
              const announcerAvatar = currentAnnouncer.imageUrl || announcerAccount?.imageUrl;
              const announcerTitle = (getPlayerTitle ? (getPlayerTitle(currentAnnouncer.id, currentAnnouncer) || getPlayerTitle(currentAnnouncer.name, currentAnnouncer)) : undefined) || currentAnnouncer.title || undefined;
              const pIdx = players.indexOf(currentAnnouncer);
              const col = PLAYER_COLORS[(pIdx >= 0 ? pIdx : 0) % PLAYER_COLORS.length];

              return (
                <div className="mb-6 p-3.5 rounded-2xl border-2 font-black text-sm flex flex-col items-center justify-center space-y-2 shadow-sm" style={{ borderColor: BRAND_COLOR, backgroundColor: `${BRAND_COLOR}12` }}>
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <PlayerAvatar
                      url={announcerAvatar}
                      name={currentAnnouncer.name}
                      className="w-8 h-8 border-2 shadow-sm"
                      style={{ borderColor: col }}
                    />
                    <PlayerNameTag name={currentAnnouncer.name} colorKey={getPlayerNameBgColor(currentAnnouncer.id, currentAnnouncer)} className="text-base font-black px-2 py-0.5" />
                    <PlayerTitleBadge title={announcerTitle} size="sm" />
                  </div>
                  <span className="text-xs opacity-75 font-semibold">🎙️ sagt das Zielgewicht an</span>
                </div>
              );
            })()}
            <p className="text-xs font-bold opacity-40 uppercase tracking-widest mb-4">Aktuelle Füllstände</p>
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
              {players.map(p => (
                <div key={p.id} className={`flex justify-between p-2 rounded-xl ${darkMode ? 'bg-white/10' : 'bg-black/10'} text-[10px] md:text-xs`}>
                  <span>{p.name}</span>
                  <span className="font-black">{(rounds.length === 0 ? p.startWeight : rounds[rounds.length-1].results[p.id]) + 'g'}</span>
                </div>
              ))}
            </div>
            {(() => {
              const act = players.map(p => rounds.length === 0 ? p.startWeight : rounds[rounds.length-1].results[p.id]);
              const range = getTargetRange(act);
              return (
                <div className="mb-6">
                  <p className="text-xs opacity-50 mb-2">Bereich: {Math.round(range.min)}g - {Math.round(range.max)}g</p>
                  <input type="number" min="0" max="999" value={nextTargetInput} onChange={e => setNextTargetInput(e.target.value.slice(0, 3))} className="w-full p-4 rounded-xl border-4 text-center font-black text-4xl bg-transparent" style={{ borderColor: BRAND_COLOR }} placeholder="?" />
                </div>
              );
            })()}
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={() => handleTargetWeightConfirm()} className="w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Start</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={() => handleTargetWeightConfirm()} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Start</button>
          </div>
          </>
        )}

        {gameState === GameState.TEAM_GAMEPLAY && (() => {
          if (!teams || teams.length === 0) return null;
          const maxTeamSize = Math.max(...teams.map(t => t.playerIds.length));
          const safeRowIndex = Math.min(teamStepIndex, maxTeamSize - 1);
          const roundOffset = Math.max(0, rounds.length - 1);

          const currentRound = rounds[rounds.length - 1];
          const targetWeight = currentRound ? currentRound.targetWeight : 0;

          return (
            <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-2xl text-center space-y-6">
              <ScaleBar scale={scale} targetLabel={scaleTargetLabel} darkMode={darkMode} />
              {/* Standings bar (Zwischenstand) */}
              <div className={`w-full p-3 rounded-2xl ${darkMode ? 'bg-white/5 border-white/10' : 'bg-black/5 border-black/10'} border flex items-center justify-around text-xs font-bold flex-wrap gap-2`}>
                {teams.map((t, idx) => (
                  <div key={t.id} className="flex items-center space-x-1.5">
                    <span style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}>{t.name}:</span>
                    <span className="font-black text-amber-500">{t.points} Pkt</span>
                  </div>
                ))}
              </div>

              {/* Prominent Target Weight */}
              <div>
                <div className="text-xs font-black uppercase tracking-widest opacity-50 mb-1" style={{ color: BRAND_COLOR }}>
                  Runde {rounds.length} • Abgabe {safeRowIndex + 1} von {maxTeamSize}
                </div>
                <div className="text-3xl font-black flex items-center justify-center space-x-2">
                  <span>🎯 Zielgewicht:</span>
                  <span style={{ color: BRAND_COLOR }}>{targetWeight}g</span>
                </div>
                <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-bold opacity-75 text-amber-500">
                  <i className="fas fa-sync-alt text-[10px]"></i>
                  <span>Rotierende Angabe: Runde {rounds.length} startet mit {((roundOffset % maxTeamSize) + 1)}. Spieler der Teams</span>
                </div>
              </div>

              {/* Grid of Teams for Member Row safeRowIndex */}
              <div className={`grid gap-4 ${teams.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                {teams.map((team, teamIdx) => {
                  const teamColor = PLAYER_COLORS[teamIdx % PLAYER_COLORS.length];
                  const teamSize = team.playerIds.length;
                  const hasMember = safeRowIndex < teamSize;
                  const memberIndex = hasMember ? (roundOffset + safeRowIndex) % teamSize : 0;
                  const playerId = hasMember ? team.playerIds[memberIndex] : null;
                  const player = playerId ? players.find(p => p.id === playerId) : null;

                  // Calculate current team total distance so far
                  let teamTotalOffset = 0;
                  team.playerIds.forEach(pid => {
                    const rawVal = currentRoundResults[pid];
                    if (rawVal !== undefined && rawVal !== '' && !isNaN(parseInt(rawVal))) {
                      teamTotalOffset += (parseInt(rawVal) - targetWeight);
                    }
                  });

                  if (!hasMember || !playerId || !player) {
                    return (
                      <div
                        key={team.id}
                        className={`p-5 rounded-2xl border-2 text-left space-y-3 opacity-40 border-gray-500/30 ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-3 py-1 rounded-full text-xs font-black bg-gray-500 text-white">
                            {team.name}
                          </span>
                          <span className="text-xs opacity-50 font-bold">Abgabe {safeRowIndex + 1}</span>
                        </div>

                        <div className="py-4 text-center">
                          <p className="text-sm font-bold opacity-70">Kein Mitglied in diesem Durchgang</p>
                        </div>

                        {/* Current Team Total Distance */}
                        <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-black/20' : 'bg-white/50'} text-center border text-xs`}>
                          <span className="opacity-60 font-bold">Team-Gesamtabstand: </span>
                          <span className={`font-black ${teamTotalOffset > 0 ? 'text-emerald-500' : teamTotalOffset < 0 ? 'text-red-500' : 'text-amber-500'}`}>
                            {teamTotalOffset > 0 ? `+${teamTotalOffset}g` : `${teamTotalOffset}g`}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // Member exists
                  const currentWeight = rounds.length > 1
                    ? rounds[rounds.length - 2].results[player.id]
                    : player.startWeight;

                  // Calculate compensation weight based on teammates who weighed in earlier steps of THIS round
                  let prevMembersOffset = 0;
                  for (let s = 0; s < safeRowIndex; s++) {
                    if (s < teamSize) {
                      const prevMemberIdx = (roundOffset + s) % teamSize;
                      const prevPid = team.playerIds[prevMemberIdx];
                      const rawVal = currentRoundResults[prevPid];
                      if (rawVal !== undefined && rawVal !== '' && !isNaN(parseInt(rawVal))) {
                        prevMembersOffset += (parseInt(rawVal) - targetWeight);
                      }
                    }
                  }
                  const compensationWeight = targetWeight - prevMembersOffset;

                  return (
                    <div
                      key={team.id}
                      className={`p-5 rounded-2xl border-2 text-left space-y-3 ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}
                      style={{ borderColor: teamColor }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full text-xs font-black text-white" style={{ backgroundColor: teamColor }}>
                          {team.name}
                        </span>
                        <div className="flex items-center space-x-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/30">
                            {memberIndex + 1}. Spieler
                          </span>
                          <span className="text-xs opacity-50 font-bold">Abgabe {safeRowIndex + 1}</span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xl font-black">
                          {getPlayerNameBgColor(player.id, player) || getPlayerNameGlow(player.id, player) ? (
                            <PlayerNameTag
                              name={player.name}
                              colorKey={getPlayerNameBgColor(player.id, player)}
                              glowKey={getPlayerNameGlow(player.id, player)}
                              className="text-xl font-black px-3 py-1 rounded-xl"
                            />
                          ) : (
                            player.name
                          )}
                        </h3>
                        <p className="text-xs opacity-50 font-bold">Aktueller Füllstand: {currentWeight}g</p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold opacity-50 uppercase mb-1">Gewicht eingeben (g)</label>
                        <input
                          type="number"
                          min="0"
                          max="999"
                          value={currentRoundResults[player.id] || ''}
                          onFocus={() => {
                            isScaleManualInputFocusedRef.current = true;
                            const pIdx = players.findIndex((px) => px.id === player.id);
                            if (scale.scaleEnabledInGame && pIdx >= 0) {
                              scale.setActiveTarget({ phase: 'round', playerIndex: pIdx });
                            }
                          }}
                          onBlur={() => {
                            isScaleManualInputFocusedRef.current = false;
                          }}
                          onClick={() => {
                            const pIdx = players.findIndex((px) => px.id === player.id);
                            if (scale.scaleEnabledInGame && pIdx >= 0) {
                              scale.setActiveTarget({ phase: 'round', playerIndex: pIdx });
                            }
                          }}
                          data-player-weight-input={player.id}
                          onChange={e => handleManualRoundWeightChange(player.id, e.target.value.slice(0, 3))}
                          className="w-full p-3 rounded-xl border-2 bg-transparent text-center font-black text-2xl tabular-nums"
                          style={{ borderColor: BRAND_COLOR }}
                          placeholder="g"
                        />
                      </div>

                      {/* Current Team Total Distance */}
                      <div className={`p-2.5 rounded-xl ${darkMode ? 'bg-black/20' : 'bg-white/50'} text-center border text-xs`}>
                        <span className="opacity-60 font-bold">Team-Gesamtabstand: </span>
                        <span className={`font-black ${teamTotalOffset > 0 ? 'text-emerald-500' : teamTotalOffset < 0 ? 'text-red-500' : 'text-amber-500'}`}>
                          {teamTotalOffset > 0 ? `+${teamTotalOffset}g` : `${teamTotalOffset}g`}
                        </span>
                      </div>

                      {/* Compensation Hint */}
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 font-bold text-xs flex items-center justify-center space-x-2">
                        <span>💡 Um auszugleichen:</span>
                        <span className="font-black">{compensationWeight}g</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Navigation Buttons */}
              <div className="flex space-x-3 pt-2">
                {safeRowIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setTeamStepIndex(safeRowIndex - 1)}
                    className="w-1/3 py-4 rounded-2xl border-2 font-bold opacity-70 active:scale-95 text-sm"
                  >
                    Zurück
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleTeamNextStep(false)}
                  className="flex-1 text-white font-bold py-4 rounded-2xl shadow-xl active:scale-95 text-lg"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  {safeRowIndex < maxTeamSize - 1 ? 'Die nächsten Spieler' : 'Runde auswerten'}
                </button>
              </div>
            </div>
          );
        })()}

        {/* SPEEDWIEGEN SCREENS */}
        {gameState === GameState.SPEED_SETUP && (
          <div className="p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-md text-center">
            <h2 className="text-2xl font-black mb-6">Speedwiegen Setup</h2>

            {/* Freie Account- oder Gastauswahl */}
            <div className="mb-6 text-left space-y-2.5">
              <label className="block text-xs font-bold uppercase opacity-50">Spieler / Account</label>

              {speedUserId ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <PlayerAvatar
                      url={getPlayerAvatarUrl(speedUserId)}
                      name={speedPlayerName || 'Spieler'}
                      className="w-8 h-8 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-sm text-emerald-500 truncate">{speedPlayerName}</span>
                        <PlayerLevelBadge level={getPlayerLevel(speedUserId)} isGuest={false} size="sm" />
                      </div>
                      <p className="text-[10px] opacity-70 font-semibold truncate">
                        XP, Quests &amp; Statistiken werden diesem Account gutgeschrieben
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={unlinkSpeedAccount}
                      title="Account abwählen und als Gast spielen"
                      className="px-2 py-1 rounded-lg text-xs font-black text-red-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer flex-shrink-0"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startQrScanner('speed_player')}
                      className="py-2 px-3 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80 transition-all"
                      style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
                    >
                      <i className="fas fa-qrcode"></i>
                      <span>QR-Scan</span>
                    </button>
                    <select
                      value={speedUserId}
                      onChange={e => {
                        if (e.target.value === '__GUEST__') {
                          unlinkSpeedAccount();
                        } else if (e.target.value) {
                          assignAccountToSpeedPlayer(e.target.value);
                        }
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl border-2 font-bold text-xs cursor-pointer ${darkMode ? 'text-white border-white/20 bg-slate-900' : 'text-black border-black/20 bg-white'}`}
                    >
                      <option value="__GUEST__">👤 Als Gast spielen (Account abwählen)</option>
                      {(() => {
                        const friendUserIds = new Set(friends.map(f => f.id));
                        const sortedAccounts = [...clerkUsers].sort((a, b) => {
                          const aIsMe = supabaseUser?.id === a.id;
                          const bIsMe = supabaseUser?.id === b.id;
                          if (aIsMe && !bIsMe) return -1;
                          if (!aIsMe && bIsMe) return 1;
                          const aIsFriend = friendUserIds.has(a.id);
                          const bIsFriend = friendUserIds.has(b.id);
                          if (aIsFriend && !bIsFriend) return -1;
                          if (!aIsFriend && bIsFriend) return 1;
                          return (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' });
                        });
                        const friendsList = sortedAccounts.filter(u => friendUserIds.has(u.id));
                        const othersList = sortedAccounts.filter(u => !friendUserIds.has(u.id));

                        return (
                          <>
                            {friendsList.length > 0 && (
                              <optgroup label="⭐ Freunde">
                                {friendsList.map(u => (
                                  <option key={u.id} value={u.id}>
                                    ⭐ {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label={friendsList.length > 0 ? 'Weitere Accounts' : 'Accounts'}>
                              {othersList.map(u => (
                                <option key={u.id} value={u.id}>
                                  {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                                </option>
                              ))}
                            </optgroup>
                          </>
                        );
                      })()}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <NameAutocompleteInput
                    value={speedPlayerName}
                    onChange={val => {
                      setSpeedAccountTouched(true);
                      setSpeedGuestOverride(false);
                      setSpeedPlayerName(val);
                    }}
                    onSelectSuggestion={item => assignAccountToSpeedPlayer(item.id)}
                    suggestions={getUserNameSuggestions(undefined, true)}
                    className="w-full p-3.5 rounded-xl border-2 bg-transparent font-bold text-center"
                    placeholder="Name oder Gastname eingeben"
                    style={{ borderColor: speedPlayerName.trim() ? BRAND_COLOR : '' }}
                    darkMode={darkMode}
                    hideWhenExactMatch={Boolean(speedUserId || findRegisteredUserByName(speedPlayerName))}
                  />
                  {(() => {
                    const matchedTypedSpeed = findRegisteredUserByName(speedPlayerName);
                    if (!matchedTypedSpeed) return null;
                    if (!speedGuestOverride) {
                      return (
                        <div className="flex items-center justify-between gap-2 text-xs text-emerald-500 font-bold p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                          <span className="truncate">
                            <i className="fas fa-check-circle mr-1.5"></i>
                            Account erkannt: {matchedTypedSpeed.name} (XP &amp; Quests aktiv)
                          </span>
                          <button
                            type="button"
                            onClick={() => setSpeedGuestOverride(true)}
                            className="text-[11px] text-red-400 hover:text-red-500 font-bold cursor-pointer flex-shrink-0"
                          >
                            Als Gast
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-center justify-between gap-2 text-xs text-amber-500 font-bold p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                        <span className="truncate">👤 Spielt als Gast (Account ignoriert)</span>
                        <button
                          type="button"
                          onClick={() => setSpeedGuestOverride(false)}
                          className="text-[11px] text-emerald-500 hover:underline font-bold cursor-pointer flex-shrink-0"
                        >
                          Account nutzen
                        </button>
                      </div>
                    );
                  })()}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startQrScanner('speed_player')}
                      className="flex-1 py-2 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80 transition-all"
                      style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
                    >
                      <i className="fas fa-qrcode"></i>
                      <span>QR-Scan</span>
                    </button>
                    <select
                      value=""
                      onChange={e => assignAccountToSpeedPlayer(e.target.value)}
                      className={`flex-1 py-2 px-3 rounded-xl border-2 font-bold text-xs cursor-pointer ${darkMode ? 'text-white border-white/20 bg-slate-900' : 'text-black border-black/20 bg-white'}`}
                    >
                      <option value="">Account wählen...</option>
                      {(() => {
                        const friendUserIds = new Set(friends.map(f => f.id));
                        const sortedAccounts = [...clerkUsers].sort((a, b) => {
                          const aIsMe = supabaseUser?.id === a.id;
                          const bIsMe = supabaseUser?.id === b.id;
                          if (aIsMe && !bIsMe) return -1;
                          if (!aIsMe && bIsMe) return 1;
                          const aIsFriend = friendUserIds.has(a.id);
                          const bIsFriend = friendUserIds.has(b.id);
                          if (aIsFriend && !bIsFriend) return -1;
                          if (!aIsFriend && bIsFriend) return 1;
                          return (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' });
                        });
                        const friendsList = sortedAccounts.filter(u => friendUserIds.has(u.id));
                        const othersList = sortedAccounts.filter(u => !friendUserIds.has(u.id));

                        return (
                          <>
                            {friendsList.length > 0 && (
                              <optgroup label="⭐ Freunde">
                                {friendsList.map(u => (
                                  <option key={u.id} value={u.id}>
                                    ⭐ {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label={friendsList.length > 0 ? 'Weitere Accounts' : 'Accounts'}>
                              {othersList.map(u => (
                                <option key={u.id} value={u.id}>
                                  {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                                </option>
                              ))}
                            </optgroup>
                          </>
                        );
                      })()}
                    </select>
                  </div>
                  <p className="text-[11px] opacity-60 font-medium text-center">
                    Gib einen registrierten Benutzernamen ein oder wähle oben einen Account für automatische XP &amp; Quests.
                  </p>
                </div>
              )}
            </div>

            {/* Becher-Format Toggle */}
            <div className="mb-6 text-left">
              <label className="block text-xs font-bold uppercase opacity-50 mb-2">Becher-Format</label>
              <div className={`flex p-1 rounded-xl border ${darkMode ? 'bg-slate-900/60 border-white/10' : 'bg-black/5 border-black/10'}`}>
                <button
                  type="button"
                  onClick={() => {
                    setSpeedIsShortMode(false);
                    const lvl = parseInt(speedLevels);
                    if (lvl < 5 || lvl > 15) {
                      setSpeedLevels('5');
                    }
                  }}
                  className={`flex-1 py-2 rounded-lg font-black text-xs transition-all cursor-pointer ${
                    !speedIsShortMode
                      ? 'text-white shadow'
                      : 'opacity-60 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: !speedIsShortMode ? BRAND_COLOR : 'transparent' }}
                >
                  500 ml
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpeedIsShortMode(true);
                    const lvl = parseInt(speedLevels);
                    if (lvl < 3 || lvl > 10) {
                      setSpeedLevels('3');
                    }
                  }}
                  className={`flex-1 py-2 rounded-lg font-black text-xs transition-all cursor-pointer ${
                    speedIsShortMode
                      ? 'text-white shadow'
                      : 'opacity-60 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: speedIsShortMode ? BRAND_COLOR : 'transparent' }}
                >
                  0,33 L
                </button>
              </div>
            </div>

            {/* Stufen Selector */}
            <div className="mb-8 text-left">
              <label className="block text-xs font-bold uppercase opacity-50 mb-2">Anzahl Stufen</label>
              <select 
                value={speedLevels} 
                onChange={e => setSpeedLevels(e.target.value)} 
                className={`w-full p-4 rounded-xl border-2 bg-transparent font-bold text-center ${darkMode ? 'bg-slate-800' : 'bg-white'}`}
              >
                {(speedIsShortMode 
                  ? [3, 4, 5, 6, 7, 8, 9, 10] 
                  : [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
                ).map(n => (
                  <option key={n} value={n}>{n} Stufen</option>
                ))}
              </select>
            </div>

            {/* Automatische Waage (nur sichtbar bei kompatiblen Browsern) */}
            {scale.isSupported && (
              <div className="mb-6 w-full pt-3 border-t border-gray-500/20">
                <ScaleSettingsToggle
                  isSupported={scale.isSupported}
                  enabled={scale.scaleEnabledInGame}
                  onChange={scale.setScaleEnabledInGame}
                  darkMode={darkMode}
                />
              </div>
            )}

            <div className="space-y-3">
              <button 
                onClick={handleSpeedSetupConfirm} 
                className="w-full text-white font-black py-4 rounded-2xl shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer" 
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Ziele definieren
              </button>

              <button 
                onClick={() => setShowSpeedKlassischModal(true)} 
                className="w-full text-white font-black py-4 rounded-2xl shadow-lg hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-2 cursor-pointer"
                style={{ backgroundColor: '#D4AF37' }}
              >
                <i className="fas fa-crown text-yellow-200"></i>
                <span>Speedwiegen Klassisch</span>
              </button>
            </div>
          </div>
        )}

        {gameState === GameState.SPEED_CONFIG && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-xl pb-8">
            <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-3">
              <h2 className="text-2xl font-black">Zielgewichte festlegen</h2>
              {parseInt(speedLevels) === 10 && (
                <button
                  type="button"
                  onClick={() => setShowSpeedKlassischModal(true)}
                  className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/25 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                  title="Vorgefertigte Stufen für Standard-Dose (520g) oder alternatives Gefäß aufrufen"
                >
                  <i className="fas fa-crown text-[11px]"></i>
                  <span>Vorgefertigte Stufen (Dose / alternatives Gefäß)</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {Array.from({ length: parseInt(speedLevels) }).map((_, i) => {
                const levelNum = i + 1;
                const isLastLevel = levelNum === parseInt(speedLevels);
                return (
                  <div key={levelNum}>
                    <label className="text-xs font-bold opacity-50 uppercase block mb-1">Stufe {levelNum}</label>
                    <input 
                      type={isLastLevel ? "text" : "number"} 
                      min="0" 
                      max="999" 
                      disabled={isLastLevel}
                      value={isLastLevel ? 'leer' : (speedTargets[levelNum] || '')} 
                      onChange={e => {
                        if (isLastLevel) return;
                        setSpeedTargets({
                          ...speedTargets, 
                          [levelNum]: e.target.value.slice(0, 3),
                          [parseInt(speedLevels)]: 'leer'
                        });
                      }} 
                      className={`w-full p-3 rounded-xl border-2 text-center font-bold transition-all ${
                        isLastLevel 
                          ? (darkMode ? 'bg-slate-800/40 border-slate-700/40 text-emerald-400 font-black cursor-not-allowed' : 'bg-gray-200/60 border-gray-300 text-emerald-600 font-black cursor-not-allowed')
                          : 'bg-transparent border-gray-500/30'
                      }`} 
                      placeholder="g" 
                    />
                    {isLastLevel && (
                      <span className="text-[10px] text-emerald-500 font-bold block mt-1">
                        Die letzte Stufe ist immer leer
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={handleSpeedConfigConfirm} className="w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Countdown starten</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={handleSpeedConfigConfirm} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Countdown starten</button>
          </div>
          </>
        )}

        {gameState === GameState.SPEED_COUNTDOWN && (
          <div className="text-center animate-pulse">
            <h2 className="text-2xl font-black mb-12 uppercase opacity-50">Bereitmachen...</h2>
            <div className="text-[120px] font-black" style={{ color: BRAND_COLOR }}>{speedCountdown}</div>
          </div>
        )}

        {gameState === GameState.SPEED_GAMEPLAY && (() => {
          const totalLevelsCount = parseInt(speedLevels, 10) || 1;
          const speedRows: SpeedStageRow[] = Array.from({ length: totalLevelsCount }).map((_, i) => {
            const levelNum = i + 1;
            const isEmpty = levelNum === totalLevelsCount;
            const rawTarget = speedTargets[levelNum];
            const numericTarget = isEmpty ? null : (parseFloat(String(rawTarget ?? '').replace(',', '.')) || 0);
            return {
              stage: levelNum,
              targetLabel: isEmpty ? 'LEER' : `${rawTarget}g`,
              targetValue: numericTarget,
              isEmptyStage: isEmpty,
              value: speedResults[levelNum] || '',
            };
          });
          const currentStageRow = speedRows[speedActiveStageIndex] || speedRows[0];
          const speedTargetLabel = currentStageRow
            ? currentStageRow.isEmptyStage
              ? `Stufe ${currentStageRow.stage} (LEER)`
              : `Stufe ${currentStageRow.stage} (${currentStageRow.targetLabel})`
            : undefined;

          return (
            <div className="w-full max-w-2xl space-y-2">
              {scale.isSupported && scale.scaleEnabledInGame && (
                <ScaleBar
                  scale={scale}
                  compact
                  darkMode={darkMode}
                  targetLabel={speedTargetLabel}
                  onApplyOverride={() => setSpeedManualApplySeq((n) => n + 1)}
                />
              )}

              <SpeedWeighingBoard
                playerLabel={speedPlayerName || 'Spieler'}
                elapsedLabel={`${(speedCurrentTime / 1000).toFixed(2)}s`}
                rows={speedRows}
                onChangeRowValue={(idx, nextVal) => {
                  const stageNum = idx + 1;
                  setSpeedResults((prev) => ({
                    ...prev,
                    [stageNum]: nextVal.slice(0, 6),
                  }));
                }}
                onDrinkEmpty={handleLeertrinkenClick}
                scaleEnabled={scale.isSupported && scale.scaleEnabledInGame}
                transferMode={scale.transferMode}
                liveGrams={scale.liveWeight ? scale.liveWeight.grams : null}
                isStable={Boolean(scale.liveWeight?.stable)}
                samplesInWindow={scale.liveWeight?.samplesInWindow ?? 0}
                packetSeq={scale.packetSeq}
                stableSeq={scale.stableSeq}
                manualApplySeq={speedManualApplySeq}
                onResetStability={scale.resetStability}
                onActiveStageChange={setSpeedActiveStageIndex}
                darkMode={darkMode}
                accentColor={BRAND_COLOR}
              />
            </div>
          );
        })()}

        {gameState === GameState.SPEED_RESULT && (() => {
          const { totalLevels, totalDiff, timeSec, avgDistance, normalizedScore, stepDiffs } = getSpeedGameMetrics();
          const hasSpeedGuest = !speedUserId;
          const speedAccountSaved = Boolean(speedUserId && accountResultsSaved.includes(speedUserId));
          const speedXpRecord = speedUserId ? (roundPlayerXp[speedPlayerName] || roundPlayerXp[speedUserId]) : undefined;
          const speedEarnedXp = speedXpRecord?.xpEarned ?? calculateGameXp({
            isSpeedMode: true,
            avg: Number(avgDistance.toFixed(2))
          }).totalXp;
          const speedDisplayLevel = speedXpRecord?.newLevel ?? getPlayerLevel(speedUserId || speedPlayerName);
          const speedTotalXp = speedXpRecord?.newXp ?? getPlayerXp(speedUserId || speedPlayerName);
          const speedLevelInfo = calculateLevelFromXp(speedTotalXp);

          return (
            <div className="p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-2xl text-center">
              <h2 className="text-3xl font-black mb-2 uppercase" style={{ color: BRAND_COLOR }}>Ergebnis</h2>
              <p className="text-xs font-bold opacity-60 mb-3 uppercase tracking-wider">
                Speedwiegen ({totalLevels} Stufen)
              </p>

              {/* Gewerteter Spieler / Account */}
              <div className="flex items-center justify-center gap-2 mb-6 flex-wrap">
                {speedUserId ? (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold">
                    <PlayerAvatar url={getPlayerAvatarUrl(speedUserId)} name={speedPlayerName || 'Spieler'} showPodium={false} className="w-5 h-5" />
                    <span className="opacity-70">Gewerteter Account:</span>
                    <PlayerNameTag name={speedPlayerName || 'Spieler'} colorKey={getPlayerNameBgColor(speedUserId)} className="font-black" />
                    <PlayerLevelBadge level={speedDisplayLevel} isGuest={false} size="sm" />
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs font-bold">
                    <span>👤 Gastspiel:</span>
                    <span className="font-black">{speedPlayerName || 'Gast'}</span>
                  </div>
                )}
              </div>
              
              {showScreenshotNotice && (
                <div className="p-3 mb-4 rounded-xl bg-[#238183]/20 border border-[#238183]/40 text-[#238183] text-xs font-bold text-center animate-in fade-in">
                  📸 Screenshots werden automatisch gespeichert...
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className={`p-4 rounded-2xl ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                  <p className="text-[10px] font-bold opacity-50 uppercase mb-1">Zeit</p>
                  <p className="text-3xl font-mono font-black text-emerald-500">{timeSec.toFixed(2)}s</p>
                  <p className="text-[10px] font-bold opacity-60 mt-1">Ø {(timeSec / totalLevels).toFixed(2)}s pro Stufe</p>
                </div>
                <div className={`p-4 rounded-2xl ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                  <p className="text-[10px] font-bold opacity-50 uppercase mb-1">Neuer Score (normiert)</p>
                  <p className="text-3xl font-mono font-black" style={{ color: BRAND_COLOR }}>
                    {normalizedScore.toFixed(2)}
                  </p>
                  <p className="text-[10px] font-bold opacity-60 mt-1">Ø {avgDistance.toFixed(2)}g pro Stufe</p>
                </div>
              </div>

              {/* Formel-Erklärung */}
              <div className={`mb-6 p-3 rounded-2xl border text-xs font-bold flex flex-col sm:flex-row items-center justify-between gap-2 ${
                darkMode ? 'bg-slate-800/60 border-slate-700/60 text-gray-300' : 'bg-white border-gray-200 text-gray-700 shadow-sm'
              }`}>
                <div className="flex items-center gap-2">
                  <span className="text-amber-400 font-black">Score-Formel:</span>
                  <span>(Gesamtabstand {totalDiff}g / {totalLevels}) + ({timeSec.toFixed(1)}s / {totalLevels})</span>
                </div>
                <div className="text-emerald-500 font-mono font-black text-sm">
                  = {normalizedScore.toFixed(2)}
                </div>
              </div>

              {/* ERFAHRUNG & LEVEL-FORTSCHRITT (Nur wenn ein Account für das Speedwiegen gewählt wurde) */}
              {speedUserId && (
                <div className={`mb-6 p-5 rounded-3xl text-left ${darkMode ? 'bg-white/5' : 'bg-black/5'} border ${darkMode ? 'border-white/10' : 'border-gray-700/20'} shadow-xl space-y-4`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-black uppercase flex items-center space-x-2">
                      <span className="text-amber-400 text-xl">⭐</span>
                      <span>Erfahrung &amp; Level-Fortschritt</span>
                    </h3>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-500">
                      +XP Runde
                    </span>
                  </div>

                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-gray-200'} space-y-3 shadow-sm`}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center space-x-2">
                        <PlayerNameTag name={speedPlayerName || 'Spieler'} colorKey={getPlayerNameBgColor(speedUserId)} className="font-black text-sm" />
                        <PlayerLevelBadge level={speedDisplayLevel} isGuest={false} size="sm" />
                        {getPlayerTitle(speedUserId) && (
                          <PlayerTitleBadge title={getPlayerTitle(speedUserId)} size="sm" />
                        )}
                      </div>
                      <div className="flex items-center space-x-1 font-black text-emerald-500 text-sm bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                        <span>+{speedEarnedXp}</span>
                        <span className="text-[10px]">XP</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-bold opacity-70">
                        <span>Level {speedLevelInfo.level} ({speedLevelInfo.title})</span>
                        <span>{speedLevelInfo.currentLevelXp} / {speedLevelInfo.neededForNextLevel} XP ({speedLevelInfo.progressPercent}%)</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-1000"
                          style={{ width: `${speedLevelInfo.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={rankingAreaRef} className="overflow-x-auto mb-8 p-4 rounded-2xl bg-black/10">
                <table className={`w-full text-sm text-left border-collapse ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  <thead>
                    <tr className="border-b border-white/20">
                      <th className="py-2 px-4">Stufe</th>
                      <th className="py-2 px-4">Ziel</th>
                      <th className="py-2 px-4">Ergebnis</th>
                      <th className="py-2 px-4">Abstand</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: totalLevels }).map((_, i) => {
                      const levelNum = i + 1;
                      const isLast = levelNum === totalLevels;
                      const targetStr = isLast ? 'leer' : `${speedTargets[levelNum]}g`;
                      const guess = speedEmptyGuess !== null ? speedEmptyGuess : (parseInt(emptyWeightGuess) || 0);
                      const actual = speedEmptyActual !== null ? speedEmptyActual : (parseInt(speedResults[levelNum]) || 0);
                      const resultStr = isLast ? `${actual}g (geschätzt: ${guess}g)` : `${speedResults[levelNum]}g`;
                      const diff = stepDiffs[levelNum] ?? 0;

                      return (
                        <tr key={levelNum} className="border-b border-white/10">
                          <td className="py-3 px-4 font-bold">{levelNum}</td>
                          <td className="py-3 px-4 font-black">
                            {isLast ? (
                              <span className="text-emerald-400 uppercase tracking-wide">leer</span>
                            ) : (
                              targetStr
                            )}
                          </td>
                          <td className="py-3 px-4 font-black">{resultStr}</td>
                          <td className="py-3 px-4 text-red-500 font-bold">+{diff}g</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <button onClick={() => setShowStats(true)} className="py-4 rounded-2xl bg-brand text-white font-black shadow-lg" style={{ backgroundColor: BRAND_COLOR }}><i className="fas fa-chart-line mr-2"></i>Statistik</button>
              <button onClick={downloadCSV} className="py-4 rounded-2xl bg-emerald-600 text-white font-black shadow-lg"><i className="fas fa-file-csv mr-2"></i>CSV erstellen</button>
              <button onClick={() => setShowAchievements(true)} className="col-span-2 py-4 rounded-2xl bg-amber-500 text-white font-black shadow-lg"><i className="fas fa-trophy mr-2"></i>Achievements ({earnedAchievements.length})</button>
            </div>
            <button onClick={handleExitToMainMenu} className="w-full py-4 rounded-2xl border-2 font-bold uppercase mb-4">Hauptmenü</button>

            {(hasSpeedGuest || speedAccountSaved || autoSaveErrors.length > 0) && (
              <div className="mt-4 p-4 rounded-2xl border border-dashed border-gray-500/30 flex flex-col items-center justify-center space-y-2">
                {speedAccountSaved && (
                  <div className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-bold text-center flex items-center justify-center space-x-1.5">
                    <span>✅</span>
                    <span>Ergebnis automatisch im Account "{speedPlayerName}" gespeichert</span>
                  </div>
                )}
                {autoSaveErrors.length > 0 && (
                  <div className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-500 text-xs font-bold text-center space-y-2">
                    <div>
                      ❌ Ergebnis konnte nicht gespeichert werden: {autoSaveErrors.map(e => `${e.playerName} (${e.message})`).join(' • ')}
                    </div>
                    <p className="text-[11px] font-semibold opacity-85">
                      Dein Ergebnis bleibt im Speicher erhalten, bis das Speichern klappt.
                    </p>
                    <button
                      type="button"
                      disabled={autoSaveRetrying}
                      onClick={handleRetryAutoSave}
                      className="px-4 py-2 rounded-xl text-white font-black text-xs uppercase cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      {autoSaveRetrying ? 'Speichere …' : 'Erneut speichern'}
                    </button>
                  </div>
                )}
                {hasSpeedGuest && (
                  <>
                    <button 
                      onClick={openSaveModal} 
                      className="w-full py-4 rounded-2xl text-white font-black shadow-lg flex items-center justify-center space-x-2 active:scale-95 text-sm"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      <i className="fas fa-save mr-2"></i>
                      <span>Ergebnisse speichern</span>
                    </button>
                    <div className="text-xs font-bold text-center">
                      {resultsSaved ? (
                        <span className="text-emerald-500 flex items-center justify-center gap-1">
                          <span>✅</span> Ergebnisse gespeichert
                        </span>
                      ) : (
                        <span className="text-amber-500 flex items-center justify-center gap-1">
                          <span>⚠️</span> Ergebnisse noch nicht gespeichert
                        </span>
                      )}
                    </div>
                  </>
                )}
                {uploadMessage && (
                  <p className={`text-xs font-bold text-center ${uploadState === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
                    {uploadMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })()}

        {gameState === GameState.FINAL_ROUND_TARGETS && (
          <>
          <div className="p-6 md:p-8 rounded-3xl bg-black/5 border border-gray-700/20 shadow-xl w-full max-w-xl pb-8">
            <h2 className="text-2xl font-black mb-8 text-center uppercase" style={{ color: BRAND_COLOR }}>Leergewicht schätzen</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {players.filter(p => !p.isDisqualified).map(p => (
                <div key={p.id}>
                  <label className="text-[10px] font-bold opacity-50 uppercase mb-1 block">{p.name}</label>
                  <input type="number" min="0" max="999" value={currentRoundTargets[p.id] || ''} onChange={e => setCurrentRoundTargets({...currentRoundTargets, [p.id]: e.target.value.slice(0, 3)})} className="w-full p-2 rounded-lg border-2 bg-transparent font-bold" placeholder="g" />
                </div>
              ))}
            </div>
            <div className="hidden sm:flex w-full justify-center">
              <button onClick={handleFinalTargetsConfirm} className="w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Bestätigen</button>
            </div>
          </div>
          <div className="sm:hidden fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex justify-center pointer-events-none">
            <button onClick={handleFinalTargetsConfirm} className="pointer-events-auto w-full max-w-md text-white font-bold py-4 rounded-2xl border border-black/30 shadow-lg active:scale-95 cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Bestätigen</button>
          </div>
          </>
        )}

        {gameState === GameState.FINAL_ROUND_RESULTS && (
          <div className="w-full space-y-4 animate-in fade-in pb-40 flex flex-col items-center">
             <h2 className="text-2xl font-black uppercase text-center" style={{ color: BRAND_COLOR }}>Leergewicht messen</h2>
             <div className="w-full max-w-2xl">
               <ScaleBar scale={scale} targetLabel={scaleTargetLabel} darkMode={darkMode} />
             </div>
             <GameTable 
               showInputs={true} 
               players={players} 
               rounds={rounds} 
               darkMode={darkMode} 
               currentRoundResults={currentRoundResults} 
               setCurrentRoundResults={setCurrentRoundResults} 
               playerAccountLinks={playerAccountLinks}
               getPlayerTitle={getPlayerTitle}
               getPlayerNameBgColor={getPlayerNameBgColor}
               getPlayerNameGlow={getPlayerNameGlow}
               getPlayerAvatarFrame={getPlayerAvatarFrame}
               getPlayerColumnTheme={getPlayerColumnTheme}
               worldOfWiegenActive={worldOfWiegenEnabled}
               activeQuests={activeQuests}
               activeEffects={activeEffects}
               onOpenQuestlog={() => setShowWorldOfWiegenQuestlog(true)}
               scaleActivePlayerIndex={scale.isSupported && scale.scaleEnabledInGame && scale.activeTarget?.phase === 'round' ? scale.activeTarget.playerIndex : null}
               onSelectScaleTargetPlayer={scale.scaleEnabledInGame ? (idx) => scale.setActiveTarget({ phase: 'round', playerIndex: idx }) : undefined}
               onScaleInputFocusChange={(focused) => { isScaleManualInputFocusedRef.current = focused; }}
               weightSources={currentRoundWeightSources}
               onManualWeightChange={handleManualRoundWeightChange}
               onClearPlayerWeight={handleClearPlayerWeight}
             />
             <div className="w-full sm:static fixed bottom-0 left-0 right-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-0 sm:pt-2 flex justify-center pointer-events-none sm:pointer-events-auto">
               <button onClick={handleFinalResultsConfirm} className="pointer-events-auto w-full max-w-sm text-white font-black py-4 md:py-5 rounded-2xl border border-black/30 active:scale-95 shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}>Finale auswerten</button>
             </div>
          </div>
        )}

        {/* SHARED RESULTS SCREEN */}
        {gameState === GameState.RESULT_SCREEN && (
          <div className="w-full space-y-8 pb-40 animate-in fade-in duration-500">
             {activeTournamentTable && (
               <div className="w-full space-y-2 mb-4">
                 <div
                   className="w-full p-3.5 rounded-2xl text-white font-black text-center text-sm shadow-xl flex items-center justify-center space-x-2"
                   style={{ backgroundColor: activeTournamentTable.tableColor }}
                 >
                   <span>🏆 Turnier: {activeTournamentTable.tournamentName} • Tisch {activeTournamentTable.tableName || activeTournamentTable.tableId}</span>
                 </div>

                 {tournamentTableSaveState === 'loading' && (
                   <p className="text-xs font-bold text-center opacity-70">
                     <i className="fas fa-spinner animate-spin mr-1"></i>
                     Tischergebnisse werden gespeichert...
                   </p>
                 )}
                 {tournamentTableSaveState === 'success' && (
                   <p className="text-xs font-bold text-center text-emerald-500">
                     ✅ {tournamentTableSaveMessage}
                   </p>
                 )}
                 {tournamentTableSaveState === 'error' && (
                   <div className="flex flex-col items-center space-y-1">
                     <p className="text-xs font-bold text-center text-red-500">
                       ❌ {tournamentTableSaveMessage}
                     </p>
                     <button
                       onClick={saveTournamentTableResults}
                       className="text-xs font-bold px-3 py-1 rounded-lg text-white cursor-pointer"
                       style={{ backgroundColor: BRAND_COLOR }}
                     >
                       Erneut versuchen
                     </button>
                   </div>
                 )}
               </div>
             )}

             <h2 className="text-4xl font-black text-center uppercase" style={{ color: BRAND_COLOR }}>Endergebnis</h2>
             
             {(() => {
               const allDisqualified = players.length > 0 && players.every(p => p.isDisqualified);

               if (allDisqualified) {
                 return (
                   <div ref={rankingAreaRef} className={`p-8 rounded-3xl ${darkMode ? 'bg-slate-900/90 border-red-500/30' : 'bg-red-500/5 border-red-500/20'} border-2 shadow-xl text-center space-y-3`}>
                     <div className="text-5xl animate-bounce">💀</div>
                     <h3 className="text-2xl font-black uppercase text-red-500 tracking-tight">
                       Alle Spieler ausgeschieden!
                     </h3>
                     <p className="text-sm font-bold opacity-80" style={{ color: BRAND_COLOR }}>
                       Niemand hat das Zielgewicht getroffen.
                     </p>
                   </div>
                 );
               }

               if (teams.length > 0) {
                 return (
                   <div ref={rankingAreaRef} className={`p-6 rounded-3xl ${darkMode ? 'bg-white/5' : 'bg-black/5'} border ${darkMode ? 'border-white/10' : 'border-gray-700/20'} shadow-xl`}>
                     <h3 className="text-xl font-black mb-6 uppercase flex items-center"><i className="fas fa-trophy mr-3 text-yellow-500"></i>Team-Ranking</h3>
                     <table className="w-full text-left">
                        <thead><tr className={`opacity-70 text-xs font-bold uppercase border-b ${darkMode ? 'border-white/10' : 'border-gray-700/10'}`}><th className="pb-2">#</th><th className="pb-2">Team</th><th className="text-center pb-2">Strafpunkte</th></tr></thead>
                        <tbody>
                          {calculateTeamCompetitionRanks(teams).map((t) => (
                            <tr key={t.id} className={`border-t ${darkMode ? 'border-white/5' : 'border-gray-700/10'}`}>
                              <td className="py-4 font-black">{t.rank === 1 ? '🏆 #1' : `#${t.rank}`}</td>
                              <td className="py-4 font-black" style={{ color: PLAYER_COLORS[teams.indexOf(t) % PLAYER_COLORS.length] }}>{t.name}</td>
                              <td className="text-center font-black text-amber-500 text-lg">{t.points} Pkt</td>
                            </tr>
                          ))}
                        </tbody>
                     </table>
                   </div>
                 );
               }

               return (
                 <div ref={rankingAreaRef} className={`p-6 rounded-3xl ${darkMode ? 'bg-white/5' : 'bg-black/5'} border ${darkMode ? 'border-white/10' : 'border-gray-700/20'} shadow-xl`}>
                   <h3 className="text-xl font-black mb-6 uppercase flex items-center"><i className="fas fa-trophy mr-3 text-yellow-500"></i>Ranking</h3>
                   <table className="w-full text-left">
                      <thead><tr className={`opacity-70 text-xs font-bold uppercase border-b ${darkMode ? 'border-white/10' : 'border-gray-700/10'}`}><th className="pb-2">#</th><th className="pb-2">Spieler</th><th className="text-center pb-2">Ø Abst.</th><th className="text-center pb-2">S.</th><th className="text-center pb-2">Total</th></tr></thead>
                      <tbody>
                        {calculateCompetitionRanks(
                          players.map(p => {
                            const avg = calculateAverageDistance(p.id, rounds);
                            const schnaepse = Number(p.schnaepse) || 0;
                            const total = avg + schnaepse;
                            return {
                              ...p,
                              avg,
                              schnaepse,
                              total,
                              tot: total
                            };
                          })
                        ).map((p) => (
                          <tr key={p.id} className={`border-t ${darkMode ? 'border-white/5' : 'border-gray-700/10'}`}>
                            <td className="py-4 font-black">
                              {p.isDisqualified ? '💀' : p.rank === 1 ? '🥇 1' : p.rank === 2 ? '🥈 2' : p.rank === 3 ? '🥉 3' : p.rank}
                            </td>
                              <td className={`py-4 font-black ${p.isDisqualified ? 'line-through opacity-40' : ''}`}>
                                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                                  <PlayerNameTag name={p.name} colorKey={getPlayerNameBgColor(p.name, p as unknown as Player)} />
                                  <PlayerLevelBadge level={getPlayerLevel(p.name)} isGuest={isPlayerGuest(p.name, p as unknown as Player)} size="sm" />
                                  {getPlayerTitle(p.name) && (
                                    <PlayerTitleBadge title={getPlayerTitle(p.name)} size="sm" />
                                  )}
                                </div>
                              </td>
                              <td className="text-center">{p.isDisqualified ? '-' : p.avg.toFixed(2)}g</td>
                              <td className="text-center font-bold">{p.schnaepse}</td>
                              <td className="text-center font-black" style={{ color: BRAND_COLOR }}>{p.isDisqualified ? '-' : p.tot.toFixed(2)}</td>
                            </tr>
                          ))}
                      </tbody>
                   </table>
                 </div>
               );
             })()}

             {/* RUNDEN-XP & LEVEL-FORTSCHRITT (Nur für registrierte Nutzer, komplett ausgeblendet für Gäste) */}
             {(() => {
               const registeredPlayers = players.filter(p => !isPlayerGuest(p.name, p));
               if (registeredPlayers.length === 0) return null;

               return (
                 <div className={`p-6 rounded-3xl ${darkMode ? 'bg-white/5' : 'bg-black/5'} border ${darkMode ? 'border-white/10' : 'border-gray-700/20'} shadow-xl space-y-4`}>
                   <div className="flex items-center justify-between">
                     <h3 className="text-lg font-black uppercase flex items-center space-x-2">
                       <span className="text-amber-400 text-xl">⭐</span>
                       <span>Erfahrung &amp; Level-Fortschritt</span>
                     </h3>
                     <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-500">
                       +XP Runde
                     </span>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     {registeredPlayers.map((p) => {
                       const isTeamMode = teams.length > 0;
                       const rankedTeams = isTeamMode ? calculateTeamCompetitionRanks(teams) : [];
                       const playerTeam = isTeamMode ? teams.find(t => t.playerIds?.includes(p.id)) : undefined;
                       const teamRank = playerTeam ? rankedTeams.find(rt => rt.id === playerTeam.id)?.rank : undefined;
                       const isTeamWinner = isTeamMode && teamRank === 1;

                       const rankedAll = !isTeamMode ? calculateCompetitionRanks(
                         players.map(pl => {
                           const avg = calculateAverageDistance(pl.id, rounds);
                           const schnaepse = Number(pl.schnaepse) || 0;
                           return {
                             ...pl,
                             avg,
                             schnaepse,
                             total: avg + schnaepse
                           };
                         })
                       ) : [];
                       const ranked = rankedAll.find(rp => rp.id === p.id);
                       const pAvg = ranked ? ranked.avg : calculateAverageDistance(p.id, rounds);
                       const isWinner = !isTeamMode && ranked ? (ranked.rank === 1 && !p.isDisqualified) : false;
                       const pRank = !isTeamMode && ranked ? ranked.rank : undefined;
                       const isFinalTournamentTable = activeTournamentTable !== null && (
                         activeTournamentTableId === 'table_final' ||
                         activeTournamentTable.tableId === 'table_final' ||
                         activeTournamentTable.tableId === 'Final'
                       );
                       const tournamentRank = isFinalTournamentTable && !p.isDisqualified ? pRank : undefined;
                       const gameXp = roundPlayerXp[p.name]?.xpEarned ?? calculateGameXp({
                         avg: Number(pAvg.toFixed(2)),
                         schnaepse: p.schnaepse,
                         isWinner,
                         rank: pRank,
                         isTeamMode,
                         isTeamWinner,
                         tournamentRank,
                         disqualified: p.isDisqualified
                       }).totalXp;

                       const pLevel = roundPlayerXp[p.name]?.newLevel ?? getPlayerLevel(p.name);
                       const pTotalXp = roundPlayerXp[p.name]?.newXp ?? getPlayerXp(p.name);
                       const levelInfo = calculateLevelFromXp(pTotalXp);

                       return (
                         <div
                           key={p.id}
                           className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-slate-700' : 'bg-white border-gray-200'} space-y-3 shadow-sm`}
                         >
                           <div className="flex items-center justify-between flex-wrap gap-2">
                             <div className="flex items-center space-x-2">
                               <PlayerNameTag name={p.name} colorKey={getPlayerNameBgColor(p.name, p)} className="font-black text-sm" />
                               <PlayerLevelBadge level={pLevel} isGuest={false} size="sm" />
                               {getPlayerTitle(p.name) && (
                                 <PlayerTitleBadge title={getPlayerTitle(p.name)} size="sm" />
                               )}
                             </div>
                             <div className="flex items-center space-x-1 font-black text-emerald-500 text-sm bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                               <span>+{gameXp}</span>
                               <span className="text-[10px]">XP</span>
                             </div>
                           </div>

                           {/* Level Fortschrittsbalken */}
                           <div className="space-y-1.5">
                             <div className="flex justify-between text-[11px] font-bold opacity-70">
                               <span>Level {levelInfo.level} ({levelInfo.title})</span>
                               <span>{levelInfo.currentLevelXp} / {levelInfo.neededForNextLevel} XP ({levelInfo.progressPercent}%)</span>
                             </div>
                             <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
                               <div
                                 className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-1000"
                                 style={{ width: `${levelInfo.progressPercent}%` }}
                               />
                             </div>
                           </div>
                         </div>
                       );
                     })}
                   </div>
                 </div>
               );
             })()}

             {teams.length > 0 ? (
               <div ref={roundsAreaRef} className={`p-6 rounded-3xl ${darkMode ? 'bg-white/5' : 'bg-black/5'} border ${darkMode ? 'border-white/10' : 'border-gray-700/20'} shadow-xl w-full`}>
                 <h3 className="text-xl font-black mb-6 uppercase flex items-center"><i className="fas fa-table mr-3 opacity-40"></i>Rundenübersicht pro Team</h3>
                 <div className="overflow-x-auto">
                   <table className="w-full text-left border-collapse">
                     <thead>
                       <tr className={`opacity-70 text-xs font-bold uppercase border-b ${darkMode ? 'border-white/10' : 'border-gray-700/10'}`}>
                         <th className="pb-3 px-2">Runde</th>
                         {teams.map((t, idx) => (
                           <th key={t.id} className="pb-3 px-2 text-center" style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}>
                             {t.name}
                           </th>
                         ))}
                       </tr>
                     </thead>
                     <tbody>
                       {rounds.map((r, rIdx) => {
                         const teamOffsets = teams.map(t => {
                           let sum = 0;
                           t.playerIds.forEach(pid => {
                             const val = r.results[pid] || 0;
                             const target = r.isFinal ? (r.individualTargets?.[pid] || 0) : r.targetWeight;
                             sum += (val - target);
                           });
                           return { teamId: t.id, sum, absDist: Math.abs(sum) };
                         });

                         const absDists = teamOffsets.map(o => o.absDist);
                         const isTieRound = teams.length > 1 && absDists.every(d => d === absDists[0]);

                         return (
                           <tr key={rIdx} className={`border-t ${darkMode ? 'border-white/5' : 'border-gray-700/10'}`}>
                             <td className="py-3 px-2 font-black text-sm opacity-70">
                               {r.isFinal ? 'Finale' : `#${rIdx + 1}`}
                             </td>
                             {teamOffsets.map((o) => {
                               const offsetStr = o.sum > 0 ? `+${o.sum}g` : `${o.sum}g`;
                               const isBullseye = o.absDist === 0;
                               const isSchnapps = SPECIAL_NUMBERS.includes(o.absDist);

                               return (
                                 <td key={o.teamId} className="py-3 px-2 text-center font-black text-sm whitespace-nowrap">
                                   <span>{offsetStr}</span>
                                   {isBullseye && <span className="ml-1" title="Volltreffer">🎯</span>}
                                   {isSchnapps && <span className="ml-1" title="Schnappszahl">🥂</span>}
                                   {isTieRound && <span className="ml-1" title="Gleichstand">🤝</span>}
                                 </td>
                               );
                             })}
                           </tr>
                         );
                       })}
                     </tbody>
                   </table>
                 </div>
               </div>
             ) : (
               rounds.length > 0 && (
                 <div ref={roundsAreaRef} className="w-full">
                   <h3 className="text-xl font-black mb-4 uppercase ml-2 flex items-center"><i className="fas fa-table mr-3 opacity-40"></i>Spieltabelle</h3>
                   <GameTable 
                     players={players} 
                     rounds={rounds} 
                     darkMode={darkMode} 
                     currentRoundResults={currentRoundResults} 
                     setCurrentRoundResults={setCurrentRoundResults} 
                     playerAccountLinks={playerAccountLinks}
                     getPlayerTitle={getPlayerTitle}
                     getPlayerNameBgColor={getPlayerNameBgColor}
                     getPlayerNameGlow={getPlayerNameGlow}
                     getPlayerAvatarFrame={getPlayerAvatarFrame}
                     getPlayerColumnTheme={getPlayerColumnTheme}
                     worldOfWiegenActive={worldOfWiegenEnabled}
                     activeQuests={activeQuests}
                     activeEffects={activeEffects}
                     onOpenQuestlog={() => setShowWorldOfWiegenQuestlog(true)}
                   />
                 </div>
               )
             )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-2">
                <button onClick={() => setShowStats(true)} className="py-4 rounded-2xl bg-brand text-white font-black shadow-lg cursor-pointer" style={{ backgroundColor: BRAND_COLOR }}><i className="fas fa-chart-line mr-2"></i>Statistik</button>
                <button onClick={downloadCSV} className="py-4 rounded-2xl bg-emerald-600 text-white font-black shadow-lg cursor-pointer"><i className="fas fa-file-csv mr-2"></i>CSV erstellen</button>
              </div>
              <button onClick={() => setShowAchievements(true)} className="w-full py-4 rounded-2xl bg-amber-500 text-white font-black shadow-lg flex items-center justify-center space-x-2"><i className="fas fa-trophy mr-2"></i><span>Achievements anzeigen ({earnedAchievements.length})</span></button>
              {(() => {
                const hasGuests = hasGuestsInCurrentGame();
                const hasAccountsSaved = accountResultsSaved.length > 0;
                if (!hasGuests && !hasAccountsSaved && !uploadMessage && autoSaveErrors.length === 0) return null;

                return (
                  <div className="mt-4 p-4 rounded-2xl border border-dashed border-gray-500/30 flex flex-col items-center justify-center space-y-2">
                    {hasAccountsSaved && (
                      <div className="w-full p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-bold text-center flex items-center justify-center space-x-1.5">
                        <span>✅</span>
                        <span>Ergebnisse automatisch in {accountResultsSaved.length} Account(s) gespeichert</span>
                      </div>
                    )}
                    {autoSaveErrors.length > 0 && (
                      <div className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-500 text-xs font-bold text-center space-y-2">
                        <div>
                          ❌ Ergebnisse nicht vollständig gespeichert: {autoSaveErrors.map(e => `${e.playerName} (${e.message})`).join(' • ')}
                        </div>
                        <p className="text-[11px] font-semibold opacity-85">
                          Die Ergebnisse bleiben im Speicher erhalten, bis sie erfolgreich gespeichert wurden.
                        </p>
                        <button
                          type="button"
                          disabled={autoSaveRetrying}
                          onClick={handleRetryAutoSave}
                          className="px-4 py-2 rounded-xl text-white font-black text-xs uppercase cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: BRAND_COLOR }}
                        >
                          {autoSaveRetrying ? 'Speichere …' : 'Erneut speichern'}
                        </button>
                      </div>
                    )}
                    {hasGuests && (
                      <>
                        <button 
                          onClick={openSaveModal} 
                          className="w-full py-4 rounded-2xl text-white font-black shadow-lg flex items-center justify-center space-x-2 active:scale-95 text-sm"
                          style={{ backgroundColor: BRAND_COLOR }}
                        >
                          <i className="fas fa-save mr-2"></i>
                          <span>
                            {(Object.keys(playerAccountLinks).length > 0 || Object.keys(teamMemberAccountLinks).length > 0 || hasAccountsSaved)
                              ? 'Gäste-Ergebnisse speichern'
                              : 'Ergebnisse speichern'}
                          </span>
                        </button>
                        <div className="text-xs font-bold text-center">
                          {resultsSaved ? (
                            <span className="text-emerald-500 flex items-center justify-center gap-1">
                              <span>✅</span> Gäste-Ergebnisse gespeichert
                            </span>
                          ) : (
                            <span className="text-amber-500 flex items-center justify-center gap-1">
                              <span>⚠️</span> Gäste-Ergebnisse noch nicht gespeichert
                            </span>
                          )}
                        </div>
                      </>
                    )}
                    {uploadMessage && (
                      <p className={`text-xs font-bold text-center ${uploadState === 'success' ? 'text-emerald-500' : 'text-red-500'}`}>
                        {uploadMessage}
                      </p>
                    )}
                  </div>
                );
              })()}

              <button onClick={handleExitToMainMenu} className={`w-full py-5 rounded-2xl border-2 border-black font-black uppercase tracking-widest mt-4 transition-colors cursor-pointer ${darkMode ? 'bg-slate-900/85 text-white hover:bg-slate-800' : 'bg-white/90 text-slate-900 hover:bg-white'}`}>zurück zum Hauptmenü</button>
          </div>
        )}
      </main>

      <footer className="relative z-10 mt-auto pt-16 pb-8 flex flex-col md:block items-center justify-center">
        <div className={`text-center text-[10px] font-black uppercase tracking-widest text-white bw-text-contour transition-opacity duration-500 ${showModeFooter ? 'opacity-95' : 'opacity-0'} mb-4 md:mb-0`}>
          {isShortMode ? '0,33 L Modus' : '500 ml Modus'}
        </div>
        {gameState === GameState.START && (
          <a
            id="become-member-btn"
            href="mailto:bundeswiega@gmail.com?subject=Fragen%20oder%20dem%20Verein%20beitreten"
            className="md:absolute md:bottom-4 md:left-4 py-3 px-5 rounded-full font-bold text-xs md:text-sm text-white shadow-lg transition-transform hover:scale-105 active:scale-95 z-50 flex items-center justify-center space-x-2 border border-white/10 my-2 md:my-0 w-fit h-fit"
            style={{ backgroundColor: BRAND_COLOR }}
          >
            <i className="fas fa-user-plus text-sm"></i>
            <span>Fragen oder dem Verein beitreten</span>
          </a>
        )}
        {gameState === GameState.START && (
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="md:absolute md:bottom-4 md:right-4 p-3 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-white shadow-lg transition-transform hover:scale-110 active:scale-90 z-50 my-2 md:my-0 flex items-center justify-center w-fit h-fit">
            <i className="fab fa-instagram text-xl"></i>
          </a>
        )}
      </footer>

      {/* Mobiler Pufferabstand für Smartphones */}
      <div className="h-40 sm:h-12 w-full flex-shrink-0 pointer-events-none" aria-hidden="true" />
      </>
      )}

      {/* --- MODALS --- */}
      {showExitWithoutSaveConfirm && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 animate-in fade-in">
            <div className={`rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 space-y-6 ${
              darkMode ? 'bg-slate-900 border-amber-500/40 text-white' : 'bg-white border-amber-500/40 text-gray-900'
            }`}>
            <div className="flex items-center justify-between border-b pb-4 border-amber-500/20">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-amber-500">
                <span className="mr-2.5 text-2xl">⚠️</span>
                <span>Ergebnisse nicht gespeichert</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowExitWithoutSaveConfirm(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="space-y-3 text-center">
              <p className="text-sm font-bold opacity-90 leading-relaxed">
                Möchtest du wirklich zum Hauptmenü zurückkehren,<br className="hidden sm:inline" /> ohne die Ergebnisse zu speichern?
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              {hasGuestsInCurrentGame() && (
                <button
                  type="button"
                  onClick={() => {
                    setShowExitWithoutSaveConfirm(false);
                    openSaveModal();
                  }}
                  className="w-full py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  <i className="fas fa-save"></i>
                  <span>Ergebnisse speichern</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (activeGameIdRef.current) {
                    abortActiveGame(activeGameIdRef.current);
                  }
                  setShowExitWithoutSaveConfirm(false);
                  window.location.reload();
                }}
                className="w-full py-3.5 rounded-2xl text-red-500 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center space-x-2"
              >
                <i className="fas fa-sign-out-alt"></i>
                <span>Trotzdem verlassen</span>
              </button>

              <button
                type="button"
                onClick={() => setShowExitWithoutSaveConfirm(false)}
                className={`w-full py-3 rounded-2xl border text-xs font-bold uppercase tracking-wider transition-colors ${
                  darkMode ? 'border-gray-700 text-gray-300 hover:bg-white/5' : 'border-gray-300 text-gray-600 hover:bg-black/5'
                }`}
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {showSaveModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-2 sm:p-4 animate-in fade-in overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border-2 space-y-6 max-h-[92dvh] min-h-0 overflow-y-auto pb-24 sm:pb-8 ${
              darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'
            }`}>
            <div className="flex items-center justify-between border-b pb-4 border-gray-500/20">
              <div>
                <h3 className="text-2xl font-black uppercase flex items-center tracking-tight" style={{ color: BRAND_COLOR }}>
                  <i className="fas fa-save mr-3 text-2xl"></i>
                  <span>
                    {(Object.keys(playerAccountLinks).length > 0 || Object.keys(teamMemberAccountLinks).length > 0 || accountResultsSaved.length > 0)
                      ? 'Gäste-Ergebnisse speichern'
                      : 'Ergebnisse speichern'}
                  </span>
                </h3>
                {(Object.keys(playerAccountLinks).length > 0 || Object.keys(teamMemberAccountLinks).length > 0 || accountResultsSaved.length > 0) && (
                  <p className="text-xs opacity-60 font-semibold mt-1">
                    Account-Spieler wurden bereits automatisch gespeichert.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {saveModalLoadingCsv ? (
              <div className="py-8 text-center space-y-3">
                <i className="fas fa-spinner animate-spin text-3xl" style={{ color: BRAND_COLOR }}></i>
                <p className="text-sm font-bold opacity-70">Lade Spielernamen aus CSV...</p>
              </div>
            ) : (
              <>
                {saveModalCsvError && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 text-xs font-bold flex items-center">
                    <i className="fas fa-exclamation-triangle mr-2 text-sm"></i>
                    <span>{saveModalCsvError} Es wird "➕ Neuer Name" verwendet.</span>
                  </div>
                )}

                {/* Table of participating players / items */}
                <div className="overflow-x-auto rounded-2xl border border-gray-500/20">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className={`border-b opacity-60 text-xs font-black uppercase ${
                        darkMode ? 'border-white/10 bg-white/5' : 'border-black/10 bg-black/5'
                      }`}>
                        <th className="py-3 px-3 text-center w-12">
                          <i className="fas fa-check-double text-xs opacity-60"></i>
                        </th>
                        <th className="py-3 px-3">{(gameState === GameState.RESULT_SCREEN && teams.length > 0) ? 'Gast (Team)' : 'Gast-Spieler'}</th>
                        <th className="py-3 px-3">Zuordnung</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getParticipatingItems().filter(item => !isLinkedToAccount(item)).map(item => {
                        const isChecked = saveModalChecked[item.id] !== false;
                        const friendUserIds = new Set(friends.map(f => f.id));
                        const assignableAccounts = clerkUsers
                          .filter(u => !accountResultsSaved.includes(u.id))
                          .sort((a, b) => {
                            const aIsMe = supabaseUser?.id === a.id;
                            const bIsMe = supabaseUser?.id === b.id;
                            if (aIsMe && !bIsMe) return -1;
                            if (!aIsMe && bIsMe) return 1;
                            const aIsFriend = friendUserIds.has(a.id);
                            const bIsFriend = friendUserIds.has(b.id);
                            if (aIsFriend && !bIsFriend) return -1;
                            if (!aIsFriend && bIsFriend) return 1;
                            return (a.name || '').localeCompare(b.name || '', 'de', { sensitivity: 'base' });
                          });
                        return (
                          <tr key={item.id} className={`border-t ${darkMode ? 'border-white/5' : 'border-gray-200/50'}`}>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => setSaveModalChecked(prev => ({ ...prev, [item.id]: !isChecked }))}
                                className="inline-flex items-center justify-center focus:outline-none"
                              >
                                <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                                  isChecked
                                    ? 'bg-[#238183] border-[#238183] text-white shadow-sm'
                                    : darkMode ? 'border-white/30 bg-slate-800' : 'border-gray-300 bg-gray-100'
                                }`}>
                                  {isChecked && <i className="fas fa-check text-xs"></i>}
                                </div>
                              </button>
                            </td>
                            <td className="py-3 px-3 font-bold text-xs md:text-sm">
                              <div>{item.name}</div>
                              {item.teamName && (
                                <span className="text-[10px] font-semibold opacity-60 block">{item.teamName}</span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <select
                                value={saveModalMappings[item.id] || '__NEW__'}
                                onChange={e => setSaveModalMappings(prev => ({ ...prev, [item.id]: e.target.value }))}
                                disabled={!isChecked}
                                className={`w-full p-2.5 rounded-xl border-2 font-bold text-xs transition-all focus:outline-none ${
                                  !isChecked
                                    ? 'opacity-30 cursor-not-allowed bg-gray-500/10 border-transparent'
                                    : darkMode
                                      ? 'bg-slate-800 border-slate-600 text-white focus:border-[#238183]'
                                      : 'bg-white border-gray-300 text-gray-900 focus:border-[#238183]'
                                }`}
                              >
                                <option value="__NEW__">➕ Neuer Gast-Name ({item.name})</option>
                                {assignableAccounts.length > 0 && (
                                  <optgroup label="👤 Account zuordnen (inkl. XP & Profil)">
                                    {assignableAccounts.map(acc => (
                                      <option key={`acc_${acc.id}`} value={`__ACCOUNT__:${acc.id}`}>
                                        👤 {acc.name}{supabaseUser?.id === acc.id ? ' (Du)' : ''}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                {csvNames.length > 0 && (
                                  <optgroup label="📋 Bestehender Gast / Historie">
                                    {csvNames.map(cName => (
                                      <option key={cName} value={cName}>
                                        {cName}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                            </td>
                          </tr>
                        );
                      })}

                    </tbody>
                  </table>
                </div>

                {saveModalError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold text-center">
                    {saveModalError}
                  </div>
                )}

                {saveModalSuccess ? (
                  <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-black text-center space-y-2 animate-in zoom-in-95">
                    <i className="fas fa-check-circle text-3xl block"></i>
                    <p className="text-base">Ergebnisse erfolgreich gespeichert!</p>
                  </div>
                ) : (
                  <div className="flex space-x-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowSaveModal(false)}
                      disabled={saveModalSubmitting}
                      className={`w-1/2 py-3.5 rounded-2xl font-bold border-2 transition-all active:scale-95 text-sm ${
                        darkMode ? 'border-white/20 text-white hover:bg-white/10' : 'border-black/20 text-gray-800 hover:bg-black/5'
                      }`}
                    >
                      Abbrechen
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveResultsModalSubmit}
                      disabled={saveModalSubmitting}
                      className="w-1/2 py-3.5 rounded-2xl font-black text-white shadow-lg transition-all active:scale-95 text-sm flex items-center justify-center space-x-2 disabled:opacity-50"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      {saveModalSubmitting ? (
                        <>
                          <i className="fas fa-spinner animate-spin"></i>
                          <span>Speichern...</span>
                        </>
                      ) : (
                        <>
                          <i className="fas fa-save"></i>
                          <span>Speichern</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        </>
      )}

      {showStartPlayerModal && (() => {
        const active = players.filter(p => !p.isDisqualified);
        const announcer = active.length > 0 ? active[announcingPlayerIndex % active.length] : null;
        return (
          <StartPlayerDrawModal
            isOpen={showStartPlayerModal}
            onClose={() => {
              setShowStartPlayerModal(false);
              setGameState(teams.length > 0 ? GameState.TEAM_ROUND_TARGET : GameState.ROUND_TARGET);
            }}
            players={players}
            selectedPlayer={announcer}
            playerAccountLinks={playerAccountLinks}
            getPlayerTitle={getPlayerTitle}
            getPlayerNameBgColor={getPlayerNameBgColor}
            getPlayerNameGlow={getPlayerNameGlow}
            getPlayerAvatarFrame={getPlayerAvatarFrame}
            darkMode={darkMode}
          />
        );
      })()}

      {showSummary && summaryData && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[400] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border-2 overflow-y-auto max-h-[92dvh] min-h-0 pb-24 sm:pb-8 ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white text-gray-900 border-gray-200'}`}>
            <h3 className="text-3xl font-black mb-6 text-center uppercase tracking-tighter" style={{ color: BRAND_COLOR }}>Rundenergebnis</h3>

            {summaryData.isTeamSummary ? (
              <div className="space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-bold opacity-50 uppercase tracking-widest">Team-Ergebnisse dieser Runde</p>
                  {summaryData.teamEval?.map((e: any, idx: number) => (
                    <div key={e.team.id} className={`p-4 rounded-2xl border flex items-center justify-between ${darkMode ? 'bg-white/5 border-white/10' : 'bg-black/5 border-black/10'}`}>
                      <div>
                        <span className="font-black text-sm" style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}>{e.team.name}</span>
                        <p className="text-xs opacity-60">Abstand: {e.rawOffsetSum > 0 ? `+${e.rawOffsetSum}` : e.rawOffsetSum}g</p>
                      </div>
                      <div className="text-right font-black text-lg">
                        {e.absDist}g
                      </div>
                    </div>
                  ))}
                </div>

                {summaryData.eventMessages && summaryData.eventMessages.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold opacity-50 uppercase tracking-widest">Ereignisse</p>
                    {summaryData.eventMessages.map((msg: string, idx: number) => (
                      <div key={idx} className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 font-bold text-sm flex items-center space-x-3">
                        <span>{msg}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-4 rounded-2xl border bg-brand/10 border-brand/30">
                  <p className="text-xs font-bold opacity-50 uppercase tracking-widest mb-2">Aktueller Punktestand (Strafpunkte)</p>
                  <div className="grid grid-cols-2 gap-2 text-sm font-black">
                    {teams.map((t, idx) => (
                      <div key={t.id} className="flex justify-between items-center p-2 rounded-xl bg-black/10">
                        <span style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}>{t.name}</span>
                        <span className="text-amber-500">{t.points} Pkt</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl border bg-red-500/10 flex items-center">
                  <i className="fas fa-skull text-red-500 mr-4 text-xl"></i>
                  <div><p className="text-[10px] font-bold opacity-50 uppercase">{teams.length ? 'Verlierer Team' : 'Größter Abstand'}</p><p className="text-lg font-black">{summaryData.furthestPlayers?.join(' & ')}</p></div>
                </div>
                {!teams.length && summaryData.exactHits?.length > 0 && (
                  <div className="p-4 rounded-2xl border bg-emerald-500/10 flex items-center">
                    <i className="fas fa-bullseye text-emerald-500 mr-4 text-xl"></i>
                    <div><p className="text-[10px] font-bold opacity-50 uppercase">Volltreffer!</p><p className="text-lg font-black">{summaryData.exactHits.join(', ')}</p></div>
                  </div>
                )}
                {!teams.length && summaryData.specialHits?.length > 0 && (
                  <div className="p-4 rounded-2xl border bg-amber-500/10 flex items-center">
                    <span className="text-2xl mr-4">🥂</span>
                    <div><p className="text-[10px] font-bold opacity-50 uppercase">Schnappszahl!</p><p className="text-sm font-black">{summaryData.specialHits.map((s:any)=>`${s.playerName} (${s.value}g)`).join(', ')}</p></div>
                  </div>
                )}
                {!teams.length && summaryData.duplicates?.length > 0 && (
                  <div className="p-4 rounded-2xl border bg-indigo-500/10 flex items-center">
                    <i className="fas fa-clone text-indigo-500 mr-4 text-xl"></i>
                    <div><p className="text-[10px] font-bold opacity-50 uppercase">Wiegezwillinge!</p><p className="text-sm font-black">{summaryData.duplicates.map((d:any)=>`${d.playerNames.join(' & ')} (${d.weight}g)`).join(', ')}</p></div>
                  </div>
                )}
              </div>
            )}
            <button onClick={handleModalSequence} className="w-full mt-10 text-white font-black py-5 rounded-2xl shadow-xl uppercase active:scale-95" style={{ backgroundColor: BRAND_COLOR }}>Weiter</button>
          </div>
        </div>
        </>
      )}

      {showAchievements && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[450] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border-2 overflow-y-auto max-h-[92dvh] min-h-0 pb-24 sm:pb-8 ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white text-gray-900'}`}>
            <div className="flex items-center justify-center space-x-3 mb-6">
              <i className="fas fa-trophy text-3xl text-amber-500 animate-bounce"></i>
              <h3 className="text-3xl font-black uppercase tracking-tighter" style={{ color: BRAND_COLOR }}>
                {newlyEarnedAchievements.length > 0 ? "Achievement Freigeschaltet!" : "Achievements"}
              </h3>
            </div>

            {(newlyEarnedAchievements.length > 0 ? newlyEarnedAchievements : earnedAchievements).length === 0 ? (
              <div className="p-8 text-center opacity-60">
                <i className="fas fa-lock text-4xl mb-4 block"></i>
                <p className="font-bold">Noch keine Achievements freigeschaltet.</p>
                <p className="text-xs mt-2">Spiele weiter und meistere die Herausforderungen!</p>
              </div>
            ) : (
              <div className="space-y-4 my-6">
                {(newlyEarnedAchievements.length > 0 ? newlyEarnedAchievements : earnedAchievements).map((ach, idx) => {
                  const rarityBadge = {
                    common: "bg-gray-500/20 text-gray-400 border-gray-500/30",
                    uncommon: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                    rare: "bg-blue-500/20 text-blue-400 border-blue-500/30",
                    epic: "bg-purple-500/20 text-purple-400 border-purple-500/30",
                    legendary: "bg-amber-500/20 text-amber-400 border-amber-500/30"
                  }[ach.rarity] || "bg-gray-500/20 text-gray-400";

                  return (
                    <div key={`${ach.id}-${ach.roundNumber ?? 'single'}-${idx}`} className={`p-4 rounded-2xl border flex items-start space-x-4 ${darkMode ? 'bg-slate-900/50 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="flex items-center justify-center shrink-0">
                        <AchievementBadge
                          achievementId={ach.id}
                          rarity={ach.rarity}
                          isNew={newlyEarnedAchievements.length > 0}
                          className="w-14 h-14"
                          fallbackEmoji={ach.icon}
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-black text-lg">{ach.title}</h4>
                            {ach.roundNumber !== undefined && (
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                Runde {ach.roundNumber}
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${rarityBadge}`}>
                            {ach.rarity}
                          </span>
                        </div>
                        <p className="text-xs opacity-70 mt-1">{ach.description}</p>
                        <PlayerBadges earnedBy={ach.earnedBy} playersList={players} darkMode={darkMode} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              onClick={handleModalSequence}
              className="w-full mt-6 text-white font-black py-5 rounded-2xl shadow-xl uppercase active:scale-95"
              style={{ backgroundColor: BRAND_COLOR }}
            >
              Weiter
            </button>
          </div>
        </div>
        </>
      )}

      {showFinalIntro && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/75 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[420] flex items-center justify-center p-4 text-center">
            <div className="max-w-lg w-full rounded-3xl p-6 sm:p-8 bg-slate-900 border border-yellow-500/30 shadow-2xl">
              <h2 className="text-5xl font-black mb-6 uppercase text-yellow-500 italic animate-pulse">Das Finale</h2>
              <div className={`bg-slate-800 border ${darkMode ? 'border-white/10' : 'border-white/15'} p-8 rounded-3xl mb-8 text-white text-left`}>
                <p className="text-xs font-bold opacity-50 uppercase mb-4 tracking-widest">Die letzte Runde wurde ausgelöst:</p>
                <ul className="space-y-4 mb-8">
                  {triggeringPlayers.map((p, i) => (
                    <li key={i} className="flex flex-col border-l-4 border-yellow-500 pl-4">
                      <span className="font-black text-xl uppercase">{p.name}</span>
                      <span className="text-xs opacity-60">Füllstand: {p.weight}g <span className="mx-2">|</span> Grenzwert: {p.limit}g</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm font-bold leading-relaxed border-t border-white/10 pt-4">Trinkt eure Gläser leer und schätzt anschließend euer individuelles <span className="text-yellow-400 uppercase">Leergewicht!</span></p>
              </div>
              <button onClick={startFinalSequence} className="w-full text-white font-black py-6 rounded-3xl text-2xl uppercase shadow-2xl active:scale-95 transition-all" style={{ backgroundColor: GOLD_COLOR }}>OK</button>
            </div>
          </div>
        </>
      )}

      {disqualifiedNotice && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-sm w-full ${darkMode ? 'bg-slate-900' : 'bg-white'} border-4 border-red-500 shadow-2xl text-center`}>
              <i className="fas fa-skull-crossbones text-5xl text-red-500 mb-6"></i>
              <h3 className="text-2xl font-black mb-4 uppercase text-red-500">Ausgeschieden!</h3>
              <div className="space-y-2 mb-8">
                {disqualifiedNotice.map((n, i) => (
                  <div key={i} className="font-black text-lg">{n.name} <span className="opacity-50 text-xs">({n.diff}g Abstand)</span></div>
                ))}
              </div>
              <p className="opacity-70 text-sm mb-10">Ein Abstand von mehr als 50 Gramm zum Zielgewicht bedeutet das sofortige Aus.</p>
              <button onClick={() => { setDisqualifiedNotice(null); triggerNextStep(); }} className="w-full py-4 rounded-xl bg-red-500 text-white font-bold uppercase active:scale-95 shadow-lg">OK</button>
            </div>
          </div>
        </>
      )}

      {showAutoTargetModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[430] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-md w-full shadow-2xl border-2 border-emerald-500 ${darkMode ? 'bg-gray-800' : 'bg-white'} text-center`}>
              <h3 className="text-2xl font-black mb-4 uppercase text-emerald-500">Auto-Zielgewicht</h3>
              <p className="opacity-80 mb-6 text-sm leading-relaxed">{showAutoTargetModal.reason}</p>
              <div className={`p-6 rounded-2xl mb-8 ${darkMode ? 'bg-gray-700' : 'bg-black/5'}`}>
                <p className="text-[10px] font-bold opacity-50 mb-1 uppercase tracking-widest">Neues Ziel</p>
                <p className="text-5xl font-black" style={{ color: BRAND_COLOR }}>{showAutoTargetModal.target}g</p>
              </div>
              <button onClick={() => { handleTargetWeightConfirm(showAutoTargetModal.target); setShowAutoTargetModal(null); }} className="w-full text-white font-bold py-4 rounded-xl shadow-lg active:scale-95" style={{ backgroundColor: GOLD_COLOR }}>OK</button>
            </div>
          </div>
        </>
      )}

      {targetWeightError && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[700] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-sm w-full ${darkMode ? 'bg-slate-900' : 'bg-white'} border-4 border-red-500 text-center shadow-2xl`}>
              <h3 className="text-2xl font-black mb-4 uppercase text-red-500">Ungültig</h3>
              <p className="opacity-80 mb-8 text-sm leading-relaxed">{targetWeightError.message}</p>
              <button onClick={() => { setNextTargetInput(targetWeightError.correction.toString()); setTargetWeightError(null); }} className="w-full text-white font-bold py-4 rounded-xl shadow-lg" style={{ backgroundColor: '#ef4444' }}>Korrigieren</button>
            </div>
          </div>
        </>
      )}

      {plausibilityModal && plausibilityModal.warnings.length > 0 && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[690] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[700] flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="plausibility-modal-title"
              className={`rounded-3xl p-6 max-w-md w-full shadow-2xl border-2 border-amber-500 ${darkMode ? 'bg-slate-900 text-white' : 'bg-white text-gray-900'}`}
            >
              <h3 id="plausibility-modal-title" className="text-lg font-black uppercase text-amber-500 text-center mb-1">
                Eingaben prüfen
              </h3>
              <p className="text-xs opacity-75 text-center mb-4">
                Mindestens ein Gewicht wirkt unplausibel. Bitte kurz prüfen, bevor die Runde ausgewertet wird.
              </p>
              <div className="space-y-2 max-h-60 overflow-y-auto mb-5">
                {plausibilityModal.warnings.map((w, idx) => (
                  <div
                    key={`${w.playerId}-${w.reason}-${idx}`}
                    className={`p-3 rounded-2xl border text-left ${darkMode ? 'bg-amber-500/10 border-amber-500/30' : 'bg-amber-50 border-amber-300'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm truncate">{w.playerName}</span>
                      <span className="font-black text-sm tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                        {w.weightGrams}g
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                      {getWeightWarningReasonLabel(w.reason)}
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5 leading-snug">
                      {w.message}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setPlausibilityModal(null)}
                  className={`flex-1 py-3 px-4 rounded-xl font-black text-sm border-2 cursor-pointer active:scale-95 transition-all ${darkMode ? 'border-white/20 bg-white/10 text-white hover:bg-white/15' : 'border-gray-300 bg-gray-100 text-gray-900 hover:bg-gray-200'}`}
                >
                  Zurück &amp; korrigieren
                </button>
                <button
                  type="button"
                  onClick={plausibilityModal.onConfirm}
                  className="flex-1 py-3 px-4 rounded-xl font-black text-sm text-white shadow-lg cursor-pointer active:scale-95 transition-all"
                  style={{ backgroundColor: BRAND_COLOR }}
                >
                  Trotzdem auswerten
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {startWeightError && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[700] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-sm w-full ${darkMode ? 'bg-slate-900' : 'bg-white'} border-4 border-red-500 text-center shadow-2xl`}>
              <h3 className="text-2xl font-black mb-4 uppercase text-red-500">Eingabefehler</h3>
              <p className="opacity-80 mb-8 text-sm leading-relaxed">{startWeightError}</p>
              <button onClick={() => setStartWeightError(null)} className="w-full text-white font-bold py-4 rounded-xl shadow-lg" style={{ backgroundColor: '#ef4444' }}>OK</button>
            </div>
          </div>
        </>
      )}

      {showResetConfirm && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-sm w-full shadow-2xl text-center border-2 border-red-500 ${darkMode ? 'bg-slate-900' : 'bg-white'}`}>
              <h3 className="text-2xl font-black mb-4 uppercase text-red-500">Abbrechen?</h3>
              <p className="opacity-70 mb-8 text-sm">Der aktuelle Spielstand geht verloren.</p>
              <div className="flex flex-col space-y-3">
                <button onClick={resetToStart} className="py-4 rounded-xl bg-red-600 text-white font-bold uppercase active:scale-95">Bestätigen</button>
                <button onClick={() => setShowResetConfirm(false)} className="py-4 rounded-xl border-2 font-bold uppercase active:scale-95">Zurück</button>
              </div>
            </div>
          </div>
        </>
      )}

      {showRecords && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-4 sm:p-6 md:p-8 max-w-4xl w-full max-h-[92dvh] min-h-0 overflow-y-auto shadow-2xl border-2 flex flex-col pb-36 sm:pb-8 relative ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-black'}`}>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-black uppercase flex items-center" style={{ color: BRAND_COLOR }}>
                <i className="fas fa-trophy mr-3 text-yellow-500"></i>Rekorde & Statistiken
              </h3>
              <div className="flex items-center space-x-2">

                <button 
                  onClick={() => setShowRecords(false)}
                  className="w-10 h-10 rounded-full flex items-center justify-center border font-bold hover:bg-black/10 active:scale-90"
                >
                  ✕
                </button>
              </div>
            </div>

            {recordsLoading ? (
              <div className="flex flex-col items-center justify-center py-20 space-y-4">
                <i className="fas fa-spinner animate-spin text-3xl" style={{ color: BRAND_COLOR }}></i>
                <p className="text-sm font-bold opacity-60">Statistiken werden vom Cloud Storage abgerufen...</p>
              </div>
            ) : recordsError ? (
              <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-center space-y-4 my-10">
                <i className="fas fa-exclamation-triangle text-3xl text-red-500"></i>
                <p className="text-sm font-bold text-red-500">{recordsError}</p>
                <button onClick={fetchRecords} className="px-5 py-2 rounded-xl bg-red-500 text-white font-bold text-xs uppercase hover:bg-red-600 active:scale-95">Erneut versuchen</button>
              </div>
            ) : (
              <div>
                {/* Haupt-Tabs: Wiegschaft | Spiele | Achievements */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-gray-500/10 pb-4">
                  <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar scroll-smooth pb-1 sm:pb-0">
                    {([
                      { id: 'Wiegschaften', label: 'Wiegschaft', icon: 'fas fa-shield-alt' },
                      { id: 'Spiele', label: 'Spiele', icon: 'fas fa-gamepad' },
                      { id: 'Achievements', label: 'Achievements', icon: 'fas fa-trophy' },
                    ] as const).map(tab => {
                      const isActive = activeRecordsTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          id={`records-tab-${tab.id.toLowerCase()}`}
                          onClick={() => {
                            playGlobalClickSound();
                            setActiveRecordsTab(tab.id);
                          }}
                          title={!isActive ? tab.label : undefined}
                          className={`px-3.5 sm:px-4 py-2 rounded-xl font-black text-xs md:text-sm transition-all whitespace-nowrap cursor-pointer flex items-center space-x-2 shrink-0 relative group ${
                            isActive 
                              ? 'text-white shadow-md' 
                              : 'opacity-50 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                          style={{ backgroundColor: isActive ? BRAND_COLOR : 'transparent' }}
                        >
                          <i className={`${tab.icon} text-xs shrink-0`}></i>
                          <span className={isActive ? 'inline' : 'hidden md:inline'}>
                            {tab.label}
                          </span>
                          {!isActive && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block px-2 py-1 bg-slate-900 text-slate-200 text-xs rounded-lg shadow-lg border border-slate-700 whitespace-nowrap z-50 md:hidden pointer-events-none">
                              {tab.label}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Unter-Reiter für Spiele (Standard, Speedwiegen, Teamwiegen) & Flaschengrößen-Schieberegler */}
                {activeRecordsTab === 'Spiele' && (
                  <div
                    id="records-games-subtabs-container"
                    className="flex flex-row items-center justify-between gap-2 mb-5 p-2 sm:p-2.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-gray-500/10 flex-wrap lg:flex-nowrap"
                  >
                    <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-0.5 sm:pb-0">
                      {([
                        { id: 'Standardspiel', label: GAME_MODE_META.standard.shortLabel, emoji: GAME_MODE_META.standard.emoji },
                        { id: '1v1', label: GAME_MODE_META.duel.shortLabel, emoji: GAME_MODE_META.duel.emoji },
                        { id: 'Speedwiegen', label: GAME_MODE_META.speed.shortLabel, emoji: GAME_MODE_META.speed.emoji },
                        { id: 'Teamwiegen', label: GAME_MODE_META.team.shortLabel, emoji: GAME_MODE_META.team.emoji },
                      ] as const).map(sub => {
                        const isActive = recordsGamesSubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            id={`records-game-subtab-${sub.id.toLowerCase()}`}
                            onClick={() => {
                              playGlobalClickSound();
                              setRecordsGamesSubTab(sub.id);
                            }}
                            title={!isActive ? sub.label : undefined}
                            aria-label={sub.label}
                            className={`px-3 sm:px-3.5 py-1.5 rounded-xl font-bold text-xs md:text-sm transition-all whitespace-nowrap cursor-pointer flex items-center space-x-1.5 shrink-0 relative group ${
                              isActive
                                ? 'bg-[#238183] text-white shadow-sm'
                                : 'opacity-65 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <span className="text-sm leading-none shrink-0">{sub.emoji}</span>
                            <span className={isActive ? 'inline' : 'hidden md:inline'}>
                              {sub.label}
                            </span>
                            {!isActive && (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block px-2 py-1 bg-slate-900 text-slate-200 text-xs rounded-lg shadow-lg border border-slate-700 whitespace-nowrap z-50 md:hidden pointer-events-none">
                                {sub.label}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Schieberegler an der rechten Seite wenn Standard, 1v1 oder Speedwiegen aktiv */}
                    {(recordsGamesSubTab === 'Standardspiel' || recordsGamesSubTab === '1v1' || recordsGamesSubTab === 'Speedwiegen') && (
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {recordsGamesSubTab === 'Standardspiel' && (
                          <div
                            id="records-min-games-toggle-container"
                            className="flex items-center gap-2 bg-white/70 dark:bg-slate-800/80 border border-gray-500/20 px-3 py-1.5 rounded-xl shadow-sm shrink-0"
                          >
                            <button
                              type="button"
                              id="records-min-games-btn-all"
                              onClick={() => {
                                playGlobalClickSound();
                                setStandardMinGamesFilter('all');
                              }}
                              className={`text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                standardMinGamesFilter === 'all'
                                  ? 'text-[#238183] font-black'
                                  : 'opacity-60 hover:opacity-100'
                              }`}
                            >
                              Alle
                            </button>

                            <button
                              type="button"
                              id="records-min-games-switch"
                              role="switch"
                              aria-checked={standardMinGamesFilter === '3plus'}
                              aria-label="Mindestanzahl Spiele für Ranglisten umschalten zwischen Alle und 3+ Spiele"
                              onClick={() => {
                                playGlobalClickSound();
                                setStandardMinGamesFilter(prev => prev === '3plus' ? 'all' : '3plus');
                              }}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none shrink-0 ${
                                standardMinGamesFilter === '3plus'
                                  ? 'bg-[#238183]'
                                  : (darkMode ? 'bg-slate-700' : 'bg-gray-300')
                              }`}
                              title={standardMinGamesFilter === '3plus' ? 'Aktiv: Nur Spieler mit 3+ Spielen (Klicken für Alle)' : 'Inaktiv: Alle Spieler (Klicken für 3+ Spiele)'}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                                  standardMinGamesFilter === '3plus' ? 'translate-x-6' : 'translate-x-1'
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              id="records-min-games-btn-3plus"
                              onClick={() => {
                                playGlobalClickSound();
                                setStandardMinGamesFilter('3plus');
                              }}
                              className={`text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                                standardMinGamesFilter === '3plus'
                                  ? 'text-[#238183] font-black'
                                  : 'opacity-60 hover:opacity-100'
                              }`}
                            >
                              3+ Spiele
                            </button>
                          </div>
                        )}

                        <div
                          id="records-volume-toggle-container"
                          className="flex items-center gap-2 bg-white/70 dark:bg-slate-800/80 border border-gray-500/20 px-3 py-1.5 rounded-xl shadow-sm shrink-0"
                        >
                          <button
                            type="button"
                            id="records-volume-btn-500ml"
                            onClick={() => {
                              playGlobalClickSound();
                              if (recordsGamesSubTab === 'Standardspiel') setStandardspielSizeTab('500ml');
                              else if (recordsGamesSubTab === '1v1') setDuelSizeTab('500ml');
                              else setSpeedwiegenSizeTab('500ml');
                            }}
                            className={`text-xs font-bold transition-all cursor-pointer ${
                              (recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '500ml'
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
                            aria-checked={(recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '0,33L'}
                            aria-label="Flaschengröße umschalten zwischen 500ml und 0,33L"
                            onClick={() => {
                              playGlobalClickSound();
                              if (recordsGamesSubTab === 'Standardspiel') {
                                setStandardspielSizeTab(prev => prev === '500ml' ? '0,33L' : '500ml');
                              } else if (recordsGamesSubTab === '1v1') {
                                setDuelSizeTab(prev => prev === '500ml' ? '0,33L' : '500ml');
                              } else {
                                setSpeedwiegenSizeTab(prev => prev === '500ml' ? '0,33L' : '500ml');
                              }
                            }}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus:outline-none shrink-0 ${
                              (recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '0,33L'
                                ? 'bg-[#238183]'
                                : (darkMode ? 'bg-slate-700' : 'bg-gray-300')
                            }`}
                            title={(recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '0,33L' ? 'Aktiv: 0,33L (Klicken für 500ml)' : 'Inaktiv: 500ml (Klicken für 0,33L)'}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ease-in-out ${
                                (recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '0,33L' ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            id="records-volume-btn-033l"
                            onClick={() => {
                              playGlobalClickSound();
                              if (recordsGamesSubTab === 'Standardspiel') setStandardspielSizeTab('0,33L');
                              else if (recordsGamesSubTab === '1v1') setDuelSizeTab('0,33L');
                              else setSpeedwiegenSizeTab('0,33L');
                            }}
                            className={`text-xs font-bold transition-all cursor-pointer ${
                              (recordsGamesSubTab === 'Standardspiel' ? standardspielSizeTab : recordsGamesSubTab === '1v1' ? duelSizeTab : speedwiegenSizeTab) === '0,33L'
                                ? 'text-[#238183] font-black'
                                : 'opacity-60 hover:opacity-100'
                            }`}
                          >
                            0,33L
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Main Records viewport */}
                {(() => {
                  if (activeRecordsTab === 'Wiegschaften') {
                    return (
                      <GuildsLeaderboardView
                        darkMode={darkMode}
                        currentUserId={supabaseUser?.id}
                      />
                    );
                  }

                  const list = parseRecords(recordsData || []);

                  if (activeRecordsTab === 'Achievements') {
                    // Aggregation structure for achievements
                    const achGroupMap: Record<string, {
                      id: string;
                      title: string;
                      description: string;
                      icon: string;
                      rarity: string;
                      earnedTogether: boolean;
                      awards: Array<{ date: string; players: string[]; earnedTogether: boolean }>;
                    }> = {};

                    // Initialize with all master definitions so unlocked/locked status can be tracked
                    MASTER_ACHIEVEMENTS_DEFINITIONS.forEach(def => {
                      achGroupMap[def.id] = {
                        id: def.id,
                        title: def.title,
                        description: def.description,
                        icon: def.icon,
                        rarity: def.rarity,
                        earnedTogether: !!def.earnedTogether,
                        awards: []
                      };
                    });

                    const ensureAchGroup = (achId: string, achMeta?: any) => {
                      if (!achGroupMap[achId]) {
                        const meta = getAchievementMeta(achId, achMeta);
                        achGroupMap[achId] = {
                          id: achId,
                          title: meta.title,
                          description: meta.description,
                          icon: meta.icon,
                          rarity: meta.rarity,
                          earnedTogether: Boolean(meta.earnedTogether || achMeta?.earnedTogether || achMeta?.earned_together || TOGETHER_ACHIEVEMENT_IDS.includes(achId)),
                          awards: []
                        };
                      }
                      return achGroupMap[achId];
                    };

                    // Pro-Inhaber-Deduplizierung anhand user_id (Accounts) bzw. player_name (Gäste) mit 5-Minuten-Regel;
                    // earned_with wird vollständig ignoriert, damit Championswiegtabelle und Profil exakt übereinstimmen.
                    const eventsByAchAndOwner: Record<string, Array<{ date: string; mode: string; createdAtMs: number }>> = {};

                    const addPerGameAward = (
                      achId: string,
                      achMeta: any,
                      date: string,
                      mode: string,
                      ownerNameRaw: string,
                      isTogetherFlag: boolean,
                      createdAtMs: number,
                      ownerUserId?: string | null
                    ) => {
                      if (!achId) return;
                      const ownerName = String(ownerNameRaw || '').trim();
                      if (!ownerName || ownerName.toLowerCase() === 'und andere') return;

                      const canonicalId = resolveCanonicalAchievementId({ id: achId }) || achId;
                      const group = ensureAchGroup(canonicalId, achMeta);
                      const normMode = normalizeGameMode(mode || '').toLowerCase();
                      const ownerKey = ownerUserId
                        ? `uid:${String(ownerUserId)}`
                        : `guest:${ownerName.toLowerCase()}`;
                      const evKey = `${canonicalId}|${ownerKey}`;

                      if (!eventsByAchAndOwner[evKey]) eventsByAchAndOwner[evKey] = [];
                      const prevEvents = eventsByAchAndOwner[evKey];

                      const isDuplicate = createdAtMs > 0
                        ? prevEvents.some(ev => ev.createdAtMs > 0 && Math.abs(createdAtMs - ev.createdAtMs) <= ACHIEVEMENT_DUPLICATE_WINDOW_MS)
                        : prevEvents.some(ev => ev.createdAtMs === 0 && ev.date === date && ev.mode === normMode);

                      if (isDuplicate) return;

                      prevEvents.push({ date, mode: normMode, createdAtMs });
                      group.awards.push({
                        date,
                        players: [ownerName],
                        earnedTogether: isTogetherFlag
                      });
                    };

                    if (allDbAchievements.length > 0) {
                      const sortedDbAchs = [...allDbAchievements].sort((a, b) => {
                        const ta = getAchievementTimestampMs(a.created_at);
                        const tb = getAchievementTimestampMs(b.created_at);
                        if (ta !== tb) return ta - tb;
                        const ida = a.id !== undefined && a.id !== null ? String(a.id) : '';
                        const idb = b.id !== undefined && b.id !== null ? String(b.id) : '';
                        return ida.localeCompare(idb);
                      });

                      const seenDbRowIds = new Set<string>();
                      sortedDbAchs.forEach(a => {
                        if (!a) return;
                        const rowIdStr = a.id !== undefined && a.id !== null ? String(a.id) : undefined;
                        if (rowIdStr) {
                          if (seenDbRowIds.has(rowIdStr)) return;
                          seenDbRowIds.add(rowIdStr);
                        }
                        const achId = a.achievement_id || a.id;
                        if (!achId) return;
                        const ownerName = String(a.player_name || '').trim();
                        if (!ownerName) return;

                        const mDef = MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.id === achId);
                        const isTogether = Boolean(
                          typeof a.earned_together === 'boolean'
                            ? (a.earned_together || mDef?.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(achId))
                            : (mDef?.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(achId))
                        );
                        const dateStr = formatAchievementDate(a.date, a.created_at);
                        const createdAtMs = getAchievementTimestampMs(a.created_at);

                        addPerGameAward(
                          achId,
                          a,
                          dateStr,
                          a.game_mode || '',
                          ownerName,
                          isTogether,
                          createdAtMs,
                          a.user_id || null
                        );
                      });
                    } else {
                      // Fallback auf Bestenlisten-Records, falls offline/keine direkte DB-Verbindung
                      list.forEach(item => {
                        if (item.playerName && item.achievements && Array.isArray(item.achievements)) {
                          item.achievements.forEach(ach => {
                            const mDef = MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.id === ach.id);
                            const isTogether = Boolean(
                              typeof ach.earnedTogether === 'boolean'
                                ? (ach.earnedTogether || mDef?.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(ach.id))
                                : (mDef?.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(ach.id))
                            );
                            addPerGameAward(
                              ach.id,
                              ach,
                              item.date,
                              item.game_mode || item.gameMode || '',
                              item.playerName,
                              isTogether,
                              0,
                              null
                            );
                          });
                        }
                      });
                    }

                    // Ungespeicherte Achievements der laufenden Session nur ergänzen, wenn der jeweilige Spieler noch nicht gespeichert wurde
                    if (gameState === GameState.RESULT_SCREEN || gameState === GameState.SPEED_RESULT) {
                      const todayStr = new Date().toLocaleDateString('de-DE');
                      const nowMs = Date.now();
                      const isSpeedResultScreen = gameState === GameState.SPEED_RESULT;
                      earnedAchievements.forEach(ach => {
                        const mDef = MASTER_ACHIEVEMENTS_DEFINITIONS.find(d => d.id === ach.id);
                        const isTogether = Boolean(ach.earnedTogether || mDef?.earnedTogether || TOGETHER_ACHIEVEMENT_IDS.includes(ach.id));
                        const rawPlayers = Array.isArray(ach.earnedBy) ? ach.earnedBy : [];
                        const unsavedPlayers = rawPlayers.filter(pName => {
                          const lower = String(pName || '').trim().toLowerCase();
                          if (!lower || lower === 'und andere') return false;
                          if (resultsSaved) return false;
                          if (isSpeedResultScreen) {
                            if (speedUserId && accountResultsSaved.includes(speedUserId)) return false;
                            if (savedGuestItemIds.includes('speed_player')) return false;
                          } else {
                            const matchingPlayer = players.find(pl => pl.name.trim().toLowerCase() === lower);
                            const linkedUid = matchingPlayer?.userId
                              || (matchingPlayer ? playerAccountLinks[matchingPlayer.id]?.userId : undefined)
                              || (matchingPlayer ? teamMemberAccountLinks[matchingPlayer.id]?.userId : undefined);
                            if (linkedUid && accountResultsSaved.includes(linkedUid)) return false;
                            if (matchingPlayer && savedGuestItemIds.includes(matchingPlayer.id)) return false;
                          }
                          const matchingPl = !isSpeedResultScreen
                            ? players.find(pl => pl.name.trim().toLowerCase() === lower)
                            : null;
                          const linkedUid = isSpeedResultScreen
                            ? (speedUserId || undefined)
                            : (matchingPl?.userId
                                || (matchingPl ? playerAccountLinks[matchingPl.id]?.userId : undefined)
                                || (matchingPl ? teamMemberAccountLinks[matchingPl.id]?.userId : undefined));
                          const alreadyInDbRecently = allDbAchievements.some(dbAch => {
                            if ((dbAch.achievement_id || dbAch.id) !== ach.id) return false;
                            if (formatAchievementDate(dbAch.date, dbAch.created_at) !== todayStr) return false;
                            const dbMs = getAchievementTimestampMs(dbAch.created_at);
                            if (!dbMs || Math.abs(nowMs - dbMs) > 30 * 60 * 1000) return false;
                            if (linkedUid && dbAch.user_id) return dbAch.user_id === linkedUid;
                            const dbNameLower = String(dbAch.player_name || '').trim().toLowerCase();
                            return !dbAch.user_id && dbNameLower === lower;
                          });
                          return !alreadyInDbRecently;
                        });

                        if (unsavedPlayers.length > 0) {
                          const currentSessionMode = isSpeedResultScreen
                            ? (speedIsShortMode ? 'Speedwiegen (0,33L)' : 'Speedwiegen (500ml)')
                            : teams.length > 0
                            ? 'Teamwiegen'
                            : (isShortMode ? 'Standardspiel (0,33L)' : 'Standardspiel (500ml)');
                          unsavedPlayers.forEach(uName => {
                            const matchingPl = !isSpeedResultScreen
                              ? players.find(pl => pl.name.trim().toLowerCase() === String(uName || '').trim().toLowerCase())
                              : null;
                            const linkedUid = isSpeedResultScreen
                              ? (speedUserId || null)
                              : (matchingPl?.userId
                                  || (matchingPl ? playerAccountLinks[matchingPl.id]?.userId : null)
                                  || (matchingPl ? teamMemberAccountLinks[matchingPl.id]?.userId : null)
                                  || null);
                            const achCreatedAtMs = ach.createdAt ? (getAchievementTimestampMs(ach.createdAt) || nowMs) : nowMs;
                            addPerGameAward(
                              ach.id,
                              ach,
                              todayStr,
                              currentSessionMode,
                              uName,
                              isTogether,
                              achCreatedAtMs,
                              linkedUid
                            );
                          });
                        }
                      });
                    }

                    const allGroups = Object.values(achGroupMap);

                    const filteredGroups = allGroups.filter(g => {
                      if (activeAchSubTab === 'Standardspiel') {
                        return !g.id.startsWith('speed_') && !g.id.startsWith('team_') && !g.id.startsWith('tournament_');
                      }
                      if (activeAchSubTab === 'Speedwiegen') {
                        return g.id.startsWith('speed_');
                      }
                      if (activeAchSubTab === 'Teamwiegen') {
                        return g.id.startsWith('team_');
                      }
                      if (activeAchSubTab === 'Turnier') {
                        return g.id.startsWith('tournament_');
                      }
                      return true;
                    });

                    let totalDefsForSubTab = MASTER_ACHIEVEMENTS_DEFINITIONS.length;
                    if (activeAchSubTab === 'Standardspiel') {
                      totalDefsForSubTab = MASTER_ACHIEVEMENTS_DEFINITIONS.filter(a => !a.id.startsWith('speed_') && !a.id.startsWith('team_') && !a.id.startsWith('tournament_')).length;
                    } else if (activeAchSubTab === 'Speedwiegen') {
                      totalDefsForSubTab = MASTER_ACHIEVEMENTS_DEFINITIONS.filter(a => a.id.startsWith('speed_')).length;
                    } else if (activeAchSubTab === 'Teamwiegen') {
                      totalDefsForSubTab = MASTER_ACHIEVEMENTS_DEFINITIONS.filter(a => a.id.startsWith('team_')).length;
                    } else if (activeAchSubTab === 'Turnier') {
                      totalDefsForSubTab = MASTER_ACHIEVEMENTS_DEFINITIONS.filter(a => a.id.startsWith('tournament_')).length;
                    }

                    const unlockedGroups = filteredGroups.filter(g => g.awards.length > 0);
                    const totalUniqueUnlocked = unlockedGroups.length;

                    // Player stats (case-insensitiv aggregiert)
                    const playerCountsByLower: Record<string, { displayName: string; count: number }> = {};
                    const playerUniqueAchSets: Record<string, { displayName: string; achIds: Set<string> }> = {};
                    let mostFrequentAch: { id: string; title: string; icon: string; rarity: string; count: number } | null = null;
                    let maxAchCount = 0;
                    let mostPlayersAch: { id: string; title: string; icon: string; rarity: string; uniqueCount: number; totalCount: number } | null = null;

                    unlockedGroups.forEach(g => {
                      const countForThisAch = g.awards.length;
                      if (countForThisAch > maxAchCount) {
                        maxAchCount = countForThisAch;
                        mostFrequentAch = { id: g.id, title: g.title, icon: g.icon, rarity: g.rarity, count: countForThisAch };
                      }

                      const uniquePlayersForAch = new Set<string>();
                      g.awards.forEach(aw => {
                        aw.players.forEach(p => {
                          if (!p) return;
                          const display = p.trim();
                          const normalized = display.toLowerCase();
                          if (!normalized) return;
                          if (!playerCountsByLower[normalized]) {
                            playerCountsByLower[normalized] = { displayName: display, count: 0 };
                          }
                          playerCountsByLower[normalized].count += 1;
                          uniquePlayersForAch.add(normalized);
                          if (!playerUniqueAchSets[normalized]) {
                            playerUniqueAchSets[normalized] = { displayName: display, achIds: new Set<string>() };
                          }
                          playerUniqueAchSets[normalized].achIds.add(g.id);
                        });
                      });

                      const uniqueCount = uniquePlayersForAch.size;
                      if (
                        uniqueCount > 0 &&
                        (
                          !mostPlayersAch ||
                          uniqueCount > mostPlayersAch.uniqueCount ||
                          (uniqueCount === mostPlayersAch.uniqueCount && countForThisAch > mostPlayersAch.totalCount)
                        )
                      ) {
                        mostPlayersAch = {
                          id: g.id,
                          title: g.title,
                          icon: g.icon,
                          rarity: g.rarity,
                          uniqueCount,
                          totalCount: countForThisAch
                        };
                      }
                    });

                    let topPlayerName = '';
                    let topPlayerCount = 0;
                    Object.values(playerCountsByLower).forEach(({ displayName, count: cnt }) => {
                      if (cnt > topPlayerCount) {
                        topPlayerCount = cnt;
                        topPlayerName = displayName;
                      } else if (cnt === topPlayerCount && cnt > 0) {
                        topPlayerName += `, ${displayName}`;
                      }
                    });

                    let topUniquePlayerName = '';
                    let topUniquePlayerCount = 0;
                    Object.values(playerUniqueAchSets).forEach(({ displayName, achIds }) => {
                      const cnt = achIds.size;
                      if (cnt > topUniquePlayerCount) {
                        topUniquePlayerCount = cnt;
                        topUniquePlayerName = displayName;
                      } else if (cnt === topUniquePlayerCount && cnt > 0) {
                        topUniquePlayerName += `, ${displayName}`;
                      }
                    });

                    // Sort unlocked groups by number of awards descending (am öftesten freigeschaltet zuerst)
                    const sortedUnlockedGroups = [...unlockedGroups].sort((a, b) => {
                      if (b.awards.length !== a.awards.length) {
                        return b.awards.length - a.awards.length;
                      }
                      return a.title.localeCompare(b.title);
                    });

                    return (
                      <div className="space-y-6 max-h-[55vh] overflow-y-auto pr-2">
                        {/* Sub-tabs bar */}
                        <div className="flex space-x-2 border-b border-gray-500/10 pb-3 overflow-x-auto">
                          {(['Alle', 'Standardspiel', 'Speedwiegen', 'Teamwiegen', 'Turnier'] as const).map(sub => (
                            <button
                              key={sub}
                              onClick={() => setActiveAchSubTab(sub)}
                              className={`px-3 py-1.5 rounded-xl font-black text-xs transition-all whitespace-nowrap ${
                                activeAchSubTab === sub
                                  ? 'text-white shadow-md'
                                  : darkMode ? 'bg-slate-700/50 text-gray-300 hover:bg-slate-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                              style={{ backgroundColor: activeAchSubTab === sub ? BRAND_COLOR : undefined }}
                            >
                              {sub}
                            </button>
                          ))}
                        </div>

                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className={`p-3.5 rounded-2xl border text-center ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                            <div className="text-[11px] uppercase tracking-wider font-bold opacity-60 mb-1">Unterschiedliche Achievements</div>
                            <div className="text-xl font-black flex items-center justify-center gap-1.5" style={{ color: BRAND_COLOR }}>
                              <i className="fas fa-trophy text-amber-500"></i>
                              {totalUniqueUnlocked} / {totalDefsForSubTab}
                            </div>
                          </div>

                          <div className={`p-3.5 rounded-2xl border text-center ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                            <div className="text-[11px] uppercase tracking-wider font-bold opacity-60 mb-1">Top-Sammler</div>
                            <div className="text-xl font-black truncate" style={{ color: BRAND_COLOR }} title={topPlayerName ? `${topPlayerName} (${topPlayerCount}x gesamt)` : undefined}>
                              {topPlayerName ? (
                                <span>👑 {topPlayerName} <span className="text-xs opacity-70">({topPlayerCount}x)</span></span>
                              ) : (
                                <span className="opacity-40 text-sm">-</span>
                              )}
                            </div>
                            <div
                              className="mt-1.5 pt-1.5 border-t border-gray-500/15 text-[11px] font-bold flex items-center justify-center gap-1 flex-wrap"
                              title={topUniquePlayerName ? `Meiste verschiedene Achievements: ${topUniquePlayerName} (${topUniquePlayerCount})` : 'Meiste verschiedene Achievements'}
                            >
                              <span className="opacity-65">Meiste verschiedene:</span>
                              {topUniquePlayerName ? (
                                <span className="font-black text-amber-500 truncate max-w-full">
                                  🎯 {topUniquePlayerName} <span className="opacity-80">({topUniquePlayerCount})</span>
                                </span>
                              ) : (
                                <span className="opacity-40">-</span>
                              )}
                            </div>
                          </div>

                          <div className={`p-3.5 rounded-2xl border text-center ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                            <div className="text-[11px] uppercase tracking-wider font-bold opacity-60 mb-1">Häufigstes Achievement</div>
                            <div className="text-xl font-black truncate" style={{ color: BRAND_COLOR }}>
                              {mostFrequentAch ? (
                                <span className="inline-flex items-center justify-center gap-1.5">
                                  <AchievementBadge
                                    achievementId={mostFrequentAch.id}
                                    rarity={mostFrequentAch.rarity}
                                    className="w-7 h-7"
                                    fallbackEmoji={mostFrequentAch.icon}
                                  />
                                  <span>{mostFrequentAch.title}</span>
                                  <span className="text-xs opacity-70">({mostFrequentAch.count}x)</span>
                                </span>
                              ) : (
                                <span className="opacity-40 text-sm">-</span>
                              )}
                            </div>
                          </div>

                          <div
                            className={`p-3.5 rounded-2xl border text-center ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-gray-50 border-gray-200'}`}
                            title="Achievement, das von den meisten unterschiedlichen Spielern errungen wurde (ohne Dubletten)"
                          >
                            <div className="text-[11px] uppercase tracking-wider font-bold opacity-60 mb-1">Meiste Spieler (ohne Dubletten)</div>
                            <div className="text-xl font-black truncate" style={{ color: BRAND_COLOR }}>
                              {mostPlayersAch ? (
                                <span className="inline-flex items-center justify-center gap-1.5">
                                  <AchievementBadge
                                    achievementId={mostPlayersAch.id}
                                    rarity={mostPlayersAch.rarity}
                                    className="w-7 h-7"
                                    fallbackEmoji={mostPlayersAch.icon}
                                  />
                                  <span>{mostPlayersAch.title}</span>
                                  <span className="text-xs opacity-70">({mostPlayersAch.uniqueCount} Spieler)</span>
                                </span>
                              ) : (
                                <span className="opacity-40 text-sm">-</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Monats-Siege Übersicht (12x Common) im Standardspiel-Tab */}
                        {activeAchSubTab === 'Standardspiel' && (() => {
                          const unlockedMonthlyMap = new Map<string, number>();
                          filteredGroups.forEach(g => {
                            if (isMonthlyStandardWinAchievementId(g.id) && g.awards.length > 0) {
                              unlockedMonthlyMap.set(g.id, g.awards.length);
                            }
                          });
                          return (
                            <div
                              className={`mb-5 p-4 rounded-2xl border ${
                                darkMode
                                  ? 'bg-slate-900/80 border-[#1B7F79]/40'
                                  : 'bg-gray-50 border-[#1B7F79]/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                                <div>
                                  <h4 className="font-black text-sm uppercase tracking-wider text-[#26A69A] flex items-center gap-2">
                                    <i className="fas fa-calendar-check"></i>
                                    <span>Monats-Achievements (Standardspiel)</span>
                                  </h4>
                                  <p className="text-[11px] opacity-65 mt-0.5">
                                    Gewinne ein Standardspiel im jeweiligen Monat (Januar–Dezember).
                                  </p>
                                </div>
                                <span className="text-xs font-black px-2.5 py-1 rounded-full bg-[#1B7F79]/20 text-[#26A69A] border border-[#26A69A]/35">
                                  {unlockedMonthlyMap.size} / 12 freigeschaltet
                                </span>
                              </div>
                              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-3 place-items-center">
                                {MONTHLY_STANDARD_ACHIEVEMENTS.map((m) => {
                                  const count = unlockedMonthlyMap.get(m.id) || 0;
                                  const isUnlocked = count > 0;
                                  return (
                                    <div
                                      key={m.id}
                                      className="flex flex-col items-center gap-1"
                                      title={isUnlocked ? `${m.title} (${count}×)` : `${m.title}: ${m.description}`}
                                    >
                                      <MonthAchievementBadge
                                        month={m.month}
                                        unlocked={isUnlocked}
                                        className="w-12 h-12"
                                      />
                                      <span className={`text-[10px] font-bold leading-none ${isUnlocked ? 'opacity-90' : 'opacity-45'}`}>
                                        {isUnlocked ? `${count}×` : '—'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Achievements Grid */}
                        {sortedUnlockedGroups.length === 0 ? (
                          <div className="p-12 text-center opacity-60">
                            <i className="fas fa-trophy text-5xl mb-4 block text-amber-500/50"></i>
                            <p className="font-bold text-lg">Noch keine Achievements freigeschaltet</p>
                            <p className="text-xs mt-2">Erreiche besondere Meilensteine im Spiel, um Achievements freizuschalten.</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {sortedUnlockedGroups.map(ach => {
                              const isExpanded = !!expandedAchIds[ach.id];
                              const rarityBadge = {
                                common: "bg-gray-500/20 text-gray-400 border-gray-500/30",
                                uncommon: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                                rare: "bg-blue-500/20 text-blue-400 border-blue-500/30",
                                epic: "bg-purple-500/20 text-purple-400 border-purple-500/30",
                                legendary: "bg-amber-500/20 text-amber-400 border-amber-500/30"
                              }[ach.rarity] || "bg-gray-500/20 text-gray-400 border-gray-500/30";

                              // Calculate Top 10 players for this achievement (nur echte Inhaber)
                              const playerRankingMap: Record<string, {
                                name: string;
                                players: string[];
                                count: number;
                                dates: string[];
                                isTeam: boolean;
                              }> = {};

                              ach.awards.forEach(aw => {
                                aw.players.forEach(pName => {
                                  if (!pName) return;
                                  const clean = pName.trim();
                                  const keyLower = clean.toLowerCase();
                                  if (!keyLower) return;
                                  if (!playerRankingMap[keyLower]) {
                                    playerRankingMap[keyLower] = { name: clean, players: [clean], count: 0, dates: [], isTeam: false };
                                  }
                                  playerRankingMap[keyLower].count++;
                                  playerRankingMap[keyLower].dates.push(aw.date);
                                });
                              });

                              const top10Ranking = Object.values(playerRankingMap)
                                .sort((a, b) => b.count - a.count)
                                .slice(0, 10);

                              return (
                                <div 
                                  key={ach.id} 
                                  id={`ach-card-${ach.id}`}
                                  onClick={() => {
                                    playGlobalClickSound();
                                    setExpandedAchIds(prev => ({ ...prev, [ach.id]: !prev[ach.id] }));
                                  }}
                                  className={`p-4 rounded-2xl border flex flex-col justify-between transition-all cursor-pointer select-none group ${
                                    isExpanded
                                      ? darkMode
                                        ? 'bg-slate-900/90 border-[#238183]/60 shadow-lg ring-1 ring-[#238183]/30'
                                        : 'bg-white border-[#238183]/50 shadow-md ring-1 ring-[#238183]/20'
                                      : darkMode
                                      ? 'bg-slate-900/70 border-slate-700/80 hover:border-slate-600 hover:bg-slate-900/90'
                                      : 'bg-gray-50/90 border-gray-200 hover:border-gray-300 hover:bg-white'
                                  }`}
                                >
                                  <div>
                                    {/* Header Info */}
                                    <div className="flex items-start space-x-3">
                                      <div className="flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                        <AchievementBadge
                                          achievementId={ach.id}
                                          rarity={ach.rarity}
                                          className="w-[52px] h-[52px]"
                                          fallbackEmoji={ach.icon}
                                        />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                          <h4 className="font-black text-sm group-hover:text-[#238183] dark:group-hover:text-teal-400 transition-colors">
                                            {ach.title}
                                          </h4>
                                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${rarityBadge}`}>
                                            {ach.rarity}
                                          </span>
                                        </div>
                                        <p className="text-xs opacity-70 mt-1 leading-relaxed">{ach.description}</p>
                                      </div>
                                    </div>

                                    {/* Freigeschaltet Häufigkeit - prominent sofort ersichtlich */}
                                    <div className="mt-3.5 flex items-center justify-between gap-2 pt-2.5 border-t border-gray-500/10">
                                      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-black text-xs shadow-sm">
                                        <i className="fas fa-trophy text-[11px]"></i>
                                        <span>{ach.awards.length}× freigeschaltet</span>
                                      </div>

                                      <div className="flex items-center space-x-1.5 text-xs font-bold text-[#238183] dark:text-teal-400">
                                        <span>{isExpanded ? 'Ranking einklappen' : 'Top 10 Rangliste'}</span>
                                        <i className={`fas fa-chevron-down text-[11px] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}></i>
                                      </div>
                                    </div>

                                    {/* Aufklappbares Top 10 Ranking */}
                                    {isExpanded && (
                                      <div 
                                        className="mt-3.5 pt-3 border-t border-gray-500/10 space-y-2 cursor-default"
                                        onClick={e => e.stopPropagation()}
                                      >
                                        <div className="flex items-center justify-between text-[10px] uppercase font-black tracking-wider opacity-60 pb-1">
                                          <span className="flex items-center space-x-1.5">
                                            <i className="fas fa-crown text-amber-400 text-xs"></i>
                                            <span>Top 10 Spieler-Ranking</span>
                                          </span>
                                          <span>Häufigkeit</span>
                                        </div>

                                        {top10Ranking.length === 0 ? (
                                          <div className="text-center py-4 opacity-50 text-xs">
                                            Keine Spieler-Einträge gefunden.
                                          </div>
                                        ) : (
                                          <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                                            {top10Ranking.map((entry, rIdx) => {
                                              const medal = rIdx === 0 ? '🥇' : rIdx === 1 ? '🥈' : rIdx === 2 ? '🥉' : null;

                                              return (
                                                <div 
                                                  key={rIdx} 
                                                  className={`px-3 py-2 rounded-xl flex flex-col space-y-1 border transition-colors ${
                                                    rIdx === 0
                                                      ? darkMode
                                                        ? 'bg-amber-500/10 border-amber-500/30'
                                                        : 'bg-amber-50/80 border-amber-300/60'
                                                      : darkMode
                                                      ? 'bg-black/20 border-white/5'
                                                      : 'bg-black/5 border-black/5'
                                                  }`}
                                                >
                                                  <div className="flex items-center justify-between text-xs font-bold gap-2">
                                                    <div className="flex items-center space-x-2 min-w-0 flex-1 mr-1">
                                                      <span className="w-5 text-center font-black text-xs shrink-0">
                                                        {medal || `#${rIdx + 1}`}
                                                      </span>

                                                      {entry.isTeam ? (
                                                        <div className="flex items-center space-x-1.5 flex-wrap min-w-0 flex-1">
                                                          <span className="text-xs shrink-0" title="Team">🏆</span>
                                                          <span className="font-bold text-xs opacity-75 mr-1">{entry.name}:</span>
                                                          <div className="flex items-center space-x-1.5 flex-wrap">
                                                            {entry.players.map(mName => (
                                                              <div key={mName} className="inline-flex items-center space-x-1 bg-black/10 dark:bg-white/10 rounded-lg px-1.5 py-0.5">
                                                                <button
                                                                  type="button"
                                                                  onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    playGlobalClickSound();
                                                                    setPlayerDetailsInitialSubTab('achievements');
                                                                    setSelectedPlayerForDetails(mName);
                                                                  }}
                                                                  className="cursor-pointer hover:scale-110 active:scale-95 transition-transform focus:outline-none shrink-0"
                                                                  title={`Achievement-Details von ${mName} anzeigen`}
                                                                >
                                                                  <PlayerAvatar
                                                                    url={getPlayerAvatarUrl(mName)}
                                                                    avatar_frame={getPlayerAvatarFrame(mName)}
                                                                    name={mName}
                                                                    showPodium={false}
                                                                    className="w-5 h-5 rounded-full border border-white/10 object-cover"
                                                                  />
                                                                </button>
                                                                <button
                                                                  type="button"
                                                                  onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    playGlobalClickSound();
                                                                    setPlayerDetailsInitialSubTab('achievements');
                                                                    setSelectedPlayerForDetails(mName);
                                                                  }}
                                                                  className="text-left cursor-pointer hover:underline inline-flex items-center space-x-1"
                                                                  title={`Achievement-Details von ${mName} anzeigen`}
                                                                >
                                                                  <PlayerNameTag name={mName} colorKey={getPlayerNameBgColor(mName)} className="text-[11px]" />
                                                                  <PlayerLevelBadge level={getPlayerLevel(mName)} isGuest={isPlayerGuest(mName)} size="xs" />
                                                                </button>
                                                              </div>
                                                            ))}
                                                          </div>
                                                        </div>
                                                      ) : (() => {
                                                        const pName = entry.players[0] || entry.name;
                                                        return (
                                                          <div className="flex items-center space-x-2 min-w-0 flex-1">
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                playGlobalClickSound();
                                                                setPlayerDetailsInitialSubTab('achievements');
                                                                setSelectedPlayerForDetails(pName);
                                                              }}
                                                              className="relative group shrink-0 cursor-pointer transition-transform hover:scale-110 active:scale-95 focus:outline-none"
                                                              title={`Achievement-Details von ${pName} anzeigen`}
                                                            >
                                                              <PlayerAvatar
                                                                url={getPlayerAvatarUrl(pName)}
                                                                avatar_frame={getPlayerAvatarFrame(pName)}
                                                                name={pName}
                                                                className="w-7 h-7 rounded-full border border-white/10 shadow-sm object-cover"
                                                              />
                                                            </button>
                                                            <button
                                                              type="button"
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                playGlobalClickSound();
                                                                setPlayerDetailsInitialSubTab('achievements');
                                                                setSelectedPlayerForDetails(pName);
                                                              }}
                                                              className="hover:underline text-left cursor-pointer inline-flex items-center space-x-1.5 group flex-wrap truncate min-w-0"
                                                              title={`Achievement-Details von ${pName} anzeigen`}
                                                            >
                                                              <PlayerNameTag name={pName} colorKey={getPlayerNameBgColor(pName)} className="text-xs font-black" />
                                                              <PlayerLevelBadge level={getPlayerLevel(pName)} isGuest={isPlayerGuest(pName)} size="xs" />
                                                              {getPlayerTitle(pName) && (
                                                                <PlayerTitleBadge title={getPlayerTitle(pName)} size="xs" />
                                                              )}
                                                            </button>
                                                          </div>
                                                        );
                                                      })()}
                                                    </div>
                                                    <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#238183]/15 text-[#238183] dark:text-teal-400 border border-[#238183]/30 whitespace-nowrap shrink-0">
                                                      {entry.count}×
                                                    </span>
                                                  </div>
                                                  {entry.dates && entry.dates.length > 0 && (
                                                    <div className="pl-8">
                                                      <ExpandableDates dates={entry.dates} />
                                                    </div>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const effectiveGameTab = activeRecordsTab === 'Spiele' ? recordsGamesSubTab : (activeRecordsTab as 'Standardspiel' | '1v1' | 'Speedwiegen' | 'Teamwiegen');

                  let filtered: any[] = [];
                  if (effectiveGameTab === 'Standardspiel') {
                    const target = standardspielSizeTab === '500ml' ? 'Standardspiel (500ml)' : 'Standardspiel (0,33L)';
                    filtered = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, target));
                  } else if (effectiveGameTab === '1v1') {
                    const target = duelSizeTab === '500ml' ? '1v1 (500ml)' : '1v1 (0,33L)';
                    filtered = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, target));
                  } else if (effectiveGameTab === 'Speedwiegen') {
                    const target = speedwiegenSizeTab === '500ml' ? 'Speedwiegen (500ml)' : 'Speedwiegen (0,33L)';
                    filtered = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, target));
                  } else {
                    filtered = list.filter(r => matchesGameMode(r.game_mode || r.gameMode, effectiveGameTab));
                  }

                  if (filtered.length === 0) {
                    if (effectiveGameTab === '1v1') {
                      return (
                        <div className="space-y-6 max-h-[60vh] sm:max-h-[65vh] overflow-y-auto pr-2 pb-12">
                          <div className="text-center py-16 opacity-60">
                            <div className="text-4xl mb-3">{GAME_MODE_META.duel.emoji}</div>
                            <p className="font-bold text-sm">Keine Einträge für 1v1 ({duelSizeTab}) gefunden.</p>
                            <p className="text-[11px] opacity-75 mt-1">Starte ein 1-gegen-1-Live-Duell mit einem Freund, um diesen Bereich zu füllen!</p>
                          </div>
                        </div>
                      );
                    } else if (effectiveGameTab === 'Speedwiegen') {
                      return (
                        <div className="space-y-6 max-h-[60vh] sm:max-h-[65vh] overflow-y-auto pr-2 pb-12">
                          <div className="text-center py-16 opacity-55">
                            <span className="text-4xl mb-3 block">{GAME_MODE_META.speed.emoji}</span>
                            <p className="font-bold text-sm">Keine Einträge für den {speedwiegenSizeTab === '500ml' ? '500 ml Modus' : '0,33 L Modus'} im Speedwiegen gefunden.</p>
                            <p className="text-[10px] opacity-75 mt-1">Spiele eine Runde Speedwiegen im entsprechenden Format und lade dein Ergebnis hoch!</p>
                          </div>
                        </div>
                      );
                    } else if (effectiveGameTab !== 'Standardspiel') {
                      return (
                        <div className="text-center py-16 opacity-55">
                          <i className="fas fa-info-circle text-4xl mb-4"></i>
                          <p className="font-bold text-sm">Keine Einträge für {effectiveGameTab} gefunden.</p>
                        </div>
                      );
                    }
                  }

                  // 1. Leaderboard of Best Averages (Lowest first) or Best overall achievements
                  if (effectiveGameTab === 'Standardspiel') {
                    // Compute player stats map
                    const playerStatsMap: Record<string, {
                      name: string;
                      gamesPlayed: number;
                      totalSchnaepse: number;
                      avgSchnaepsePerGame: number;
                      bestSchnaepseSingle: number;
                      bestAvgSingle: number;
                      careerAverage: number;
                      bestTotalSingle: number;
                      scores: Array<{ avg: number; schnaepse: number; date: string }>;
                    }> = {};

                    filtered.forEach(item => {
                      const name = item.playerName;
                      if (!playerStatsMap[name]) {
                        playerStatsMap[name] = {
                          name,
                          gamesPlayed: 0,
                          totalSchnaepse: 0,
                          avgSchnaepsePerGame: 0,
                          bestSchnaepseSingle: 0,
                          bestAvgSingle: Infinity,
                          careerAverage: 0,
                          bestTotalSingle: Infinity,
                          scores: [],
                        };
                      }
                      const stat = playerStatsMap[name];
                      stat.gamesPlayed += 1;
                      stat.totalSchnaepse += item.schnaepse;
                      if (item.schnaepse > stat.bestSchnaepseSingle) {
                        stat.bestSchnaepseSingle = item.schnaepse;
                      }
                      if (item.avg < stat.bestAvgSingle) {
                        stat.bestAvgSingle = item.avg;
                      }
                      const totalSingle = item.avg + item.schnaepse;
                      if (totalSingle < stat.bestTotalSingle) {
                        stat.bestTotalSingle = totalSingle;
                      }
                      stat.scores.push({ avg: item.avg, schnaepse: item.schnaepse, date: item.date });
                    });

                    // Calculate averages
                    Object.values(playerStatsMap).forEach(stat => {
                      const sumAvg = stat.scores.reduce((sum, s) => sum + s.avg, 0);
                      stat.careerAverage = sumAvg / stat.gamesPlayed;
                      stat.avgSchnaepsePerGame = stat.gamesPlayed > 0 ? stat.totalSchnaepse / stat.gamesPlayed : 0;
                    });

                    const playerStatsList = Object.values(playerStatsMap);
                    const minGamesThreshold = standardMinGamesFilter === '3plus' ? 3 : 1;
                    const rankingPlayerStatsList = playerStatsList.filter(p => p.gamesPlayed >= minGamesThreshold);
                    const rankingFilteredGames = filtered.filter(item => {
                      const stat = playerStatsMap[item.playerName];
                      return stat ? stat.gamesPlayed >= minGamesThreshold : false;
                    });

                    return (
                      <div className="space-y-6 max-h-[55vh] overflow-y-auto pr-2">
                        {/* Statistikreiter selector */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-gray-500/10 pb-3">
                          <div className="flex flex-col space-y-1 w-full sm:w-auto">
                            <span className="text-[10px] uppercase font-bold opacity-50 tracking-wider">Statistikreiter</span>
                            <div className={`flex items-center gap-1.5 p-1 rounded-xl ${darkMode ? 'bg-slate-900/60' : 'bg-black/5'} overflow-x-auto no-scrollbar scroll-smooth w-full sm:w-fit`}>
                              {([
                                { id: 'all', label: 'Spieler', Icon: PlayerUserIcon },
                                { id: 'highest_schnaepse', label: 'Schnappsrekord', Icon: ShotGlassIcon },
                                { id: 'best_avg', label: 'Durchschnittsrekord', Icon: AverageDiameterIcon },
                                { id: 'best_total', label: 'Total Rekord', Icon: TotalSigmaIcon },
                              ] as const).map(tab => {
                                const isActive = activeStandardSubTab === tab.id;
                                const TabIcon = tab.Icon;
                                return (
                                  <button
                                    key={tab.id}
                                    onClick={() => {
                                      playGlobalClickSound();
                                      setActiveStandardSubTab(tab.id);
                                    }}
                                    title={!isActive ? tab.label : undefined}
                                    className={`h-9 px-3 rounded-lg font-black text-xs leading-none transition-all whitespace-nowrap cursor-pointer shrink-0 relative group inline-flex items-center justify-center gap-1.5 ${
                                      isActive
                                        ? (darkMode ? 'bg-slate-700 text-white shadow' : 'bg-white text-gray-950 shadow')
                                        : (darkMode ? 'text-slate-300 opacity-70 hover:opacity-100 hover:bg-white/5' : 'text-slate-700 opacity-70 hover:opacity-100 hover:bg-black/5')
                                    }`}
                                  >
                                    <TabIcon className="w-4 h-4 shrink-0" />
                                    <span className={isActive ? 'inline' : 'hidden md:inline'}>
                                      {tab.label}
                                    </span>
                                    {!isActive && (
                                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block px-2 py-1 bg-slate-900 text-slate-200 text-xs rounded-lg shadow-lg border border-slate-700 whitespace-nowrap z-50 md:hidden pointer-events-none">
                                        {tab.label}
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {filtered.length === 0 ? (
                          <div className="text-center py-12 opacity-55">
                            <i className="fas fa-beer text-4xl mb-3 text-amber-500"></i>
                            <p className="font-bold text-sm">Keine Einträge für den {standardspielSizeTab === '500ml' ? '500 ml Modus' : '0,33 L Modus'} gefunden.</p>
                            <p className="text-[10px] opacity-75 mt-1">Spiele eine Runde im entsprechenden Format und lade dein Ergebnis hoch!</p>
                          </div>
                        ) : (
                          <>
                            {activeStandardSubTab === 'all' && (() => {
                              const rawPlayerNames = Array.from(new Set(filtered.map(item => item.playerName).filter(Boolean)));

                              // Freunde Lookup Set
                              const friendNamesLower = new Set(
                                (isSignedIn && friends ? friends : []).map(f => (f.name || '').toLowerCase().trim())
                              );
                              const myUsernameLower = (supabaseUser?.user_metadata?.username || '').toLowerCase().trim();

                              // Trennung in Freunde (und eigenes Profil) und restliche Spieler
                              const friendPlayers: string[] = [];
                              const otherPlayers: string[] = [];

                              rawPlayerNames.forEach(name => {
                                const trimmedLower = name.toLowerCase().trim();
                                if (isSignedIn && (friendNamesLower.has(trimmedLower) || (myUsernameLower && trimmedLower === myUsernameLower))) {
                                  friendPlayers.push(name);
                                } else {
                                  otherPlayers.push(name);
                                }
                              });

                              // Innerhalb beider Gruppen alphabetisch sortieren
                              friendPlayers.sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
                              otherPlayers.sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));

                              const allSortedPlayers = [...friendPlayers, ...otherPlayers];
                              const currentActivePlayer = activePlayerNameTab && allSortedPlayers.includes(activePlayerNameTab)
                                ? activePlayerNameTab
                                : (allSortedPlayers[0] || null);

                              return (
                                <div className="space-y-4">
                                  {/* Dropdown-Auswahl für Spieler */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-gray-500/10 bg-black/5 dark:bg-white/5">
                                    <div className="space-y-0.5">
                                      <label htmlFor="standardspiel-player-select" className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 opacity-80">
                                        <i className="fas fa-user-circle text-amber-500"></i>
                                        <span>Spieler auswählen ({allSortedPlayers.length})</span>
                                      </label>
                                      <p className="text-[11px] opacity-60">
                                        Wähle einen Spieler aus, um die Spielhistorie und Statistiken anzuzeigen.
                                      </p>
                                    </div>

                                    <div className="w-full sm:w-auto min-w-[240px]">
                                      <select
                                        id="standardspiel-player-select"
                                        value={currentActivePlayer || ''}
                                        onChange={e => {
                                          playGlobalClickSound();
                                          setActivePlayerNameTab(e.target.value);
                                        }}
                                        className={`w-full py-2.5 px-3.5 rounded-xl font-bold text-xs md:text-sm border cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                                          darkMode 
                                            ? 'bg-slate-800 border-slate-700 text-white' 
                                            : 'bg-white border-gray-300 text-gray-900'
                                        }`}
                                      >
                                        {isSignedIn && friendPlayers.length > 0 && (
                                          <optgroup label="👥 Freunde & Eigenes Profil">
                                            {friendPlayers.map(name => {
                                              const pGames = filtered.filter(f => f.playerName === name);
                                              return (
                                                <option key={name} value={name}>
                                                  ⭐ {name} ({pGames.length} {pGames.length === 1 ? 'Spiel' : 'Spiele'})
                                                </option>
                                              );
                                            })}
                                          </optgroup>
                                        )}

                                        {otherPlayers.length > 0 && (
                                          <optgroup label={isSignedIn && friendPlayers.length > 0 ? "👤 Alle weiteren Spieler" : "👤 Spieler"}>
                                            {otherPlayers.map(name => {
                                              const pGames = filtered.filter(f => f.playerName === name);
                                              return (
                                                <option key={name} value={name}>
                                                  {name} ({pGames.length} {pGames.length === 1 ? 'Spiel' : 'Spiele'})
                                                </option>
                                              );
                                            })}
                                          </optgroup>
                                        )}
                                      </select>
                                    </div>
                                  </div>

                                  {currentActivePlayer ? (() => {
                                    const rawGames = filtered.filter(f => f.playerName === currentActivePlayer);
                                    const parseGermanDate = (dStr?: string): number => {
                                      if (!dStr) return 0;
                                      const str = String(dStr).trim();
                                      const parts = str.split('.');
                                      if (parts.length === 3) {
                                        const day = parseInt(parts[0], 10) || 1;
                                        const month = (parseInt(parts[1], 10) || 1) - 1;
                                        let year = parseInt(parts[2], 10) || 2026;
                                        if (year < 100) year += 2000;
                                        return new Date(year, month, day).getTime();
                                      }
                                      const t = new Date(str).getTime();
                                      return isNaN(t) ? 0 : t;
                                    };

                                    const dedupedRawGames = rawGames.filter((item, index, self) =>
                                      index === self.findIndex(t => (t.id && item.id ? t.id === item.id : `${t.date}_${t.game_mode || t.gameMode}_${Number(t.avg || 0).toFixed(2)}_${t.schnaepse}_${t.tournament_name || ''}` === `${item.date}_${item.game_mode || item.gameMode}_${Number(item.avg || 0).toFixed(2)}_${item.schnaepse}_${item.tournament_name || ''}`))
                                    );

                                    const playerGames = [...dedupedRawGames].sort((a, b) => {
                                      let cmp = 0;
                                      if (playerGamesSortKey === 'date') {
                                        cmp = parseGermanDate(a.date) - parseGermanDate(b.date);
                                      } else if (playerGamesSortKey === 'avg') {
                                        cmp = Number(a.avg || 0) - Number(b.avg || 0);
                                      } else if (playerGamesSortKey === 'schnaepse') {
                                        const sA = Number(a.schnaepse !== undefined && a.schnaepse !== null ? a.schnaepse : (a.schnapse ?? a.schnaps ?? 0));
                                        const sB = Number(b.schnaepse !== undefined && b.schnaepse !== null ? b.schnaepse : (b.schnapse ?? b.schnaps ?? 0));
                                        cmp = sA - sB;
                                      } else if (playerGamesSortKey === 'total') {
                                        const sA = Number(a.schnaepse !== undefined && a.schnaepse !== null ? a.schnaepse : (a.schnapse ?? a.schnaps ?? 0));
                                        const sB = Number(b.schnaepse !== undefined && b.schnaepse !== null ? b.schnaepse : (b.schnapse ?? b.schnaps ?? 0));
                                        const totA = Number(a.total) || (Number(a.avg || 0) + sA);
                                        const totB = Number(b.total) || (Number(b.avg || 0) + sB);
                                        cmp = totA - totB;
                                      }
                                      if (cmp === 0) {
                                        cmp = parseGermanDate(b.date) - parseGermanDate(a.date);
                                      }
                                      return playerMatchesSortDir === 'asc' ? cmp : -cmp;
                                    });

                                    const handlePlayerSort = (key: 'date' | 'avg' | 'schnaepse' | 'total') => {
                                      playGlobalClickSound();
                                      if (playerGamesSortKey === key) {
                                        setPlayerMatchesSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                      } else {
                                        setPlayerGamesSortKey(key);
                                        setPlayerMatchesSortDir(key === 'avg' || key === 'total' ? 'asc' : 'desc');
                                      }
                                    };
                                    return (
                                      <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-2 border-b border-gray-500/10">
                                          <div className="flex items-center space-x-3">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                playGlobalClickSound();
                                                setSelectedPlayerForDetails(currentActivePlayer);
                                              }}
                                              className="relative group shrink-0 cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none"
                                              title={`Profilbild von ${currentActivePlayer} in groß ansehen`}
                                            >
                                              <PlayerAvatar
                                                url={getPlayerAvatarUrl(currentActivePlayer)}
                                                avatar_frame={getPlayerAvatarFrame(currentActivePlayer)}
                                                name={currentActivePlayer}
                                                className="w-10 h-10 rounded-full border border-white/10 shadow-sm object-cover"
                                              />
                                              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-black/70 text-[8px] flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                                🔍
                                              </span>
                                            </button>
                                            <div>
                                              <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center">
                                                <i className="fas fa-beer mr-2 text-amber-500"></i>Spiele von: {currentActivePlayer}
                                              </h4>
                                              <div className="flex items-center space-x-1.5 mt-0.5 flex-wrap">
                                                <PlayerNameTag name={currentActivePlayer} colorKey={getPlayerNameBgColor(currentActivePlayer)} />
                                                <PlayerLevelBadge level={getPlayerLevel(currentActivePlayer)} isGuest={isPlayerGuest(currentActivePlayer)} size="xs" />
                                                {getPlayerTitle(currentActivePlayer) && (
                                                  <PlayerTitleBadge title={getPlayerTitle(currentActivePlayer)} size="xs" />
                                                )}
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex items-center space-x-2 self-start sm:self-auto flex-wrap gap-y-1">
                                            <span className="text-[11px] opacity-70 font-bold hidden sm:inline">
                                              Kriterium: <span className="text-amber-400">{
                                                playerGamesSortKey === 'date' ? 'Datum' :
                                                playerGamesSortKey === 'avg' ? 'Abweichung' :
                                                playerGamesSortKey === 'schnaepse' ? 'Schnäpse' : 'Total'
                                              }</span>
                                            </span>

                                            <div className="inline-flex rounded-xl p-0.5 border border-gray-500/20 bg-black/20 shadow-sm">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  playGlobalClickSound();
                                                  setPlayerMatchesSortDir('asc');
                                                }}
                                                className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer ${
                                                  playerMatchesSortDir === 'asc'
                                                    ? 'bg-amber-500 text-black shadow-sm font-black'
                                                    : (darkMode ? 'text-gray-300 hover:text-white hover:bg-white/10' : 'text-gray-700 hover:text-black hover:bg-gray-100')
                                                }`}
                                                title="Pfeil hoch: Sortierung aufsteigend umdrehen"
                                                aria-label="Pfeil hoch: Sortierung aufsteigend"
                                              >
                                                <i className="fas fa-arrow-up text-xs"></i>
                                                <span className="text-[10px] uppercase font-black tracking-wider">Pfeil hoch</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  playGlobalClickSound();
                                                  setPlayerMatchesSortDir('desc');
                                                }}
                                                className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer ${
                                                  playerMatchesSortDir === 'desc'
                                                    ? 'bg-amber-500 text-black shadow-sm font-black'
                                                    : (darkMode ? 'text-gray-300 hover:text-white hover:bg-white/10' : 'text-gray-700 hover:text-black hover:bg-gray-100')
                                                }`}
                                                title="Pfeil runter: Sortierung absteigend umdrehen"
                                                aria-label="Pfeil runter: Sortierung absteigend"
                                              >
                                                <i className="fas fa-arrow-down text-xs"></i>
                                                <span className="text-[10px] uppercase font-black tracking-wider">Pfeil runter</span>
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-left text-xs whitespace-nowrap">
                                            <thead>
                                              <tr className="border-b border-gray-500/10 pb-2 uppercase opacity-60 font-bold select-none">
                                                <th
                                                  onClick={() => handlePlayerSort('date')}
                                                  className={`pb-2 pr-4 cursor-pointer transition-colors group ${playerGamesSortKey === 'date' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                                  title="Nach Datum sortieren"
                                                >
                                                  <div className="inline-flex items-center space-x-1.5">
                                                    <span>Datum</span>
                                                    <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('date'); setPlayerMatchesSortDir('asc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'date' && playerMatchesSortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Datum aufsteigend (Pfeil hoch)"
                                                      >
                                                        <i className="fas fa-caret-up text-[10px]"></i>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('date'); setPlayerMatchesSortDir('desc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'date' && playerMatchesSortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Datum absteigend (Pfeil runter)"
                                                      >
                                                        <i className="fas fa-caret-down text-[10px]"></i>
                                                      </button>
                                                    </span>
                                                  </div>
                                                </th>

                                                <th
                                                  onClick={() => handlePlayerSort('avg')}
                                                  className={`pb-2 text-center pr-4 cursor-pointer transition-colors group ${playerGamesSortKey === 'avg' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                                  title="Nach durchschnittlicher Abweichung sortieren"
                                                >
                                                  <div className="inline-flex items-center justify-center space-x-1.5">
                                                    <AverageDiameterIcon className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                                    <span>Durchschnittliche Abweichung</span>
                                                    <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('avg'); setPlayerMatchesSortDir('asc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'avg' && playerMatchesSortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Abweichung aufsteigend (Pfeil hoch)"
                                                      >
                                                        <i className="fas fa-caret-up text-[10px]"></i>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('avg'); setPlayerMatchesSortDir('desc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'avg' && playerMatchesSortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Abweichung absteigend (Pfeil runter)"
                                                      >
                                                        <i className="fas fa-caret-down text-[10px]"></i>
                                                      </button>
                                                    </span>
                                                  </div>
                                                </th>

                                                <th
                                                  onClick={() => handlePlayerSort('schnaepse')}
                                                  className={`pb-2 text-center pr-4 cursor-pointer transition-colors group ${playerGamesSortKey === 'schnaepse' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                                  title="Nach Schnäpsen sortieren"
                                                >
                                                  <div className="inline-flex items-center justify-center space-x-1.5">
                                                    <ShotGlassIcon className="w-3.5 h-3.5 shrink-0" />
                                                    <span>Schnäpse</span>
                                                    <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('schnaepse'); setPlayerMatchesSortDir('asc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'schnaepse' && playerMatchesSortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Schnäpse aufsteigend (Pfeil hoch)"
                                                      >
                                                        <i className="fas fa-caret-up text-[10px]"></i>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('schnaepse'); setPlayerMatchesSortDir('desc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'schnaepse' && playerMatchesSortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Schnäpse absteigend (Pfeil runter)"
                                                      >
                                                         <i className="fas fa-caret-down text-[10px]"></i>
                                                      </button>
                                                    </span>
                                                  </div>
                                                </th>

                                                <th
                                                  onClick={() => handlePlayerSort('total')}
                                                  className={`pb-2 text-right cursor-pointer transition-colors group ${playerGamesSortKey === 'total' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                                  title="Nach Total sortieren"
                                                >
                                                  <div className="inline-flex items-center justify-end space-x-1.5">
                                                    <TotalSigmaIcon className="w-3.5 h-3.5 shrink-0 text-teal-500 dark:text-teal-400" />
                                                    <span>Total</span>
                                                    <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('total'); setPlayerMatchesSortDir('asc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'total' && playerMatchesSortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Total aufsteigend (Pfeil hoch)"
                                                      >
                                                        <i className="fas fa-caret-up text-[10px]"></i>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setPlayerGamesSortKey('total'); setPlayerMatchesSortDir('desc'); }}
                                                        className={`cursor-pointer p-0.5 ${playerGamesSortKey === 'total' && playerMatchesSortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                        title="Total absteigend (Pfeil runter)"
                                                      >
                                                        <i className="fas fa-caret-down text-[10px]"></i>
                                                      </button>
                                                    </span>
                                                  </div>
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {playerGames.map((item, idx) => {
                                                const sVal = Number(item.schnaepse !== undefined && item.schnaepse !== null ? item.schnaepse : (item.schnapse ?? item.schnaps ?? 0));
                                                const totalScore = Number(item.total) || (Number(item.avg || 0) + sVal);
                                                return (
                                                  <tr key={idx} className="border-b border-gray-500/5 hover:bg-black/10">
                                                    <td className="py-3 font-semibold text-gray-400">
                                                      <div>{item.date}</div>
                                                      {item.tournament_name && (
                                                        <div className="mt-0.5">
                                                          <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                                            [{item.tournament_name}{item.tournament_table ? ` - ${item.tournament_table}` : ''}]
                                                          </span>
                                                        </div>
                                                      )}
                                                    </td>
                                                    <td className="py-3 text-center text-emerald-500 font-bold pr-4">{item.avg.toFixed(2)}g</td>
                                                    <td className="py-3 text-center text-indigo-400 font-bold pr-4">{sVal}</td>
                                                    <td className="py-3 text-right font-black" style={{ color: BRAND_COLOR }}>
                                                      {totalScore.toFixed(2)}
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    );
                                  })() : (
                                    <p className="text-center opacity-60 text-xs py-8">Keine Spieler vorhanden.</p>
                                  )}
                                </div>
                              );
                            })()}

                                                {activeStandardSubTab === 'highest_schnaepse' && (() => {
                          const computeDisplayRanks = <T,>(items: T[], getVal: (it: T) => number): number[] => {
                            const ranks: number[] = [];
                            let curRank = 1;
                            let prevVal: number | null = null;
                            for (let i = 0; i < items.length; i++) {
                              const val = getVal(items[i]);
                              if (prevVal !== null && Math.abs(val - prevVal) > 1e-4) {
                                curRank = i + 1;
                              }
                              ranks.push(curRank);
                              prevVal = val;
                            }
                            return ranks;
                          };

                          const sortedByAvgSchnaepse = [...rankingPlayerStatsList].sort((a,b) => {
                            if (Math.abs(b.avgSchnaepsePerGame - a.avgSchnaepsePerGame) > 1e-4) {
                              return schnaepseSortDir === 'desc'
                                ? b.avgSchnaepsePerGame - a.avgSchnaepsePerGame
                                : a.avgSchnaepsePerGame - b.avgSchnaepsePerGame;
                            }
                            if (b.gamesPlayed !== a.gamesPlayed) {
                              return b.gamesPlayed - a.gamesPlayed;
                            }
                            if (b.totalSchnaepse !== a.totalSchnaepse) {
                              return schnaepseSortDir === 'desc'
                                ? b.totalSchnaepse - a.totalSchnaepse
                                : a.totalSchnaepse - b.totalSchnaepse;
                            }
                            return schnaepseSortDir === 'desc'
                              ? a.careerAverage - b.careerAverage
                              : b.careerAverage - a.careerAverage;
                          });
                          const sortedBySingleSchnaepse = [...rankingFilteredGames].sort((a,b) => {
                            if (a.schnaepse !== b.schnaepse) {
                              return schnaepseSortDir === 'desc' ? b.schnaepse - a.schnaepse : a.schnaepse - b.schnaepse;
                            }
                            const aGames = playerStatsMap[a.playerName]?.gamesPlayed || 0;
                            const bGames = playerStatsMap[b.playerName]?.gamesPlayed || 0;
                            return bGames - aGames;
                          });

                          const avgSchnaepseRanks = computeDisplayRanks(sortedByAvgSchnaepse, p => p.avgSchnaepsePerGame);
                          const singleSchnaepseRanks = computeDisplayRanks(sortedBySingleSchnaepse, p => p.schnaepse);
                          
                          const topAvgSchnaepse = sortedByAvgSchnaepse[0];
                          const topSingle = sortedBySingleSchnaepse[0];
                          
                          return (
                            <div className="space-y-6">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {topAvgSchnaepse && (
                                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-yellow-500/20' : 'bg-emerald-500/5 border-emerald-500/10'} flex items-center space-x-4`}>
                                    <button
                                      type="button"
                                      onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topAvgSchnaepse.name); }}
                                      className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                      title={`Profilbild von ${topAvgSchnaepse.name} in groß ansehen`}
                                    >
                                      <PlayerAvatar
                                        url={getPlayerAvatarUrl(topAvgSchnaepse.name)}
                                        avatar_frame={getPlayerAvatarFrame(topAvgSchnaepse.name)}
                                        name={topAvgSchnaepse.name}
                                        className="w-12 h-12 rounded-full border border-yellow-500/40 shadow-sm object-cover"
                                      />
                                      <span className="absolute -top-1.5 -right-1 text-sm">👑</span>
                                    </button>
                                    <div>
                                      <span className="text-[10px] uppercase font-bold opacity-50 block">Schnäpse-König (Ø pro Spiel)</span>
                                      <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                        <button
                                          onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topAvgSchnaepse.name); }}
                                          className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                        >
                                          <PlayerNameTag
                                            name={topAvgSchnaepse.name}
                                            colorKey={getPlayerNameBgColor(topAvgSchnaepse.name)}
                                            glowKey={getPlayerNameGlow(topAvgSchnaepse.name)}
                                          />
                                          <PlayerLevelBadge level={getPlayerLevel(topAvgSchnaepse.name)} isGuest={isPlayerGuest(topAvgSchnaepse.name)} size="sm" />
                                          {getPlayerTitle(topAvgSchnaepse.name) && (
                                            <PlayerTitleBadge title={getPlayerTitle(topAvgSchnaepse.name)} size="sm" />
                                          )}
                                        </button>
                                      </h5>
                                      <p className="text-xs font-semibold text-yellow-500">{topAvgSchnaepse.avgSchnaepsePerGame.toFixed(2)} Schnäpse/Spiel ({topAvgSchnaepse.gamesPlayed} Spiele)</p>
                                    </div>
                                  </div>
                                )}
                                {topSingle && (
                                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-indigo-500/20' : 'bg-indigo-500/5 border-indigo-500/10'} flex items-center space-x-4`}>
                                    <button
                                      type="button"
                                      onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingle.playerName); }}
                                      className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                      title={`Profilbild von ${topSingle.playerName} in groß ansehen`}
                                    >
                                      <PlayerAvatar
                                        url={getPlayerAvatarUrl(topSingle.playerName)}
                                        avatar_frame={getPlayerAvatarFrame(topSingle.playerName)}
                                        name={topSingle.playerName}
                                        className="w-12 h-12 rounded-full border border-indigo-500/40 shadow-sm object-cover"
                                      />
                                      <span className="absolute -top-1.5 -right-1 text-sm">🍻</span>
                                    </button>
                                    <div>
                                      <span className="text-[10px] uppercase font-bold opacity-50 block">Rekord-Einzelspiel (Schnäpse)</span>
                                      <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                        <button
                                          onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingle.playerName); }}
                                          className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                        >
                                          <PlayerNameTag
                                            name={topSingle.playerName}
                                            colorKey={getPlayerNameBgColor(topSingle.playerName)}
                                            glowKey={getPlayerNameGlow(topSingle.playerName)}
                                          />
                                          <PlayerLevelBadge level={getPlayerLevel(topSingle.playerName)} isGuest={isPlayerGuest(topSingle.playerName)} size="sm" />
                                          {getPlayerTitle(topSingle.playerName) && (
                                            <PlayerTitleBadge title={getPlayerTitle(topSingle.playerName)} size="sm" />
                                          )}
                                        </button>
                                      </h5>
                                      <p className="text-xs font-semibold text-indigo-400">{topSingle.schnaepse} Schnäpse <span className="opacity-50 text-[10px]">({topSingle.date})</span></p>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 pb-2 border-b border-gray-500/10">
                                  <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center gap-2">
                                    <ShotGlassIcon className="w-4 h-4 shrink-0" />
                                    <span>{schnaepseSortMode === 'gesamt' ? 'Rangliste: Schnäpse-Durchschnitt (pro Spiel)' : 'Rangliste: Meiste Schnäpse Einzelspiel'}</span>
                                  </h4>
                                  
                                  {/* Toggle buttons & Sortierlogik drehen */}
                                  <div className="flex items-center space-x-2">
                                    <div className="flex space-x-1.5 p-1 rounded-xl bg-black/10 w-fit">
                                      <button
                                        onClick={() => { playGlobalClickSound(); setSchnaepseSortMode('gesamt'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          schnaepseSortMode === 'gesamt'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Gesamt
                                      </button>
                                      <button
                                        onClick={() => { playGlobalClickSound(); setSchnaepseSortMode('einzelspiel'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          schnaepseSortMode === 'einzelspiel'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Einzelspiel
                                      </button>
                                    </div>

                                    {/* Sortierlogik umkehren */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playGlobalClickSound();
                                        setSchnaepseSortDir(prev => prev === 'desc' ? 'asc' : 'desc');
                                      }}
                                      className={`p-1.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border shadow-sm ${
                                        schnaepseSortDir === 'asc'
                                          ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                          : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                                      }`}
                                      title={schnaepseSortDir === 'desc' ? 'Sortierung: Groß nach Klein (Klicken für Klein nach Groß)' : 'Sortierung: Klein nach Groß (Klicken für Groß nach Klein)'}
                                      aria-label="Sortierreihenfolge umkehren"
                                    >
                                      <i className="fas fa-arrows-alt-v text-xs"></i>
                                      <span className="text-[10px] font-black uppercase tracking-wider">
                                        {schnaepseSortDir === 'desc' ? '↓ Groß → Klein' : '↑ Klein → Groß'}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  {(schnaepseSortMode === 'gesamt' ? sortedByAvgSchnaepse : sortedBySingleSchnaepse).length === 0 ? (
                                    <div className="text-center py-8 px-4 opacity-70 text-xs space-y-2">
                                      <p className="font-bold">Noch keine Spieler mit mindestens 3 Spielen in dieser Kategorie.</p>
                                      {standardMinGamesFilter === '3plus' && (
                                        <button
                                          type="button"
                                          onClick={() => { playGlobalClickSound(); setStandardMinGamesFilter('all'); }}
                                          className="px-3 py-1.5 rounded-xl bg-[#238183] text-white font-black text-[11px] cursor-pointer hover:opacity-90 transition-opacity"
                                        >
                                          Auf „Alle“ umschalten
                                        </button>
                                      )}
                                    </div>
                                  ) : schnaepseSortMode === 'gesamt' ? (
                                    sortedByAvgSchnaepse.slice(0, 10).map((p, idx) => (
                                      <LeaderboardCard
                                        key={`schnaepse-gesamt-${p.name}-${idx}`}
                                        rank={avgSchnaepseRanks[idx]}
                                        playerName={p.name}
                                        avatarUrl={getPlayerAvatarUrl(p.name)}
                                        avatarFrame={getPlayerAvatarFrame(p.name)}
                                        nameBgColor={getPlayerNameBgColor(p.name)}
                                        nameGlow={getPlayerNameGlow(p.name)}
                                        leaderboardRowTheme={getPlayerRowTheme(p.name)}
                                        playerLevel={getPlayerLevel(p.name)}
                                        playerTitle={getPlayerTitle(p.name)}
                                        isGuest={isPlayerGuest(p.name)}
                                        gameMode="standard"
                                        activeTab="schnapps"
                                        viewMode="gesamt"
                                        stats={{
                                          schnaepse: p.avgSchnaepsePerGame.toFixed(2),
                                          spiele: p.gamesPlayed,
                                        }}
                                        onClickPlayer={() => {
                                          playGlobalClickSound();
                                          setSelectedPlayerForDetails(p.name);
                                        }}
                                        darkMode={darkMode}
                                      />
                                    ))
                                  ) : (
                                    sortedBySingleSchnaepse.slice(0, 10).map((p, idx) => (
                                      <LeaderboardCard
                                        key={`schnaepse-single-${p.playerName}-${idx}`}
                                        rank={singleSchnaepseRanks[idx]}
                                        playerName={p.playerName}
                                        avatarUrl={getPlayerAvatarUrl(p.playerName)}
                                        avatarFrame={getPlayerAvatarFrame(p.playerName)}
                                        nameBgColor={getPlayerNameBgColor(p.playerName)}
                                        nameGlow={getPlayerNameGlow(p.playerName)}
                                        leaderboardRowTheme={getPlayerRowTheme(p.playerName)}
                                        playerLevel={getPlayerLevel(p.playerName)}
                                        playerTitle={getPlayerTitle(p.playerName)}
                                        isGuest={isPlayerGuest(p.playerName)}
                                        gameMode="standard"
                                        activeTab="schnapps"
                                        viewMode="einzelspiel"
                                        stats={{
                                          schnaepse: p.schnaepse,
                                          date: p.date,
                                        }}
                                        tournamentTag={p.tournament_name ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]` : null}
                                        onClickPlayer={() => {
                                          playGlobalClickSound();
                                          setSelectedPlayerForDetails(p.playerName);
                                        }}
                                        darkMode={darkMode}
                                      />
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {activeStandardSubTab === 'best_avg' && (() => {
                          const computeDisplayRanks = <T,>(items: T[], getVal: (it: T) => number): number[] => {
                            const ranks: number[] = [];
                            let curRank = 1;
                            let prevVal: number | null = null;
                            for (let i = 0; i < items.length; i++) {
                              const val = getVal(items[i]);
                              if (prevVal !== null && Math.abs(val - prevVal) > 1e-4) {
                                curRank = i + 1;
                              }
                              ranks.push(curRank);
                              prevVal = val;
                            }
                            return ranks;
                          };

                          const sortedByCareerAverage = [...rankingPlayerStatsList].sort((a,b) => {
                            if (Math.abs(a.careerAverage - b.careerAverage) > 1e-4) {
                              return avgSortDir === 'asc' ? a.careerAverage - b.careerAverage : b.careerAverage - a.careerAverage;
                            }
                            if (b.gamesPlayed !== a.gamesPlayed) {
                              return b.gamesPlayed - a.gamesPlayed;
                            }
                            const aTotal = a.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / a.gamesPlayed;
                            const bTotal = b.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / b.gamesPlayed;
                            return aTotal - bTotal;
                          });
                          const sortedBySingleAverage = [...rankingFilteredGames].sort((a,b) => {
                            if (Math.abs(a.avg - b.avg) > 1e-4) {
                              return avgSortDir === 'asc' ? a.avg - b.avg : b.avg - a.avg;
                            }
                            const aGames = playerStatsMap[a.playerName]?.gamesPlayed || 0;
                            const bGames = playerStatsMap[b.playerName]?.gamesPlayed || 0;
                            return bGames - aGames;
                          });

                          const careerAvgRanks = computeDisplayRanks(sortedByCareerAverage, p => p.careerAverage);
                          const singleAvgRanks = computeDisplayRanks(sortedBySingleAverage, p => p.avg);
                          
                          const topCareerAvg = sortedByCareerAverage[0];
                          const topSingleAvg = sortedBySingleAverage[0];
                          
                          return (
                            <div className="space-y-6">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {topCareerAvg && (
                                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-emerald-500/20' : 'bg-emerald-500/5 border-emerald-500/10'} flex items-center space-x-4`}>
                                    <button
                                      type="button"
                                      onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topCareerAvg.name); }}
                                      className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                      title={`Profilbild von ${topCareerAvg.name} in groß ansehen`}
                                    >
                                      <PlayerAvatar
                                        url={getPlayerAvatarUrl(topCareerAvg.name)}
                                        avatar_frame={getPlayerAvatarFrame(topCareerAvg.name)}
                                        name={topCareerAvg.name}
                                        className="w-12 h-12 rounded-full border border-emerald-500/40 shadow-sm object-cover"
                                      />
                                      <span className="absolute -top-1.5 -right-1 text-sm">🎯</span>
                                    </button>
                                    <div>
                                      <span className="text-[10px] uppercase font-bold opacity-50 block">Präzisions-Meister (Ø Gesamt)</span>
                                      <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                        <button
                                          onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topCareerAvg.name); }}
                                          className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                        >
                                          <PlayerNameTag
                                            name={topCareerAvg.name}
                                            colorKey={getPlayerNameBgColor(topCareerAvg.name)}
                                            glowKey={getPlayerNameGlow(topCareerAvg.name)}
                                          />
                                          <PlayerLevelBadge level={getPlayerLevel(topCareerAvg.name)} isGuest={isPlayerGuest(topCareerAvg.name)} size="sm" />
                                          {getPlayerTitle(topCareerAvg.name) && (
                                            <PlayerTitleBadge title={getPlayerTitle(topCareerAvg.name)} size="sm" />
                                          )}
                                        </button>
                                      </h5>
                                      <p className="text-xs font-semibold text-emerald-500">{topCareerAvg.careerAverage.toFixed(2)}g Ø-Abweichung</p>
                                    </div>
                                  </div>
                                )}
                                {topSingleAvg && (
                                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-amber-500/20' : 'bg-amber-500/5 border-amber-500/10'} flex items-center space-x-4`}>
                                    <button
                                      type="button"
                                      onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingleAvg.playerName); }}
                                      className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                      title={`Profilbild von ${topSingleAvg.playerName} in groß ansehen`}
                                    >
                                      <PlayerAvatar
                                        url={getPlayerAvatarUrl(topSingleAvg.playerName)}
                                        avatar_frame={getPlayerAvatarFrame(topSingleAvg.playerName)}
                                        name={topSingleAvg.playerName}
                                        className="w-12 h-12 rounded-full border border-amber-500/40 shadow-sm object-cover"
                                      />
                                      <span className="absolute -top-1.5 -right-1 text-sm">⚡</span>
                                    </button>
                                    <div>
                                      <span className="text-[10px] uppercase font-bold opacity-50 block">Bestes Einzelspiel (Avg)</span>
                                      <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                        <button
                                          onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingleAvg.playerName); }}
                                          className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                        >
                                          <PlayerNameTag
                                            name={topSingleAvg.playerName}
                                            colorKey={getPlayerNameBgColor(topSingleAvg.playerName)}
                                            glowKey={getPlayerNameGlow(topSingleAvg.playerName)}
                                          />
                                          <PlayerLevelBadge level={getPlayerLevel(topSingleAvg.playerName)} isGuest={isPlayerGuest(topSingleAvg.playerName)} size="sm" />
                                          {getPlayerTitle(topSingleAvg.playerName) && (
                                            <PlayerTitleBadge title={getPlayerTitle(topSingleAvg.playerName)} size="sm" />
                                          )}
                                        </button>
                                      </h5>
                                      <p className="text-xs font-semibold text-amber-500">{topSingleAvg.avg.toFixed(2)}g Abweichung <span className="opacity-50 text-[10px]">({topSingleAvg.date})</span></p>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 pb-2 border-b border-gray-500/10">
                                  <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center gap-2">
                                    <AverageDiameterIcon className="w-4 h-4 shrink-0 text-emerald-400" />
                                    <span>Rangliste: Durchschnitt</span>
                                  </h4>
                                  
                                  {/* Toggle buttons & Sortierlogik drehen */}
                                  <div className="flex items-center space-x-2">
                                    <div className="flex space-x-1.5 p-1 rounded-xl bg-black/10 w-fit">
                                      <button
                                        onClick={() => { playGlobalClickSound(); setAvgSortMode('gesamt'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          avgSortMode === 'gesamt'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Gesamtdurchschnitt
                                      </button>
                                      <button
                                        onClick={() => { playGlobalClickSound(); setAvgSortMode('einzelspiel'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          avgSortMode === 'einzelspiel'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Einzelspiel
                                      </button>
                                    </div>

                                    {/* Sortierlogik umkehren */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playGlobalClickSound();
                                        setAvgSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                      }}
                                      className={`p-1.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border shadow-sm ${
                                        avgSortDir === 'desc'
                                          ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                          : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                                      }`}
                                      title={avgSortDir === 'asc' ? 'Sortierung: Klein nach Groß (Klicken für Groß nach Klein)' : 'Sortierung: Groß nach Klein (Klicken für Klein nach Groß)'}
                                      aria-label="Sortierreihenfolge umkehren"
                                    >
                                      <i className="fas fa-arrows-alt-v text-xs"></i>
                                      <span className="text-[10px] font-black uppercase tracking-wider">
                                        {avgSortDir === 'asc' ? '↑ Klein → Groß' : '↓ Groß → Klein'}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  {(avgSortMode === 'gesamt' ? sortedByCareerAverage : sortedBySingleAverage).length === 0 ? (
                                    <div className="text-center py-8 px-4 opacity-70 text-xs space-y-2">
                                      <p className="font-bold">Noch keine Spieler mit mindestens 3 Spielen in dieser Kategorie.</p>
                                      {standardMinGamesFilter === '3plus' && (
                                        <button
                                          type="button"
                                          onClick={() => { playGlobalClickSound(); setStandardMinGamesFilter('all'); }}
                                          className="px-3 py-1.5 rounded-xl bg-[#238183] text-white font-black text-[11px] cursor-pointer hover:opacity-90 transition-opacity"
                                        >
                                          Auf „Alle“ umschalten
                                        </button>
                                      )}
                                    </div>
                                  ) : avgSortMode === 'gesamt' ? (
                                    sortedByCareerAverage.slice(0, 10).map((p, idx) => (
                                      <LeaderboardCard
                                        key={`avg-gesamt-${p.name}-${idx}`}
                                        rank={careerAvgRanks[idx]}
                                        playerName={p.name}
                                        avatarUrl={getPlayerAvatarUrl(p.name)}
                                        avatarFrame={getPlayerAvatarFrame(p.name)}
                                        nameBgColor={getPlayerNameBgColor(p.name)}
                                        nameGlow={getPlayerNameGlow(p.name)}
                                        leaderboardRowTheme={getPlayerRowTheme(p.name)}
                                        playerLevel={getPlayerLevel(p.name)}
                                        playerTitle={getPlayerTitle(p.name)}
                                        isGuest={isPlayerGuest(p.name)}
                                        gameMode="standard"
                                        activeTab="avg"
                                        viewMode="gesamt"
                                        stats={{
                                          avg: `${p.careerAverage.toFixed(2)}g`,
                                          spiele: p.gamesPlayed,
                                        }}
                                        onClickPlayer={() => {
                                          playGlobalClickSound();
                                          setSelectedPlayerForDetails(p.name);
                                        }}
                                        darkMode={darkMode}
                                      />
                                    ))
                                  ) : (
                                    sortedBySingleAverage.slice(0, 10).map((p, idx) => (
                                      <LeaderboardCard
                                        key={`avg-single-${p.playerName}-${idx}`}
                                        rank={singleAvgRanks[idx]}
                                        playerName={p.playerName}
                                        avatarUrl={getPlayerAvatarUrl(p.playerName)}
                                        avatarFrame={getPlayerAvatarFrame(p.playerName)}
                                        nameBgColor={getPlayerNameBgColor(p.playerName)}
                                        nameGlow={getPlayerNameGlow(p.playerName)}
                                        leaderboardRowTheme={getPlayerRowTheme(p.playerName)}
                                        playerLevel={getPlayerLevel(p.playerName)}
                                        playerTitle={getPlayerTitle(p.playerName)}
                                        isGuest={isPlayerGuest(p.playerName)}
                                        gameMode="standard"
                                        activeTab="avg"
                                        viewMode="einzelspiel"
                                        stats={{
                                          avg: `${p.avg.toFixed(2)}g`,
                                          date: p.date,
                                        }}
                                        tournamentTag={p.tournament_name ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]` : null}
                                        onClickPlayer={() => {
                                          playGlobalClickSound();
                                          setSelectedPlayerForDetails(p.playerName);
                                        }}
                                        darkMode={darkMode}
                                      />
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {activeStandardSubTab === 'best_total' && (() => {
                          const computeDisplayRanks = <T,>(items: T[], getVal: (it: T) => number): number[] => {
                            const ranks: number[] = [];
                            let curRank = 1;
                            let prevVal: number | null = null;
                            for (let i = 0; i < items.length; i++) {
                              const val = getVal(items[i]);
                              if (prevVal !== null && Math.abs(val - prevVal) > 1e-4) {
                                curRank = i + 1;
                              }
                              ranks.push(curRank);
                              prevVal = val;
                            }
                            return ranks;
                          };

                          const sortedBySingleTotal = [...rankingFilteredGames].sort((a,b) => {
                            const aTot = a.avg + a.schnaepse;
                            const bTot = b.avg + b.schnaepse;
                            if (Math.abs(aTot - bTot) > 1e-4) {
                              return totalSortDir === 'asc' ? aTot - bTot : bTot - aTot;
                            }
                            const aGames = playerStatsMap[a.playerName]?.gamesPlayed || 0;
                            const bGames = playerStatsMap[b.playerName]?.gamesPlayed || 0;
                            return bGames - aGames;
                          });
                          const sortedByCareerAverageTotal = [...rankingPlayerStatsList].sort((a,b) => {
                            const aTotalAvg = a.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / a.gamesPlayed;
                            const bTotalAvg = b.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / b.gamesPlayed;
                            if (Math.abs(aTotalAvg - bTotalAvg) > 1e-4) {
                              return totalSortDir === 'asc' ? aTotalAvg - bTotalAvg : bTotalAvg - aTotalAvg;
                            }
                            if (b.gamesPlayed !== a.gamesPlayed) {
                              return b.gamesPlayed - a.gamesPlayed;
                            }
                            return a.careerAverage - b.careerAverage;
                          });

                          const singleTotalRanks = computeDisplayRanks(sortedBySingleTotal, p => p.avg + p.schnaepse);
                          const careerTotalRanks = computeDisplayRanks(
                            sortedByCareerAverageTotal,
                            p => p.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / p.gamesPlayed
                          );
                          
                          const topSingleTotal = sortedBySingleTotal[0];
                          const topCareerAverageTotal = sortedByCareerAverageTotal[0];
                          
                          return (
                            <div className="space-y-6">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {topSingleTotal && (
                                  <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/60 border-purple-500/20' : 'bg-purple-500/5 border-purple-500/10'} flex items-center space-x-4`}>
                                    <button
                                      type="button"
                                      onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingleTotal.playerName); }}
                                      className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                      title={`Profilbild von ${topSingleTotal.playerName} in groß ansehen`}
                                    >
                                      <PlayerAvatar
                                        url={getPlayerAvatarUrl(topSingleTotal.playerName)}
                                        avatar_frame={getPlayerAvatarFrame(topSingleTotal.playerName)}
                                        name={topSingleTotal.playerName}
                                        className="w-12 h-12 rounded-full border border-purple-500/40 shadow-sm object-cover"
                                      />
                                      <span className="absolute -top-1.5 -right-1 text-sm">🏆</span>
                                    </button>
                                    <div>
                                      <span className="text-[10px] uppercase font-bold opacity-50 block">Bestes Einzel-Total</span>
                                      <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                        <button
                                          onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topSingleTotal.playerName); }}
                                          className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                        >
                                          <PlayerNameTag
                                            name={topSingleTotal.playerName}
                                            colorKey={getPlayerNameBgColor(topSingleTotal.playerName)}
                                            glowKey={getPlayerNameGlow(topSingleTotal.playerName)}
                                          />
                                          <PlayerLevelBadge level={getPlayerLevel(topSingleTotal.playerName)} isGuest={isPlayerGuest(topSingleTotal.playerName)} size="sm" />
                                          {getPlayerTitle(topSingleTotal.playerName) && (
                                            <PlayerTitleBadge title={getPlayerTitle(topSingleTotal.playerName)} size="sm" />
                                          )}
                                        </button>
                                      </h5>
                                      <p className="text-xs font-semibold text-purple-400">Total: {(topSingleTotal.avg + topSingleTotal.schnaepse).toFixed(2)} <span className="opacity-75 text-[10px]">({topSingleTotal.avg.toFixed(2)}g Avg + {topSingleTotal.schnaepse} Schnäpse)</span></p>
                                    </div>
                                  </div>
                                )}
                                {topCareerAverageTotal && (() => {
                                  const avgTotal = topCareerAverageTotal.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / topCareerAverageTotal.gamesPlayed;
                                  return (
                                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-blue-500/20' : 'bg-blue-500/5 border-blue-500/10'} flex items-center space-x-4`}>
                                      <button
                                        type="button"
                                        onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topCareerAverageTotal.name); }}
                                        className="relative group shrink-0 cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                                        title={`Profilbild von ${topCareerAverageTotal.name} in groß ansehen`}
                                      >
                                        <PlayerAvatar
                                          url={getPlayerAvatarUrl(topCareerAverageTotal.name)}
                                          avatar_frame={getPlayerAvatarFrame(topCareerAverageTotal.name)}
                                          name={topCareerAverageTotal.name}
                                          className="w-12 h-12 rounded-full border border-blue-500/40 shadow-sm object-cover"
                                        />
                                        <span className="absolute -top-1.5 -right-1 text-sm">📊</span>
                                      </button>
                                      <div>
                                        <span className="text-[10px] uppercase font-bold opacity-50 block">Bestes Durchschnitts-Total</span>
                                        <h5 className="font-black text-base flex items-center space-x-2 flex-wrap gap-y-1">
                                          <button
                                            onClick={() => { playGlobalClickSound(); setSelectedPlayerForDetails(topCareerAverageTotal.name); }}
                                            className="hover:underline text-left cursor-pointer flex items-center space-x-1.5 group flex-wrap"
                                          >
                                            <PlayerNameTag
                                              name={topCareerAverageTotal.name}
                                              colorKey={getPlayerNameBgColor(topCareerAverageTotal.name)}
                                              glowKey={getPlayerNameGlow(topCareerAverageTotal.name)}
                                            />
                                            <PlayerLevelBadge level={getPlayerLevel(topCareerAverageTotal.name)} isGuest={isPlayerGuest(topCareerAverageTotal.name)} size="sm" />
                                            {getPlayerTitle(topCareerAverageTotal.name) && (
                                              <PlayerTitleBadge title={getPlayerTitle(topCareerAverageTotal.name)} size="sm" />
                                            )}
                                          </button>
                                        </h5>
                                        <p className="text-xs font-semibold text-blue-400">Ø Total: {avgTotal.toFixed(2)} <span className="opacity-50 text-[10px]">({topCareerAverageTotal.gamesPlayed} Spiele)</span></p>
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 pb-2 border-b border-gray-500/10">
                                  <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center gap-2">
                                    <TotalSigmaIcon className="w-4 h-4 shrink-0 text-purple-400" />
                                    <span>Rangliste: Total</span>
                                  </h4>
                                  
                                  {/* Toggle buttons & Sortierlogik drehen */}
                                  <div className="flex items-center space-x-2">
                                    <div className="flex space-x-1.5 p-1 rounded-xl bg-black/10 w-fit">
                                      <button
                                        onClick={() => { playGlobalClickSound(); setTotalSortMode('gesamt'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          totalSortMode === 'gesamt'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Gesamtdurchschnitt
                                      </button>
                                      <button
                                        onClick={() => { playGlobalClickSound(); setTotalSortMode('einzelspiel'); }}
                                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                          totalSortMode === 'einzelspiel'
                                            ? 'bg-indigo-600 text-white shadow shadow-indigo-600/30'
                                            : (darkMode ? 'hover:bg-slate-800 text-gray-300' : 'hover:bg-gray-200 text-gray-800')
                                        }`}
                                      >
                                        Einzelspiel
                                      </button>
                                    </div>

                                    {/* Sortierlogik umkehren */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playGlobalClickSound();
                                        setTotalSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                      }}
                                      className={`p-1.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border shadow-sm ${
                                        totalSortDir === 'desc'
                                          ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                          : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                                      }`}
                                      title={totalSortDir === 'asc' ? 'Sortierung: Klein nach Groß (Klicken für Groß nach Klein)' : 'Sortierung: Groß nach Klein (Klicken für Klein nach Groß)'}
                                      aria-label="Sortierreihenfolge umkehren"
                                    >
                                      <i className="fas fa-arrows-alt-v text-xs"></i>
                                      <span className="text-[10px] font-black uppercase tracking-wider">
                                        {totalSortDir === 'asc' ? '↑ Klein → Groß' : '↓ Groß → Klein'}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  {(totalSortMode === 'gesamt' ? sortedByCareerAverageTotal : sortedBySingleTotal).length === 0 ? (
                                    <div className="text-center py-8 px-4 opacity-70 text-xs space-y-2">
                                      <p className="font-bold">Noch keine Spieler mit mindestens 3 Spielen in dieser Kategorie.</p>
                                      {standardMinGamesFilter === '3plus' && (
                                        <button
                                          type="button"
                                          onClick={() => { playGlobalClickSound(); setStandardMinGamesFilter('all'); }}
                                          className="px-3 py-1.5 rounded-xl bg-[#238183] text-white font-black text-[11px] cursor-pointer hover:opacity-90 transition-opacity"
                                        >
                                          Auf „Alle“ umschalten
                                        </button>
                                      )}
                                    </div>
                                  ) : totalSortMode === 'gesamt' ? (
                                    sortedByCareerAverageTotal.slice(0, 10).map((p, idx) => {
                                      const careerTotalAvg = p.scores.reduce((sum, s) => sum + (s.avg + s.schnaepse), 0) / p.gamesPlayed;
                                      return (
                                        <LeaderboardCard
                                          key={`total-gesamt-${p.name}-${idx}`}
                                          rank={careerTotalRanks[idx]}
                                          playerName={p.name}
                                          avatarUrl={getPlayerAvatarUrl(p.name)}
                                          avatarFrame={getPlayerAvatarFrame(p.name)}
                                          nameBgColor={getPlayerNameBgColor(p.name)}
                                          nameGlow={getPlayerNameGlow(p.name)}
                                          leaderboardRowTheme={getPlayerRowTheme(p.name)}
                                          playerLevel={getPlayerLevel(p.name)}
                                          playerTitle={getPlayerTitle(p.name)}
                                          isGuest={isPlayerGuest(p.name)}
                                          gameMode="standard"
                                          activeTab="total"
                                          viewMode="gesamt"
                                          stats={{
                                            total: `${careerTotalAvg.toFixed(2)}g`,
                                            spiele: p.gamesPlayed,
                                          }}
                                          onClickPlayer={() => {
                                            playGlobalClickSound();
                                            setSelectedPlayerForDetails(p.name);
                                          }}
                                          darkMode={darkMode}
                                        />
                                      );
                                    })
                                  ) : (
                                    sortedBySingleTotal.slice(0, 10).map((p, idx) => (
                                      <LeaderboardCard
                                        key={`total-single-${p.playerName}-${idx}`}
                                        rank={singleTotalRanks[idx]}
                                        playerName={p.playerName}
                                        avatarUrl={getPlayerAvatarUrl(p.playerName)}
                                        avatarFrame={getPlayerAvatarFrame(p.playerName)}
                                        nameBgColor={getPlayerNameBgColor(p.playerName)}
                                        nameGlow={getPlayerNameGlow(p.playerName)}
                                        leaderboardRowTheme={getPlayerRowTheme(p.playerName)}
                                        playerLevel={getPlayerLevel(p.playerName)}
                                        playerTitle={getPlayerTitle(p.playerName)}
                                        isGuest={isPlayerGuest(p.playerName)}
                                        gameMode="standard"
                                        activeTab="total"
                                        viewMode="einzelspiel"
                                        stats={{
                                          total: `${(p.avg + p.schnaepse).toFixed(2)}g`,
                                          date: p.date,
                                        }}
                                        tournamentTag={p.tournament_name ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]` : null}
                                        onClickPlayer={() => {
                                          playGlobalClickSound();
                                          setSelectedPlayerForDetails(p.playerName);
                                        }}
                                        darkMode={darkMode}
                                      />
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                          </>
                        )}
                      </div>
                    );
                  }

                  // Default view for other modes (Speedwiegen, Teamwiegen)
                  // Let's find personal record of every player (best single-game average)
                  const personalBests: Record<string, { avg: number; schnaepse: number; time_seconds?: number; total?: number; date: string; levels?: number; tournament_name?: string; tournament_table?: string }> = {};
                  filtered.forEach(item => {
                    const existing = personalBests[item.playerName];
                    if (!existing || item.avg < existing.avg) {
                      personalBests[item.playerName] = {
                        avg: item.avg,
                        schnaepse: item.schnaepse,
                        time_seconds: item.time_seconds ?? item.time ?? item.Time,
                        total: item.total,
                        date: item.date,
                        levels: item.levels,
                        tournament_name: item.tournament_name,
                        tournament_table: item.tournament_table
                      };
                    }
                  });

                  const isSpeedTab = effectiveGameTab === 'Speedwiegen';
                  const activeBestsSortDir = isSpeedTab ? speedBestsSortDir : teamBestsSortDir;
                  const activePointsSortDir = isSpeedTab ? speedPointsSortDir : teamPointsSortDir;
                  const activeHistorySortDir = isSpeedTab ? speedHistorySortDir : teamHistorySortDir;

                  const modeGameCounts: Record<string, number> = {};
                  filtered.forEach(item => {
                    modeGameCounts[item.playerName] = (modeGameCounts[item.playerName] || 0) + 1;
                  });

                  const computeModeRanks = <T,>(items: T[], getVal: (it: T) => number): number[] => {
                    const ranks: number[] = [];
                    let curRank = 1;
                    let prevVal: number | null = null;
                    for (let i = 0; i < items.length; i++) {
                      const val = getVal(items[i]);
                      if (prevVal !== null && Math.abs(val - prevVal) > 1e-4) {
                        curRank = i + 1;
                      }
                      ranks.push(curRank);
                      prevVal = val;
                    }
                    return ranks;
                  };

                  const leaderboardAverages = Object.entries(personalBests)
                    .map(([name, data]) => ({ name, ...data }))
                    .sort((a, b) => {
                      if (Math.abs(a.avg - b.avg) > 1e-4) {
                        return activeBestsSortDir === 'asc' ? a.avg - b.avg : b.avg - a.avg;
                      }
                      return (modeGameCounts[b.name] || 0) - (modeGameCounts[a.name] || 0);
                    });

                  const getSpeedGesamtabstand = (item: any): number => {
                    const avgVal = Number(item.avg) || 0;
                    const timeVal = Number(item.time_seconds ?? item.time ?? item.Time ?? 0);
                    const totalRaw = item.total !== undefined && item.total !== null && !isNaN(Number(item.total))
                      ? Number(item.total)
                      : undefined;

                    if (totalRaw !== undefined && totalRaw > 0) {
                      // Altes Legacy-Format: totalRaw war (Gesamtabstand + Zeit), z.B. 24 + 94 = 118
                      if (timeVal > 0 && Math.abs(totalRaw - (avgVal + timeVal)) < 0.1) {
                        return avgVal > 0 ? avgVal : Math.max(0, totalRaw - timeVal);
                      }
                      // Neues Format: totalRaw ist bereits der ungeteilte Gesamtabstand
                      return totalRaw;
                    }

                    // Fallback: avgVal ist der ungeteilte Gesamtabstand
                    return avgVal;
                  };

                  const getSpeedAvgDistance = (item: any): number => {
                    const levels = (item.levels !== undefined && item.levels !== null && !isNaN(Number(item.levels)) && Number(item.levels) > 0)
                      ? Number(item.levels)
                      : 1;
                    const totalDist = getSpeedGesamtabstand(item);
                    return totalDist / levels;
                  };

                  const getSpeedTotal = (item: any): number => {
                    const levels = (item.levels !== undefined && item.levels !== null && !isNaN(Number(item.levels)) && Number(item.levels) > 0)
                      ? Number(item.levels)
                      : 1;
                    const time = Number(item.time_seconds ?? item.time ?? item.Time ?? 0);
                    const avgDist = getSpeedAvgDistance(item); // (Gesamtabstand / Stufen)
                    const avgTime = time / levels;             // (Zeit / Stufen)

                    // Normierter Score: (Gesamtabstand / Stufen) + (Zeit / Stufen)
                    return Math.round((avgDist + avgTime) * 100) / 100;
                  };

                  // 2. Leaderboard of highest single-game points (schnaepse) (lowest time is better for Speedwiegen)
                  const pointsLeaderboardSorted = [...filtered]
                    .sort((a, b) => {
                      if (isSpeedTab) {
                        const timeA = a.time_seconds ?? a.time ?? a.Time ?? 999;
                        const timeB = b.time_seconds ?? b.time ?? b.Time ?? 999;
                        if (Math.abs(timeA - timeB) > 1e-4) {
                          return activePointsSortDir === 'asc' ? timeA - timeB : timeB - timeA;
                        }
                        return (modeGameCounts[b.playerName] || 0) - (modeGameCounts[a.playerName] || 0);
                      }
                      if (b.schnaepse !== a.schnaepse) {
                        return activePointsSortDir === 'desc' ? b.schnaepse - a.schnaepse : a.schnaepse - b.schnaepse;
                      }
                      return (modeGameCounts[b.playerName] || 0) - (modeGameCounts[a.playerName] || 0);
                    });
                  const pointsLeaderboard = pointsLeaderboardSorted.slice(0, 10);

                  const speedmeisterList = [...filtered]
                    .sort((a, b) => {
                      const scoreA = getSpeedTotal(a);
                      const scoreB = getSpeedTotal(b);
                      if (Math.abs(scoreA - scoreB) > 1e-4) {
                        return speedmeisterSortDir === 'asc' ? scoreA - scoreB : scoreB - scoreA;
                      }
                      return (modeGameCounts[b.playerName] || 0) - (modeGameCounts[a.playerName] || 0);
                    });

                  const leaderboardAveragesRanks = computeModeRanks(leaderboardAverages, p => p.avg);
                  const pointsLeaderboardRanks = computeModeRanks(
                    pointsLeaderboardSorted,
                    p => isSpeedTab ? (p.time_seconds ?? p.time ?? p.Time ?? 999) : p.schnaepse
                  );
                  const speedmeisterRanks = computeModeRanks(speedmeisterList, p => getSpeedTotal(p));

                  return (
                    <div className="space-y-8 max-h-[60vh] sm:max-h-[65vh] overflow-y-auto pr-2 pb-12">
                      {effectiveGameTab === 'Speedwiegen' ? (
                        <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3 pb-2 border-b border-gray-500/10">
                            <div>
                              <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center">
                                <i className="fas fa-trophy mr-2 text-amber-400"></i>Speedmeister-Rangliste
                              </h4>
                              <p className="text-[10px] opacity-50 font-bold">
                                (Score: (Gesamtabstand / Stufen) + (Zeit / Stufen) – je niedriger desto besser)
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                playGlobalClickSound();
                                setSpeedmeisterSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                              }}
                              className={`p-1.5 px-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer border shadow-sm self-start sm:self-auto ${
                                speedmeisterSortDir === 'desc'
                                  ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                  : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                              }`}
                              title={speedmeisterSortDir === 'asc' ? 'Sortierung: Klein nach Groß (Klicken für Groß nach Klein)' : 'Sortierung: Groß nach Klein (Klicken für Klein nach Groß)'}
                              aria-label="Sortierreihenfolge umkehren"
                            >
                              <i className="fas fa-arrows-alt-v text-xs"></i>
                              <span className="text-[10px] font-black uppercase tracking-wider">
                                {speedmeisterSortDir === 'asc' ? '↑ Klein → Groß' : '↓ Groß → Klein'}
                              </span>
                            </button>
                          </div>

                          <div className="space-y-2">
                            {speedmeisterList.slice(0, 10).map((p, idx) => {
                              const scoreVal = getSpeedTotal(p);
                              const score = scoreVal.toFixed(1);
                              const timeVal = Number(p.time_seconds ?? p.time ?? p.Time ?? 0);
                              const levelsCount = (p.levels !== undefined && p.levels !== null && !isNaN(Number(p.levels)) && Number(p.levels) > 0)
                                ? Number(p.levels)
                                : 1;
                              const avgDist = getSpeedAvgDistance(p);
                              const avgTime = timeVal / levelsCount;
                              const tourneyTag = p.tournament_name
                                ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]`
                                : null;

                              return (
                                <LeaderboardCard
                                  key={`speedmeister-${p.playerName}-${idx}`}
                                  rank={speedmeisterRanks[idx]}
                                  playerName={p.playerName}
                                  avatarUrl={getPlayerAvatarUrl(p.playerName)}
                                  avatarFrame={getPlayerAvatarFrame(p.playerName)}
                                  nameBgColor={getPlayerNameBgColor(p.playerName)}
                                  nameGlow={getPlayerNameGlow(p.playerName)}
                                  leaderboardRowTheme={getPlayerRowTheme(p.playerName)}
                                  playerLevel={getPlayerLevel(p.playerName)}
                                  playerTitle={getPlayerTitle(p.playerName)}
                                  isGuest={isPlayerGuest(p.playerName)}
                                  gameMode="speed"
                                  stats={{
                                    time: `${avgTime.toFixed(1)}s`,
                                    avg: `${avgDist.toFixed(1)}g`,
                                    score: score,
                                    levels: levelsCount,
                                    date: p.date,
                                  }}
                                  tournamentTag={tourneyTag}
                                  onClickPlayer={() => {
                                    playGlobalClickSound();
                                    setSelectedPlayerForDetails(p.playerName);
                                  }}
                                  darkMode={darkMode}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {/* Averages Section */}
                          <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3 pb-2 border-b border-gray-500/10">
                              <div>
                                <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center gap-2">
                                  <AverageDiameterIcon className="w-4 h-4 shrink-0 text-amber-400" />
                                  <span>Persönliche Bestwerte (Ø Abstand)</span>
                                </h4>
                                <p className="text-[10px] opacity-50 uppercase font-bold">Niedrigster Ø-Abstand zählt</p>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  playGlobalClickSound();
                                  if (isSpeedTab) {
                                    setSpeedBestsSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                  } else {
                                    setTeamBestsSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                  }
                                }}
                                className={`p-1 px-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer border shadow-sm self-start sm:self-auto ${
                                  activeBestsSortDir === 'desc'
                                    ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                    : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                                }`}
                                title="Sortierreihenfolge umkehren"
                                aria-label="Sortierreihenfolge umkehren"
                              >
                                <i className="fas fa-arrows-alt-v text-xs"></i>
                                <span className="text-[10px] font-black uppercase tracking-wider">
                                  {activeBestsSortDir === 'asc' ? '↑ Klein → Groß' : '↓ Groß → Klein'}
                                </span>
                              </button>
                            </div>

                            <div className="space-y-2">
                              {leaderboardAverages.slice(0, 10).map((p, idx) => {
                                const tourneyTag = p.tournament_name
                                  ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]`
                                  : null;
                                return (
                                  <LeaderboardCard
                                    key={`avg-speed-team-${p.name}-${idx}`}
                                    rank={leaderboardAveragesRanks[idx]}
                                    playerName={p.name}
                                    avatarUrl={getPlayerAvatarUrl(p.name)}
                                    avatarFrame={getPlayerAvatarFrame(p.name)}
                                    nameBgColor={getPlayerNameBgColor(p.name)}
                                    nameGlow={getPlayerNameGlow(p.name)}
                                    leaderboardRowTheme={getPlayerRowTheme(p.name)}
                                    playerLevel={getPlayerLevel(p.name)}
                                    playerTitle={getPlayerTitle(p.name)}
                                    isGuest={isPlayerGuest(p.name)}
                                    gameMode={effectiveGameTab === 'Speedwiegen' ? 'speed' : 'standard'}
                                    activeTab="avg"
                                    viewMode="einzelspiel"
                                    stats={{
                                      avg: `${p.avg.toFixed(2)}g`,
                                      levels: effectiveGameTab === 'Speedwiegen' && p.levels !== undefined ? p.levels : undefined,
                                      date: p.date,
                                    }}
                                    tournamentTag={tourneyTag}
                                    onClickPlayer={() => {
                                      playGlobalClickSound();
                                      setSelectedPlayerForDetails(p.name);
                                    }}
                                    darkMode={darkMode}
                                  />
                                );
                              })}
                            </div>
                          </div>

                          {/* Points (Schnäpse) / Time Section */}
                          <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3 pb-2 border-b border-gray-500/10">
                              <div>
                                <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center gap-2">
                                  {effectiveGameTab === 'Speedwiegen' ? (
                                    <i className="fas fa-stopwatch text-yellow-500"></i>
                                  ) : (
                                    <ShotGlassIcon className="w-4 h-4 shrink-0" />
                                  )}
                                  <span>{effectiveGameTab === 'Speedwiegen' ? 'Schnellste Zeiten' : 'Meiste Schnäpse in einem Spiel'}</span>
                                </h4>
                                <p className="text-[10px] opacity-50 uppercase font-bold">
                                  {effectiveGameTab === 'Speedwiegen' ? 'Kürzeste benötigte Zeit' : 'Meiste erlangte Punkte / Schnäpse'}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  playGlobalClickSound();
                                  if (isSpeedTab) {
                                    setSpeedPointsSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                  } else {
                                    setTeamPointsSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                                  }
                                }}
                                className={`p-1 px-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer border shadow-sm self-start sm:self-auto ${
                                  (isSpeedTab ? activePointsSortDir === 'desc' : activePointsSortDir === 'asc')
                                    ? 'bg-amber-500/20 text-amber-500 border-amber-500/40'
                                    : (darkMode ? 'bg-black/20 text-gray-300 border-white/10 hover:bg-black/30' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100')
                                }`}
                                title="Sortierreihenfolge umkehren"
                                aria-label="Sortierreihenfolge umkehren"
                              >
                                <i className="fas fa-arrows-alt-v text-xs"></i>
                                <span className="text-[10px] font-black uppercase tracking-wider">
                                  {activePointsSortDir === 'asc' ? '↑ Klein → Groß' : '↓ Groß → Klein'}
                                </span>
                              </button>
                            </div>

                            <div className="space-y-2">
                              {pointsLeaderboard.map((p, idx) => {
                                const tourneyTag = p.tournament_name
                                  ? `[${p.tournament_name}${p.tournament_table ? ` - ${p.tournament_table}` : ''}]`
                                  : null;
                                const primaryText = effectiveGameTab === 'Speedwiegen'
                                  ? `${(p.time_seconds ?? p.time ?? p.Time ?? 0).toFixed(1)}s`
                                  : `${p.schnaepse} Pkt`;

                                return (
                                  <LeaderboardCard
                                    key={`points-speed-team-${p.playerName}-${idx}`}
                                    rank={pointsLeaderboardRanks[idx]}
                                    playerName={p.playerName}
                                    avatarUrl={getPlayerAvatarUrl(p.playerName)}
                                    avatarFrame={getPlayerAvatarFrame(p.playerName)}
                                    nameBgColor={getPlayerNameBgColor(p.playerName)}
                                    nameGlow={getPlayerNameGlow(p.playerName)}
                                    leaderboardRowTheme={getPlayerRowTheme(p.playerName)}
                                    playerLevel={getPlayerLevel(p.playerName)}
                                    playerTitle={getPlayerTitle(p.playerName)}
                                    isGuest={isPlayerGuest(p.playerName)}
                                    gameMode={effectiveGameTab === 'Speedwiegen' ? 'speed' : 'standard'}
                                    activeTab={effectiveGameTab === 'Speedwiegen' ? 'speed' : 'schnapps'}
                                    viewMode="einzelspiel"
                                    stats={{
                                      time: effectiveGameTab === 'Speedwiegen' ? `${(p.time_seconds ?? p.time ?? p.Time ?? 0).toFixed(1)}s` : undefined,
                                      schnaepse: effectiveGameTab !== 'Speedwiegen' ? p.schnaepse : undefined,
                                      avg: p.avg !== undefined ? `${p.avg.toFixed(2)}g` : undefined,
                                      levels: effectiveGameTab === 'Speedwiegen' && p.levels !== undefined ? p.levels : undefined,
                                      date: p.date,
                                    }}
                                    tournamentTag={tourneyTag}
                                    onClickPlayer={() => {
                                      playGlobalClickSound();
                                      setSelectedPlayerForDetails(p.playerName);
                                    }}
                                    darkMode={darkMode}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Complete Game History Log / Ranking im Speedwiegen */}
                      <div className={`p-5 rounded-2xl border ${darkMode ? 'bg-slate-900/40 border-white/5' : 'bg-black/5 border-black/5'}`}>
                        {(() => {
                          const parseGermanDateHelper = (dStr?: string): number => {
                            if (!dStr) return 0;
                            const str = String(dStr).trim();
                            const parts = str.split('.');
                            if (parts.length === 3) {
                              const day = parseInt(parts[0], 10) || 1;
                              const month = (parseInt(parts[1], 10) || 1) - 1;
                              let year = parseInt(parts[2], 10) || 2026;
                              if (year < 100) year += 2000;
                              return new Date(year, month, day).getTime();
                            }
                            const t = new Date(str).getTime();
                            return isNaN(t) ? 0 : t;
                          };

                          const handleGameHistorySort = (key: 'date' | 'player' | 'avg' | 'levels' | 'points' | 'score') => {
                            playGlobalClickSound();
                            if (gameHistorySortKey === key) {
                              setGameHistorySortDir(prev => prev === 'asc' ? 'desc' : 'asc');
                            } else {
                              setGameHistorySortKey(key);
                              if (key === 'avg' || key === 'score' || (key === 'points' && effectiveGameTab === 'Speedwiegen')) {
                                setGameHistorySortDir('asc');
                              } else if (key === 'player') {
                                setGameHistorySortDir('asc');
                              } else {
                                setGameHistorySortDir('desc');
                              }
                            }
                          };

                          return (
                            <>
                              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 pb-2 border-b border-gray-500/10">
                                <h4 className="text-sm font-black uppercase tracking-wider text-yellow-500 flex items-center">
                                  <i className="fas fa-history mr-2 opacity-50"></i>
                                  {effectiveGameTab === 'Speedwiegen' ? 'Ranking im Speedwiegen' : 'Historie der Einträge (Letzte Spiele)'}
                                </h4>

                                <div className="flex items-center space-x-2 self-start sm:self-auto flex-wrap gap-y-1">
                                  <span className="text-[11px] opacity-70 font-bold hidden sm:inline">
                                    Kriterium: <span className="text-amber-400">{
                                      gameHistorySortKey === 'date' ? 'Datum' :
                                      gameHistorySortKey === 'player' ? (effectiveGameTab === 'Teamwiegen' ? 'Team' : 'Spieler') :
                                      gameHistorySortKey === 'avg' ? 'Ø-Abstand' :
                                      gameHistorySortKey === 'levels' ? 'Stufen' :
                                      gameHistorySortKey === 'points' ? (effectiveGameTab === 'Speedwiegen' ? 'Zeit' : 'Punkte') :
                                      'Score'
                                    }</span>
                                  </span>

                                  <div className="inline-flex rounded-xl p-0.5 border border-gray-500/20 bg-black/20 shadow-sm">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playGlobalClickSound();
                                        setGameHistorySortDir('asc');
                                      }}
                                      className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer ${
                                        gameHistorySortDir === 'asc'
                                          ? 'bg-amber-500 text-black shadow-sm font-black'
                                          : (darkMode ? 'text-gray-300 hover:text-white hover:bg-white/10' : 'text-gray-700 hover:text-black hover:bg-gray-100')
                                      }`}
                                      title="Pfeil hoch: Sortierung aufsteigend umdrehen"
                                      aria-label="Pfeil hoch: Sortierung aufsteigend"
                                    >
                                      <i className="fas fa-arrow-up text-xs"></i>
                                      <span className="text-[10px] uppercase font-black tracking-wider">Pfeil hoch</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        playGlobalClickSound();
                                        setGameHistorySortDir('desc');
                                      }}
                                      className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer ${
                                        gameHistorySortDir === 'desc'
                                          ? 'bg-amber-500 text-black shadow-sm font-black'
                                          : (darkMode ? 'text-gray-300 hover:text-white hover:bg-white/10' : 'text-gray-700 hover:text-black hover:bg-gray-100')
                                      }`}
                                      title="Pfeil runter: Sortierung absteigend umdrehen"
                                      aria-label="Pfeil runter: Sortierung absteigend"
                                    >
                                      <i className="fas fa-arrow-down text-xs"></i>
                                      <span className="text-[10px] uppercase font-black tracking-wider">Pfeil runter</span>
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs whitespace-nowrap">
                                  <thead>
                                    <tr className="border-b border-gray-500/10 pb-2 uppercase opacity-60 font-bold select-none">
                                      <th
                                        onClick={() => handleGameHistorySort('date')}
                                        className={`pb-2 pr-3 cursor-pointer transition-colors group ${gameHistorySortKey === 'date' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                        title="Nach Datum sortieren"
                                      >
                                        <div className="inline-flex items-center space-x-1.5">
                                          <span>Datum</span>
                                          <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('date'); setGameHistorySortDir('asc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'date' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Datum aufsteigend (Pfeil hoch)"
                                            >
                                              <i className="fas fa-caret-up text-[10px]"></i>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('date'); setGameHistorySortDir('desc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'date' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Datum absteigend (Pfeil runter)"
                                            >
                                              <i className="fas fa-caret-down text-[10px]"></i>
                                            </button>
                                          </span>
                                        </div>
                                      </th>

                                      <th
                                        onClick={() => handleGameHistorySort('player')}
                                        className={`pb-2 pr-3 cursor-pointer transition-colors group ${gameHistorySortKey === 'player' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                        title={effectiveGameTab === 'Teamwiegen' ? "Nach Team sortieren" : "Nach Spieler sortieren"}
                                      >
                                        <div className="inline-flex items-center space-x-1.5">
                                          <span>{effectiveGameTab === 'Teamwiegen' ? 'Spieler / Team' : 'Spieler'}</span>
                                          <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('player'); setGameHistorySortDir('asc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'player' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Name A-Z (Pfeil hoch)"
                                            >
                                              <i className="fas fa-caret-up text-[10px]"></i>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('player'); setGameHistorySortDir('desc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'player' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Name Z-A (Pfeil runter)"
                                            >
                                              <i className="fas fa-caret-down text-[10px]"></i>
                                            </button>
                                          </span>
                                        </div>
                                      </th>

                                      <th
                                        onClick={() => handleGameHistorySort('avg')}
                                        className={`pb-2 pr-3 cursor-pointer transition-colors group ${gameHistorySortKey === 'avg' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                        title="Nach durchschnittlichem Abstand sortieren"
                                      >
                                        <div className="inline-flex items-center space-x-1.5">
                                          <span>Ø-Abstand</span>
                                          <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('avg'); setGameHistorySortDir('asc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'avg' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Ø-Abstand aufsteigend (Pfeil hoch)"
                                            >
                                              <i className="fas fa-caret-up text-[10px]"></i>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('avg'); setGameHistorySortDir('desc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'avg' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Ø-Abstand absteigend (Pfeil runter)"
                                            >
                                              <i className="fas fa-caret-down text-[10px]"></i>
                                            </button>
                                          </span>
                                        </div>
                                      </th>

                                      {effectiveGameTab === 'Speedwiegen' && (
                                        <th
                                          onClick={() => handleGameHistorySort('levels')}
                                          className={`pb-2 pr-3 cursor-pointer transition-colors group ${gameHistorySortKey === 'levels' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                          title="Nach Stufen sortieren"
                                        >
                                          <div className="inline-flex items-center space-x-1.5">
                                            <span>Stufen</span>
                                            <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                              <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('levels'); setGameHistorySortDir('asc'); }}
                                                className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'levels' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                title="Stufen aufsteigend (Pfeil hoch)"
                                              >
                                                <i className="fas fa-caret-up text-[10px]"></i>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('levels'); setGameHistorySortDir('desc'); }}
                                                className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'levels' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                title="Stufen absteigend (Pfeil runter)"
                                              >
                                                <i className="fas fa-caret-down text-[10px]"></i>
                                              </button>
                                            </span>
                                          </div>
                                        </th>
                                      )}

                                      <th
                                        onClick={() => handleGameHistorySort('points')}
                                        className={`pb-2 text-right pr-3 cursor-pointer transition-colors group ${gameHistorySortKey === 'points' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                        title={effectiveGameTab === 'Speedwiegen' ? "Nach Zeit sortieren" : "Nach Punkten sortieren"}
                                      >
                                        <div className="inline-flex items-center justify-end space-x-1.5">
                                          <span>{effectiveGameTab === 'Speedwiegen' ? 'Zeit' : 'Punkte / Schnäpse'}</span>
                                          <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('points'); setGameHistorySortDir('asc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'points' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Aufsteigend (Pfeil hoch)"
                                            >
                                              <i className="fas fa-caret-up text-[10px]"></i>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('points'); setGameHistorySortDir('desc'); }}
                                              className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'points' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                              title="Absteigend (Pfeil runter)"
                                            >
                                              <i className="fas fa-caret-down text-[10px]"></i>
                                            </button>
                                          </span>
                                        </div>
                                      </th>

                                      {effectiveGameTab === 'Speedwiegen' && (
                                        <th
                                          onClick={() => handleGameHistorySort('score')}
                                          className={`pb-2 text-right cursor-pointer transition-colors group ${gameHistorySortKey === 'score' ? 'text-amber-400 font-black' : 'hover:text-white'}`}
                                          title="Nach Gesamt-Score sortieren"
                                        >
                                          <div className="inline-flex items-center justify-end space-x-1.5">
                                            <span>Score</span>
                                            <span className="inline-flex flex-col -space-y-1.5 ml-1 text-[9px] leading-none shrink-0">
                                              <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('score'); setGameHistorySortDir('asc'); }}
                                                className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'score' && gameHistorySortDir === 'asc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                title="Score aufsteigend (Pfeil hoch)"
                                              >
                                                <i className="fas fa-caret-up text-[10px]"></i>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); playGlobalClickSound(); setGameHistorySortKey('score'); setGameHistorySortDir('desc'); }}
                                                className={`cursor-pointer p-0.5 ${gameHistorySortKey === 'score' && gameHistorySortDir === 'desc' ? 'text-amber-400 font-black scale-110' : 'text-gray-400/40 hover:text-gray-200'}`}
                                                title="Score absteigend (Pfeil runter)"
                                              >
                                                <i className="fas fa-caret-down text-[10px]"></i>
                                              </button>
                                            </span>
                                          </div>
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(() => {
                                      let displayList = [...filtered];
                                      displayList.sort((a, b) => {
                                        let cmp = 0;
                                        if (gameHistorySortKey === 'date') {
                                          cmp = parseGermanDateHelper(a.date) - parseGermanDateHelper(b.date);
                                        } else if (gameHistorySortKey === 'player') {
                                          cmp = String(a.playerName || '').localeCompare(String(b.playerName || ''), 'de', { sensitivity: 'base' });
                                        } else if (gameHistorySortKey === 'avg') {
                                          const avgA = effectiveGameTab === 'Speedwiegen' ? getSpeedAvgDistance(a) : Number(a.avg || 0);
                                          const avgB = effectiveGameTab === 'Speedwiegen' ? getSpeedAvgDistance(b) : Number(b.avg || 0);
                                          cmp = avgA - avgB;
                                        } else if (gameHistorySortKey === 'levels') {
                                          const levA = Number(a.levels ?? 0);
                                          const levB = Number(b.levels ?? 0);
                                          cmp = levA - levB;
                                        } else if (gameHistorySortKey === 'points') {
                                          if (effectiveGameTab === 'Speedwiegen') {
                                            const timeA = Number(a.time_seconds ?? a.time ?? a.Time ?? 0);
                                            const timeB = Number(b.time_seconds ?? b.time ?? b.Time ?? 0);
                                            cmp = timeA - timeB;
                                          } else {
                                            const ptsA = Number(a.schnaepse || 0);
                                            const ptsB = Number(b.schnaepse || 0);
                                            cmp = ptsA - ptsB;
                                          }
                                        } else if (gameHistorySortKey === 'score') {
                                          const scoreA = getSpeedTotal(a);
                                          const scoreB = getSpeedTotal(b);
                                          cmp = scoreA - scoreB;
                                        }

                                        if (cmp === 0) {
                                          cmp = parseGermanDateHelper(b.date) - parseGermanDateHelper(a.date);
                                        }

                                        return gameHistorySortDir === 'asc' ? cmp : -cmp;
                                      });
                                return displayList.slice(0, 50).map((item, idx) => (
                                  <tr key={idx} className="border-b border-gray-500/5 hover:bg-black/10">
                                    <td className="py-2.5 opacity-75 font-semibold pr-3">
                                      <div>{item.date}</div>
                                      {item.tournament_name && (
                                        <div className="mt-0.5">
                                          <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                            [{item.tournament_name}{item.tournament_table ? ` - ${item.tournament_table}` : ''}]
                                          </span>
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 font-black pr-3">
                                      <div className="flex items-center space-x-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            playGlobalClickSound();
                                            setSelectedPlayerForDetails(item.playerName);
                                          }}
                                          className="relative group shrink-0 cursor-pointer transition-transform hover:scale-105 active:scale-95 focus:outline-none"
                                          title={`Profilbild von ${item.playerName} in groß ansehen`}
                                        >
                                          <PlayerAvatar
                                            url={getPlayerAvatarUrl(item.playerName)}
                                            avatar_frame={getPlayerAvatarFrame(item.playerName)}
                                            name={item.playerName}
                                            className="w-7 h-7 rounded-full border border-white/10 shadow-sm object-cover"
                                          />
                                        </button>
                                        <button 
                                          type="button"
                                          onClick={() => {
                                            playGlobalClickSound();
                                            setSelectedPlayerForDetails(item.playerName);
                                          }}
                                          className="hover:underline text-left cursor-pointer hover:text-indigo-400 transition-colors inline-flex items-center space-x-1.5 group flex-wrap truncate min-w-0"
                                        >
                                          <PlayerNameTag name={item.playerName} colorKey={getPlayerNameBgColor(item.playerName)} />
                                          <PlayerLevelBadge level={getPlayerLevel(item.playerName)} isGuest={isPlayerGuest(item.playerName)} size="xs" />

                                          {getPlayerTitle(item.playerName) && (
                                            <PlayerTitleBadge title={getPlayerTitle(item.playerName)} size="xs" />
                                          )}
                                          <i className="fas fa-search-plus ml-1 text-[9px] opacity-0 group-hover:opacity-60 transition-opacity"></i>
                                        </button>
                                      </div>
                                    </td>
                                    <td className="py-2.5 text-emerald-500 font-bold pr-3">
                                      {effectiveGameTab === 'Speedwiegen' ? `${getSpeedAvgDistance(item).toFixed(2)}g` : `${item.avg.toFixed(2)}g`}
                                    </td>
                                    {effectiveGameTab === 'Speedwiegen' && (
                                      <td className="py-2.5 text-indigo-400 font-bold pr-3">
                                        {item.levels !== undefined ? `${item.levels} Stufen` : '-'}
                                      </td>
                                    )}
                                    <td className="py-2.5 text-right font-black text-indigo-400 pr-3">
                                      {effectiveGameTab === 'Speedwiegen' ? `${(item.time_seconds ?? item.time ?? item.Time ?? 0).toFixed(1)}s` : (item.schnaepse ?? item.schnapse ?? item.schnaps ?? 0)}
                                    </td>
                                    {effectiveGameTab === 'Speedwiegen' && (
                                      <td className="py-2.5 text-right font-black text-purple-400">
                                        {getSpeedTotal(item).toFixed(1)}
                                      </td>
                                    )}
                                  </tr>
                                ));
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            );
          })()}
        </div>
      )}

            {/* Schließen Button: Mobil als fixierte Glasmorphismus-Leiste am unteren Rand, Desktop normal */}
            <div className="w-full sm:static fixed bottom-0 left-0 right-0 z-50 bg-slate-950/90 backdrop-blur-md border-t border-slate-800 p-4 pb-safe shadow-2xl flex justify-center sm:p-0 sm:border-0 sm:bg-transparent sm:mt-6">
              <button 
                type="button"
                onClick={() => setShowRecords(false)}
                className="w-full max-w-md sm:max-w-none py-3.5 sm:py-4 rounded-xl font-black uppercase text-xs tracking-widest border border-gray-500/20 bg-slate-800 text-white hover:bg-slate-700 cursor-pointer shadow-lg active:scale-95 transition-all"
              >
                Schließen
              </button>
            </div>

            {/* Mobiler Pufferabstand für Smartphones */}
            <div className="h-28 sm:h-8 w-full flex-shrink-0 pointer-events-none" aria-hidden="true" />
          </div>
        </div>
        </>
      )}

      {/* Lightbox für Profilbild in Großansicht (wie bei Wiegschaften) */}
      {isPlayerAvatarFullscreen && selectedPlayerForDetails && (
        <div
          className="fixed inset-0 z-[950] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsPlayerAvatarFullscreen(false)}
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-10 bg-slate-950/60 backdrop-blur-[1px]"
          />
          <div className="absolute top-4 right-4 flex items-center space-x-2 z-10">
            {getPlayerAvatarUrl(selectedPlayerForDetails) && getPlayerAvatarUrl(selectedPlayerForDetails).startsWith('http') && (
              <a
                href={getPlayerAvatarUrl(selectedPlayerForDetails)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/30 text-white text-xs font-bold transition-all flex items-center space-x-1.5 backdrop-blur-md"
              >
                <span>Original öffnen</span>
                <i className="fas fa-external-link-alt text-[10px]"></i>
              </a>
            )}
            <button
              type="button"
              onClick={() => setIsPlayerAvatarFullscreen(false)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center text-lg cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="max-w-md max-h-[85vh] flex flex-col items-center justify-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="relative p-2.5 rounded-3xl bg-gradient-to-tr from-amber-500/30 to-yellow-500/10 border-2 border-amber-500/40 shadow-2xl">
              <img
                src={getPlayerAvatarUrl(selectedPlayerForDetails)}
                alt={selectedPlayerForDetails}
                className="max-w-full max-h-[70vh] object-contain rounded-2xl shadow-2xl"
              />
            </div>
            <div className="text-center text-white/90 text-xs">
              <span className="font-black text-white text-base">{selectedPlayerForDetails}</span>
              <span className="mx-2 opacity-50">•</span>
              <span>Offizielles Spieler-Profilbild</span>
            </div>
          </div>
        </div>
      )}

      {/* Kontextsensitives Spieler-Profil-Modal (Standardspiel, Speedwiegen, Teamwiegen, Achievements) */}
      <PlayerDetailsModal
        isOpen={!!selectedPlayerForDetails}
        onClose={() => {
          setSelectedPlayerForDetails(null);
          setPlayerDetailsInitialSubTab('overview');
        }}
        playerName={selectedPlayerForDetails}
        initialSubTab={playerDetailsInitialSubTab}
        activeTab={
          recordsGamesSubTab === '1v1'
            ? '1v1'
            : recordsGamesSubTab === 'Speedwiegen'
            ? 'Speedwiegen'
            : recordsGamesSubTab === 'Teamwiegen'
            ? 'Teamwiegen'
            : 'Standard'
        }
        darkMode={darkMode}
        recordsData={recordsData}
        supabaseUser={supabaseUser}
        friends={friends}
        clerkUsers={clerkUsers}
        playerGuildInfo={playerGuildInfo}
        getPlayerAvatarUrl={getPlayerAvatarUrl}
        getPlayerAvatarFrame={getPlayerAvatarFrame}
        getPlayerTitle={getPlayerTitle}
        getPlayerNameBgColor={getPlayerNameBgColor}
        getPlayerLevel={getPlayerLevel}
        isPlayerGuest={isPlayerGuest}
        getPlayerXp={getPlayerXp}
        isAdmin={isAdmin}
        onSelectPlayer={(name) => setSelectedPlayerForDetails(name)}
        onFriendStatusChanged={() => {
          if (supabaseUser?.id) {
            loadFriendships(supabaseUser.id);
          }
        }}
      />

      {showModeInfo && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-w-sm w-full shadow-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
              <h3 className="text-xl font-black mb-4 text-center uppercase" style={{ color: BRAND_COLOR }}>0,33 L Modus</h3>
              <p className="text-sm opacity-80 mb-8 text-center leading-relaxed">Aktiviert diesen Modus, wenn ihr mit 0,33 Liter Gefäßen spielt. Das Mindest-Startgewicht beträgt hier 333g und die Ausscheide-Grenzen sind entsprechend angepasst.</p>
              <button onClick={() => setShowModeInfo(false)} className="w-full text-white font-bold py-4 rounded-xl shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Verstanden</button>
            </div>
          </div>
        </>
      )}

      {showTournamentInfo && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
            <div className={`rounded-3xl p-8 max-w-sm w-full shadow-2xl ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-black'}`}>
              <h3 className="text-xl font-black mb-4 text-center uppercase" style={{ color: BRAND_COLOR }}>Turnier Modus</h3>
              <p className="text-sm opacity-80 mb-8 text-center leading-relaxed">
                Im Turnier-Modus scheidet ein Spieler aus, wenn sein Abstand in einer Runde zum Zielgewicht 50g oder Höher ist.<br/><br/>
                Ist der Turniermodus deaktiviert, so können Spieler nicht ausscheiden, egal wie groß der Abstand ist.
              </p>
              <button onClick={() => setShowTournamentInfo(false)} className="w-full text-white font-bold py-4 rounded-xl shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Verstanden</button>
            </div>
          </div>
        </>
      )}

      {showSpeedKlassischModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-2 sm:p-4 animate-in fade-in overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 space-y-6 max-h-[92dvh] min-h-0 overflow-y-auto pb-24 sm:pb-8 ${
              darkMode ? 'bg-slate-900 border-yellow-500/30 text-white' : 'bg-white border-yellow-500/30 text-gray-900'
            }`}>
            <div className="flex items-center justify-between border-b pb-4 border-yellow-500/20">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#D4AF37]">
                <i className="fas fa-crown mr-2.5"></i>
                <span>Speedwiegen Klassisch</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowSpeedKlassischModal(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Kompakte Waagen-Status-/Live-Leiste (Reconnect jederzeit erreichbar) */}
            {scale.isSupported && scale.scaleEnabledInGame && (
              <ScaleBar
                scale={scale}
                compact
                darkMode={darkMode}
                targetLabel="Startgewicht (voll)"
                onApplyOverride={() => {
                  if (scale.liveWeight && scale.liveWeight.grams > 0) {
                    setSpeedKlassischStartWeight(scale.liveWeight.grams.toFixed(1));
                  }
                }}
              />
            )}

            {(() => {
              const parsedStartW = parseFloat(String(speedKlassischStartWeight).replace(',', '.'));
              const effectiveStartWeight = (!isNaN(parsedStartW) && parsedStartW > 0) ? parsedStartW : KLASSISCH_CAN_START_WEIGHT;
              const isCustomVessel = Math.abs(effectiveStartWeight - KLASSISCH_CAN_START_WEIGHT) >= 0.1;
              const calculatedTargets = getKlassischTargetsForStartWeight(effectiveStartWeight);

              return (
                <div className="space-y-4">
                  <p className="text-xs font-semibold opacity-80 leading-relaxed">
                    Das klassische Speedwiegen mit 10 vordefinierten Stufen. Standardmäßig für eine 520g-Dose ausgelegt oder flexibel anpassbar an jedes alternative Gefäß:
                  </p>

                  {/* Eingabefeld für Startgewicht des vollen Gefäßes */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${
                    darkMode ? 'bg-black/30 border-white/10' : 'bg-black/5 border-black/10'
                  }`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 opacity-90">
                        <i className="fas fa-wine-bottle text-[#D4AF37]"></i>
                        <span>Startgewicht (voll):</span>
                      </label>
                      <div className="inline-flex rounded-xl p-0.5 bg-black/10 dark:bg-white/10 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setSpeedKlassischStartWeight('520')}
                          className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-black ${
                            !isCustomVessel
                              ? 'bg-[#D4AF37] text-black shadow-sm'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        >
                          🥫 Dose (520g)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isCustomVessel) setSpeedKlassischStartWeight('');
                          }}
                          className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-black ${
                            isCustomVessel
                              ? 'bg-[#D4AF37] text-black shadow-sm'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                        >
                          🍶 Alternatives Gefäß
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <input
                        type="number"
                        min="200"
                        max="3000"
                        step="0.1"
                        inputMode="decimal"
                        value={speedKlassischStartWeight}
                        onFocus={() => {
                          isSpeedStartWeightFocusedRef.current = true;
                        }}
                        onBlur={() => {
                          isSpeedStartWeightFocusedRef.current = false;
                        }}
                        onChange={e => setSpeedKlassischStartWeight(e.target.value)}
                        placeholder="520"
                        className={`w-full p-2.5 pr-10 rounded-xl border-2 text-sm font-black text-center transition-all ${
                          darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-[#D4AF37]' : 'bg-white border-gray-300 text-gray-900 focus:border-[#D4AF37]'
                        }`}
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold opacity-50">g</span>
                    </div>

                    <div className="text-[11px] opacity-75 leading-relaxed">
                      {isCustomVessel ? (
                        <span className="text-amber-500 dark:text-amber-300 font-medium">
                          ✨ Alternatives Gefäß mit <strong>{effectiveStartWeight}g</strong> Startgewicht: Die 10 Stufen ziehen exakt die gleichen Füllmengen ab wie bei einer Dose (z. B. Stufe 1: {effectiveStartWeight}g - 40g = {effectiveStartWeight - 40}g).
                        </span>
                      ) : (
                        <span>
                          Standard-Dose (Startgewicht <strong>520g</strong>). Wenn du mit einer Flasche, einem Krug oder Becher spielst, trage oben einfach das volle Startgewicht ein.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Vorgefertigte Stufen Übersicht */}
                  <div className={`p-4 rounded-2xl border space-y-2 ${darkMode ? 'bg-black/30 border-white/10' : 'bg-black/5 border-black/10'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-black opacity-60">
                        Die 10 Zielgewichte {isCustomVessel ? `(${effectiveStartWeight}g Startgewicht)` : '(Standard-Dose 520g)'}:
                      </span>
                      {isCustomVessel && (
                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                          Gefäß angepasst
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono font-bold">
                      {Object.entries(calculatedTargets).map(([lvl, target]) => {
                        const offset = KLASSISCH_OFFSETS[Number(lvl)];
                        const offsetLabel = offset === 'leer' ? 'leer getrunken' : `-${offset}g`;
                        return (
                          <div key={lvl} className="flex items-center justify-between p-1.5 rounded-lg bg-black/5 dark:bg-white/5">
                            <span className="opacity-80">Stufe {lvl}:</span>
                            <span className="font-black text-emerald-500 dark:text-emerald-400">
                              {target === '0' || target === 'leer' ? 'leer' : `${target}g`}
                              <span className="text-[10px] opacity-60 ml-1 font-normal font-sans">({offsetLabel})</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase opacity-60">Spieler / Account:</label>
                    {speedUserId ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                          <PlayerAvatar url={getPlayerAvatarUrl(speedUserId)} name={speedPlayerName || 'Spieler'} className="w-7 h-7 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="font-black text-xs text-emerald-500 block truncate">{speedPlayerName}</span>
                            <span className="text-[10px] opacity-70 block truncate">Account ausgewählt</span>
                          </div>
                          <button
                            type="button"
                            onClick={unlinkSpeedAccount}
                            title="Account abwählen (als Gast spielen)"
                            className="px-2 py-1 rounded-lg text-xs font-black text-red-400 hover:text-red-500 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                        <select
                          value={speedUserId}
                          onChange={e => {
                            if (e.target.value === '__GUEST__') {
                              unlinkSpeedAccount();
                            } else if (e.target.value) {
                              assignAccountToSpeedPlayer(e.target.value);
                            }
                          }}
                          className={`w-full p-2.5 rounded-xl border-2 text-xs font-bold cursor-pointer ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        >
                          <option value="__GUEST__">👤 Als Gast spielen</option>
                          {clerkUsers.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={speedPlayerName}
                          onChange={e => {
                            setSpeedAccountTouched(true);
                            setSpeedGuestOverride(false);
                            setSpeedPlayerName(e.target.value);
                          }}
                          placeholder="Name oder Gastname eingeben"
                          className={`w-full p-3 rounded-xl border-2 text-xs font-bold ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        />
                        {(() => {
                          const matchedTypedSpeed = findRegisteredUserByName(speedPlayerName);
                          if (!matchedTypedSpeed) return null;
                          if (!speedGuestOverride) {
                            return (
                              <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-500 font-bold p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                                <span className="truncate">✓ Account: {matchedTypedSpeed.name} (XP &amp; Quests)</span>
                                <button
                                  type="button"
                                  onClick={() => setSpeedGuestOverride(true)}
                                  className="text-red-400 hover:text-red-500 cursor-pointer flex-shrink-0"
                                >
                                  Als Gast
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div className="flex items-center justify-between gap-2 text-[11px] text-amber-500 font-bold p-2 rounded-xl bg-amber-500/10 border border-amber-500/30">
                              <span className="truncate">👤 Als Gast</span>
                              <button
                                type="button"
                                onClick={() => setSpeedGuestOverride(false)}
                                className="text-emerald-500 hover:underline cursor-pointer flex-shrink-0"
                              >
                                Account nutzen
                              </button>
                            </div>
                          );
                        })()}
                        <select
                          value=""
                          onChange={e => assignAccountToSpeedPlayer(e.target.value)}
                          className={`w-full p-2.5 rounded-xl border-2 text-xs font-bold cursor-pointer ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        >
                          <option value="">Account auswählen...</option>
                          {clerkUsers.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.name}{supabaseUser?.id === u.id ? ' (Du)' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSpeedKlassischModal(false)}
                className="flex-1 py-3.5 rounded-2xl border border-gray-500/30 text-xs font-bold uppercase tracking-wider hover:bg-black/10 transition-colors"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!speedPlayerName.trim()) {
                    alert("Bitte zuerst einen Spielernamen eingeben oder einen Account wählen.");
                    return;
                  }
                  let resolvedUid = speedUserId;
                  let resolvedName = speedPlayerName;
                  if (!resolvedUid && !speedGuestOverride) {
                    const matched = findRegisteredUserByName(speedPlayerName);
                    if (matched?.id) {
                      resolvedUid = matched.id;
                      resolvedName = matched.name;
                      setSpeedUserId(matched.id);
                      setSpeedPlayerName(matched.name);
                    }
                  }
                  const parsedStartW = parseFloat(String(speedKlassischStartWeight).replace(',', '.'));
                  const effectiveStartWeight = (!isNaN(parsedStartW) && parsedStartW > 0) ? parsedStartW : KLASSISCH_CAN_START_WEIGHT;
                  const finalTargets = getKlassischTargetsForStartWeight(effectiveStartWeight);

                  setSpeedLevels('10');
                  setSpeedIsShortMode(false);
                  setSpeedTargets({ ...finalTargets });
                  setSpeedResults({});
                  setShowSpeedKlassischModal(false);
                  startSpeedCountdown(resolvedUid, resolvedName);
                }}
                className="flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                style={{ backgroundColor: '#D4AF37' }}
              >
                Start
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {/* PWA Install Instructions Modal */}
      {showInstallModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[900] flex items-end md:items-center justify-center">
            <div className={`w-full md:max-w-sm rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] shadow-2xl ${
              darkMode ? 'bg-slate-900 text-white' : 'bg-white text-gray-900'
            }`}>

            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-gray-500/20">
              <div className="flex items-center space-x-3">
                <img src="/icons/Bundeswiega_192x192.png" className="w-10 h-10 rounded-xl object-contain bg-slate-900/30 p-1" alt="Logo" />
                <div>
                  <h3 className="font-black text-lg">App installieren</h3>
                  <p className="text-xs opacity-60">Bundeswiega auf deinem Homescreen</p>
                </div>
              </div>
              <button onClick={() => setShowInstallModal(false)} className="opacity-50 hover:opacity-100 text-xl font-bold cursor-pointer">✕</button>
            </div>

            {/* Inhalt je nach Gerät */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">

              {/* Android mit nativem Prompt */}
              {isAndroid && deferredPrompt && (
                <div className="space-y-4">
                  <p className="text-sm font-bold">
                    Installiere Bundeswiega direkt auf deinem Android-Gerät:
                  </p>
                  <button
                    onClick={handleInstallAndroid}
                    className="w-full py-4 rounded-2xl text-white font-black text-lg active:scale-95 cursor-pointer shadow-lg"
                    style={{ backgroundColor: BRAND_COLOR }}
                  >
                    <i className="fab fa-android mr-2"></i>
                    Jetzt installieren
                  </button>
                  <p className="text-xs opacity-60 text-center">
                    Du wirst gefragt ob du die App installieren möchtest – einfach bestätigen!
                  </p>
                </div>
              )}

              {/* Android ohne nativen Prompt – manuelle Anleitung */}
              {isAndroid && !deferredPrompt && (
                <div className="space-y-4">
                  <p className="text-sm font-bold opacity-80">
                    So installierst du Bundeswiega auf Android:
                  </p>
                  {[
                    { step: '1', icon: '🌐', text: 'Öffne diese Seite in Chrome (nicht Firefox oder andere Browser)' },
                    { step: '2', icon: '⋮', text: 'Tippe auf die drei Punkte oben rechts im Browser' },
                    { step: '3', icon: '📲', text: 'Wähle "App installieren" oder "Zum Startbildschirm hinzufügen"' },
                    { step: '4', icon: '✅', text: 'Bestätige mit "Installieren" – fertig!' },
                  ].map(item => (
                    <div key={item.step} className={`flex items-start space-x-3 p-3 rounded-xl ${
                      darkMode ? 'bg-white/5' : 'bg-black/5'
                    }`}>
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black flex-shrink-0"
                        style={{ backgroundColor: BRAND_COLOR }}>
                        {item.step}
                      </div>
                      <div>
                        <span className="text-lg mr-2">{item.icon}</span>
                        <span className="text-sm font-bold">{item.text}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* iOS Anleitung */}
              {isIOS && (
                <div className="space-y-4">
                  <p className="text-sm font-bold opacity-80">
                    So installierst du Bundeswiega auf iPhone/iPad:
                  </p>
                  {[
                    { step: '1', icon: '🌐', text: 'Öffne diese Seite in Safari (nicht Chrome oder andere Browser)' },
                    { step: '2', icon: '⬆️', text: 'Tippe auf das Teilen-Symbol unten in der Mitte (Quadrat mit Pfeil nach oben)' },
                    { step: '3', icon: '➕', text: 'Scrolle runter und tippe auf "Zum Home-Bildschirm"' },
                    { step: '4', icon: '✅', text: 'Tippe oben rechts auf "Hinzufügen" – fertig!' },
                  ].map(item => (
                    <div key={item.step} className={`flex items-start space-x-3 p-3 rounded-xl ${
                      darkMode ? 'bg-white/5' : 'bg-black/5'
                    }`}>
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black flex-shrink-0"
                        style={{ backgroundColor: BRAND_COLOR }}>
                        {item.step}
                      </div>
                      <div>
                        <span className="text-lg mr-2">{item.icon}</span>
                        <span className="text-sm font-bold">{item.text}</span>
                      </div>
                    </div>
                  ))}
                  <div className={`p-3 rounded-xl border ${darkMode ? 'border-amber-500/30 bg-amber-500/10' : 'border-amber-400/30 bg-amber-50'}`}>
                    <p className="text-xs font-bold text-amber-500">
                      💡 Tipp: Falls du Safari nicht verwendest, kopiere die URL und öffne sie in Safari.
                    </p>
                  </div>
                </div>
              )}

              {/* Desktop oder unbekanntes Gerät */}
              {!isIOS && !isAndroid && (
                <div className="space-y-4">
                  <p className="text-sm font-bold opacity-80">
                    Bundeswiega ist am besten auf dem Smartphone:
                  </p>
                  <div className={`p-4 rounded-xl ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                    <p className="text-sm font-bold mb-2">📱 Auf Android:</p>
                    <p className="text-xs opacity-70">Öffne bundeswiega.vercel.app in Chrome → Drei Punkte → App installieren</p>
                  </div>
                  <div className={`p-4 rounded-xl ${darkMode ? 'bg-white/5' : 'bg-black/5'}`}>
                    <p className="text-sm font-bold mb-2">🍎 Auf iPhone:</p>
                    <p className="text-xs opacity-70">Öffne bundeswiega.vercel.app in Safari → Teilen → Zum Home-Bildschirm</p>
                  </div>
                  <div className={`p-3 rounded-xl border flex items-center space-x-2 ${
                    darkMode ? 'border-[#238183]/30 bg-[#238183]/10' : 'border-[#238183]/20 bg-[#238183]/5'
                  }`}>
                    <i className="fas fa-qrcode text-2xl" style={{ color: BRAND_COLOR }}></i>
                    <div>
                      <p className="text-xs font-black" style={{ color: BRAND_COLOR }}>QR-Code scannen</p>
                      <p className="text-xs opacity-60">Zeige deinen Mitspielern diesen Link:</p>
                      <p className="text-xs font-bold opacity-80">bundeswiega.vercel.app</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 p-6 pt-4 border-t border-gray-500/20">
              <button
                onClick={() => setShowInstallModal(false)}
                className="w-full py-4 rounded-2xl text-white font-black active:scale-95 cursor-pointer shadow-lg"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Verstanden
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {showRules && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 overflow-y-auto">
            <div className={`rounded-3xl p-8 max-w-lg w-full shadow-2xl ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-black'}`}>
              <h3 className="text-2xl font-black mb-6 text-center uppercase" style={{ color: BRAND_COLOR }}>Die Regeln</h3>
              <div className="space-y-4 text-sm opacity-90 mb-8 max-h-[60vh] overflow-y-auto pr-2">
                <p><strong>1. Spielprinzip:</strong> Ziel ist es, in jeder Runde das vorgegebene Zielgewicht möglichst genau zu treffen.</p>
                <p><strong>2. Zielgewicht:</strong> Es muss unter dem niedrigsten Füllstand liegen und darf maximal 100g unter dem höchsten liegen.</p>
                <p><strong>3. Ausscheiden:</strong> {tournamentMode ? 'Wer 50g oder mehr vom Zielgewicht abweicht, ist sofort ausgeschieden (💀).' : 'Deaktiviert (Kein Ausscheiden in diesem Spiel).'}</p>
                <p><strong>4. Punkte (Schnäpse):</strong>
                  <ul className="list-disc ml-5 mt-2 space-y-1">
                    <li><strong>Der Letzte:</strong> Der Spieler, der am weitesten vom Ziel weg ist {tournamentMode ? '(aber &le; 50g)' : ''}, bekommt einen Punkt.</li>
                    <li><strong>Volltreffer:</strong> Exaktes Treffen des Ziels gibt einen Punkt.</li>
                    <li><strong>Schnappszahl:</strong> Treffen einer Schnappszahl (z.B. 111g, 222g) gibt einen Punkt.</li>
                    <li><strong>Wiegezwillinge:</strong> Haben zwei Spieler das gleiche Gewicht, bekommen beide einen Punkt.</li>
                  </ul>
                </p>
                <p><strong>5. Das Finale:</strong> Erreicht ein Spieler den Schwellenwert, wird das Finale ausgelöst. Alle trinken leer und schätzen ihr Leergewicht.</p>
              </div>
              <button onClick={() => setShowRules(false)} className="w-full text-white font-bold py-4 rounded-xl shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Alles klar!</button>
            </div>
          </div>
        </>
      )}

      {/* Tournament Overview Modal */}
      {showTournamentOverview && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 animate-in fade-in">
            <div className={`rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl border flex flex-col max-h-[85vh] ${
              darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
            }`}>
            <div className="flex items-center justify-between border-b pb-4 border-[#238183]/20 mb-6">
              <h3 className="text-2xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                <i className="fas fa-trophy mr-3 text-amber-400"></i>
                <span>Turniere</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowTournamentOverview(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {isSignedIn && (
              <div className="mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setNewTournamentName('');
                    setNewTournamentTableCount(0);
                    setTableCountError(null);
                    setCreateTournamentError(null);
                    setShowCreateTournamentModal(true);
                  }}
                  className="w-full py-4 rounded-2xl text-white font-black text-sm uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2"
                  style={{ backgroundColor: '#238183' }}
                >
                  <i className="fas fa-plus"></i>
                  <span>Neues Turnier erstellen</span>
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto pr-2 space-y-3">
              {tournamentsLoading ? (
                <div className="p-8 text-center opacity-60">
                  <i className="fas fa-spinner animate-spin text-2xl mb-2"></i>
                  <p className="text-xs font-bold">Turniere werden geladen...</p>
                </div>
              ) : tournamentsList.length === 0 ? (
                <div className="p-8 text-center opacity-50 border border-dashed rounded-2xl">
                  <i className="fas fa-trophy text-4xl mb-3 block opacity-30"></i>
                  <p className="font-bold text-sm">Noch keine Turniere vorhanden</p>
                  <p className="text-xs mt-1">Erstelle ein neues Turnier, um Tische und Vorrunden zu verwalten.</p>
                </div>
              ) : (
                tournamentsList.map(t => {
                  const statusColors: Record<string, string> = {
                    'In Vorbereitung': 'bg-gray-500/20 text-gray-400 border-gray-500/30',
                    'Vorrunde läuft': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
                    'Vorrunde beendet': 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
                    'Second Chance': 'bg-amber-500/20 text-amber-400 border-amber-500/30',
                    'Finale': 'bg-purple-500/20 text-purple-400 border-purple-500/30',
                    'Beendet': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  };
                  const badgeClass = statusColors[t.status] || statusColors['In Vorbereitung'];

                  return (
                    <div
                      key={t.filename || t.name}
                      onClick={() => openTournamentDetail(t.name)}
                      className={`p-4 rounded-2xl border flex items-center justify-between cursor-pointer transition-all hover:scale-[1.01] ${
                        darkMode ? 'bg-slate-800/80 border-slate-700 hover:bg-slate-800' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-black text-base">{t.name}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                            {t.status}
                          </span>
                        </div>
                        <div className="text-xs opacity-60 flex items-center space-x-3">
                          <span>📅 {t.createdDate}</span>
                          <span>🪑 {t.tablesCount} {t.tablesCount === 1 ? 'Tisch' : 'Tische'}</span>
                          <span>🏆 {t.finalistsCount} Finalisten</span>
                          {t.hasSecondChance && <span>🔄 Second Chance</span>}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDeleteModal(t.name);
                            }}
                            className="p-2 rounded-xl text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer"
                            title="Turnier löschen"
                          >
                            <i className="fas fa-trash-alt"></i>
                          </button>
                        )}
                        <i className="fas fa-chevron-right text-xs opacity-40"></i>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-gray-500/20 mt-4">
              <button
                type="button"
                onClick={() => setShowTournamentOverview(false)}
                className="w-full py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                style={{ backgroundColor: '#238183' }}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {/* Create Tournament Modal */}
      {showCreateTournamentModal && (
        <div className="fixed inset-0 z-[650] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-lg rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'
          }`}>
            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                <i className="fas fa-trophy mr-2.5 text-amber-400"></i>
                <span>Neues Turnier</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateTournamentModal(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Scrollbarer Inhalt */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 overscroll-contain">
              {createTournamentError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold text-center">
                  {createTournamentError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase opacity-70 mb-1">Turniername</label>
                  <input
                    type="text"
                    value={newTournamentName}
                    onChange={e => setNewTournamentName(e.target.value)}
                    placeholder="z.B. Sommercup 2026"
                    className={`w-full p-3.5 rounded-xl border-2 text-sm font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase opacity-70 mb-1">Anzahl Tische (Vorrunde)</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={newTournamentTableCount === 0 ? '' : newTournamentTableCount}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === '') {
                        setNewTournamentTableCount(0);
                        setTableCountError(null);
                        return;
                      }
                      const num = parseInt(val);
                      setNewTournamentTableCount(num);
                      if (num < 2) {
                        setTableCountError('Mindestanzahl ist 2 Tische.');
                      } else if (num > 10) {
                        setTableCountError('Maximalanzahl ist 10 Tische.');
                      } else {
                        setTableCountError(null);
                      }
                    }}
                    placeholder="z.B. 3"
                    className={`w-full p-4 rounded-xl border-2 bg-transparent font-bold text-center text-lg ${
                      tableCountError
                        ? 'border-red-500'
                        : newTournamentTableCount >= 2 && newTournamentTableCount <= 10
                          ? 'border-emerald-500'
                          : darkMode ? 'border-white/20' : 'border-black/20'
                    }`}
                  />
                  {tableCountError && (
                    <p className="text-xs font-bold text-red-500 mt-1 flex items-center space-x-1">
                      <i className="fas fa-exclamation-circle"></i>
                      <span>{tableCountError}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase opacity-70 mb-1">
                    Qualifikation Vorrunde
                  </label>
                  <p className="text-xs font-semibold mb-1.5 opacity-90">
                    Wie viele Plätze pro Vorrundentisch qualifizieren sich fürs Finale?
                  </p>
                  <select
                    value={newTournamentQualiVorrunde}
                    onChange={e => setNewTournamentQualiVorrunde(parseInt(e.target.value) || 1)}
                    className={`w-full p-3.5 rounded-xl border-2 text-sm font-bold ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  >
                    <option value={1}>1 Platz pro Tisch</option>
                    <option value={2}>2 Plätze pro Tisch</option>
                    <option value={3}>3 Plätze pro Tisch</option>
                  </select>
                  <p className="text-[11px] font-semibold text-[#238183] mt-1.5">
                    Bei {newTournamentTableCount || 0} {newTournamentTableCount === 1 ? 'Tisch' : 'Tischen'} und {newTournamentQualiVorrunde} {newTournamentQualiVorrunde === 1 ? 'Qualifikationsplatz' : 'Qualifikationsplätzen'} stehen {(newTournamentTableCount || 0) * newTournamentQualiVorrunde} Spieler {newTournamentSecondChance ? 'direkt ' : ''}im Finale.
                  </p>
                </div>

                <div className="pt-2 border-t border-[#238183]/20 space-y-3">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      id="hasSecondChanceCheck"
                      checked={newTournamentSecondChance}
                      onChange={e => setNewTournamentSecondChance(e.target.checked)}
                      className="w-5 h-5 rounded accent-[#238183] cursor-pointer"
                    />
                    <label htmlFor="hasSecondChanceCheck" className="text-xs font-bold cursor-pointer select-none">
                      Second Chance Tisch aktivieren
                    </label>
                  </div>

                  {newTournamentSecondChance && (
                    <div className="p-3.5 rounded-xl bg-[#238183]/10 border border-[#238183]/20 space-y-2 text-xs">
                      <p className="opacity-90 leading-relaxed">
                        Im Second Chance Tisch spielen alle Spieler, die in der Vorrunde nicht direkt qualifiziert wurden (also alle ab Platz {newTournamentQualiVorrunde + 1} jedes Vorrundentisches).
                      </p>
                      <div className="pt-1">
                        <label className="block font-bold uppercase text-[10px] opacity-70 mb-1">
                          Qualifikation Second Chance
                        </label>
                        <p className="font-semibold mb-1">
                          Wie viele Plätze aus dem Second Chance Tisch qualifizieren sich noch fürs Finale?
                        </p>
                        <select
                          value={newTournamentQualiSecondChance}
                          onChange={e => setNewTournamentQualiSecondChance(parseInt(e.target.value) || 1)}
                          className={`w-full p-2.5 rounded-lg border text-xs font-bold ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        >
                          <option value={1}>1 Platz aus Second Chance</option>
                          <option value={2}>2 Plätze aus Second Chance</option>
                        </select>
                        <p className="text-[11px] font-semibold text-[#238183] mt-1.5">
                          {newTournamentQualiSecondChance === 1
                            ? '1 weiterer Spieler zieht aus dem Second Chance ins Finale ein.'
                            : `${newTournamentQualiSecondChance} weitere Spieler ziehen aus dem Second Chance ins Finale ein.`}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 p-6 pt-4 border-t border-[#238183]/20 flex gap-3">
              <button
                type="button"
                onClick={() => setShowCreateTournamentModal(false)}
                className={`flex-1 py-3.5 rounded-2xl font-bold border text-xs uppercase tracking-wider cursor-pointer ${
                  darkMode ? 'border-gray-700 hover:bg-white/5 text-gray-300' : 'border-gray-300 hover:bg-black/5 text-gray-700'
                }`}
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={!newTournamentTableCount || newTournamentTableCount < 2 || newTournamentTableCount > 10 || !newTournamentName.trim() || createTournamentSubmitting}
                onClick={handleCreateTournamentSubmit}
                className="flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#238183' }}
              >
                {createTournamentSubmitting ? (
                  <i className="fas fa-spinner animate-spin"></i>
                ) : (
                  <span>Erstellen</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tournament Detail Modal */}
      {showTournamentDetailModal && (
        <div className="fixed inset-0 z-[620] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-3xl rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
          }`}>
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <div>
                <h3 className="text-xl md:text-2xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                  <i className="fas fa-trophy mr-2.5 text-amber-400"></i>
                  <span>{activeTournamentData?.config?.name || selectedTournamentName}</span>
                </h3>
                {activeTournamentData?.config && (
                  <div className="text-xs opacity-60 mt-1">
                    {activeTournamentData.config.tablesCount} Vorrunden-Tische | Qualifikation: {activeTournamentData.config.qualifikationVorrunde || 1} pro Tisch | {activeTournamentData.config.finalistsCount} Finalisten
                    {activeTournamentData.config.hasSecondChance ? ` | Second Chance (+${activeTournamentData.config.qualifikationSecondChance || 1})` : ''}
                  </div>
                )}
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => loadTournamentStandings()}
                  className="px-3.5 py-2 rounded-xl text-white font-black text-xs uppercase tracking-wider flex items-center space-x-1.5 shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                  style={{ backgroundColor: '#238183' }}
                >
                  <i className="fas fa-list-ol"></i>
                  <span className="hidden sm:inline">Spielstand</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTournamentDetailModal(false)}
                  className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            {tournamentDetailLoading ? (
              <div className="p-12 text-center opacity-60 flex-1 flex flex-col items-center justify-center">
                <i className="fas fa-spinner animate-spin text-3xl mb-3 text-[#238183]"></i>
                <p className="text-sm font-bold">Turnierdetails werden geladen...</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-6 overscroll-contain">
                {/* Teilnehmer hinzufügen und mischen Button */}
                {(() => {
                  const isAnyTablePlayed = (activeTournamentData?.results && activeTournamentData.results.length > 0) ||
                    (activeTournamentData?.tables && activeTournamentData.tables.some((t: any) => t.status === 'Abgeschlossen'));

                  return (
                    <button
                      type="button"
                      disabled={isAnyTablePlayed}
                      onClick={openParticipantsModal}
                      className={`w-full py-4 px-6 rounded-2xl text-white font-black text-sm uppercase tracking-wider shadow-lg flex items-center justify-center space-x-2 transition-all ${
                        isAnyTablePlayed
                          ? 'opacity-50 cursor-not-allowed bg-gray-600'
                          : 'hover:brightness-110 active:scale-95 cursor-pointer'
                      }`}
                      style={{ backgroundColor: isAnyTablePlayed ? undefined : '#238183' }}
                    >
                      <i className="fas fa-users text-lg"></i>
                      <span>Teilnehmer hinzufügen und mischen</span>
                    </button>
                  );
                })()}

                {/* Qualified Finalists Overview */}
                {(() => {
                  const qVorrunde = activeTournamentData?.config?.qualifikationVorrunde || 1;
                  const qSecondChance = activeTournamentData?.config?.qualifikationSecondChance || 1;
                  const allResults = activeTournamentData?.results || [];
                  const allTables = activeTournamentData?.tables || [];
                  const vorrundeTables = allTables.filter((t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final");
                  const scTable = allTables.find((t: any) => t.id === "table_second_chance");

                  const qualifiedFinalists: Array<{ name: string; origin: string; rank: number }> = [];

                  vorrundeTables.forEach((vt: any) => {
                    const vtResults = allResults.filter((r: any) => r.tableId === vt.id).sort((a: any, b: any) => a.rank - b.rank);
                    vtResults.forEach((r: any) => {
                      if (r.rank <= qVorrunde) {
                        qualifiedFinalists.push({ name: r.playerName, origin: vt.name, rank: r.rank });
                      }
                    });
                  });

                  if (scTable) {
                    const scResults = allResults.filter((r: any) => r.tableId === scTable.id).sort((a: any, b: any) => a.rank - b.rank);
                    scResults.forEach((r: any) => {
                      if (r.rank <= qSecondChance) {
                        qualifiedFinalists.push({ name: r.playerName, origin: scTable.name, rank: r.rank });
                      }
                    });
                  }

                  if (qualifiedFinalists.length === 0) return null;

                  return (
                    <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-[#238183]/10 border-[#238183]/30' : 'bg-[#238183]/5 border-[#238183]/20'}`}>
                      <h4 className="font-black text-xs uppercase tracking-wider text-[#238183] mb-2.5 flex items-center space-x-2">
                        <i className="fas fa-crown text-amber-400"></i>
                        <span>Qualifizierte Finalisten ({qualifiedFinalists.length} / {activeTournamentData?.config?.finalistsCount})</span>
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {qualifiedFinalists.map((f, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                            <span className="flex items-center space-x-1.5">
                              <span>👑</span>
                              <span>{f.name}</span>
                            </span>
                            <span className="opacity-70 text-[10px] font-mono">({f.origin}, Platz {f.rank})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeTournamentData?.tables?.map((tbl: any, idx: number) => {
                    const isLocked = tbl.status === 'Gesperrt';
                    const isDone = tbl.status === 'Abgeschlossen';
                    const isOpen = tbl.status === 'Offen';

                    const tblColor = tbl.color || (
                      tbl.id === 'table_second_chance' ? '#F59E0B' :
                      tbl.id === 'table_final' ? '#D4AF37' :
                      TOURNAMENT_TABLE_COLORS[idx % TOURNAMENT_TABLE_COLORS.length]
                    );

                    let cardBorder = 'border-gray-500/20';
                    if (isDone) cardBorder = 'border-emerald-500/40 bg-emerald-500/5';
                    else if (isOpen) cardBorder = 'border-[#238183]/40 bg-[#238183]/5';
                    else if (isLocked) cardBorder = 'border-gray-500/20 opacity-60';

                    const qVorrunde = activeTournamentData?.config?.qualifikationVorrunde || 1;
                    const qSecondChance = activeTournamentData?.config?.qualifikationSecondChance || 1;
                    const tblResults = activeTournamentData?.results?.filter((r: any) => r.tableId === tbl.id).sort((a: any, b: any) => a.rank - b.rank) || [];

                    return (
                      <div
                        key={tbl.id}
                        className={`p-5 rounded-2xl border border-l-4 flex flex-col justify-between space-y-4 ${cardBorder} ${
                          darkMode ? 'bg-slate-800/50' : 'bg-gray-50'
                        }`}
                        style={{ borderLeftColor: tblColor }}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="font-black text-lg flex items-center space-x-2">
                              <span
                                className="px-3 py-1 rounded-full text-white text-xs font-black shadow-sm"
                                style={{ backgroundColor: tblColor }}
                              >
                                {tbl.name}
                              </span>
                            </h4>

                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              isDone ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                              isOpen ? 'bg-purple-500/20 text-purple-400 border-purple-500/30' :
                              'bg-gray-500/20 text-gray-400 border-gray-500/30'
                            }`}>
                              {tbl.status}
                            </span>
                          </div>

                          {/* Standings & Qualification badges per table type */}
                          {tblResults.length > 0 ? (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">Ergebnisse & Qualifikation:</span>
                              {tblResults.map((r: any) => {
                                const isQualified = tbl.id === 'table_second_chance'
                                  ? r.rank <= qSecondChance
                                  : tbl.id === 'table_final'
                                  ? true
                                  : r.rank <= qVorrunde;

                                return (
                                  <div
                                    key={r.playerName}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between border ${
                                      tbl.id === 'table_final'
                                        ? r.rank === 1
                                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                                          : 'bg-black/10 dark:bg-white/10 border-gray-500/20'
                                        : isQualified
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                                        : 'bg-gray-500/10 border-gray-500/20 text-gray-400 opacity-70'
                                    }`}
                                  >
                                    <span>
                                      {tbl.id === 'table_final' && r.rank === 1 ? '👑 1. Platz' : `Platz ${r.rank}`}: {r.playerName}
                                    </span>
                                    {tbl.id === 'table_final' ? (
                                      <span className="text-[10px] opacity-60 font-mono">Ø {r.avg.toFixed(1)}g</span>
                                    ) : isQualified ? (
                                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 font-black">
                                        Qualifiziert 🟢
                                      </span>
                                    ) : (
                                      <span className="text-[10px] opacity-60">
                                        {tbl.id === 'table_second_chance' ? 'Ausschieden' : activeTournamentData?.config?.hasSecondChance ? 'Second Chance' : 'Ausschieden'}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : tbl.players && tbl.players.length > 0 ? (
                            <div className="text-xs space-y-1.5">
                              <span className="font-bold opacity-60">
                                {tbl.id === 'table_second_chance'
                                  ? `Spielberechtigt (ab Platz ${qVorrunde + 1} der Vorrunden):`
                                  : tbl.id === 'table_final'
                                  ? 'Finalisten:'
                                  : 'Teilnehmer:'}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {tbl.players.map((p: string, pIdx: number) => (
                                  <span key={pIdx} className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                    tbl.id === 'table_final'
                                      ? 'bg-amber-500/20 border border-amber-500/30 text-amber-300'
                                      : tbl.id === 'table_second_chance'
                                      ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                                      : 'bg-black/10 dark:bg-white/10 font-mono'
                                  }`}>
                                    {tbl.id === 'table_final' ? `👑 ${p}` : p}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs opacity-50 italic">Noch keine Teilnehmer festgelegt.</p>
                          )}

                          {isDone && tbl.winner && (
                            <div className="text-xs font-bold text-amber-500 flex items-center space-x-1 pt-1">
                              <i className="fas fa-trophy"></i>
                              <span>Sieger: {tbl.winner}</span>
                            </div>
                          )}
                        </div>

                        {isDone ? (
                          <button
                            type="button"
                            disabled
                            style={{ backgroundColor: tblColor }}
                            className="w-full py-3.5 px-4 rounded-2xl text-white font-black text-xs uppercase tracking-wider flex items-center justify-between cursor-default opacity-50 filter grayscale-[30%] shadow-md"
                          >
                            <span>{tbl.name}</span>
                            <span className="flex items-center space-x-1">✅ Abgeschlossen</span>
                          </button>
                        ) : isLocked ? (
                          <button
                            type="button"
                            disabled
                            style={{ backgroundColor: '#6B7280' }}
                            className="w-full py-3.5 px-4 rounded-2xl text-white font-black text-xs uppercase tracking-wider flex items-center justify-between cursor-not-allowed opacity-80 shadow-md"
                          >
                            <span>{tbl.name}</span>
                            <span className="flex items-center space-x-1">🔒 Gesperrt</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startTournamentTable(tbl)}
                            style={{ backgroundColor: tblColor }}
                            className="w-full py-3.5 px-4 rounded-2xl text-white font-black text-xs uppercase tracking-wider flex items-center justify-center space-x-2 shadow-xl hover:brightness-110 active:scale-95 cursor-pointer"
                          >
                            <i className="fas fa-play mr-1.5"></i>
                            <span>Tisch starten</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex-shrink-0 p-6 pt-4 border-t border-gray-500/20">
              <button
                type="button"
                onClick={() => setShowTournamentDetailModal(false)}
                className="w-full py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                style={{ backgroundColor: '#238183' }}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standings Modal */}
      {showTournamentStandings && (
        <div className="fixed inset-0 z-[650] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
          }`}>
            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <div>
                <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                  <i className="fas fa-list-ol mr-2.5"></i>
                  <span>Aktueller Spielstand</span>
                </h3>
                <p className="text-xs font-semibold opacity-60 mt-0.5">
                  {tournamentStandingsData?.config?.name || selectedTournamentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTournamentStandings(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            {/* Body */}
            {tournamentStandingsLoading ? (
              <div className="p-12 text-center flex flex-col items-center justify-center flex-1 opacity-60">
                <i className="fas fa-spinner animate-spin text-3xl mb-3 text-[#238183]"></i>
                <p className="text-xs font-bold opacity-70">Spielstand wird geladen...</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-4 overscroll-contain">
                {/* Tables List */}
                {tournamentStandingsData?.tables?.map((tbl: any, idx: number) => {
                  const tblColor = tbl.color || (
                    tbl.id === 'table_second_chance' ? '#F59E0B' :
                    tbl.id === 'table_final' ? '#D4AF37' :
                    TOURNAMENT_TABLE_COLORS[idx % TOURNAMENT_TABLE_COLORS.length]
                  );
                  const isDone = tbl.status === 'Abgeschlossen';
                  const tblResults = tournamentStandingsData?.results?.filter((r: any) => r.tableId === tbl.id).sort((a: any, b: any) => a.rank - b.rank) || [];

                  const config = tournamentStandingsData?.config || {};
                  const qVorrunde = config.qualifikationVorrunde || 1;
                  const qSecondChance = config.qualifikationSecondChance || 1;
                  const isVorrunde = tbl.id.startsWith('table_') && tbl.id !== 'table_second_chance' && tbl.id !== 'table_final';
                  const isSecondChance = tbl.id === 'table_second_chance';
                  const isFinal = tbl.id === 'table_final';

                  return (
                    <div
                      key={tbl.id}
                      className={`p-4 rounded-2xl border-l-4 shadow-sm border ${
                        darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-gray-50 border-gray-200'
                      }`}
                      style={{ borderLeftColor: tblColor }}
                    >
                      {/* Table Header */}
                      <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-500/15">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm">{isDone ? '✅' : '⏳'}</span>
                          <span
                            className="px-3 py-1 rounded-full text-white text-xs font-black shadow-sm"
                            style={{ backgroundColor: tblColor }}
                          >
                            {tbl.name}
                          </span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                          isDone ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                          tbl.status === 'Offen' ? 'bg-purple-500/20 text-purple-400 border-purple-500/30' :
                          'bg-gray-500/20 text-gray-400 border-gray-500/30'
                        }`}>
                          {isDone ? 'Abgeschlossen' : 'Noch nicht gespielt'}
                        </span>
                      </div>

                      {/* Results */}
                      {isDone ? (
                        <div className="space-y-2">
                          {tblResults.length > 0 ? (
                            tblResults.map((r: any) => {
                              const total = (r.avg + r.schnaepse).toFixed(1);
                              let badge = null;

                              if (isVorrunde) {
                                if (r.rank <= qVorrunde) {
                                  badge = (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 flex items-center space-x-1">
                                      <span>✈️</span> <span>Qualifiziert</span>
                                    </span>
                                  );
                                } else if (config.hasSecondChance) {
                                  badge = (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-500/20 text-amber-500 border border-amber-500/30 flex items-center space-x-1">
                                      <span>🔄</span> <span>Second Chance</span>
                                    </span>
                                  );
                                }
                              } else if (isSecondChance) {
                                if (r.rank <= qSecondChance) {
                                  badge = (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 flex items-center space-x-1">
                                      <span>✈️</span> <span>Qualifiziert</span>
                                    </span>
                                  );
                                } else {
                                  badge = (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-red-500/20 text-red-500 border border-red-500/30 flex items-center space-x-1">
                                      <span>❌</span> <span>Ausgeschieden</span>
                                    </span>
                                  );
                                }
                              } else if (isFinal) {
                                if (r.rank === 1) {
                                  badge = (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-400/20 text-amber-400 border border-amber-400/30 flex items-center space-x-1">
                                      <span>👑</span> <span>Sieger</span>
                                    </span>
                                  );
                                }
                              }

                              return (
                                <div
                                  key={r.playerName}
                                  className="flex flex-wrap items-center justify-between text-xs font-bold p-2.5 rounded-xl bg-black/10 dark:bg-white/5 gap-2"
                                >
                                  <div className="flex items-center space-x-3">
                                    <span className="opacity-60 min-w-[20px]">#{r.rank}</span>
                                    <span className="font-black text-sm">{r.playerName}</span>
                                  </div>
                                  <div className="flex items-center space-x-3 font-mono text-[11px]">
                                    <span className="opacity-80">Ø {r.avg.toFixed(1)}g</span>
                                    <span className="opacity-80">{r.schnaepse} Pkt</span>
                                    <span className="font-black text-[#238183]">Total: {total}</span>
                                    {badge}
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-xs font-bold opacity-50 italic">Keine Einzelergebnisse hinterlegt</p>
                          )}
                          {isSecondChance && (() => {
                            const scOuts = tournamentStandingsData?.outPlayers?.filter((o: any) => o.tableId === 'table_second_chance' || o.tableId === 'SecondChance') || [];
                            if (scOuts.length === 0) return null;
                            return (
                              <div className="mt-3 pt-2.5 border-t border-gray-500/15 space-y-1.5">
                                <p className="text-[11px] font-bold text-red-400 uppercase tracking-wider flex items-center space-x-1">
                                  <span>Freiwillig ausgeschieden:</span>
                                </p>
                                {scOuts.map((outP: any) => (
                                  <div key={outP.playerName} className="flex items-center justify-between text-xs font-semibold p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
                                    <span className="flex items-center space-x-1.5">
                                      <span>❌</span>
                                      <span className="font-bold">{outP.playerName}</span>
                                    </span>
                                    <span className="text-[10px] opacity-75 italic">(hat auf Second Chance verzichtet)</span>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <p className="text-xs font-bold opacity-60 italic py-1">
                          ⏳ Noch nicht gespielt
                        </p>
                      )}
                    </div>
                  );
                })}

                {/* Finalists Overview Section */}
                {(() => {
                  const config = tournamentStandingsData?.config || {};
                  const qVorrunde = config.qualifikationVorrunde || 1;
                  const qSecondChance = config.qualifikationSecondChance || 1;
                  const finalists: { playerName: string; tableName: string; rank: number }[] = [];

                  const vorrundeTables = tournamentStandingsData?.tables?.filter((t: any) => t.id.startsWith('table_') && t.id !== 'table_second_chance' && t.id !== 'table_final') || [];
                  vorrundeTables.forEach((vt: any) => {
                    if (vt.status === 'Abgeschlossen' || vt.status === 'gespielt') {
                      const vtResults = tournamentStandingsData?.results?.filter((r: any) => r.tableId === vt.id).sort((a: any, b: any) => a.rank - b.rank) || [];
                      vtResults.forEach((r: any) => {
                        if (r.rank <= qVorrunde) {
                          finalists.push({
                            playerName: r.playerName,
                            tableName: vt.name,
                            rank: r.rank
                          });
                        }
                      });
                    }
                  });

                  const scTable = tournamentStandingsData?.tables?.find((t: any) => t.id === 'table_second_chance');
                  if (scTable && (scTable.status === 'Abgeschlossen' || scTable.status === 'gespielt')) {
                    const scResults = tournamentStandingsData?.results?.filter((r: any) => r.tableId === scTable.id).sort((a: any, b: any) => a.rank - b.rank) || [];
                    scResults.forEach((r: any) => {
                      if (r.rank <= qSecondChance) {
                        finalists.push({
                          playerName: r.playerName,
                          tableName: scTable.name,
                          rank: r.rank
                        });
                      }
                    });
                  }

                  const totalFinalistsCount = config.finalistsCount || (config.tablesCount * qVorrunde + (config.hasSecondChance ? qSecondChance : 0));
                  const openSpots = Math.max(0, totalFinalistsCount - finalists.length);
                  const allFinalistsDecided = finalists.length > 0 && finalists.length === totalFinalistsCount;

                  return (
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      darkMode ? 'bg-slate-800/80 border-[#238183]/30' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="flex items-center justify-between border-b pb-2 border-gray-500/20">
                        <h4 className="font-black text-xs uppercase tracking-wider text-[#238183] flex items-center">
                          <i className="fas fa-trophy text-amber-400 mr-2"></i>
                          <span>Finalisten</span>
                        </h4>
                        <span className="text-[11px] font-bold opacity-60">
                          ({finalists.length} / {totalFinalistsCount})
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {finalists.map((f, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl bg-black/10 dark:bg-white/5">
                            <span className="flex items-center space-x-1.5">
                              <span className="text-emerald-500">✈️</span>
                              <span className="font-black">{f.playerName}</span>
                            </span>
                            <span className="text-[11px] opacity-60 font-semibold">
                              ({f.tableName} · Platz {f.rank})
                            </span>
                          </div>
                        ))}

                        {allFinalistsDecided ? (
                          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-center text-xs font-black flex items-center justify-center space-x-2 mt-2">
                            <span>🏆</span>
                            <span>Alle {totalFinalistsCount} Finalisten stehen fest → Finaltisch kann gestartet werden!</span>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl border border-dashed border-gray-500/30 text-center text-xs font-bold opacity-70 mt-2">
                            [{finalists.length} / {totalFinalistsCount}] Finalisten stehen fest · [{openSpots}] {openSpots === 1 ? 'Platz' : 'Plätze'} noch offen
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex-shrink-0 p-6 pt-4 border-t border-gray-500/20">
              <button
                type="button"
                onClick={() => setShowTournamentStandings(false)}
                className="w-full py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                style={{ backgroundColor: '#238183' }}
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Tournament Delete Modal */}
      {showDeleteTournamentModal && (
        <div className="fixed inset-0 z-[700] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-md rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-red-500/30 text-white' : 'bg-white border-red-500/30 text-gray-900'
          }`}>
            <div className="flex items-center justify-between p-6 pb-4 border-b border-red-500/20 flex-shrink-0">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-red-500">
                <i className="fas fa-trash-alt mr-2.5"></i>
                <span>Turnier löschen</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteTournamentModal(false);
                  setTournamentToDelete(null);
                  setDeleteConfirmInput('');
                  setDeleteTournamentError(null);
                }}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 overscroll-contain">
              <p className="text-sm font-bold">
                Möchtest du das Turnier <span className="text-red-400 font-extrabold">"{tournamentToDelete}"</span> wirklich löschen?
              </p>

              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500 text-red-500 text-xs font-bold space-y-1">
                <p className="flex items-start space-x-1.5">
                  <span className="text-sm leading-none">⚠️</span>
                  <span>Diese Aktion löscht alle Turnierdaten vollständig und unwiderruflich. Sie kann nicht rückgängig gemacht werden.</span>
                </p>
              </div>

              {deleteTournamentError && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 text-xs font-bold text-center">
                  {deleteTournamentError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase opacity-70 mb-1.5">
                  Zur Bestätigung bitte "delete" eingeben:
                </label>
                <input
                  type="text"
                  value={deleteConfirmInput}
                  onChange={e => setDeleteConfirmInput(e.target.value)}
                  placeholder="delete"
                  className={`w-full p-3.5 rounded-xl border-2 text-sm font-mono font-bold ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                  }`}
                />
              </div>
            </div>

            <div className="flex-shrink-0 p-6 pt-4 border-t border-red-500/20 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteTournamentModal(false);
                  setTournamentToDelete(null);
                  setDeleteConfirmInput('');
                  setDeleteTournamentError(null);
                }}
                className="flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-md hover:brightness-110 transition-all cursor-pointer"
                style={{ backgroundColor: '#238183' }}
              >
                Abbrechen
              </button>

              <button
                type="button"
                disabled={deleteConfirmInput.trim().toLowerCase() !== 'delete' || deletingTournament}
                onClick={handleConfirmDeleteTournament}
                className={`flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center space-x-2 ${
                  deleteConfirmInput.trim().toLowerCase() === 'delete' && !deletingTournament
                    ? 'bg-red-600 hover:bg-red-700 shadow-lg active:scale-95 cursor-pointer'
                    : 'bg-red-500/30 opacity-50 cursor-not-allowed'
                }`}
              >
                {deletingTournament ? (
                  <i className="fas fa-spinner animate-spin"></i>
                ) : (
                  <span>Löschen bestätigen</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showStats && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/75 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[500] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain pb-safe">
            <div className={`rounded-3xl p-6 md:p-8 max-w-5xl w-full max-h-[92dvh] min-h-0 overflow-y-auto shadow-2xl border flex flex-col pb-24 sm:pb-8 ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-black/10 text-black'}`}>
            <h3 className="text-3xl font-black mb-6 text-center uppercase tracking-tighter" style={{ color: BRAND_COLOR }}>Abstandsverlauf</h3>
            <div ref={statsAreaRef} className={`relative p-8 rounded-2xl border ${darkMode ? 'border-white/20 bg-black/20' : 'border-black/10 bg-black/5'} flex-1 min-h-[350px]`}>
              {gameState === GameState.SPEED_RESULT ? (
                <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 400" preserveAspectRatio="none">
                  {[0, 20, 40, 60, 80, 100].map(v => {
                    const y = 400 - (v * 4);
                    return (
                      <g key={v}>
                        <line x1="0" y1={y} x2="1000" y2={y} stroke={darkMode ? "white" : "black"} strokeOpacity="0.1" />
                        <text x="-15" y={y} dominantBaseline="middle" textAnchor="end" className={`fill-current opacity-30 text-[12px] font-bold ${darkMode ? 'fill-white' : 'fill-black'}`}>{v}g</text>
                      </g>
                    );
                  })}
                  {(() => {
                    const levels = parseInt(speedLevels);
                    const pts = Array.from({ length: levels }).map((_, i) => {
                      const levelNum = i + 1;
                      const x = levels > 1 ? (i / (levels - 1)) * 1000 : 500;
                      let diff = 0;
                      if (levelNum === levels) {
                        const guess = speedEmptyGuess !== null ? speedEmptyGuess : (parseInt(emptyWeightGuess) || 0);
                        const actual = speedEmptyActual !== null ? speedEmptyActual : (parseInt(speedResults[levelNum]) || 0);
                        diff = Math.abs(guess - actual);
                      } else {
                        const target = parseInt(speedTargets[levelNum]) || 0;
                        const result = parseInt(speedResults[levelNum]) || 0;
                        diff = Math.abs(result - target);
                      }
                      return `${x},${400 - Math.min(100, diff) * 4}`;
                    }).join(' ');
                    return <polyline points={pts} fill="none" stroke={BRAND_COLOR} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />;
                  })()}
                </svg>
              ) : (
                <svg className="w-full h-full overflow-visible" viewBox="0 0 1000 400" preserveAspectRatio="none">
                  {[0, 10, 20, 30, 40, 50].map(v => {
                    const y = 400 - (v * 8);
                    return (
                      <g key={v}>
                        <line x1="0" y1={y} x2="1000" y2={y} stroke={darkMode ? "white" : "black"} strokeOpacity="0.1" />
                        <text x="-15" y={y} dominantBaseline="middle" textAnchor="end" className={`fill-current opacity-30 text-[12px] font-bold ${darkMode ? 'fill-white' : 'fill-black'}`}>{v}g</text>
                      </g>
                    );
                  })}
                  {players.map((p, idx) => {
                    const activeRounds = rounds.filter(r => r.results[p.id] !== undefined);
                    if (activeRounds.length < 2) return null;
                    const pts = activeRounds.map((r, i) => {
                      const x = (i / (activeRounds.length - 1)) * 1000;
                      const tg = r.isFinal ? r.individualTargets?.[p.id] : r.targetWeight;
                      return `${x},${400 - Math.min(50, Math.abs(r.results[p.id] - tg!)) * 8}`;
                    }).join(' ');
                    return <polyline key={p.id} points={pts} fill="none" stroke={PLAYER_COLORS[idx % PLAYER_COLORS.length]} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />;
                  })}
                </svg>
              )}
            </div>
            
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              {gameState === GameState.SPEED_RESULT ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: BRAND_COLOR }}></div>
                  <span className="text-xs font-bold">{speedPlayerName}</span>
                </div>
              ) : (
                players.map((p, idx) => (
                  <div key={p.id} className="flex items-center space-x-2">
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}></div>
                    <span className="text-xs font-bold">{p.name}</span>
                  </div>
                ))
              )}
            </div>

            <button onClick={() => setShowStats(false)} className="w-full mt-8 py-4 rounded-xl text-white font-black shadow-lg" style={{ backgroundColor: BRAND_COLOR }}>Schließen</button>
          </div>
        </div>
        </>
      )}

      {/* Participant Management Modal */}
      {showParticipantsModal && (
        <div className="fixed inset-0 z-[650] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
          }`}>
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                <i className="fas fa-users mr-2.5"></i>
                <span>Teilnehmer & Tischzuweisung</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowParticipantsModal(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 overscroll-contain">
              {participantsSaveError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold text-center">
                  {participantsSaveError}
                </div>
              )}

              {/* Bereich 1: Tische benennen */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#238183] flex items-center space-x-1.5">
                  <i className="fas fa-pen text-xs"></i>
                  <span>1. Tische benennen</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeTournamentData?.tables?.filter((t: any) => t.id.startsWith("table_") && t.id !== "table_second_chance" && t.id !== "table_final").map((t: any, idx: number) => {
                    const tblColor = t.color || TOURNAMENT_TABLE_COLORS[idx % TOURNAMENT_TABLE_COLORS.length];
                    return (
                      <div key={t.id} className="flex items-center space-x-2">
                        <span className="px-2.5 py-1 rounded-full text-white text-[11px] font-black shrink-0" style={{ backgroundColor: tblColor }}>
                          Tisch {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={tableCustomNames[t.id] || ''}
                          onChange={e => setTableCustomNames(prev => ({ ...prev, [t.id]: e.target.value }))}
                          placeholder="z.B. Küche"
                          className={`flex-1 p-2.5 rounded-xl border-2 text-xs font-bold ${
                            darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bereich 2: Teilnehmer hinzufügen */}
              <div className="space-y-3 pt-2 border-t border-[#238183]/20">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#238183] flex items-center space-x-1.5">
                  <i className="fas fa-user-plus text-xs"></i>
                  <span>2. Teilnehmer hinzufügen</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Gastname Eingabefeld */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider opacity-60 flex items-center gap-1">
                      <i className="fas fa-user text-[10px]"></i>
                      <span>Gastspieler</span>
                    </label>
                    <input
                      type="text"
                      value={guestNameInput}
                      onChange={e => setGuestNameInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddParticipant();
                        }
                      }}
                      placeholder="Gastname eingeben"
                      className={`w-full p-2.5 rounded-xl border-2 text-xs font-bold transition-colors focus:outline-none focus:border-[#238183] ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white placeholder-gray-500' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'
                      }`}
                    />
                  </div>

                  {/* Dropdown-Auswahl aller registrierten Account-Namen */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider opacity-60 flex items-center gap-1">
                      <i className="fas fa-id-badge text-[10px]"></i>
                      <span>Account auswählen</span>
                    </label>
                    <select
                      value={selectedAccountName}
                      onChange={e => setSelectedAccountName(e.target.value)}
                      className={`w-full p-2.5 rounded-xl border-2 text-xs font-bold transition-colors focus:outline-none focus:border-[#238183] cursor-pointer ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    >
                      <option value="">-- Registrierter Account --</option>
                      {(registeredProfiles.length > 0
                        ? registeredProfiles
                        : clerkUsers
                            .map(u => ({ id: u.id, username: (u as any).username || u.name || '' }))
                            .filter(u => u.username)
                      ).map(u => (
                        <option key={u.id} value={u.username}>
                          {u.username}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Button Teilnehmer hinzufügen */}
                <div>
                  <button
                    type="button"
                    onClick={handleAddParticipant}
                    className="w-full py-2.5 px-4 rounded-xl text-white font-black text-xs uppercase tracking-wider shadow-md hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-1.5"
                    style={{ backgroundColor: '#238183' }}
                  >
                    <i className="fas fa-user-plus text-xs"></i>
                    <span>Teilnehmer hinzufügen</span>
                  </button>
                </div>

                {/* Teilnehmer-Liste / Chips */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider opacity-75 flex items-center gap-1.5">
                      <i className="fas fa-users text-[#238183]"></i>
                      <span>Teilnehmerliste ({participantsList.length})</span>
                    </span>
                    {participantsList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setParticipantsList([])}
                        className="text-[10px] font-bold text-red-500 hover:text-red-400 hover:underline cursor-pointer"
                      >
                        Alle entfernen
                      </button>
                    )}
                  </div>

                  {participantsList.length === 0 ? (
                    <div className={`p-4 rounded-xl border border-dashed text-center text-xs font-semibold ${
                      darkMode ? 'border-slate-700 bg-slate-800/30 text-gray-400' : 'border-gray-200 bg-gray-50 text-gray-500'
                    }`}>
                      <i className="fas fa-user-friends text-lg mb-1 opacity-40 block"></i>
                      <span>Noch keine Teilnehmer in der Liste.</span>
                      <span className="block text-[10px] opacity-70 mt-0.5">Trage Gastnamen ein oder wähle Accounts aus und klicke auf "Teilnehmer hinzufügen".</span>
                    </div>
                  ) : (
                    <div className={`p-3 rounded-xl border max-h-56 overflow-y-auto ${
                      darkMode ? 'bg-slate-800/40 border-slate-700' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="flex flex-wrap gap-1.5">
                        {participantsList.map((name, pIdx) => (
                          <span
                            key={`${name}-${pIdx}`}
                            className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold border shadow-sm ${
                              darkMode ? 'bg-slate-800 border-slate-600 text-white' : 'bg-white border-gray-200 text-gray-800'
                            }`}
                          >
                            <span>{name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveParticipant(pIdx)}
                              className="w-4 h-4 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-red-500/20 hover:text-red-500 cursor-pointer transition-colors"
                              title={`${name} entfernen`}
                              aria-label={`${name} entfernen`}
                            >
                              <i className="fas fa-times text-[10px]"></i>
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex-shrink-0 p-6 pt-3 border-t border-[#238183]/20 flex gap-3">
              <button
                type="button"
                onClick={() => setShowParticipantsModal(false)}
                className={`flex-1 py-3.5 rounded-2xl font-bold border text-xs uppercase tracking-wider cursor-pointer ${
                  darkMode ? 'border-gray-700 hover:bg-white/5' : 'border-gray-300 hover:bg-black/5'
                }`}
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={isSavingParticipants}
                onClick={handleAssignAndSaveParticipants}
                className="flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2"
                style={{ backgroundColor: '#238183' }}
              >
                {isSavingParticipants ? (
                  <>
                    <i className="fas fa-spinner animate-spin"></i>
                    <span>Wird zugewiesen...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-random"></i>
                    <span>Teilnehmer den Tischen zuweisen</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Second Chance Selection Modal */}
      {showSecondChancePlayerSelect && (
        <div className="fixed inset-0 z-[700] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/55 backdrop-blur-[1px]" />
          <div className={`relative z-10 w-full md:max-w-lg rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
            darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
          }`}>
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                <i className="fas fa-sync-alt mr-2.5"></i>
                <span>🔄 Second Chance Tisch</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowSecondChancePlayerSelect(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 overscroll-contain">
              <p className="text-xs font-semibold opacity-80 leading-relaxed">
                Wähle aus, welche Spieler am Second Chance Tisch teilnehmen möchten:
              </p>

              <div className="space-y-2">
                {secondChancePlayers.map((player, index) => (
                  <div
                    key={`${player.name}-${index}`}
                    onClick={() => {
                      setSecondChancePlayers(prev => prev.map((p, i) => i === index ? { ...p, selected: !p.selected } : p));
                    }}
                    className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      player.selected
                        ? 'bg-[#238183]/15 border-[#238183]/50 text-[#238183] dark:text-[#38b2b5] font-bold shadow-sm'
                        : darkMode ? 'bg-slate-800/40 border-slate-700/60 opacity-60 text-gray-300' : 'bg-gray-50 border-gray-200 opacity-60 text-gray-600'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-black transition-all ${
                        player.selected
                          ? 'bg-[#238183] border-[#238183] text-white'
                          : darkMode ? 'border-gray-600 bg-slate-800' : 'border-gray-300 bg-white'
                      }`}>
                        {player.selected && <i className="fas fa-check text-[10px]"></i>}
                      </div>
                      <span className="font-black text-sm">{player.name}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-xs font-semibold opacity-80">
                      <span>({player.sourceTisch} · Platz {player.placement})</span>
                      {!player.selected && (
                        <span className="text-[10px] italic text-red-400 font-normal">← abgewählt = freiwillig ausgeschieden</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dynamic counter and validation */}
            {(() => {
              const selectedCount = secondChancePlayers.filter(p => p.selected).length;
              const isSecondChanceValid = selectedCount >= 2;

              return (
                <div className="flex-shrink-0 p-6 pt-3 border-t border-[#238183]/20 space-y-3">
                  <div className="text-center">
                    <span className="text-xs font-black uppercase tracking-wider text-[#238183]">
                      [{selectedCount}] ausgewählte Spieler nehmen teil
                    </span>
                    {!isSecondChanceValid && (
                      <p className="text-[11px] font-bold text-red-500 mt-1">
                        ⚠️ Mindestens 2 Spieler erforderlich
                      </p>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowSecondChancePlayerSelect(false)}
                      className={`flex-1 py-3.5 rounded-2xl font-bold border text-xs uppercase tracking-wider cursor-pointer ${
                        darkMode ? 'border-gray-700 hover:bg-white/5 text-gray-300' : 'border-gray-300 hover:bg-black/5 text-gray-700'
                      }`}
                    >
                      Abbrechen
                    </button>
                    <button
                      type="button"
                      disabled={!isSecondChanceValid || isSavingSecondChance}
                      onClick={handleConfirmSecondChance}
                      className={`flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg transition-all flex items-center justify-center space-x-2 ${
                        !isSecondChanceValid || isSavingSecondChance
                          ? 'opacity-40 bg-gray-500 cursor-not-allowed'
                          : 'hover:brightness-110 active:scale-95 cursor-pointer'
                      }`}
                      style={{ backgroundColor: (isSecondChanceValid && !isSavingSecondChance) ? '#238183' : undefined }}
                    >
                      {isSavingSecondChance ? (
                        <i className="fas fa-spinner animate-spin"></i>
                      ) : (
                        <span>Spiel starten</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Leertrinken Modal */}
      {showEmptyWeightModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[750] flex items-end md:items-center justify-center p-0 md:p-4 animate-in fade-in">
            <div className={`bw-modal-surface w-full md:max-w-md rounded-t-3xl md:rounded-3xl flex flex-col max-h-[92dvh] md:max-h-[90vh] shadow-2xl border-t-2 md:border-2 ${
              darkMode ? 'bg-slate-900 border-[#238183]/30 text-white' : 'bg-white border-[#238183]/30 text-gray-900'
            }`}>
            <div className="flex items-center justify-between p-6 pb-4 border-b border-[#238183]/20 flex-shrink-0">
              <h3 className="text-xl font-black uppercase flex items-center tracking-tight text-[#238183]">
                <i className="fas fa-glass-whiskey mr-2.5"></i>
                <span>Leertrinken Auswertung</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowEmptyWeightModal(false)}
                className="text-lg opacity-50 hover:opacity-100 p-2 rounded-full focus:outline-none cursor-pointer"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 overscroll-contain">
              <p className="text-xs font-semibold opacity-80 leading-relaxed">
                Trage hier deine geschätzte und gemessene Leermenge (0g Ziel) ein:
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase opacity-60 mb-1">
                    Geschätzter Leergewichtswert (g)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="999"
                    value={emptyWeightGuess}
                    onChange={e => setEmptyWeightGuess(e.target.value.slice(0, 3))}
                    placeholder="z.B. 15"
                    className={`w-full p-3 rounded-xl border-2 font-black text-center ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-black'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase opacity-60 mb-1">
                    Gemessener Leergewichtswert (g)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="999"
                    value={emptyWeightActual}
                    onChange={e => setEmptyWeightActual(e.target.value.slice(0, 3))}
                    placeholder="z.B. 12"
                    className={`w-full p-3 rounded-xl border-2 font-black text-center ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-300 text-black'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="flex-shrink-0 p-6 pt-3 border-t border-[#238183]/20 flex gap-3">
              <button
                type="button"
                onClick={() => setShowEmptyWeightModal(false)}
                className={`flex-1 py-3.5 rounded-2xl font-bold border text-xs uppercase tracking-wider cursor-pointer ${
                  darkMode ? 'border-gray-700 hover:bg-white/5 text-gray-300' : 'border-gray-300 hover:bg-black/5 text-gray-700'
                }`}
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={handleConfirmEmptyWeight}
                className="flex-1 py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center space-x-2"
                style={{ backgroundColor: '#238183' }}
              >
                <span>Auswerten</span>
              </button>
            </div>
          </div>
        </div>
        </>
      )}

      {/* 👑 Admin Panel Modal */}
      {showAdminPanel && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[700] flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain pb-safe animate-in fade-in">
            <div className={`bw-modal-surface rounded-3xl p-6 md:p-8 ${showAdminSeasonalView ? 'max-w-2xl' : 'max-w-lg'} w-full max-h-[92dvh] min-h-0 overflow-y-auto shadow-2xl space-y-6 pb-24 sm:pb-8 transition-all ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-black'}`}>
            <div className="flex justify-between items-center gap-2">
              <h3 className={`text-xl font-black uppercase tracking-tight flex items-center space-x-2 flex-wrap gap-y-1 ${isAdmin ? 'text-red-500' : 'text-cyan-400'}`}>
                <i className={isAdmin ? 'fas fa-shield-alt' : 'fas fa-flask'}></i>
                <span>{isAdmin ? '👑 Admin Panel' : '🧪 Test & Admin Panel'}</span>
                {isTestUser && !isAdmin && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-400/30 font-bold normal-case">
                    Test-Vollzugriff
                  </span>
                )}
              </h3>
              <button onClick={() => setShowAdminPanel(false)} className="text-gray-400 hover:text-white transition-colors cursor-pointer">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            <div className="space-y-3">
              {/* 1. 🏆 Achievements verwalten */}
              <button
                type="button"
                onClick={() => {
                  if (buttonAudio) {
                    buttonAudio.currentTime = 0;
                    buttonAudio.play().catch(() => {});
                  }
                  setShowAdminAchievementsModal(true);
                }}
                className="w-full p-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer hover:opacity-95"
                style={{ backgroundColor: '#D97706' }}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-lg">🏆</span>
                  <span>🏆 Achievements verwalten</span>
                </div>
                <i className="fas fa-chevron-right opacity-60"></i>
              </button>

              {/* 2. 🎖️ Spielertitel & Level verwalten */}
              <button
                type="button"
                onClick={() => {
                  if (buttonAudio) {
                    buttonAudio.currentTime = 0;
                    buttonAudio.play().catch(() => {});
                  }
                  setShowAdminTitlesModal(true);
                }}
                className="w-full p-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer hover:opacity-95"
                style={{ backgroundColor: '#7C3AED' }}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-lg">🎖️</span>
                  <span>🎖️ Spielertitel &amp; Level verwalten</span>
                </div>
                <i className="fas fa-chevron-right opacity-60"></i>
              </button>

              {/* ⚔️ World of Wiegen (Quests & Effekte) */}
              <button
                type="button"
                onClick={() => {
                  if (buttonAudio) {
                    buttonAudio.currentTime = 0;
                    buttonAudio.play().catch(() => {});
                  }
                  setShowAdminWorldOfWiegen(true);
                }}
                className="w-full p-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer hover:opacity-95"
                style={{ backgroundColor: '#B45309' }}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-lg">⚔️</span>
                  <span>⚔️ World of Wiegen (Quests &amp; Effekte)</span>
                </div>
                <i className="fas fa-chevron-right opacity-60"></i>
              </button>

              {/* ⚡ Livespiele verwalten / bereinigen */}
              <button
                type="button"
                onClick={() => {
                  setShowAdminPanel(false);
                  setShowLiveGamesModal(true);
                }}
                className="w-full p-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer hover:opacity-95"
                style={{ backgroundColor: '#DC2626' }}
              >
                <div className="flex items-center space-x-3">
                  <i className="fas fa-satellite-dish text-lg"></i>
                  <span>⚡ Livespiele verwalten &amp; bereinigen</span>
                </div>
                <i className="fas fa-chevron-right opacity-60"></i>
              </button>

              {/* 🌦️ Saisonale Hintergrund-Animationen */}
              <button
                type="button"
                onClick={() => setShowAdminSeasonalView(prev => !prev)}
                className="w-full p-4 rounded-2xl text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer hover:opacity-95"
                style={{ backgroundColor: '#0284C7' }}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-lg">🌦️</span>
                  <span>Saisonale Hintergrund-Animationen</span>
                </div>
                <i className={`fas ${showAdminSeasonalView ? 'fa-chevron-up' : 'fa-chevron-down'} opacity-60`}></i>
              </button>

              {showAdminSeasonalView && (
                <AdminSeasonalControl
                  selectedTheme={seasonalThemeOverride}
                  seasonSelection={seasonSelection}
                  specialThemeOverrides={specialThemeOverrides}
                  auroraOverride={seasonalAuroraOverride}
                  rainOverride={seasonalRainOverride}
                  snowGroundOverride={seasonalSnowGroundOverride}
                  snowDriftEnabled={snowDriftEnabled}
                  oceanEdgeOverride={seasonalOceanEdgeOverride}
                  oceanWavesEnabled={oceanWavesEnabled}
                  christmasTreesOverride={seasonalChristmasTreesOverride}
                  bonfireOverride={bonfireOverride}
                  shootingStarsOverride={shootingStarsOverride}
                  autumnGaleOverride={autumnGaleOverride}
                  bloodMoonOverride={bloodMoonOverride}
                  starWarsEffectMode={starWarsEffectMode}
                  enabled={seasonalEnabled}
                  resolved={resolvedSeasonal}
                  darkMode={darkMode}
                  themePreference={themePreference}
                  skyCycleState={skyCycleState}
                  simulatedSkyMinutes={simulatedSkyMinutes}
                  simulatedSkyDateKey={simulatedSkyDateKey}
                  onChangeTheme={setSeasonalThemeOverride}
                  onChangeSeasonSelection={setSeasonSelection}
                  onChangeSpecialThemeOverride={handleSpecialThemeOverrideChange}
                  onResetSpecialThemeOverrides={handleResetSpecialThemeOverrides}
                  onChangeAuroraOverride={setSeasonalAuroraOverride}
                  onChangeRainOverride={setSeasonalRainOverride}
                  onChangeSnowGroundOverride={setSeasonalSnowGroundOverride}
                  onToggleSnowDrift={setSnowDriftEnabled}
                  onChangeOceanEdgeOverride={setSeasonalOceanEdgeOverride}
                  onToggleOceanWaves={setOceanWavesEnabled}
                  onChangeChristmasTreesOverride={setSeasonalChristmasTreesOverride}
                  onChangeBonfireOverride={setBonfireOverride}
                  onChangeShootingStarsOverride={setShootingStarsOverride}
                  onChangeAutumnGaleOverride={setAutumnGaleOverride}
                  onChangeBloodMoonOverride={setBloodMoonOverride}
                  onChangeThemePreference={setThemePreference}
                  onChangeSimulatedSkyMinutes={setSimulatedSkyMinutes}
                  onChangeSimulatedSkyDateKey={setSimulatedSkyDateKey}
                  onTriggerCloud={() => setCloudTriggerCount(c => c + 1)}
                  onTriggerLightning={() => setLightningTriggerCount(c => c + 1)}
                  onToggleEnabled={setSeasonalEnabled}
                />
              )}

              {/* 🛠 Debug-Logs & Flags (Strikt nur für echte Admins) */}
              {adminDebug.isAdmin && (
                <div
                  className={`p-4 rounded-2xl border space-y-2.5 text-xs ${
                    darkMode
                      ? 'bg-slate-900/80 border-slate-700 text-slate-200'
                      : 'bg-gray-50 border-gray-200 text-gray-800'
                  }`}
                >
                  <div className="font-bold uppercase tracking-wider text-[11px] flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <i className="fas fa-bug text-rose-400"></i>
                      <span>Debug-Logs (nur Admin)</span>
                    </span>
                    <button
                      type="button"
                      onClick={adminDebug.resetAllDebugFlags}
                      className="text-[10px] font-semibold opacity-70 hover:opacity-100 cursor-pointer underline"
                    >
                      Alle aus
                    </button>
                  </div>
                  <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                    <span>Master-Debug (alle Scopes)</span>
                    <input
                      type="checkbox"
                      checked={adminDebug.debugEnabled}
                      onChange={(e) => adminDebug.setDebugEnabled(e.target.checked)}
                      className="cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                    <span>Waage Hex-Log &amp; BLE</span>
                    <input
                      type="checkbox"
                      checked={adminDebug.scaleDebugEnabled}
                      onChange={(e) => adminDebug.setScaleDebugEnabled(e.target.checked)}
                      className="cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                    <span>Speed-Weighing Pipeline</span>
                    <input
                      type="checkbox"
                      checked={adminDebug.weighingDebugEnabled}
                      onChange={(e) => adminDebug.setWeighingDebugEnabled(e.target.checked)}
                      className="cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* 3. 👥 Alle Nutzer anzeigen */}
              <button
                type="button"
                onClick={() => setShowAdminUsersView(prev => !prev)}
                className="w-full p-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm flex items-center justify-between shadow-md transition-all cursor-pointer"
              >
                <div className="flex items-center space-x-3">
                  <i className="fas fa-users text-lg"></i>
                  <span>Alle Nutzer anzeigen ({clerkUsers.length})</span>
                </div>
                <i className={`fas ${showAdminUsersView ? 'fa-chevron-up' : 'fa-chevron-down'} opacity-60`}></i>
              </button>

              {showAdminUsersView && (
                <div className={`p-4 rounded-2xl border ${darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-gray-50 border-gray-200'} space-y-3 text-xs animate-in fade-in`}>
                  <div className="flex justify-between items-center font-bold border-b pb-2 border-gray-500/20">
                    <span>Eingeloggt als:</span>
                    <span className="text-indigo-400">{user?.firstName || user?.emailAddresses?.[0]?.emailAddress || user?.username}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Benutzer ID:</span>
                    <span className="font-mono text-[10px] opacity-75">{supabaseUser?.id}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Rolle:</span>
                    <span className={`font-bold ${isAdmin ? 'text-red-500' : isTestUser ? 'text-cyan-400' : 'text-gray-400'}`}>
                      {isAdmin ? '👑 Admin' : isTestUser ? '🧪 Test (Vollzugriff)' : 'Spieler'}
                    </span>
                  </div>

                  {/* Registrierte Nutzer Liste */}
                  <div className="pt-2 border-t border-gray-500/20">
                    <div className="font-bold uppercase tracking-wider text-[11px] opacity-70 mb-2 flex justify-between items-center">
                      <span>Registrierte Nutzer</span>
                      <span className="text-[10px] font-mono opacity-80">{clerkUsers.length} gesamt</span>
                    </div>

                    {adminUsersLoading ? (
                      <div className="flex items-center justify-center py-4 space-x-2 opacity-60">
                        <i className="fas fa-spinner fa-spin"></i>
                        <span>Lade Nutzer...</span>
                      </div>
                    ) : adminUsersError ? (
                      <div className="text-red-400 text-xs py-2">
                        ❌ {adminUsersError}
                      </div>
                    ) : clerkUsers.length === 0 ? (
                      <div className="text-center py-3 opacity-60 text-xs">
                        Keine registrierten Nutzer gefunden.
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                        {clerkUsers.map(u => (
                          <div
                            key={u.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                              darkMode ? 'bg-slate-800/80 border-slate-700/60' : 'bg-white border-gray-200'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <PlayerAvatar
                                url={u.imageUrl}
                                name={u.name || u.username || 'Benutzer'}
                                className="w-8 h-8 shrink-0 shadow-sm"
                              />
                              <div className="min-w-0">
                                <div className="font-bold truncate text-xs flex items-center gap-1.5">
                                  <span>{u.name || u.username}</span>
                                  {isAdminRoleUser(u) && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-black border border-red-500/30">
                                      ADMIN
                                    </span>
                                  )}
                                  {isTestRoleUser(u) && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-black border border-cyan-500/30">
                                      TEST
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] opacity-60 truncate">
                                  {u.email || `@${u.username || 'user'}`}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-bold text-[11px] text-amber-400">
                                Lv. {u.level || 1}
                              </div>
                              <div className="text-[10px] opacity-60">
                                {u.xp || 0} XP
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAdminPanel(false)}
              className="w-full py-3.5 rounded-xl font-bold uppercase text-xs tracking-wider border border-gray-500/20 opacity-70 hover:opacity-100 cursor-pointer"
            >
              Schließen
            </button>
          </div>
        </div>
        </>
      )}

      {/* 🔐 AUTH MODAL (Anmelden / Registrieren) */}
      <AuthModal
        showAuthModal={showAuthModal}
        setShowAuthModal={setShowAuthModal}
        authMode={authMode}
        setAuthMode={setAuthMode}
        authEmailOrUsername={authEmailOrUsername}
        setAuthEmailOrUsername={setAuthEmailOrUsername}
        authPassword={authPassword}
        setAuthPassword={setAuthPassword}
        authUsername={authUsername}
        setAuthUsername={setAuthUsername}
        authError={authError}
        setAuthError={setAuthError}
        authSuccess={authSuccess}
        setAuthSuccess={setAuthSuccess}
        authSubmitLoading={authSubmitLoading}
        handleSignIn={handleSignIn}
        handleSignUp={handleSignUp}
        handleForgotPassword={handleForgotPassword}
        darkMode={darkMode}
      />

      {/* 👤 PROFIL MODAL */}
      <ProfileModal
        showProfileModal={showProfileModal}
        setShowProfileModal={setShowProfileModal}
        supabaseUser={supabaseUser}
        currentUserId={supabaseUser?.id}
        isGuest={!supabaseUser?.id}
        darkMode={darkMode}
        isAdmin={isAdmin}
        isTestUser={isTestUser}
        profileTab={profileTab}
        setProfileTab={setProfileTab}
        profileUsername={profileUsername}
        setProfileUsername={setProfileUsername}
        handleUsernameChange={handleUsernameChange}
        profileSaveState={profileSaveState}
        setProfileSaveState={setProfileSaveState}
        profileSaveMessage={profileSaveMessage}
        setProfileSaveMessage={setProfileSaveMessage}
        profileEmail={profileEmail}
        setProfileEmail={setProfileEmail}
        profileNewPw={profileNewPw}
        setProfileNewPw={setProfileNewPw}
        profileNewPwConfirm={profileNewPwConfirm}
        setProfileNewPwConfirm={setProfileNewPwConfirm}
        privacyState={privacyState}
        setPrivacyState={setPrivacyState}
        handleSavePrivacy={handleSavePrivacy}
        profileLoadingSection={profileLoadingSection}
        profileSaveMessageOld={profileSaveMessageOld}
        profileStats={profileStats}
        myGameData={myGameData}
        myAchievementsData={myAchievementsData}
        recordsSubTab={recordsSubTab}
        setRecordsSubTab={setRecordsSubTab}
        recordsSortBy={recordsSortBy}
        setRecordsSortBy={setRecordsSortBy}
        recordsSortDir={recordsSortDir}
        setRecordsSortDir={setRecordsSortDir}
        friends={friends}
        pendingRequests={pendingRequests}
        friendSearchQuery={friendSearchQuery}
        setFriendSearchQuery={setFriendSearchQuery}
        friendRequestError={friendRequestError}
        friendRequestSuccess={friendRequestSuccess}
        handleSendFriendRequest={handleSendFriendRequest}
        handleAcceptFriendRequest={handleAcceptFriendRequest}
        handleRejectFriendRequest={handleRejectFriendRequest}
        handleRemoveFriend={handleRemoveFriend}
        showDeleteProfileModal={showDeleteProfileModal}
        setShowDeleteProfileModal={setShowDeleteProfileModal}
        deleteProfileInput={deleteProfileInput}
        setDeleteProfileInput={setDeleteProfileInput}
        deletingProfile={deletingProfile}
        handleDeleteProfile={handleDeleteProfile}
        refreshUserData={refreshUserData}
        onSelectPlayer={(name) => {
          setSelectedPlayerForDetails(name);
          if (!recordsData) fetchRecords();
        }}
      />

      {/* 👥 FREUNDE MODAL */}
      <FriendsModal
        isOpen={showFriendsModal}
        onClose={() => setShowFriendsModal(false)}
        currentUserId={supabaseUser?.id}
        supabaseUser={supabaseUser}
        darkMode={darkMode}
        brandColor={BRAND_COLOR}
        isAdmin={isAdmin}
        onSelectPlayer={(name) => {
          setSelectedPlayerForDetails(name);
          if (!recordsData) fetchRecords();
        }}
      />

      {/* 🏆 ACHIEVEMENTS ADMIN MODAL */}
      <AdminAchievementsModal
        isOpen={showAdminAchievementsModal}
        onClose={() => setShowAdminAchievementsModal(false)}
        darkMode={darkMode}
        isAdmin={isAdmin}
        isTestUser={isTestUser}
      />

      {/* 🎖️ TITEL & LEVEL ADMIN MODAL */}
      <AdminTitlesModal
        isOpen={showAdminTitlesModal}
        onClose={() => setShowAdminTitlesModal(false)}
        darkMode={darkMode}
      />

      {/* 👋 WILLKOMMENS MODAL */}
      <WelcomeModal
        isOpen={showWelcomeModal}
        onClose={() => {
          if (supabaseUser?.id) {
            localStorage.setItem(`bundeswiega_welcome_seen_${supabaseUser.id}`, 'true');
          }
          setShowWelcomeModal(false);
        }}
        username={supabaseUser?.user_metadata?.username || profileUsername}
        darkMode={darkMode}
      />

      {/* ⭐ LEVEL UP MODAL */}
      <LevelUpModal
        isOpen={showLevelUpModal}
        onClose={() => {
          if (supabaseUser?.id) {
            localStorage.setItem(`bundeswiega_last_seen_level_${supabaseUser.id}`, String(levelUpData.newLevel || userLevel));
          }
          setShowLevelUpModal(false);
        }}
        newLevel={levelUpData.newLevel || userLevel}
        unlockedTitle={levelUpData.unlockedTitle || getTitleForLevel(levelUpData.newLevel || userLevel)}
        darkMode={darkMode}
      />

      {/* 🎖️ TITEL-FREISCHALTUNG TOAST */}
      <TitleUnlockToast
        unlockedTitle={unlockedTitleToast}
        onClose={() => setUnlockedTitleToast(null)}
        onEquip={handleEquipTitleFromToast}
        darkMode={darkMode}
      />

      {/* 📤 TEILEN MODAL */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        darkMode={darkMode}
      />

      {/* 📷 QR-CODE KAMERA SCANNER FÜR SPIELER-REGISTRIERUNG */}
      <QRScannerModal
        isOpen={showQrScanner}
        onClose={stopQrScanner}
        onScanSuccess={(decoded) => handleQrScan(decoded, scanningForPlayerId)}
        title="Spieler QR-Code scannen"
        description="Halte den QR-Code (Accountname oder Spieler u-ID) in den Kamera-Rahmen. Der Spieler wird bei Erkennung sofort automatisch eingetragen."
        darkMode={darkMode}
        externalErrorMessage={qrError}
      />

      {/* ✨ QR SCAN ERFOLGS-TOAST */}
      {qrSuccessToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[999] px-6 py-3.5 rounded-2xl bg-[#238183] text-white font-black text-sm shadow-2xl flex items-center space-x-2 border-2 border-white/40 animate-in slide-in-from-top-4 duration-300 pointer-events-none">
          <i className="fas fa-check-circle text-lg text-emerald-300"></i>
          <span>{qrSuccessToast}</span>
        </div>
      )}

      {/* 🔴 LIVE ZUSCHAUEN MODAL (FREUNDE LISTE AKTIVER SPIELE) */}
      <LiveGamesModal
        isOpen={showLiveGamesModal}
        onClose={() => setShowLiveGamesModal(false)}
        currentUserId={supabaseUser?.id || ''}
        isAdmin={isAdmin}
        isTestUser={isTestUser}
        onSelectGame={(selectedGame) => {
          setShowLiveGamesModal(false);
          setSpectatingGame(selectedGame);
        }}
        darkMode={darkMode}
        onOpenFriendsModal={() => {
          setProfileTab('freunde');
          setShowProfileModal(true);
        }}
        onSelectPlayer={(name) => {
          setSelectedPlayerForDetails(name);
          if (!recordsData) fetchRecords();
        }}
      />

      {/* ⏸️ SPIEL FORTSETZEN MODAL */}
      <ResumeGameModal
        isOpen={showResumeGameModal}
        onClose={() => setShowResumeGameModal(false)}
        games={resumableGames}
        loading={resumableLoading}
        onRefresh={() => { void refreshResumableGames(); }}
        darkMode={darkMode}
        accessToken={accessTokenRef.current}
        onResumeConfirmed={(res) => {
          setShowResumeGameModal(false);
          setShowLiveGamesModal(false);

          // 1v1: über den bestehenden maskierten DuelModeModal-Ablauf öffnen
          if (res.isDuel) {
            setDuelAutoResumeId(res.gameId);
            setShowDuelModal(true);
            return;
          }

          const g = res.game;
          if (!g) return;
          const gd = (g.game_data && typeof g.game_data === 'object') ? g.game_data : {};
          const restoredPlayers = Array.isArray(g.players) ? g.players : [];
          const restoredRounds = Array.isArray(gd.rounds) ? gd.rounds : [];
          const restoredTeams = Array.isArray(gd.teams) ? gd.teams : [];

          // 1. Standard / gemeinsame Basis
          lastSyncedActivePayloadRef.current = '';
          liveSyncDiscreteSigRef.current = '';
          setActiveGameId(g.id);
          setPlayers(restoredPlayers);
          setRounds(restoredRounds);
          setCurrentRoundResults(gd.currentRoundResults && typeof gd.currentRoundResults === 'object' ? gd.currentRoundResults : {});
          setCurrentRoundWeightSources(gd.currentRoundWeightSources && typeof gd.currentRoundWeightSources === 'object' ? gd.currentRoundWeightSources : {});
          setAnnouncingPlayerIndex(typeof gd.announcingPlayerIndex === 'number' ? gd.announcingPlayerIndex : 0);
          setNextTargetInput(typeof gd.nextTargetInput === 'string' ? gd.nextTargetInput : '');
          setIsShortMode(Boolean(gd.isShortMode));
          setFinalTriggered(Boolean(gd.finalTriggered));
          setPlayerAccountLinks(gd.playerAccountLinks && typeof gd.playerAccountLinks === 'object' ? gd.playerAccountLinks : {});
          setResultsSaved(false);
          setShowSummary(false);
          setShowAchievements(false);
          setShowStartPlayerModal(false);

          // 2. Teamwiegen
          setTeams(restoredTeams);
          setCurrentRoundTargets(gd.currentRoundTargets && typeof gd.currentRoundTargets === 'object' ? gd.currentRoundTargets : {});
          setTeamStepIndex(typeof gd.teamStepIndex === 'number' ? gd.teamStepIndex : 0);
          setTeamMemberAccountLinks(gd.teamMemberAccountLinks && typeof gd.teamMemberAccountLinks === 'object' ? gd.teamMemberAccountLinks : {});

          // 3. Turnier (zuletzt)
          const hasTournament = Boolean(gd.tournamentMode || gd.activeTournamentTable || (gd.selectedTournamentName && gd.activeTournamentTableId));
          setTournamentMode(Boolean(gd.tournamentMode));
          setActiveTournamentTable(gd.activeTournamentTable || null);
          setSelectedTournamentName(gd.selectedTournamentName || gd.activeTournamentTable?.tournamentName || null);
          setActiveTournamentTableId(gd.activeTournamentTableId || gd.activeTournamentTable?.tableId || null);
          if (hasTournament) {
            setTournamentTableSaved(false);
          }

          // Spielphase exakt wiederherstellen (mit sicherem Fallback für alte Zeilen ohne gameState)
          const allowedStates: GameState[] = [
            GameState.ROUND_TARGET,
            GameState.GAMEPLAY,
            GameState.FINAL_ROUND_TARGETS,
            GameState.FINAL_ROUND_RESULTS,
            GameState.TEAM_ROUND_TARGET,
            GameState.TEAM_GAMEPLAY,
          ];
          const storedState = gd.gameState as GameState | undefined;
          if (storedState && allowedStates.includes(storedState)) {
            setGameState(storedState);
          } else if (restoredTeams.length > 0) {
            const lastR = restoredRounds[restoredRounds.length - 1];
            const incomplete = lastR && (!lastR.results || Object.keys(lastR.results).length < restoredPlayers.length);
            setGameState(incomplete ? GameState.TEAM_GAMEPLAY : GameState.TEAM_ROUND_TARGET);
          } else {
            const lastR = restoredRounds[restoredRounds.length - 1];
            if (lastR?.isFinal) {
              setGameState(GameState.FINAL_ROUND_RESULTS);
            } else {
              const incomplete = lastR && (!lastR.results || Object.keys(lastR.results).length < restoredPlayers.length);
              setGameState(incomplete ? GameState.GAMEPLAY : GameState.ROUND_TARGET);
            }
          }
        }}
      />

      {/* ⚔️ 1-GEGEN-1 LIVE-DUELL MODAL */}
      <DuelModeModal
        isOpen={showDuelModal}
        onClose={() => {
          setShowDuelModal(false);
          setDuelAutoResumeId(null);
          if (isSignedIn && supabaseUser?.id && gameState === GameState.START) {
            void refreshResumableGames();
          }
        }}
        supabaseUser={supabaseUser}
        darkMode={darkMode}
        scale={scale}
        autoResumeGameId={duelAutoResumeId}
        onAutoResumeHandled={() => setDuelAutoResumeId(null)}
        onOpenAuthModal={() => {
          setAuthMode('login');
          setAuthError(null);
          setShowAuthModal(true);
        }}
        onGameFinished={() => {
          fetchRecords();
          if (supabaseUser?.id) {
            loadProfileStats(supabaseUser.id);
            void refreshResumableGames();
          }
        }}
      />

      {/* 🎉 LIVE-EMOJI OVERLAY FÜR AKTIVE SPIELER (wenn nicht im Spectator-Modus und lokal aktiviert) */}
      {activeGameId && gameState !== GameState.START && !spectatingGame && emojisEnabled && (
        <LiveEmojiOverlay
          reactions={inGameEmojiReactions}
          onComplete={removeInGameEmojiReaction}
        />
      )}

      {/* 👁️ LIVE ZUSCHAUER VOLLBILD-ANSICHT */}
      {spectatingGame && (
        <div className="fixed inset-0 z-20 overflow-y-auto overscroll-contain pb-safe bg-transparent">
          <SpectatorView
            initialGame={spectatingGame}
            currentUser={{
              id: supabaseUser?.id || '',
              username: supabaseUser?.user_metadata?.username || 'Zuschauer',
              avatarUrl: supabaseUser?.user_metadata?.avatar_url,
              title: userTitle
            }}
            onClose={() => setSpectatingGame(null)}
            darkMode={darkMode}
            accessToken={supabaseSession?.access_token}
            isAdmin={isAdmin}
            friendIds={friends.map(f => f.id)}
          />
        </div>
      )}

      {/* ⚔️ WORLD OF WIEGEN INFO MODAL */}
      <WorldOfWiegenInfoModal
        isOpen={showWorldOfWiegenInfo}
        onClose={() => setShowWorldOfWiegenInfo(false)}
        darkMode={darkMode}
      />

      {/* ⚔️ WORLD OF WIEGEN NOTIFICATION BANNER / QUEST POPUP / EFFECT UNLOCK */}
      <WorldOfWiegenNotificationBanner
        pendingQuestPlayer={pendingQuestChoicePlayer}
        pendingQuest={pendingNewQuest}
        pendingEffect={pendingEffectUnlock}
        allPlayers={players}
        onSelectDifficultyForPlayer={handleSelectQuestDifficulty}
        onConfirmRevealedQuest={handleConfirmRevealedQuest}
        onDismissQuest={() => {
          setPendingNewQuest(null);
          setPendingQuestChoicePlayer(null);
        }}
        onAcceptQuestWithPool={(questId, chosenPool) => {
          setActiveQuests(prev =>
            prev.map(q => (q.id === questId ? { ...q, pool: chosenPool } : q))
          );
          setPendingNewQuest(null);
        }}
        onDismissEffect={() => setPendingEffectUnlock(null)}
        onUpdateActiveEffect={handleUpdatePendingEffect}
        onUpdatePendingQuestTarget={handleUpdatePendingQuestTarget}
        darkMode={darkMode}
      />

      {/* ⚔️ WORLD OF WIEGEN QUESTLOG MODAL */}
      <WorldOfWiegenQuestlogModal
        isOpen={showWorldOfWiegenQuestlog}
        onClose={() => setShowWorldOfWiegenQuestlog(false)}
        activeQuests={activeQuests}
        activeEffects={activeEffects}
        pool={worldOfWiegenPool}
        currentRound={rounds.length}
        darkMode={darkMode}
        onOpenMinigame={(type) => setActiveMinigame(type)}
        onToggleQuestPool={(questId, newPool) => {
          setActiveQuests(prev =>
            prev.map(q => (q.id === questId ? { ...q, pool: newPool } : q))
          );
        }}
      />

      {/* ⚔️ WORLD OF WIEGEN MINIGAMES MODAL (E07 / E10) */}
      {activeMinigame && (
        <WorldOfWiegenMinigamesModal
          isOpen={!!activeMinigame}
          onClose={() => setActiveMinigame(null)}
          minigameType={activeMinigame}
          players={players}
          darkMode={darkMode}
        />
      )}

      {/* ⚔️ WORLD OF WIEGEN ADMIN VIEW */}
      <AdminWorldOfWiegenView
        isOpen={showAdminWorldOfWiegen}
        onClose={() => setShowAdminWorldOfWiegen(false)}
        darkMode={darkMode}
        isAdmin={isAdmin}
        isTestUser={isTestUser}
        canUseOverrides={canUseWowOverrides}
        forcedQuestId={wowDebugOverrides.forcedQuestId}
        forcedEffectCode={wowDebugOverrides.forcedEffectCode}
        onChangeForcedQuest={(questId) =>
          setWowDebugOverrides(prev => ({ ...prev, forcedQuestId: questId }))
        }
        onChangeForcedEffect={(effectCode) =>
          setWowDebugOverrides(prev => ({ ...prev, forcedEffectCode: effectCode }))
        }
        onResetOverrides={() =>
          setWowDebugOverrides({ forcedQuestId: null, forcedEffectCode: null })
        }
      />

      {/* 🔔 PUSH-BENACHRICHTIGUNGEN MODAL (für Gäste & eingeloggte Nutzer) */}
      {showPushModal && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[40] bg-black/70 backdrop-blur-sm animate-in fade-in" />
          <div className="fixed inset-0 z-[950] flex items-center justify-center p-4 animate-in fade-in">
            <div className={`bw-modal-surface w-full max-w-md rounded-3xl p-6 shadow-2xl border space-y-4 ${darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
              <PushNotificationPanel
                userId={supabaseUser?.id || null}
                darkMode={darkMode}
                compact={true}
              />
              <button
                type="button"
                onClick={() => setShowPushModal(false)}
                className={`w-full py-3 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer ${darkMode ? 'bg-slate-800 hover:bg-slate-700 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-800'}`}
              >
                Schließen
              </button>
            </div>
          </div>
        </>
      )}

    </div>
    </>
    </StandardPodiumProvider>
  );
}

export default App;
