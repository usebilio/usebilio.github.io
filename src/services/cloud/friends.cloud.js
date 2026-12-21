import { STORAGE_KEYS, readJson, writeJson, onStorageMutated } from '../storage/storage.service.js';
import { state, activeFormatKey } from '../../lib/state/store.js';
import { MONTHS, tr } from '../i18n.service.js';
import { getAllMatches, isDemoMode, upsertMatchBySharedId } from '../../lib/data/matches.repository.js';
import {
  registeredDecks,
  deckDisplayName,
  getDeckCommanderInfo,
  getDeckColorIdentity
} from '../../lib/decks/deck-style.service.js';
import { cloudState, getCloudRuntime, onCloudAuthChange, notifyCloudUi } from './firebase.service.js';

const FC_CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

let fcInitialized = false;
let fcUnsubFriendships = null;
let fcUnsubInvites = null;
let fcProfileSyncTimer = null;

function fcLoadPrefs() {
  const raw = readJson(STORAGE_KEYS.FRIENDS_PREFS, null);
  return {
    shareDecks: raw && typeof raw.shareDecks === 'boolean' ? raw.shareDecks : true,
    friendCode: raw && typeof raw.friendCode === 'string' ? raw.friendCode.trim().toUpperCase() : ''
  };
}

function fcSavePrefs(prefs) {
  writeJson(STORAGE_KEYS.FRIENDS_PREFS, {
    shareDecks: Boolean(prefs.shareDecks),
    friendCode: String(prefs.friendCode || '').trim().toUpperCase()
  }, { silent: true });
}

const fcPrefs = fcLoadPrefs();

export const friendsState = {
  ready: false,
  loading: false,
  myProfile: null, // { uid, displayName, photoURL, friendCode, shareDecks, decks }
  shareDecks: fcPrefs.shareDecks,
  myCode: fcPrefs.friendCode,
  friendships: [], // [{ id, users, requesterUid, otherUid, status, createdAtIso }]
  profilesByUid: {}, // { [uid]: { uid, displayName, photoURL, friendCode, shareDecks, decks } }
  matchInvites: [], // pending incoming invites [{ id, sharedMatchId, kind, fromUid, fromName, fromPhoto, toUid, status, format, match, summary, createdAtIso }]
  inviteDeckSelections: {}, // { [inviteId]: string } — recipient's chosen deckKey | '__borrowed__' | '__new__'
  busyAction: '', // '' | 'lookup' | 'request' | 'accept' | 'invite'
  lookupResult: null, // { status: 'found'|'not_found'|'self'|'already_friend'|'pending'|'error', code, profile?, error? }
  inviteCardCode: '', // pending ?add=CODE from URL
  inviteCardProfile: null,
  inviteCardPairId: '',
  inviteCardStatus: '' // '' | 'loading' | 'ready' | 'needs_login' | 'sent' | 'incoming_pending' | 'already_friend' | 'self' | 'not_found' | 'error'
};

const PENDING_INVITE_STORAGE_KEY = 'bilio_pending_invite_code_v1';

function fcReadPendingInviteCode() {
  try {
    return fcNormalizeCode(sessionStorage.getItem(PENDING_INVITE_STORAGE_KEY) || localStorage.getItem(PENDING_INVITE_STORAGE_KEY) || '');
  } catch (_) {
    return '';
  }
}

function fcWritePendingInviteCode(code) {
  const clean = fcNormalizeCode(code);
  try {
    if (clean) {
      sessionStorage.setItem(PENDING_INVITE_STORAGE_KEY, clean);
      localStorage.setItem(PENDING_INVITE_STORAGE_KEY, clean);
    } else {
      sessionStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
      localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
    }
  } catch (_) {}
}

