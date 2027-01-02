import { SupabaseClient } from "@supabase/supabase-js";

export type Database = {
  public: {
    Tables: {
      artists: {
        Row: {
          id: number;
          edmtrain_id: number | null;
          name: string;
          slug?: string;
          imageUrl?: string;
          bio?: string;
          mbid?: string;
          url?: string;
          created_at?: string;
          updated_at?: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["artists"]["Row"],
          "id" | "created_at" | "updated_at"
        >;
        Update: Partial<Database["public"]["Tables"]["artists"]["Insert"]>;
      };
      artist_tags: {
        Row: {
          id: number;
          name: string;
          created_at?: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["artist_tags"]["Row"],
          "id" | "created_at"
        >;
        Update: Partial<Database["public"]["Tables"]["artist_tags"]["Insert"]>;
      };
      profiles: {
        Row: {
          id: string;
          username?: string;
          email?: string;
          avatar_url?: string;
          full_name?: string;
          city?: string;
          state?: string;
          updated_at?: string;
          created_at?: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["profiles"]["Row"],
          "created_at" | "updated_at"
        >;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      topartists: {
        Row: {
          id: number;
          artist_id: number | null;
          name: string | null;
          count: number | null;
          locations: number | null;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["topartists"]["Row"],
          "created_at"
        >;
        Update: Partial<Database["public"]["Tables"]["topartists"]["Insert"]>;
      };
      city_highlights: {
        Row: {
          location_id: number;
          weekend_candidate_event_ids: number[];
          event_count_30d: number;
          festivals: unknown;
          big_tours: unknown;
          top_artists_coming: unknown;
          trending_venues: unknown;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["city_highlights"]["Row"],
          "updated_at" | "top_artists_coming" | "trending_venues"
        > & {
          top_artists_coming?: unknown;
          trending_venues?: unknown;
        };
        Update: Partial<
          Database["public"]["Tables"]["city_highlights"]["Insert"]
        >;
      };
      signups: {
        Row: {
          id: string;
          email: string;
          name: string;
          genres: string[];
          city_slug: string | null;
          source_page: string | null;
          created_at: string;
        };
        Insert: {
          email: string;
          name: string;
          genres?: string[];
          city_slug?: string | null;
          source_page?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["signups"]["Insert"]>;
      };
    };
  };
};

export type SupabaseClientType = SupabaseClient<Database>;
