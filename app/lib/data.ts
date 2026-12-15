"use client";

import type { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "./supabase";

const MEDIA_BUCKET = "campaign-media";
const SIGNED_URL_TTL_SECONDS = 60 * 60;
const INVITE_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"];

export type Campaign = {
  id: string;
  gm_id: string;
  title: string;
  description: string;
  system: string;
  is_public: boolean;
  invite_code: string;
  created_at: string;
};

export type CampaignSummary = Campaign & { role: "gm" | "player" };

export type Character = {
  id: string;
  campaign_id: string;
  user_id: string;
  name: string;
  race: string;
  class_name: string;
  level: number;
  stats: string;
  notes: string;
  portrait_path: string | null;
  updated_at: string;
  player_name?: string;
  portrait_url?: string;
};

export type GameSession = {
  id: string;
  campaign_id: string;
  number: number;
  title: string;
  date: string;
  chronicle: string;
  map_path: string | null;
  map_url?: string;
};

export type CampaignDetails = {
  campaign: Campaign;
  role: "gm" | "player";
  currentUserId: string;
  characters: Character[];
  sessions: GameSession[];
};

export type CharacterDetails = {
  character: Character;
  role: "gm" | "player";
  isOwner: boolean;
};

export type SessionDetails = {
  session: GameSession;
  role: "gm" | "player";
};

export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataError";
  }
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  return data.user;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new DataError("Увійдіть, щоб продовжити.");
  return user;
}

export async function ensureUserProfile(user: User, displayName?: string): Promise<void> {
  const { error } = await getSupabaseClient().from("users").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      display_name: displayName ?? user.user_metadata.display_name ?? user.email ?? "",
    },
    { onConflict: "id" },
  );
  throwIfError(error);
}

export async function signUp(email: string, password: string, displayName: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) throw error;
  if (data.user && data.session) await ensureUserProfile(data.user, displayName);
  return Boolean(data.session);
}

export async function signIn(email: string, password: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await ensureUserProfile(data.user);
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signOut();
  throwIfError(error);
}

async function getCampaignRole(campaign: Campaign, userId: string): Promise<"gm" | "player"> {
  if (campaign.gm_id === userId) return "gm";

  const { data, error } = await getSupabaseClient()
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaign.id)
    .eq("user_id", userId)
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new DataError("Немає доступу до цієї кампанії.");
  return "player";
}

export async function getMyCampaigns(): Promise<CampaignSummary[]> {
  const user = await requireUser();
  const supabase = getSupabaseClient();
  const [ownedResult, memberResult] = await Promise.all([
    supabase.from("campaigns").select("*").eq("gm_id", user.id).order("created_at", { ascending: false }),
    supabase.from("campaign_members").select("campaign_id, campaigns(*)").eq("user_id", user.id),
  ]);
  throwIfError(ownedResult.error);
  throwIfError(memberResult.error);

  const owned = (ownedResult.data ?? []).map((campaign) => ({ ...campaign, role: "gm" as const }));
  const joined = (memberResult.data ?? [])
    .flatMap((membership) => {
      const campaign = membership.campaigns;
      return campaign ? [{ ...campaign, role: "player" as const }] : [];
    });
  return [...owned, ...joined];
}

export async function getPublicCampaigns(): Promise<Pick<Campaign, "id" | "title" | "description">[]> {
  const { data, error } = await getSupabaseClient()
    .from("campaigns")
    .select("id,title,description")
    .eq("is_public", true)
    .order("created_at", { ascending: false });
  throwIfError(error);
  return data ?? [];
}

function generateInviteCode(): string {
  const values = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(values, (value) => INVITE_CHARACTERS[value % INVITE_CHARACTERS.length]).join("");
}

export async function createCampaign(input: {
  title: string;
  description: string;
  system: string;
  isPublic: boolean;
}): Promise<Campaign> {
  const user = await requireUser();
  const supabase = getSupabaseClient();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabase
      .from("campaigns")
      .insert({
        title: input.title,
        description: input.description,
        system: input.system,
        gm_id: user.id,
        is_public: input.isPublic,
        invite_code: generateInviteCode(),
      })
      .select("*")
      .single();
    if (!error) return data;
    if (error.code !== "23505") throw error;
  }
  throw new DataError("Не вдалося створити унікальний код запрошення. Спробуйте ще раз.");
}