export function fcNormalizeCode(raw) {
  let s = String(raw || '').trim();
  const urlMatch = s.match(/[?&#](?:add|amigo|friend)=([A-Za-z0-9-]{4,20})/i);
  if (urlMatch) s = urlMatch[1];
  return s
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
}

export function fcPairId(uidA, uidB) {
  const a = String(uidA || '').trim();
  const b = String(uidB || '').trim();
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export function generateSharedMatchId() {
  return `sm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function fcBuildCandidateCode(displayName) {
  const ascii = String(displayName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const prefix = (ascii.slice(0, 3) || 'BIL').padEnd(3, 'X');
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += FC_CODE_CHARS[Math.floor(Math.random() * FC_CODE_CHARS.length)];
  }
  return `${prefix}-${suffix}`;
}

function fcCurrentDisplayName() {
  const fromState = String(state.playerName || '').trim();
  if (fromState) return fromState.slice(0, 60);
  const fromGoogle = cloudState.user && cloudState.user.displayName ? String(cloudState.user.displayName).trim() : '';
  if (fromGoogle) return fromGoogle.split(' ')[0].slice(0, 60);
  return 'Planeswalker';
}

function fcBuildMyPublicDecks() {
  if (!friendsState.shareDecks) return [];
  const seen = new Set();
  const out = [];

  const pushDeck = (rawKey, fmtKey) => {
    const cleanKey = String(rawKey || '').trim();
    if (!cleanKey) return;
    if (/\((?:emprestado|borrowed)\)/i.test(cleanKey)) return;
    const safeFmt = String(fmtKey || 'commander').trim() || 'commander';
    const dedup = `${safeFmt}::${cleanKey.toLowerCase()}`;
    if (seen.has(dedup)) return;
    seen.add(dedup);

    const cmdInfo = getDeckCommanderInfo(cleanKey);
    const colors = getDeckColorIdentity(cleanKey);
    const disp = deckDisplayName(cleanKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim();
    out.push({
      name: disp.slice(0, 120),
      commander: String((cmdInfo && cmdInfo.cmd1) || disp).slice(0, 120),
      partner: String((cmdInfo && cmdInfo.partner && cmdInfo.cmd2) ? cmdInfo.cmd2 : '').slice(0, 120),
      colors: Array.isArray(colors) ? colors.slice(0, 5) : [],
      format: safeFmt.slice(0, 32)
    });
  };

  for (const reg of registeredDecks) {
    if (reg && reg.deck) pushDeck(reg.deck, reg.format || 'commander');
  }
  if (!isDemoMode()) {
    for (const m of getAllMatches()) {
      if (!m || m.isDemo || m.borrowed || !m.deck) continue;
      pushDeck(m.deck, m.format || 'commander');
    }
  }

  return out
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 80);
}

function fcTimestampToIso(ts) {
  if (!ts) return '';
  if (typeof ts.toDate === 'function') {
    try { return ts.toDate().toISOString(); } catch (_) { return ''; }
  }
  if (typeof ts === 'string') return ts;
  return '';
}

function fcFormatOppSummary(opps, res) {
  const filled = (Array.isArray(opps) ? opps : []).filter(o => (o.cmd || '').trim() || (o.player || '').trim());
  const items = filled.map(o => {
    const cmd = (o.cmd || '').trim() || 'Desconhecido';
    const pl = (o.player || '').trim();
    const isWin = res === 'D' && Boolean(o.winner);
    const isConc = Boolean(o.conceded) && !isWin;
    const tag = isWin ? 'VENCEDOR' : (isConc ? 'Concedeu' : '');
    if (pl) return `${cmd} (${pl}${tag ? ` - ${tag}` : ''})`;
    if (tag) return `${cmd} (${tag})`;
    return cmd;
  });
  if (items.length <= 1) return items[0] || '';
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

export function buildFriendInviteUrl(code = friendsState.myCode) {
  const clean = fcNormalizeCode(code);
  if (!clean) return 'https://usebilio.github.io/';
  const base = (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol) && !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname))
    ? `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/i, '')}`
    : 'https://usebilio.github.io/';
  const sep = base.endsWith('/') ? '' : '/';
  return `${base}${sep}?add=${encodeURIComponent(clean)}`;
}

function fcDetectUrlInviteCode() {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search || '');
    const hashStr = String(window.location.hash || '');
    const hashMatch = hashStr.match(/^#(?:add|amigo|friend)=([A-Za-z0-9-]{4,20})$/i);
    const rawFromUrl = params.get('add') || params.get('amigo') || params.get('friend') || (hashMatch ? hashMatch[1] : '');
    const fromUrl = fcNormalizeCode(rawFromUrl);
    const clean = fromUrl.length >= 5 ? fromUrl : fcReadPendingInviteCode();

    if (clean.length >= 5) {
      friendsState.inviteCardCode = clean;
      state.pendingInviteCode = clean;
      friendsState.inviteCardStatus = cloudState.user ? 'loading' : 'needs_login';
      fcWritePendingInviteCode(clean);

      // Keep URL clean while persisting pending code across Google sign-in redirects
      if (fromUrl.length >= 5) {
        params.delete('add');
        params.delete('amigo');
        params.delete('friend');
        const nextQs = params.toString();
        const nextHash = hashMatch ? '' : hashStr;
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${nextHash}`;
        window.history.replaceState({}, '', nextUrl);
      }
      return clean;
    }
  } catch (_) {}
  return '';
}

export async function openFriendInviteLinkCard(rawCodeOrUrl) {
  const clean = fcNormalizeCode(rawCodeOrUrl);
  if (clean.length < 5) return false;
  friendsState.inviteCardCode = clean;
  friendsState.inviteCardProfile = null;
  friendsState.inviteCardPairId = '';
  state.pendingInviteCode = clean;
  fcWritePendingInviteCode(clean);
  if (!cloudState.user) {
    friendsState.inviteCardStatus = 'needs_login';
    notifyCloudUi();
    return true;
  }
  await fcHydrateInviteLinkCard();
  return true;
}

