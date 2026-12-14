import type { Look } from '../characters/avatar'
import { KEYS, read, write } from './storage'

/** Override per-environment; the default matches the backend's own PORT default. */
const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '')

export type ApiUser = {
  id: string
  email: string
  username: string
  displayName: string
  xp: number
  level: number
  /** Whether the user confirmed their email. Informational: it never blocks sign-in. */
  emailVerified: boolean
  /** The saved character, or null until they make one. */
  look: Look | null
  /** A short line about the user; empty until they write one. */
  bio: string
  createdAt: string
}

export type AuthResult = { token: string; user: ApiUser }

/**
 * Mirrors POST /auth/register. Password is 8+ chars. Username is `[a-z0-9_]{3,24}`;
 * when omitted the server generates one from the email.
 */
export type RegisterInput = {
  email: string
  username?: string
  displayName: string
  password: string
}

/** Mirrors POST /auth/login. The server matches `emailOrUsername` against either field. */
export type LoginInput = {
  emailOrUsername: string
  password: string
}

/** Carries the HTTP status so callers can tell 401 (bad credentials) from 409 (taken) or 503 (no DB). */
export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response

  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      // FormData sets its own multipart boundary
      headers: init?.body instanceof FormData ? init.headers : { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError('Cannot reach the server.', 0)
  }

  const body = await res.json().catch(() => null)

  if (!res.ok) {
    throw new ApiError(body?.error ?? `Request failed (${res.status}).`, res.status)
  }

  return body as T
}

export function getToken(): string | null {
  return read(KEYS.token)
}

export function setToken(token: string | null) {
  write(KEYS.token, token)
}

export function register(input: RegisterInput): Promise<AuthResult> {
  return request<AuthResult>('/auth/register', { method: 'POST', body: JSON.stringify(input) })
}

export function login(input: LoginInput): Promise<AuthResult> {
  return request<AuthResult>('/auth/login', { method: 'POST', body: JSON.stringify(input) })
}

/** Exchanges a Google ID token for a Toones session. Creates the account on first use. */
export function googleLogin(credential: string): Promise<AuthResult> {
  return request<AuthResult>('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) })
}

/** Why a handle can't be claimed, from GET /auth/username-available. */
export type UsernameReason = 'invalid' | 'reserved' | 'taken'

/** Live check for the sign-up handle step. Public; the DB unique index is the real guard at register. */
export function checkUsername(username: string): Promise<{ available: boolean; reason?: UsernameReason }> {
  return request(`/auth/username-available?username=${encodeURIComponent(username)}`)
}

/** Asks for a reset email. The server answers the same whether or not the address has an account. */
export function forgotPassword(email: string): Promise<{ message: string }> {
  return request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
}

/** Sets a new password using the single-use token from the emailed link. */
export function resetPassword(input: { token: string; password: string }): Promise<{ message: string }> {
  return request('/auth/reset-password', { method: 'POST', body: JSON.stringify(input) })
}

/** Confirms an email address using the single-use token from the emailed link. */
export function verifyEmail(token: string): Promise<{ message: string }> {
  return request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) })
}

/** Emails the signed-in user a fresh verification link. */
export function resendVerification(): Promise<{ message: string; emailVerified: boolean }> {
  return request('/auth/resend-verification', { method: 'POST', body: '{}', headers: authHeader() })
}

