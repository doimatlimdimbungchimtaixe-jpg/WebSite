"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { ScriptRecord } from "@/types";
import { initialState, loadState, saveState, type LocalState } from "@/lib/storage";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

type VaultUser = { id: string; email: string; username: string; bio: string; avatar: string | null };
type Store = LocalState & {
  ready: boolean;
  configured: boolean;
  authUser: VaultUser | null;
  signOut: () => Promise<void>;
  addScript: (s: ScriptRecord) => Promise<string>;
  toggleFavorite: (id: string) => Promise<void>;
  report: (id: string, reason?: string) => Promise<void>;
  addComment: (id: string, text: string) => Promise<void>;
  updateUser: (username: string, bio: string) => Promise<void>;
  bump: (id: string, key: "views" | "copies") => Promise<void>;
};
const Context = createContext<Store | null>(null);

type ScriptRow = { id:string; title:string; description:string; source_code:string; game_name:string; category:string; thumbnail:string|null; author_id:string; views:number; copy_count:number; version:string; tags:string[]|null; created_at:string; updated_at:string; visibility:"public"|"private"; profiles?:{username:string}|null };
type CommentRow = { script_id:string; content:string };
function mapScript(row: ScriptRow): ScriptRecord {
  return {
    id: row.id, title: row.title, description: row.description, sourceCode: row.source_code,
    game: row.game_name, category: row.category, thumbnail: row.thumbnail || "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=900&q=85",
    author: row.profiles?.username || "community creator", authorId: row.author_id,
    views: Number(row.views || 0), copies: Number(row.copy_count || 0), version: row.version || "1.0.0",
    tags: Array.isArray(row.tags) ? row.tags : [], createdAt: row.created_at?.slice(0, 10) || "",
    updatedAt: row.updated_at?.slice(0, 10) || "", visibility: row.visibility,
  };
}