function fcResetSignedOutState() {
  if (fcUnsubFriendships) {
    try { fcUnsubFriendships(); } catch (_) {}
    fcUnsubFriendships = null;
  }
  if (fcUnsubInvites) {
    try { fcUnsubInvites(); } catch (_) {}
    fcUnsubInvites = null;
  }
  clearTimeout(fcProfileSyncTimer);
  friendsState.ready = false;
  friendsState.loading = false;
  friendsState.myProfile = null;
  friendsState.friendships = [];
  friendsState.profilesByUid = {};
  friendsState.matchInvites = [];
  friendsState.inviteDeckSelections = {};
  friendsState.lookupResult = null;
  if (friendsState.inviteCardCode) {
    friendsState.inviteCardStatus = 'needs_login';
    friendsState.inviteCardProfile = null;
  }
  notifyCloudUi();
}

async function fcFetchPublicProfile(uid, { force = false } = {}) {
  const safeUid = String(uid || '').trim();
  if (!safeUid) return null;
  if (!force && friendsState.profilesByUid[safeUid]) {
    return friendsState.profilesByUid[safeUid];
  }
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return null;
  try {
    const { fsMod } = await loadSdk();
    const snap = await fsMod.getDoc(fsMod.doc(db, 'publicProfiles', safeUid));
    if (!snap.exists()) return null;
    const d = snap.data() || {};
    const prof = {
      uid: safeUid,
      displayName: String(d.displayName || 'Planeswalker').slice(0, 60),
      photoURL: String(d.photoURL || '').slice(0, 500),
      friendCode: fcNormalizeCode(d.friendCode || ''),
      shareDecks: Boolean(d.shareDecks),
      decks: Array.isArray(d.decks) ? d.decks : []
    };
    friendsState.profilesByUid[safeUid] = prof;
    return prof;
  } catch (_) {
    return null;
  }
}

export async function refreshFriendProfiles() {
  const uids = Array.from(new Set(friendsState.friendships.map(f => f.otherUid).filter(Boolean)));
  await Promise.all(uids.map(uid => fcFetchPublicProfile(uid, { force: true })));
  notifyCloudUi();
}

async function fcEnsureProfileAndCode(user) {
  const { db, loadSdk } = getCloudRuntime();
  if (!db || !user || !user.uid) return null;
  const { fsMod } = await loadSdk();
  const profRef = fsMod.doc(db, 'publicProfiles', user.uid);
  let friendCode = '';
  let shareDecks = friendsState.shareDecks;

  try {
    const existing = await fsMod.getDoc(profRef);
    if (existing.exists()) {
      const d = existing.data() || {};
      if (d.friendCode) friendCode = fcNormalizeCode(d.friendCode);
      if (typeof d.shareDecks === 'boolean') {
        shareDecks = d.shareDecks;
        friendsState.shareDecks = shareDecks;
      }
    }
  } catch (_) {}

  const displayName = fcCurrentDisplayName();

  // Claim a unique friendCode if the user does not have one yet
  if (!friendCode) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = fcBuildCandidateCode(displayName);
      const codeRef = fsMod.doc(db, 'friendCodes', candidate);
      try {
        const snap = await fsMod.getDoc(codeRef);
        if (snap.exists()) {
          const data = snap.data() || {};
          if (data.uid === user.uid) {
            friendCode = candidate;
            break;
          }
          continue;
        }
        await fsMod.setDoc(codeRef, {
          uid: user.uid,
          code: candidate,
          createdAt: fsMod.serverTimestamp()
        });
        friendCode = candidate;
        break;
      } catch (_) {
        continue;
      }
    }
  }

  if (!friendCode) return null;

  friendsState.myCode = friendCode;
  fcSavePrefs({ shareDecks, friendCode });

  const decks = fcBuildMyPublicDecks();
  const payload = {
    uid: user.uid,
    displayName,
    photoURL: String(user.photoURL || '').slice(0, 500),
    friendCode,
    shareDecks: Boolean(shareDecks),
    decks,
    updatedAt: fsMod.serverTimestamp()
  };

  try {
    await fsMod.setDoc(profRef, payload);
    friendsState.myProfile = {
      uid: user.uid,
      displayName,
      photoURL: payload.photoURL,
      friendCode,
      shareDecks: payload.shareDecks,
      decks
    };
    friendsState.profilesByUid[user.uid] = friendsState.myProfile;
  } catch (err) {
    console.warn('[Bilio Friends] publicProfile sync skipped:', err && err.code ? err.code : err);
  }
  return friendsState.myProfile;
}

export function scheduleMyPublicProfileSync() {
  if (!cloudState.user) return;
  clearTimeout(fcProfileSyncTimer);
  fcProfileSyncTimer = setTimeout(() => {
    if (cloudState.user) {
      fcEnsureProfileAndCode(cloudState.user).then(() => notifyCloudUi());
    }
  }, 1200);
}