/** Resolves the signed-in user from the stored token. */
export async function me(): Promise<ApiUser> {
  const token = getToken()
  if (!token) throw new ApiError('Not signed in.', 401)

  const body = await request<{ user: ApiUser }>('/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  })

  return body.user
}

function authHeader(): Record<string, string> {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/** PUT /auth/me/look (signed in): saves the character. 403 when it uses items the user hasn't unlocked. */
export async function saveLook(look: Look): Promise<ApiUser> {
  const body = await request<{ user: ApiUser }>('/auth/me/look', { method: 'PUT', body: JSON.stringify({ look }), headers: authHeader() })
  return body.user
}

export const MAX_BIO_LENGTH = 160

/** PUT /auth/me/bio (signed in): saves your bio. An empty string clears it. */
export async function saveBio(bio: string): Promise<ApiUser> {
  const body = await request<{ user: ApiUser }>('/auth/me/bio', { method: 'PUT', body: JSON.stringify({ bio }), headers: authHeader() })
  return body.user
}

/** Someone's public profile from GET /users/:username. No email or raw xp. */
export type ApiProfile = {
  id: string
  username: string
  displayName: string
  level: number
  look: Look | null
  bio: string
  joinedAt: string
  posts: number
  following: number
  followers: number
  isMe: boolean
  /** You follow them / they follow you. Both false when signed out. */
  youFollow: boolean
  followsYou: boolean
  sounds: { id: string; title: string; category: string; durationSec: number; placeName: string; playCount: number; createdAt: string }[]
}

export async function getProfile(username: string): Promise<ApiProfile> {
  const body = await request<{ profile: ApiProfile }>(`/users/${encodeURIComponent(username)}`, { headers: authHeader() })
  return body.profile
}

/** A person as /friends returns them, with how they relate to the signed-in user. */
export type ApiPerson = {
  id: string
  username: string
  displayName: string
  level: number
  look: Look | null
  /** You follow them. */
  following: boolean
  /** They follow you. */
  followsYou: boolean
}

/** GET /friends (signed in): who you follow and who follows you. */
export function getFriends() {
  return request<{ following: ApiPerson[]; followers: ApiPerson[] }>('/friends', { headers: authHeader() })
}

/** GET /friends/search?q= (signed in): people whose username or name starts with the query. */
export async function searchPeople(q: string): Promise<ApiPerson[]> {
  const body = await request<{ people: ApiPerson[] }>(`/friends/search?q=${encodeURIComponent(q)}`, { headers: authHeader() })
  return body.people
}

/** POST /friends/:username (signed in): follow someone. Safe to repeat. */
export async function addFriend(username: string): Promise<ApiPerson> {
  const body = await request<{ person: ApiPerson }>(`/friends/${encodeURIComponent(username)}`, { method: 'POST', headers: authHeader() })
  return body.person
}

/** DELETE /friends/:username (signed in): stop following someone. */
export function removeFriend(username: string) {
  return request<{ ok: boolean }>(`/friends/${encodeURIComponent(username)}`, { method: 'DELETE', headers: authHeader() })
}

/** AudioSet class display name (one of 521 YAMNet labels). */
export type SoundCategory = string

/** Mirrors the sound objects returned by /sounds. */
export type ApiSound = {
  id: string
  title: string
  description: string
  category: SoundCategory
  tags: string[]
  durationSec: number
  lon: number
  lat: number
  placeName: string
  playCount: number
  audioUrl: string
  /** Photo URLs of the place, in upload order (at most 3). */
  photos: string[]
  createdAt: string
  author: { id: string; username: string; displayName: string; look: Look | null } | null
  mine: boolean
  listened: boolean
  likeCount: number
  commentCount: number
  /** Whether the signed-in user liked it; always false when signed out. */
  liked: boolean
}

/** Mirrors the comment objects returned by /sounds/:id/comments. */
export type ApiComment = {
  id: string
  text: string
  createdAt: string
  /** Null only in the brief moment after the author deletes their account. */
  author: { id: string; username: string; displayName: string; look: Look | null } | null
  mine: boolean
  /** True for the comment's author and for the owner of the Toone. */
  canDelete: boolean
}

/** Matches the server's limit in POST /sounds/:id/comments. */
export const MAX_COMMENT_LENGTH = 280

/** GET /sounds: newest first. With a stored token the server also fills `mine` and `listened`. */
export function getSounds(query: { limit?: number; category?: SoundCategory[]; near?: [number, number]; radiusKm?: number } = {}) {
  const params = new URLSearchParams()
  if (query.limit) params.set('limit', String(query.limit))
  if (query.category?.length) params.set('category', query.category.join(','))
  if (query.near && query.radiusKm) {
    params.set('near', `${query.near[0]},${query.near[1]}`)
    params.set('radiusKm', String(query.radiusKm))
  }
  const qs = params.toString() ? `?${params}` : ''
  return request<{ sounds: ApiSound[]; nextBefore: string | null }>(`/sounds${qs}`, { headers: authHeader() })
}

export type UploadInput = {
  audio: Blob
  title: string
  category: SoundCategory
  lon: number
  lat: number
  durationSec: number
  placeName?: string
  description?: string
}

/** POST /sounds (signed in): the recording plus where it was made. Awards drop XP. */
export function uploadSound(input: UploadInput) {
  const form = new FormData()
  const ext = input.audio.type.includes('ogg') ? 'ogg' : input.audio.type.includes('mp4') ? 'm4a' : 'webm'
  form.set('audio', input.audio, `toone.${ext}`)
  form.set('title', input.title)
  form.set('category', input.category)
  form.set('lon', String(input.lon))
  form.set('lat', String(input.lat))
  form.set('durationSec', String(input.durationSec))
  if (input.placeName) form.set('placeName', input.placeName)
  if (input.description) form.set('description', input.description)
  return request<{ sound: ApiSound; xp: number; level: number }>('/sounds', { method: 'POST', body: form, headers: authHeader() })
}

/** POST /sounds/:id/photos (signed in, uploader only): JPEG, PNG or WebP up to 4 MB. Returns all of the sound's photo URLs. */
export function uploadPhoto(id: string, photo: File) {
  const form = new FormData()
  form.set('photo', photo, photo.name || 'photo')
  return request<{ photos: string[] }>(`/sounds/${id}/photos`, { method: 'POST', body: form, headers: authHeader() })
}

/** POST /sounds/:id/listen (signed in): the first listen per user earns XP. */
export function recordListen(id: string) {
  return request<{ firstListen: boolean; playCount: number; xp: number; level: number }>(`/sounds/${id}/listen`, { method: 'POST', headers: authHeader() })
}

/** PUT /sounds/:id/like (signed in). Safe to repeat. */
export function likeSound(id: string) {
  return request<{ liked: boolean; likeCount: number }>(`/sounds/${id}/like`, { method: 'PUT', headers: authHeader() })
}

/** DELETE /sounds/:id/like (signed in). Safe to repeat. */
export function unlikeSound(id: string) {
  return request<{ liked: boolean; likeCount: number }>(`/sounds/${id}/like`, { method: 'DELETE', headers: authHeader() })
}

/** GET /sounds/:id/comments: newest first. Public; a stored token adds `mine` / `canDelete`. */
export function getComments(id: string, query: { before?: string; limit?: number } = {}) {
  const params = new URLSearchParams()
  if (query.before) params.set('before', query.before)
  if (query.limit) params.set('limit', String(query.limit))
  const qs = params.toString() ? `?${params}` : ''
  return request<{ comments: ApiComment[]; commentCount: number; nextBefore: string | null }>(`/sounds/${id}/comments${qs}`, { headers: authHeader() })
}

/** POST /sounds/:id/comments (signed in): 1-280 characters. */
export function postComment(id: string, text: string) {
  return request<{ comment: ApiComment; commentCount: number }>(`/sounds/${id}/comments`, { method: 'POST', body: JSON.stringify({ text }), headers: authHeader() })
}

/** DELETE /sounds/:id/comments/:commentId (comment author or Toone owner). */
export function deleteComment(id: string, commentId: string) {
  return request<{ deleted: boolean; commentCount: number }>(`/sounds/${id}/comments/${commentId}`, { method: 'DELETE', headers: authHeader() })
}

/** DELETE /sounds/:id (the uploader only): removes the Toone with its audio, photos, likes and comments, and takes back its XP. */
export function deleteSound(id: string) {
  return request<{ deleted: boolean; xp: number; level: number }>(`/sounds/${id}`, { method: 'DELETE', headers: authHeader() })
}

/** DELETE /auth/me: permanently deletes the account and everything it made. Password accounts must send their password; Google-only accounts need none. */
export function deleteAccount(password?: string) {
  return request<{ deleted: boolean }>('/auth/me', { method: 'DELETE', body: JSON.stringify({ password: password ?? '' }), headers: authHeader() })
}

export type GameBest = { today: number | null; allTime: number | null }

/** GET /games/bests (signed in): your best score today and ever, keyed by game id, and your daily play streak. */
export async function getGameBests() {
  const body = await request<{ bests: Record<string, GameBest>; streak: number }>('/games/bests', { headers: authHeader() })
  return body
}

export type ApiNotification = {
  id: string
  type: 'like' | 'comment' | 'listen' | 'follow' | 'drop' | 'challenge_result'
  /** globe: news from the map and your Toones. game: news from the games. */
  kind: 'globe' | 'game'
  actor: { username: string; displayName: string; look: Look | null }
  sound: { id: string; title: string; place: string } | null
  game: string | null
  /** A comment's text, shortened. */
  text: string
  /** challenge_result: the friend's score, then yours. */
  score: number | null
  otherScore: number | null
  read: boolean
  createdAt: string
}

/** GET /notifications (signed in): the latest notifications and how many are unread. */
export function getNotifications() {
  return request<{ notifications: ApiNotification[]; unread: number }>('/notifications', { headers: authHeader() })
}

/** POST /notifications/read (signed in): mark some, or all, notifications read. */
export function markNotificationsRead(what: { ids: string[] } | { all: true }) {
  return request<{ unread: number }>('/notifications/read', { method: 'POST', body: JSON.stringify(what), headers: authHeader() })
}

export type ApiChallenge = {
  id: string
  /** received: a friend challenged you. sent: you challenged them. */
  direction: 'received' | 'sent'
  game: string
  mode: string
  /** Deals the same five rounds to both players. */
  seed: number
  fromScore: number
  toScore: number | null
  status: 'open' | 'done'
  createdAt: string
  other: { username: string; displayName: string; look: Look | null } | null
}

/** GET /games/challenges (signed in): challenges sent to you and by you, newest first. */
export async function getChallenges() {
  const body = await request<{ challenges: ApiChallenge[] }>('/games/challenges', { headers: authHeader() })
  return body.challenges
}

/** POST /games/challenges (signed in): challenge someone you follow to beat your score on the same rounds. */
export function sendChallenge(c: { to: string; game: string; mode: string; seed: number; score: number }) {
  return request<{ id: string }>('/games/challenges', { method: 'POST', body: JSON.stringify(c), headers: authHeader() })
}

/** POST /games/challenges/:id/result (signed in): your score on a challenge sent to you. */
export async function submitChallengeResult(id: string, score: number) {
  const body = await request<{ challenge: ApiChallenge }>(`/games/challenges/${id}/result`, { method: 'POST', body: JSON.stringify({ score }), headers: authHeader() })
  return body.challenge
}

export type LeaderboardScope = 'daily' | 'all'
export type LeaderboardAudience = 'friends' | 'everyone'
export type LeaderboardEntry = { username: string; displayName: string; look: Look | null; score: number; isMe: boolean }

/** GET /games/:game/leaderboard: top ten for today's daily challenge, or each player's best ever. Open to guests. */
export function getLeaderboard(game: string, scope: LeaderboardScope, audience: LeaderboardAudience = 'everyone') {
  return request<{ scope: LeaderboardScope; audience: LeaderboardAudience; day: string; entries: LeaderboardEntry[] }>(`/games/${game}/leaderboard?scope=${scope}&audience=${audience}`, { headers: authHeader() })
}

/** POST /games/:game/scores (signed in). `saved` is false when today's daily challenge was already scored. */
export function submitGameScore(game: string, run: { score: number; daily: boolean; mode: string }) {
  return request<{ saved: boolean; best: GameBest; gained: number; xp: number; level: number; streak: number }>(`/games/${game}/scores`, { method: 'POST', body: JSON.stringify(run), headers: authHeader() })
}

export function health(): Promise<{
  ok: boolean
  service: string
  auth?: { google: boolean; smtp: boolean; appUrl: string }
}> {
  return request('/health')
}