export async function updateCampaign(
  campaignId: string,
  input: { title: string; description: string; system: string; isPublic: boolean },
): Promise<void> {
  const user = await requireUser();
  const campaign = await getCampaign(campaignId);
  if (campaign.gm_id !== user.id) throw new DataError("Редагувати кампанію може лише її GM.");
  const { error } = await getSupabaseClient()
    .from("campaigns")
    .update({
      title: input.title,
      description: input.description,
      system: input.system,
      is_public: input.isPublic,
    })
    .eq("id", campaignId)
    .select("id")
    .single();
  throwIfError(error);
}

export async function getCampaign(campaignId: string): Promise<Campaign> {
  const { data, error } = await getSupabaseClient()
    .from("campaigns")
    .select("*")
    .eq("id", campaignId)
    .single();
  throwIfError(error);
  return data;
}

export async function joinCampaign(inviteCode: string): Promise<Campaign> {
  const user = await requireUser();
  const supabase = getSupabaseClient();
  const { data: campaign, error: campaignError } = await supabase
    .from("campaigns")
    .select("*")
    .eq("invite_code", inviteCode.trim().toUpperCase())
    .maybeSingle();
  throwIfError(campaignError);
  if (!campaign) throw new DataError("Кампанію не знайдено");
  if (campaign.gm_id === user.id) throw new DataError("GM не може приєднатися до власної кампанії як гравець.");

  const { data: existing, error: membershipError } = await supabase
    .from("campaign_members")
    .select("campaign_id")
    .eq("campaign_id", campaign.id)
    .eq("user_id", user.id)
    .maybeSingle();
  throwIfError(membershipError);
  if (existing) throw new DataError("Ви вже є учасником цієї кампанії.");

  const { error } = await supabase
    .from("campaign_members")
    .insert({ campaign_id: campaign.id, user_id: user.id, role: "player" });
  if (error?.code === "23505") throw new DataError("Ви вже є учасником цієї кампанії.");
  throwIfError(error);
  return campaign;
}

async function signedImageUrl(path: string | null): Promise<string | undefined> {
  if (!path) return undefined;
  const { data, error } = await getSupabaseClient()
    .storage.from(MEDIA_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  throwIfError(error);
  if (!data) throw new DataError("Не вдалося створити підписане посилання на зображення.");
  return data.signedUrl;
}

export async function validateImageFile(file: File): Promise<void> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new DataError("Дозволені лише JPG або PNG.");
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new DataError("Розмір файлу не може перевищувати 5 МБ.");
  }
}