async function fcSubscribeUserFriends(user) {
  const { db, loadSdk } = getCloudRuntime();
  if (!db || !user || !user.uid) return;
  const { fsMod } = await loadSdk();

  friendsState.loading = true;
  notifyCloudUi();

  await fcEnsureProfileAndCode(user);

  // 1. Subscribe to friendships (pending + accepted)
  if (fcUnsubFriendships) {
    try { fcUnsubFriendships(); } catch (_) {}
    fcUnsubFriendships = null;
  }
  const fQuery = fsMod.query(
    fsMod.collection(db, 'friendships'),
    fsMod.where('users', 'array-contains', user.uid)
  );
  fcUnsubFriendships = fsMod.onSnapshot(
    fQuery,
    async snap => {
      const list = [];
      const toFetch = [];
      snap.forEach(docSnap => {
        const d = docSnap.data() || {};
        const users = Array.isArray(d.users) ? d.users : [];
        const otherUid = users.find(u => u && u !== user.uid) || '';
        if (!otherUid) return;
        list.push({
          id: docSnap.id,
          users,
          requesterUid: String(d.requesterUid || ''),
          otherUid,
          status: d.status === 'accepted' ? 'accepted' : 'pending',
          createdAtIso: fcTimestampToIso(d.createdAt)
        });
        if (!friendsState.profilesByUid[otherUid]) toFetch.push(otherUid);
      });
      friendsState.friendships = list;
      friendsState.ready = true;
      friendsState.loading = false;
      notifyCloudUi();
      if (toFetch.length) {
        await Promise.all(toFetch.map(uid => fcFetchPublicProfile(uid)));
        notifyCloudUi();
      }
      if (friendsState.inviteCardCode) {
        fcHydrateInviteLinkCard();
      }
    },
    err => {
      console.warn('[Bilio Friends] friendships listener error:', err && err.code ? err.code : err);
      friendsState.loading = false;
      notifyCloudUi();
    }
  );

  // 2. Subscribe to incoming match invites
  if (fcUnsubInvites) {
    try { fcUnsubInvites(); } catch (_) {}
    fcUnsubInvites = null;
  }
  const iQuery = fsMod.query(
    fsMod.collection(db, 'matchInvites'),
    fsMod.where('toUid', '==', user.uid)
  );
  fcUnsubInvites = fsMod.onSnapshot(
    iQuery,
    snap => {
      const invites = [];
      snap.forEach(docSnap => {
        const d = docSnap.data() || {};
        if (d.status !== 'pending') return;
        invites.push({
          id: docSnap.id,
          sharedMatchId: String(d.sharedMatchId || ''),
          kind: d.kind === 'update' ? 'update' : 'new',
          fromUid: String(d.fromUid || ''),
          fromName: String(d.fromName || 'Amigo'),
          fromPhoto: String(d.fromPhoto || ''),
          toUid: String(d.toUid || ''),
          status: 'pending',
          format: String(d.format || 'commander'),
          match: (d.match && typeof d.match === 'object') ? d.match : {},
          summary: String(d.summary || ''),
          createdAtIso: fcTimestampToIso(d.createdAt)
        });
      });
      invites.sort((a, b) => String(b.createdAtIso).localeCompare(String(a.createdAtIso)));
      friendsState.matchInvites = invites;
      notifyCloudUi();
    },
    err => {
      console.warn('[Bilio Friends] matchInvites listener error:', err && err.code ? err.code : err);
    }
  );

  if (friendsState.inviteCardCode) {
    fcHydrateInviteLinkCard();
  }
}

async function fcHydrateInviteLinkCard() {
  const code = fcNormalizeCode(friendsState.inviteCardCode);
  if (!code) return;
  if (!cloudState.user) {
    friendsState.inviteCardStatus = 'needs_login';
    friendsState.inviteCardProfile = null;
    friendsState.inviteCardPairId = '';
    notifyCloudUi();
    return;
  }
  friendsState.inviteCardStatus = 'loading';
  notifyCloudUi();
  const res = await lookupFriendByCode(code);
  friendsState.inviteCardProfile = res.profile || null;
  friendsState.inviteCardPairId = res.pairId || '';
  if (res.status === 'found') {
    friendsState.inviteCardStatus = 'ready';
  } else if (res.status === 'already_friend') {
    friendsState.inviteCardStatus = 'already_friend';
  } else if (res.status === 'pending') {
    const isIncoming = Boolean(res.requesterUid && cloudState.user && res.requesterUid !== cloudState.user.uid);
    friendsState.inviteCardStatus = isIncoming ? 'incoming_pending' : 'sent';
  } else if (res.status === 'self') {
    friendsState.inviteCardStatus = 'self';
  } else if (res.status === 'not_found') {
    friendsState.inviteCardStatus = 'not_found';
  } else {
    friendsState.inviteCardStatus = 'error';
  }
  notifyCloudUi();
}

export function dismissInviteLinkCard() {
  friendsState.inviteCardCode = '';
  friendsState.inviteCardProfile = null;
  friendsState.inviteCardPairId = '';
  friendsState.inviteCardStatus = '';
  state.pendingInviteCode = '';
  fcWritePendingInviteCode('');
  notifyCloudUi();
}

export function initFriendsCloud() {
  if (fcInitialized) return;
  fcInitialized = true;
  fcDetectUrlInviteCode();

  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => {
      const found = fcDetectUrlInviteCode();
      if (found) {
        if (cloudState.user) fcHydrateInviteLinkCard();
        else notifyCloudUi();
      }
    });
  }

  onCloudAuthChange(user => {
    if (user && user.uid) {
      fcSubscribeUserFriends(user);
    } else {
      fcResetSignedOutState();
    }
  });

  onStorageMutated(() => {
    if (cloudState.user) scheduleMyPublicProfileSync();
  });
}