export function Providers({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LocalState>(initialState);
  const [authUser, setAuthUser] = useState<VaultUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setState(loadState());
      setReady(true);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setAuthUser(data.session?.user ? {
        id: data.session.user.id, email: data.session.user.email || "",
        username: data.session.user.user_metadata?.username || data.session.user.email?.split("@")[0] || "creator",
        bio: "", avatar: null,
      } : null);
      if (active) setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ? {
        id: session.user.id, email: session.user.email || "",
        username: session.user.user_metadata?.username || session.user.email?.split("@")[0] || "creator",
        bio: "", avatar: null,
      } : null);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => { if (ready && !supabaseConfigured) saveState(state); }, [state, ready]);

  const authUserId = authUser?.id;
  useEffect(() => {
    if (!ready || !supabaseConfigured) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let active = true;
    (async () => {
      const [scriptsResult, profileResult, favoritesResult, commentsResult] = await Promise.all([
        supabase.from("scripts").select("*, profiles!scripts_author_id_fkey(username)").or(authUserId ? `visibility.eq.public,author_id.eq.${authUserId}` : "visibility.eq.public").order("updated_at", { ascending: false }).limit(100),
        authUserId ? supabase.from("profiles").select("id,username,bio,avatar").eq("id", authUserId).maybeSingle() : Promise.resolve({ data: null, error: null }),
        authUserId ? supabase.from("favorites").select("script_id").eq("user_id", authUserId) : Promise.resolve({ data: [], error: null }),
        supabase.from("comments").select("script_id,content,created_at,profiles!comments_user_id_fkey(username)").order("created_at", { ascending: true }).limit(500),
      ]);
      if (!active) return;
      if (scriptsResult.error) console.error("Could not load scripts:", scriptsResult.error.message);
      const scripts = ((scriptsResult.data || []) as unknown as ScriptRow[]).map(mapScript);
      const comments: Record<string, string[]> = {};
      ((commentsResult.data || []) as unknown as CommentRow[]).forEach((row) => { (comments[row.script_id] ||= []).push(row.content); });
      setState({ scripts, favorites: (favoritesResult.data || []).map((x) => x.script_id), comments, reports: [], user: profileResult.data ? { username: profileResult.data.username, bio: profileResult.data.bio } : null });
      const profile = profileResult.data;
      if (profile) setAuthUser(current => current ? { ...current, username: profile.username, bio: profile.bio, avatar: profile.avatar } : current);
    })();
    return () => { active = false; };
  }, [ready, authUserId]);

  const value = useMemo<Store>(() => ({
    ...state, ready, configured: supabaseConfigured, authUser,
    signOut: async () => {
      const supabase = getSupabase();
      if (supabase) { const { error } = await supabase.auth.signOut(); if (error) throw error; }
      setAuthUser(null);
      if (!supabaseConfigured) setState(initialState());
    },
    addScript: async (script) => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, scripts: [script, ...x.scripts] })); return script.id; }
      if (!authUser) throw new Error("Sign in before publishing a script.");
      const payload = {
        title: script.title.trim(), description: script.description.trim(), source_code: script.sourceCode,
        game_name: script.game, category: script.category, thumbnail: script.thumbnail, author_id: authUser.id,
        version: script.version, visibility: script.visibility, tags: script.tags,
      };
      const { data, error } = await supabase.from("scripts").insert(payload).select("id").single();
      if (error) throw error;
      const created = { ...script, id: data.id, author: authUser.username, authorId: authUser.id };
      setState(x => ({ ...x, scripts: [created, ...x.scripts] }));
      return data.id;
    },
    toggleFavorite: async (id) => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, favorites: x.favorites.includes(id) ? x.favorites.filter(y => y !== id) : [...x.favorites, id] })); return; }
      if (!authUser) throw new Error("Sign in to save scripts.");
      const exists = state.favorites.includes(id);
      const result = exists
        ? await supabase.from("favorites").delete().eq("user_id", authUser.id).eq("script_id", id)
        : await supabase.from("favorites").insert({ user_id: authUser.id, script_id: id });
      if (result.error) throw result.error;
      setState(x => ({ ...x, favorites: exists ? x.favorites.filter(y => y !== id) : [...x.favorites, id] }));
    },
    report: async (id, reason = "Potentially harmful or inappropriate content") => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, reports: x.reports.includes(id) ? x.reports : [...x.reports, id] })); return; }
      if (!authUser) throw new Error("Sign in to report a script.");
      const { error } = await supabase.from("reports").insert({ script_id: id, reporter_id: authUser.id, reason });
      if (error) throw error;
    },
    addComment: async (id, text) => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, comments: { ...x.comments, [id]: [...(x.comments[id] || []), text] } })); return; }
      if (!authUser) throw new Error("Sign in to join the discussion.");
      const { error } = await supabase.from("comments").insert({ script_id: id, user_id: authUser.id, content: text });
      if (error) throw error;
      setState(x => ({ ...x, comments: { ...x.comments, [id]: [...(x.comments[id] || []), text] } }));
    },
    updateUser: async (username, bio) => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, user: { username, bio }, scripts: x.scripts.map(s => s.author === "you" ? { ...s, author: username } : s) })); return; }
      if (!authUser) throw new Error("Sign in to edit your profile.");
      const { error } = await supabase.from("profiles").update({ username: username.trim(), bio: bio.trim() }).eq("id", authUser.id);
      if (error) throw error;
      setAuthUser(x => x ? { ...x, username: username.trim(), bio: bio.trim() } : x);
      setState(x => ({ ...x, user: { username: username.trim(), bio: bio.trim() }, scripts: x.scripts.map(s => s.authorId === authUser.id ? { ...s, author: username.trim() } : s) }));
    },
    bump: async (id, key) => {
      const supabase = getSupabase();
      if (!supabase) { setState(x => ({ ...x, scripts: x.scripts.map(s => s.id === id ? { ...s, [key]: s[key] + 1 } : s) })); return; }
      const { error } = await supabase.rpc("increment_script_counter", { script_id: id, counter_name: key === "copies" ? "copy_count" : "views" });
      if (error) console.error("Counter update failed:", error.message);
      else setState(x => ({ ...x, scripts: x.scripts.map(s => s.id === id ? { ...s, [key]: s[key] + 1 } : s) }));
    },
  }), [state, ready, authUser]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useVault() {
  const value = useContext(Context);
  if (!value) throw new Error("useVault must be inside Providers");
  return value;
}