async function uploadImage(campaignId: string, folder: "characters" | "sessions", file: File): Promise<string> {
  await validateImageFile(file);
  const extension = file.type === "image/jpeg" ? "jpg" : "png";
  const path = `${campaignId}/${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await getSupabaseClient()
    .storage.from(MEDIA_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  throwIfError(error);
  return path;
}

async function removeImage(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await getSupabaseClient().storage.from(MEDIA_BUCKET).remove([path]);
  throwIfError(error);
}

async function listCampaignMedia(campaignId: string): Promise<string[]> {
  const storage = getSupabaseClient().storage.from(MEDIA_BUCKET);
  const paths: string[] = [];

  for (const folder of ["characters", "sessions"] as const) {
    let offset = 0;
    const limit = 1000;
    while (true) {
      const { data, error } = await storage.list(`${campaignId}/${folder}`, { limit, offset });
      throwIfError(error);
      for (const object of data ?? []) {
        if (object.id) paths.push(`${campaignId}/${folder}/${object.name}`);
      }
      if (!data || data.length < limit) break;
      offset += limit;
    }
  }
  return paths;
}

export async function getCampaignDetails(campaignId: string): Promise<CampaignDetails> {
  const user = await requireUser();
  const campaign = await getCampaign(campaignId);
  const role = await getCampaignRole(campaign, user.id);
  const supabase = getSupabaseClient();
  const [charactersResult, sessionsResult] = await Promise.all([
    supabase.from("characters").select("*").eq("campaign_id", campaignId).order("created_at"),
    supabase.from("sessions").select("*").eq("campaign_id", campaignId).order("date", { ascending: false }).order("number", { ascending: false }),
  ]);
  throwIfError(charactersResult.error);
  throwIfError(sessionsResult.error);

  const characters = charactersResult.data ?? [];
  const playerIds = [...new Set(characters.map((character) => character.user_id))];
  const profilesResult = playerIds.length
    ? await supabase.from("users").select("id,display_name").in("id", playerIds)
    : { data: [], error: null };
  throwIfError(profilesResult.error);
  const names = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile.display_name]));
  const [charactersWithUrls, sessionsWithUrls] = await Promise.all([
    Promise.all(characters.map(async (character) => ({
      ...character,
      player_name: names.get(character.user_id) ?? "",
      portrait_url: await signedImageUrl(character.portrait_path),
    }))),
    Promise.all((sessionsResult.data ?? []).map(async (session) => ({
      ...session,
      map_url: await signedImageUrl(session.map_path),
    }))),
  ]);
  return { campaign, role, currentUserId: user.id, characters: charactersWithUrls, sessions: sessionsWithUrls };
}

export async function getCharacterDetails(characterId: string): Promise<CharacterDetails> {
  const user = await requireUser();
  const { data: character, error } = await getSupabaseClient()
    .from("characters")
    .select("*")
    .eq("id", characterId)
    .single();
  throwIfError(error);
  const campaign = await getCampaign(character.campaign_id);
  const role = await getCampaignRole(campaign, user.id);
  const { data: profile, error: profileError } = await getSupabaseClient()
    .from("users")
    .select("display_name")
    .eq("id", character.user_id)
    .maybeSingle();
  throwIfError(profileError);
  return {
    character: {
      ...character,
      player_name: profile?.display_name ?? "",
      portrait_url: await signedImageUrl(character.portrait_path),
    },
    role,
    isOwner: character.user_id === user.id,
  };
}

export async function getCharacter(characterId: string): Promise<Character> {
  const { data, error } = await getSupabaseClient()
    .from("characters")
    .select("*")
    .eq("id", characterId)
    .single();
  throwIfError(error);
  return data;
}

export async function saveCharacter(input: {
  campaignId: string;
  characterId?: string;
  name: string;
  race: string;
  className: string;
  level: number;
  stats: string;
  notes: string;
  portrait?: File;
}): Promise<string> {
  const user = await requireUser();
  if (!Number.isInteger(input.level) || input.level < 1 || input.level > 20) {
    throw new DataError("Рівень має бути від 1 до 20.");
  }
  if (input.notes.length > 3000) throw new DataError("Нотатки не можуть перевищувати 3000 символів.");

  const supabase = getSupabaseClient();
  const fields = {
    name: input.name,
    race: input.race,
    class_name: input.className,
    level: input.level,
    stats: input.stats,
    notes: input.notes,
    updated_at: new Date().toISOString(),
  };

  if (!input.characterId) {
    const { data: character, error } = await supabase
      .from("characters")
      .insert({ ...fields, campaign_id: input.campaignId, user_id: user.id })
      .select("id")
      .single();
    throwIfError(error);
    if (!character) throw new DataError("Не вдалося створити персонажа.");
    if (!input.portrait) return character.id;
    let path: string | undefined;
    try {
      path = await uploadImage(input.campaignId, "characters", input.portrait);
      const { error: updateError } = await supabase.from("characters").update({ portrait_path: path }).eq("id", character.id).select("id").single();
      throwIfError(updateError);
    } catch (error) {
      if (path) await removeImage(path);
      const { error: deleteError } = await supabase.from("characters").delete().eq("id", character.id);
      if (deleteError) throw new Error(`${error instanceof Error ? error.message : "Помилка завантаження"}; ${deleteError.message}`);
      throw error;
    }
    return character.id;
  }

  const existing = await getCharacter(input.characterId);
  const campaign = await getCampaign(existing.campaign_id);
  const role = await getCampaignRole(campaign, user.id);
  if (role === "player" && existing.user_id !== user.id) throw new DataError("Можна редагувати лише власного персонажа.");

  let newPath: string | undefined;
  if (input.portrait) newPath = await uploadImage(existing.campaign_id, "characters", input.portrait);
  if (newPath) {
    try {
      await removeImage(existing.portrait_path);
    } catch (removeError) {
      await removeImage(newPath);
      throw removeError;
    }
  }
  const update = newPath ? { ...fields, portrait_path: newPath } : fields;
  const { error } = await supabase.from("characters").update(update).eq("id", input.characterId).select("id").single();
  if (error) {
    if (newPath) {
      await removeImage(newPath);
      const { error: clearError } = await supabase.from("characters").update({ portrait_path: null }).eq("id", input.characterId);
      if (clearError) throw new Error(`${error.message}; не вдалося очистити шлях до видаленого портрета: ${clearError.message}`);
    }
    throw error;
  }
  return input.characterId;
}

export async function deleteCharacter(characterId: string): Promise<string> {
  const user = await requireUser();
  const character = await getCharacter(characterId);
  if (character.user_id !== user.id) throw new DataError("Видалити персонажа може лише його власник.");
  await removeImage(character.portrait_path);
  const { error } = await getSupabaseClient().from("characters").delete().eq("id", characterId).select("id").single();
  throwIfError(error);
  return character.campaign_id;
}

export async function getSessionDetails(sessionId: string): Promise<SessionDetails> {
  const user = await requireUser();
  const { data: session, error } = await getSupabaseClient()
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .single();
  throwIfError(error);
  const campaign = await getCampaign(session.campaign_id);
  const role = await getCampaignRole(campaign, user.id);
  return { session: { ...session, map_url: await signedImageUrl(session.map_path) }, role };
}

export async function getSession(sessionId: string): Promise<GameSession> {
  const { data, error } = await getSupabaseClient()
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .single();
  throwIfError(error);
  return data;
}

export async function saveSession(input: {
  campaignId?: string;
  sessionId?: string;
  number: number;
  title: string;
  date: string;
  chronicle: string;
  map?: File;
}): Promise<string> {
  const user = await requireUser();
  if (input.chronicle.length > 10000) throw new DataError("Хроніка не може перевищувати 10000 символів.");
  const supabase = getSupabaseClient();
  if (input.sessionId) {
    const existing = await getSession(input.sessionId);
    const campaign = await getCampaign(existing.campaign_id);
    if (campaign.gm_id !== user.id) throw new DataError("Змінювати сесії може лише GM кампанії.");

    let newPath: string | undefined;
    if (input.map) newPath = await uploadImage(existing.campaign_id, "sessions", input.map);
    const fields = {
      number: input.number,
      title: input.title,
      date: input.date,
      chronicle: input.chronicle,
      ...(newPath ? { map_path: newPath } : {}),
    };
    if (newPath) {
      try {
        await removeImage(existing.map_path);
      } catch (removeError) {
        await removeImage(newPath);
        throw removeError;
      }
    }
    const { error } = await supabase.from("sessions").update(fields).eq("id", input.sessionId).select("id").single();
    if (error) {
      if (newPath) {
        await removeImage(newPath);
        const { error: clearError } = await supabase.from("sessions").update({ map_path: null }).eq("id", input.sessionId);
        if (clearError) throw new Error(`${error.message}; не вдалося очистити шлях до видаленої мапи: ${clearError.message}`);
      }
      throw error;
    }
    return input.sessionId;
  }

  if (!input.campaignId) throw new DataError("Не вказано кампанію.");
  const campaign = await getCampaign(input.campaignId);
  if (campaign.gm_id !== user.id) throw new DataError("Додавати сесії може лише GM кампанії.");
  const { data: session, error } = await supabase
    .from("sessions")
    .insert({
      campaign_id: input.campaignId,
      number: input.number,
      title: input.title,
      date: input.date,
      chronicle: input.chronicle,
    })
    .select("id")
    .single();
  throwIfError(error);
  if (!session) throw new DataError("Не вдалося створити сесію.");
  if (!input.map) return session.id;
  let path: string | undefined;
  try {
    path = await uploadImage(input.campaignId, "sessions", input.map);
    const { error: updateError } = await supabase.from("sessions").update({ map_path: path }).eq("id", session.id).select("id").single();
    throwIfError(updateError);
  } catch (error) {
    if (path) await removeImage(path);
    const { error: deleteError } = await supabase.from("sessions").delete().eq("id", session.id);
    if (deleteError) throw new Error(`${error instanceof Error ? error.message : "Помилка завантаження"}; ${deleteError.message}`);
    throw error;
  }
  return session.id;
}

export async function deleteSession(sessionId: string): Promise<string> {
  const user = await requireUser();
  const session = await getSession(sessionId);
  const campaign = await getCampaign(session.campaign_id);
  if (campaign.gm_id !== user.id) throw new DataError("Видалити сесію може лише GM кампанії.");
  await removeImage(session.map_path);
  const { error } = await getSupabaseClient().from("sessions").delete().eq("id", sessionId).select("id").single();
  throwIfError(error);
  return session.campaign_id;
}

export async function deleteCampaign(campaignId: string): Promise<void> {
  const user = await requireUser();
  const campaign = await getCampaign(campaignId);
  if (campaign.gm_id !== user.id) throw new DataError("Видалити кампанію може лише її GM.");
  const supabase = getSupabaseClient();
  const paths = await listCampaignMedia(campaignId);
  if (paths.length) {
    const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    throwIfError(error);
  }
  const { error } = await supabase.from("campaigns").delete().eq("id", campaignId).select("id").single();
  throwIfError(error);
}