export function getAcceptedFriends() {
  return friendsState.friendships
    .filter(f => f.status === 'accepted')
    .map(f => {
      const prof = friendsState.profilesByUid[f.otherUid] || {
        uid: f.otherUid,
        displayName: 'Amigo Bilio',
        photoURL: '',
        friendCode: '',
        shareDecks: false,
        decks: []
      };
      return { ...prof, pairId: f.id, friendship: f };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
}

export function getPendingFriendRequests() {
  const myUid = cloudState.user ? cloudState.user.uid : '';
  const incoming = [];
  const outgoing = [];
  for (const f of friendsState.friendships) {
    if (f.status !== 'pending') continue;
    const prof = friendsState.profilesByUid[f.otherUid] || {
      uid: f.otherUid,
      displayName: 'Planeswalker',
      photoURL: '',
      friendCode: '',
      shareDecks: false,
      decks: []
    };
    const item = { ...prof, pairId: f.id, friendship: f };
    if (f.requesterUid === myUid) outgoing.push(item);
    else incoming.push(item);
  }
  return { incoming, outgoing };
}

export function getPendingMatchInvites() {
  return friendsState.matchInvites.slice();
}

export function getTotalFriendsBadgeCount() {
  if (!cloudState.user) return 0;
  const { incoming } = getPendingFriendRequests();
  return incoming.length + friendsState.matchInvites.length;
}

export function getFriendByUid(uid) {
  if (!uid) return null;
  return getAcceptedFriends().find(f => f.uid === uid) || null;
}

export function resolveFriendByUidOrName(uid, playerName = '') {
  if (uid) {
    const byUid = getFriendByUid(uid);
    if (byUid) return byUid;
  }
  const cleanName = String(playerName || '').trim().toLowerCase();
  if (!cleanName) return null;
  return getAcceptedFriends().find(f => String(f.displayName || '').trim().toLowerCase() === cleanName) || null;
}

export function getFriendDecksForFormat(uid, fmtKey = activeFormatKey) {
  const friend = getFriendByUid(uid);
  if (!friend || !friend.shareDecks || !Array.isArray(friend.decks)) return [];
  const safeFmt = String(fmtKey || 'commander');
  return friend.decks
    .filter(d => (d.format || 'commander') === safeFmt)
    .slice()
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
}

export async function setShareDecksPref(nextVal) {
  friendsState.shareDecks = Boolean(nextVal);
  fcSavePrefs({ shareDecks: friendsState.shareDecks, friendCode: friendsState.myCode });
  notifyCloudUi();
  if (cloudState.user) {
    await fcEnsureProfileAndCode(cloudState.user);
    notifyCloudUi();
  }
}

export async function lookupFriendByCode(rawCode) {
  const code = fcNormalizeCode(rawCode);
  if (!cloudState.user) return { status: 'error', code, error: 'not_signed_in' };
  if (code.length < 5) return { status: 'not_found', code };

  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { status: 'error', code, error: 'no_db' };

  try {
    const { fsMod } = await loadSdk();
    const codeSnap = await fsMod.getDoc(fsMod.doc(db, 'friendCodes', code));
    if (!codeSnap.exists()) {
      return { status: 'not_found', code };
    }
    const targetUid = String((codeSnap.data() || {}).uid || '');
    if (!targetUid) return { status: 'not_found', code };
    if (targetUid === cloudState.user.uid) {
      return { status: 'self', code, profile: friendsState.myProfile };
    }

    const profile = await fcFetchPublicProfile(targetUid, { force: true });
    if (!profile) return { status: 'not_found', code };

    const existing = friendsState.friendships.find(f => f.otherUid === targetUid);
    if (existing) {
      return {
        status: existing.status === 'accepted' ? 'already_friend' : 'pending',
        code,
        profile,
        pairId: existing.id,
        requesterUid: existing.requesterUid
      };
    }

    return { status: 'found', code, profile };
  } catch (err) {
    return { status: 'error', code, error: err && err.code ? String(err.code) : 'lookup_failed' };
  }
}

export async function sendFriendRequestByUid(targetUid) {
  if (!cloudState.user || !targetUid || targetUid === cloudState.user.uid) {
    return { ok: false, reason: 'invalid' };
  }
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };

  const myUid = cloudState.user.uid;
  const users = myUid < targetUid ? [myUid, targetUid] : [targetUid, myUid];
  const pairId = `${users[0]}_${users[1]}`;

  try {
    const { fsMod } = await loadSdk();
    await fsMod.setDoc(fsMod.doc(db, 'friendships', pairId), {
      users,
      requesterUid: myUid,
      status: 'pending',
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    });
    return { ok: true, pairId };
  } catch (err) {
    return { ok: false, reason: err && err.code ? String(err.code) : 'request_failed' };
  }
}

export async function sendFriendRequestByCode(rawCode) {
  friendsState.busyAction = 'lookup';
  friendsState.lookupResult = null;
  notifyCloudUi();
  const res = await lookupFriendByCode(rawCode);
  friendsState.lookupResult = res;
  if (res.status === 'found' && res.profile && res.profile.uid) {
    const sendRes = await sendFriendRequestByUid(res.profile.uid);
    if (sendRes.ok) {
      friendsState.lookupResult = { ...res, status: 'sent' };
    } else {
      friendsState.lookupResult = { ...res, status: 'error', error: sendRes.reason };
    }
  }
  friendsState.busyAction = '';
  notifyCloudUi();
  return friendsState.lookupResult;
}

export async function acceptFriendRequest(pairId) {
  if (!cloudState.user || !pairId) return { ok: false, reason: 'invalid' };
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };
  try {
    const { fsMod } = await loadSdk();
    await fsMod.updateDoc(fsMod.doc(db, 'friendships', pairId), {
      status: 'accepted',
      updatedAt: fsMod.serverTimestamp()
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err && err.code ? String(err.code) : 'accept_failed' };
  }
}

export async function removeOrDeclineFriendship(pairId) {
  if (!cloudState.user || !pairId) return { ok: false, reason: 'invalid' };
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };
  try {
    const { fsMod } = await loadSdk();
    await fsMod.deleteDoc(fsMod.doc(db, 'friendships', pairId));
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err && err.code ? String(err.code) : 'delete_failed' };
  }
}

export function buildFriendPerspectiveMatch(sourceMatch, targetTag, authorInfo) {
  const myUid = authorInfo.uid;
  const myName = authorInfo.name;
  const rawOpps = Array.isArray(sourceMatch.rawOpponents) ? sourceMatch.rawOpponents : [];

  const targetOpp = rawOpps.find(o => o.friendUid === targetTag.uid) || {
    cmd: targetTag.cmd || '',
    player: targetTag.name || '',
    winner: false,
    friendUid: targetTag.uid
  };

  // Compute recipient's result from table outcome
  // In a 2-player (1v1) match, if the reporter lost (not a draw), the sole opponent automatically won!
  const isSoleOpponent1v1 = rawOpps.length === 1 || Number(sourceMatch.pod) === 2;
  let friendRes = 'D';
  if (sourceMatch.res === 'E') friendRes = 'E';
  else if (sourceMatch.res === 'V') friendRes = 'D';
  else if (targetOpp.winner || isSoleOpponent1v1) friendRes = 'V';
  else friendRes = 'D';

  // Recipient's opponents = author + all other opponents except recipient
  const authorOpp = {
    cmd: String(sourceMatch.deck || '').replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim() || 'Deck',
    player: myName,
    winner: sourceMatch.res === 'V',
    ...(sourceMatch.res === 'D' && sourceMatch.playerConceded ? { conceded: true } : {}),
    friendUid: myUid
  };
  const otherOpps = rawOpps
    .filter(o => o.friendUid !== targetTag.uid)
    .map(o => ({
      cmd: String(o.cmd || '').trim(),
      player: String(o.player || '').trim(),
      winner: sourceMatch.res === 'D' && Boolean(o.winner),
      ...(o.conceded && !(sourceMatch.res === 'D' && o.winner) ? { conceded: true } : {}),
      ...(o.friendUid ? { friendUid: String(o.friendUid) } : {})
    }));

  const friendRawOpps = [authorOpp, ...otherOpps];
  const players = [];
  const enemyCmds = [];
  let winnerPlayer = '';
  friendRawOpps.forEach(o => {
    if (o.cmd) enemyCmds.push(o.cmd);
    if (o.player && !players.includes(o.player)) players.push(o.player);
    if (friendRes === 'D' && o.winner && o.player) winnerPlayer = o.player;
  });

  const friendDeck = String(targetOpp.cmd || '').trim() || tr('Deck da mesa', 'Table deck');
  const sharedMatchId = String(sourceMatch.sharedMatchId || '').trim();
  const friendTags = [
    { uid: myUid, name: myName, cmd: authorOpp.cmd },
    ...(Array.isArray(sourceMatch.friendTags)
      ? sourceMatch.friendTags.filter(t => t && t.uid && t.uid !== targetTag.uid)
      : [])
  ];

  const mIdx = Number.isFinite(Number(sourceMatch.monthIdx)) ? Number(sourceMatch.monthIdx) : new Date().getMonth();

  return {
    format: String(sourceMatch.format || 'commander').slice(0, 32),
    date: String(sourceMatch.date || '').slice(0, 20),
    monthIdx: mIdx,
    month: MONTHS[mIdx] || String(sourceMatch.month || 'Janeiro'),
    year: String(sourceMatch.year || new Date().getFullYear()).slice(0, 8),
    deck: friendDeck.slice(0, 160),
    borrowed: false,
    res: friendRes,
    ...(friendRes === 'D' && targetOpp.conceded ? { playerConceded: true } : {}),
    pod: friendRawOpps.length + 1,
    players: players.slice(0, 10),
    winnerPlayer: winnerPlayer.slice(0, 60),
    enemyCmds: enemyCmds.slice(0, 10),
    ordem: '',
    turns: Number(sourceMatch.turns) > 0 ? Number(sourceMatch.turns) : null,
    oppStr: fcFormatOppSummary(friendRawOpps, friendRes).slice(0, 320),
    note: String(sourceMatch.note || '').slice(0, 300),
    rawOpponents: friendRawOpps,
    friendTags,
    sharedMatchId
  };
}

export async function sendMatchInvitesForMatch(sourceMatch, { kind = 'new', summary = '' } = {}) {
  if (!cloudState.user || !sourceMatch) return { sent: 0, failed: 0 };
  const tags = Array.isArray(sourceMatch.friendTags) ? sourceMatch.friendTags : [];
  const acceptedUids = new Set(getAcceptedFriends().map(f => f.uid));
  const targets = tags.filter(t => t && t.uid && t.uid !== cloudState.user.uid && acceptedUids.has(t.uid));
  if (!targets.length) return { sent: 0, failed: 0 };

  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { sent: 0, failed: targets.length };

  const { fsMod } = await loadSdk();
  const authorInfo = {
    uid: cloudState.user.uid,
    name: fcCurrentDisplayName(),
    photo: String(cloudState.user.photoURL || '').slice(0, 500)
  };
  const sharedMatchId = String(sourceMatch.sharedMatchId || generateSharedMatchId()).slice(0, 64);
  const safeKind = kind === 'update' ? 'update' : 'new';

  let sent = 0;
  let failed = 0;

  for (const tag of targets) {
    const inverted = buildFriendPerspectiveMatch({ ...sourceMatch, sharedMatchId }, tag, authorInfo);
    const inviteDoc = {
      sharedMatchId,
      kind: safeKind,
      fromUid: authorInfo.uid,
      fromName: authorInfo.name,
      fromPhoto: authorInfo.photo,
      toUid: tag.uid,
      status: 'pending',
      format: inverted.format,
      match: inverted,
      summary: String(summary || '').slice(0, 400),
      createdAt: fsMod.serverTimestamp(),
      updatedAt: fsMod.serverTimestamp()
    };
    try {
      await fsMod.addDoc(fsMod.collection(db, 'matchInvites'), inviteDoc);
      sent++;
    } catch (err) {
      console.warn('[Bilio Friends] matchInvite failed for', tag.uid, err && err.code ? err.code : err);
      failed++;
    }
  }

  return { sent, failed, sharedMatchId };
}

function fcNormDeckMatchStr(raw) {
  return String(raw || '')
    .replace(/\s*\((?:emprestado|borrowed)\)/gi, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u0060]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getRecipientOwnDecksForFormat(fmtKey = 'commander') {
  const safeFmt = String(fmtKey || 'commander').trim() || 'commander';
  const seen = new Set();
  const out = [];

  const pushDeck = rawKey => {
    const cleanKey = String(rawKey || '').trim();
    if (!cleanKey || /\((?:emprestado|borrowed)\)/i.test(cleanKey)) return;
    const low = cleanKey.toLowerCase();
    if (seen.has(low)) return;
    seen.add(low);
    const cmdInfo = getDeckCommanderInfo(cleanKey);
    const disp = deckDisplayName(cleanKey).replace(/\s*\((?:emprestado|borrowed)\)/i, '').trim() || cleanKey;
    out.push({
      deckKey: cleanKey,
      displayName: disp,
      cmd1: String((cmdInfo && cmdInfo.cmd1) || '').trim(),
      cmd2: String((cmdInfo && cmdInfo.partner && cmdInfo.cmd2) ? cmdInfo.cmd2 : '').trim()
    });
  };

  for (const reg of registeredDecks) {
    if (reg && reg.deck && (reg.format || 'commander') === safeFmt) {
      pushDeck(reg.deck);
    }
  }
  if (!isDemoMode()) {
    for (const m of getAllMatches()) {
      if (!m || m.isDemo || m.borrowed || !m.deck) continue;
      if ((m.format || 'commander') !== safeFmt) continue;
      pushDeck(m.deck);
    }
  }

  return out.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));
}

export function resolveInviteDeckMatch(invite, ownDecks = null) {
  const fmt = String((invite && (invite.format || (invite.match && invite.match.format))) || 'commander');
  const decks = Array.isArray(ownDecks) ? ownDecks : getRecipientOwnDecksForFormat(fmt);
  const rawSuggested = String((invite && invite.match && invite.match.deck) || '').trim();
  const cleanSuggested = rawSuggested.replace(/\s*\((?:emprestado|borrowed)\)/gi, '').trim() || tr('Deck da mesa', 'Table deck');

  // If this is an update to an already-accepted shared match, prefer the deck the owner already bound it to!
  const sharedId = String((invite && invite.sharedMatchId) || '').trim();
  if (sharedId && !isDemoMode()) {
    const existing = getAllMatches().find(m => m && !m.isDemo && m.sharedMatchId === sharedId && (m.format || 'commander') === fmt);
    if (existing && existing.deck) {
      if (existing.borrowed || /\((?:emprestado|borrowed)\)/i.test(existing.deck)) {
        return { ownDecks: decks, cleanSuggested, matchedDeckKey: '__borrowed__', confidence: 'existing' };
      }
      const exactExisting = decks.find(d => d.deckKey.toLowerCase() === existing.deck.toLowerCase());
      if (exactExisting) {
        return { ownDecks: decks, cleanSuggested, matchedDeckKey: exactExisting.deckKey, confidence: 'existing' };
      }
    }
  }

  const target = fcNormDeckMatchStr(cleanSuggested);
  if (!target || !decks.length) {
    return { ownDecks: decks, cleanSuggested, matchedDeckKey: '', confidence: 'none' };
  }

  // 1. Exact match against deckKey, displayName, cmd1, or "cmd1 // cmd2"
  for (const d of decks) {
    const candidates = [
      d.deckKey,
      d.displayName,
      d.cmd1,
      d.cmd1 && d.cmd2 ? `${d.cmd1} // ${d.cmd2}` : '',
      d.cmd1 && d.cmd2 ? `${d.cmd1} / ${d.cmd2}` : '',
      d.cmd1 && d.cmd2 ? `${d.cmd1} & ${d.cmd2}` : ''
    ].map(fcNormDeckMatchStr).filter(Boolean);
    if (candidates.includes(target)) {
      return { ownDecks: decks, cleanSuggested, matchedDeckKey: d.deckKey, confidence: 'exact' };
    }
  }

  // 2. Unambiguous commander/title prefix match (e.g. friend typed "Brago" -> owner has "Brago, King Eternal")
  if (target.length >= 4) {
    const fuzzyHits = decks.filter(d => {
      const fields = [d.deckKey, d.displayName, d.cmd1].map(fcNormDeckMatchStr).filter(Boolean);
      return fields.some(f => (
        f.startsWith(`${target},`)
        || f.startsWith(`${target} `)
        || target.startsWith(`${f},`)
        || target.startsWith(`${f} `)
      ));
    });
    if (fuzzyHits.length === 1) {
      return { ownDecks: decks, cleanSuggested, matchedDeckKey: fuzzyHits[0].deckKey, confidence: 'fuzzy' };
    }
  }

  return { ownDecks: decks, cleanSuggested, matchedDeckKey: '', confidence: 'none' };
}

export async function acceptMatchInvite(inviteId, { onDataChange, deckSelection = '' } = {}) {
  const invite = friendsState.matchInvites.find(x => x.id === inviteId);
  if (!invite || !cloudState.user) return { ok: false, reason: 'not_found' };

  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };

  const matchInfo = resolveInviteDeckMatch(invite);
  const chosen = String(
    deckSelection
    || (friendsState.inviteDeckSelections && friendsState.inviteDeckSelections[inviteId])
    || matchInfo.matchedDeckKey
    || ''
  ).trim();

  // Never silently create a ghost deck when the recipient already has decks in this format!
  if (!chosen && matchInfo.ownDecks.length > 0) {
    return { ok: false, reason: 'deck_selection_required' };
  }

  let finalDeck = matchInfo.cleanSuggested;
  let finalBorrowed = false;
  if (chosen === '__borrowed__') {
    finalDeck = `${matchInfo.cleanSuggested} (emprestado)`;
    finalBorrowed = true;
  } else if (chosen === '__new__' || !chosen) {
    finalDeck = matchInfo.cleanSuggested;
    finalBorrowed = false;
  } else {
    finalDeck = chosen;
    finalBorrowed = /\((?:emprestado|borrowed)\)/i.test(chosen);
  }

  const sanitizedMatch = {
    ...(invite.match || {}),
    deck: finalDeck.slice(0, 160),
    borrowed: finalBorrowed
  };

  try {
    const { fsMod } = await loadSdk();
    const res = upsertMatchBySharedId(invite.sharedMatchId, sanitizedMatch, invite.format || 'commander');
    await fsMod.updateDoc(fsMod.doc(db, 'matchInvites', inviteId), {
      status: 'accepted',
      updatedAt: fsMod.serverTimestamp()
    });
    friendsState.matchInvites = friendsState.matchInvites.filter(x => x.id !== inviteId);
    if (friendsState.inviteDeckSelections) delete friendsState.inviteDeckSelections[inviteId];
    if (typeof onDataChange === 'function') onDataChange();
    return { ok: true, mode: res.mode, match: res.match };
  } catch (err) {
    return { ok: false, reason: err && err.code ? String(err.code) : 'accept_failed' };
  }
}

export async function declineMatchInvite(inviteId) {
  if (!cloudState.user || !inviteId) return { ok: false, reason: 'invalid' };
  const { db, loadSdk } = getCloudRuntime();
  if (!db) return { ok: false, reason: 'no_db' };
  try {
    const { fsMod } = await loadSdk();
    await fsMod.updateDoc(fsMod.doc(db, 'matchInvites', inviteId), {
      status: 'declined',
      updatedAt: fsMod.serverTimestamp()
    });
    friendsState.matchInvites = friendsState.matchInvites.filter(x => x.id !== inviteId);
    notifyCloudUi();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err && err.code ? String(err.code) : 'decline_failed' };
  }
}
